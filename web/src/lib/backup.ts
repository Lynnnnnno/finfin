/**
 * Encrypted backup files.
 *
 * The file is a small JSON envelope. Everything the user entered is inside one
 * AES-GCM ciphertext, with the key derived from their passphrase by PBKDF2.
 * Without the passphrase the file is unreadable, and finfin cannot recover it.
 */
import type { Account, CheckInLog, Setting, Snapshot } from "./db";
import type { Goal } from "./goals";

export const FORMAT = "finfin-backup";
export const VERSION = 1;
export const DEFAULT_ITERATIONS = 600_000; // OWASP's figure for PBKDF2-HMAC-SHA256
const MIN_ITERATIONS = 100_000;
const MAX_ITERATIONS = 5_000_000; // a crafted file must not be able to lock up the browser
export const MIN_PASSPHRASE = 8;

/** Everything that is backed up. Settings that would change privacy on another device are left out (see EXCLUDED_SETTINGS). */
export interface BackupData {
  accounts: Account[];
  snapshots: Snapshot[];
  checkins: CheckInLog[];
  goals: Goal[];
  settings: Setting[];
}

export interface BackupContents {
  app: "finfin";
  schema: number;
  exportedAt: string; // ISO time
  data: BackupData;
}

/** Not backed up: the AI switch (restoring must never silently turn on sending data), and bookkeeping about backups. */
export const EXCLUDED_SETTINGS = new Set(["ai", "backup", "sample"]);

interface Envelope {
  format: typeof FORMAT;
  v: number;
  kdf: "PBKDF2-SHA256";
  iterations: number;
  salt: string; // base64
  iv: string; // base64
  data: string; // base64 ciphertext
}

export class BackupError extends Error {}

const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
function fromB64(s: string): Uint8Array {
  try {
    return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  } catch {
    throw new BackupError("This isn't a finfin backup file.");
  }
}

async function deriveKey(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", enc.encode(passphrase.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt as BufferSource, iterations, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

/** The header is authenticated too, so changing the version or settings in the file makes decryption fail. */
const aad = (v: number, iterations: number) => enc.encode(`${FORMAT}:${v}:${iterations}`) as BufferSource;

export async function encryptBackup(contents: BackupContents, passphrase: string, iterations = DEFAULT_ITERATIONS): Promise<string> {
  if (passphrase.length < MIN_PASSPHRASE) throw new BackupError(`Use a passphrase of at least ${MIN_PASSPHRASE} characters.`);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt, iterations);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource, additionalData: aad(VERSION, iterations) }, key, enc.encode(JSON.stringify(contents)));
  const env: Envelope = { format: FORMAT, v: VERSION, kdf: "PBKDF2-SHA256", iterations, salt: toB64(salt), iv: toB64(iv), data: toB64(new Uint8Array(ct)) };
  return JSON.stringify(env);
}

export async function decryptBackup(fileText: string, passphrase: string): Promise<BackupContents> {
  let env: Partial<Envelope>;
  try {
    env = JSON.parse(fileText);
  } catch {
    throw new BackupError("This isn't a finfin backup file.");
  }
  if (env.format !== FORMAT || typeof env.data !== "string" || typeof env.salt !== "string" || typeof env.iv !== "string") {
    throw new BackupError("This isn't a finfin backup file.");
  }
  if (typeof env.v !== "number" || env.v > VERSION) throw new BackupError("This backup was made by a newer version of finfin. Update the app and try again.");
  const iterations = env.iterations;
  if (typeof iterations !== "number" || !Number.isInteger(iterations) || iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) {
    throw new BackupError("This backup file looks damaged.");
  }
  let plain: ArrayBuffer;
  try {
    const key = await deriveKey(passphrase, fromB64(env.salt), iterations);
    plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(env.iv) as BufferSource, additionalData: aad(env.v, iterations) }, key, fromB64(env.data) as BufferSource);
  } catch (e) {
    if (e instanceof BackupError) throw e;
    // AES-GCM can't tell a wrong passphrase from a damaged file, so say both.
    throw new BackupError("Wrong passphrase, or the file is damaged.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(dec.decode(plain));
  } catch {
    throw new BackupError("This backup file looks damaged.");
  }
  return validateBackup(parsed);
}

// ---- Checking what came out of a backup ------------------------------------

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isMonth = (v: unknown) => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const isNum = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const isInt = (v: unknown) => typeof v === "number" && Number.isInteger(v) && v > 0;

/** Rejects anything that doesn't look exactly like finfin's own data, so a bad file can't put the app in a broken state. */
export function validateBackup(value: unknown): BackupContents {
  const bad = (what: string): never => {
    throw new BackupError(`This backup can't be used (${what}).`);
  };
  if (!isObj(value) || value.app !== "finfin" || !isObj(value.data)) return bad("not finfin data");
  if (typeof value.schema !== "number" || value.schema > 1) return bad("newer format");
  const d = value.data as Record<string, unknown>;
  for (const k of ["accounts", "snapshots", "checkins", "goals", "settings"]) if (!Array.isArray(d[k])) return bad(`missing ${k}`);

  const ids = new Set<number>();
  for (const a of d.accounts as unknown[]) {
    if (!isObj(a) || !isInt(a.id) || typeof a.name !== "string" || !["asset", "liability"].includes(a.kind as string) || !["cash", "invested", "other"].includes(a.class as string)) return bad("an account is malformed");
    if (ids.has(a.id as number)) return bad("duplicate account");
    ids.add(a.id as number);
  }
  const seen = new Set<string>();
  for (const s of d.snapshots as unknown[]) {
    if (!isObj(s) || !isMonth(s.month) || !isInt(s.accountId) || !isNum(s.balance) || (s.note !== undefined && typeof s.note !== "string")) return bad("a balance is malformed");
    if (!ids.has(s.accountId as number)) return bad("a balance belongs to an unknown account");
    const key = `${s.month}|${s.accountId}`;
    if (seen.has(key)) return bad("duplicate balance");
    seen.add(key);
  }
  for (const c of d.checkins as unknown[]) {
    if (!isObj(c) || !isMonth(c.month) || !isNum(c.durationSec) || !isNum(c.savedAt)) return bad("a check-in is malformed");
  }
  for (const g of d.goals as unknown[]) {
    if (!isObj(g) || typeof g.name !== "string" || !isNum(g.target) || !isMonth(g.month) || !Array.isArray(g.allocations)) return bad("a goal is malformed");
    for (const al of g.allocations as unknown[]) {
      if (!isObj(al) || !isInt(al.accountId) || !isNum(al.percent) || (al.percent as number) < 1 || (al.percent as number) > 100 || !ids.has(al.accountId as number)) return bad("a goal share is malformed");
    }
  }
  for (const s of d.settings as unknown[]) {
    if (!isObj(s) || typeof s.key !== "string") return bad("a setting is malformed");
  }
  return value as unknown as BackupContents;
}

export function summarise(c: BackupContents) {
  return {
    exportedAt: c.exportedAt,
    accounts: c.data.accounts.length,
    months: new Set(c.data.snapshots.map((s) => s.month)).size,
    goals: c.data.goals.length,
  };
}

// ---- When to remind ----------------------------------------------------------

export const STALE_DAYS = 30;

export type BackupState = "none" | "never" | "changes" | "stale" | "ok";

/**
 * - none: nothing worth backing up yet
 * - never: there is data and no backup
 * - changes: data was entered since the last backup
 * - stale: the last backup is more than 30 days old
 */
export function backupState(lastBackupAt: number | null, lastChangeAt: number | null, now = Date.now()): BackupState {
  if (lastChangeAt === null) return "none";
  if (lastBackupAt === null) return "never";
  if (lastChangeAt > lastBackupAt) return "changes";
  if (now - lastBackupAt > STALE_DAYS * 86_400_000) return "stale";
  return "ok";
}

export function backupFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `finfin-backup-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.finfin`;
}
