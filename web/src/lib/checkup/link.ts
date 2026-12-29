/**
 * Bookmark links: the user's numbers, packed into the part of the address after "#".
 * Browsers never send that part to a server, so the link is the save and finfin stores nothing.
 *
 *   plain:   #c=1.<base64url of deflate(JSON)>
 *   locked:  #c=L1.<base64url of salt(16) | iv(12) | AES-GCM(deflate(JSON))>, key from a passphrase by PBKDF2
 */
import { BUCKETS, type CheckupInput } from "./model";

export const LINK_KEY = "c";
export const MAX_PACKED_BYTES = 200_000; // refuse bigger input, so a crafted link can't exhaust memory
export const DEFAULT_ITERATIONS = 600_000;
export const MIN_ITERATIONS = 100_000;
export const MAX_ITERATIONS = 5_000_000;
export const MIN_PASSPHRASE = 8;

export class LinkError extends Error {}

const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64Url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64Url(s: string): Uint8Array {
  try {
    const pad = "=".repeat((4 - (s.length % 4)) % 4);
    return Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad), (c) => c.charCodeAt(0));
  } catch {
    throw new LinkError("This link is damaged");
  }
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream, limit: number): Promise<Uint8Array> {
  const writer = stream.writable.getWriter();
  // Errors surface on the read side; don't leave the write promise dangling.
  writer.write(bytes as BufferSource).then(() => writer.close()).catch(() => {});
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    let r: ReadableStreamReadResult<Uint8Array>;
    try {
      r = await reader.read();
    } catch {
      throw new LinkError("This link is damaged");
    }
    if (r.done) break;
    size += r.value.length;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      throw new LinkError("This link is too large");
    }
    chunks.push(r.value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

const pack = (json: string) => pipe(enc.encode(json), new CompressionStream("deflate-raw"), MAX_PACKED_BYTES);
const unpack = (bytes: Uint8Array) => pipe(bytes, new DecompressionStream("deflate-raw"), MAX_PACKED_BYTES);

async function keyFrom(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** Encode the numbers as link text (without the "#c="). Pass a passphrase to lock it. */
export async function encodeLink(input: CheckupInput, passphrase?: string, iterations = DEFAULT_ITERATIONS): Promise<string> {
  const packed = await pack(JSON.stringify(input));
  if (passphrase === undefined) return `1.${toB64Url(packed)}`;
  if (passphrase.length < MIN_PASSPHRASE) throw new LinkError(`Use a passphrase of at least ${MIN_PASSPHRASE} characters`);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFrom(passphrase, salt, iterations);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, packed as BufferSource));
  // iterations go in the header (4 bytes) so a link made with a different count still opens
  const head = new Uint8Array(4);
  new DataView(head.buffer).setUint32(0, iterations);
  const all = new Uint8Array(4 + 16 + 12 + ct.length);
  all.set(head, 0);
  all.set(salt, 4);
  all.set(iv, 20);
  all.set(ct, 32);
  return `L1.${toB64Url(all)}`;
}

export function isLocked(code: string): boolean {
  return code.startsWith("L1.");
}

/** Decode link text. Throws LinkError with a message fit to show the user. */
export async function decodeLink(code: string, passphrase?: string): Promise<CheckupInput> {
  let packed: Uint8Array;
  if (code.startsWith("1.")) {
    packed = fromB64Url(code.slice(2));
  } else if (isLocked(code)) {
    if (!passphrase) throw new LinkError("This link is locked: enter its passphrase");
    const all = fromB64Url(code.slice(3));
    if (all.length < 33) throw new LinkError("This link is damaged");
    const iterations = new DataView(all.buffer, all.byteOffset, 4).getUint32(0);
    if (iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) throw new LinkError("This link is damaged");
    const key = await keyFrom(passphrase, all.slice(4, 20), iterations);
    try {
      packed = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: all.slice(20, 32) as BufferSource }, key, all.slice(32) as BufferSource));
    } catch {
      throw new LinkError("Wrong passphrase, or the link was changed");
    }
  } else {
    throw new LinkError("This link is from a different version of finfin");
  }
  let value: unknown;
  try {
    value = JSON.parse(dec.decode(await unpack(packed)));
  } catch (e) {
    if (e instanceof LinkError) throw e;
    throw new LinkError("This link is damaged");
  }
  return validateInput(value);
}

/** Pull the code out of a full address or hash: "https://…/#c=1.abc", "#c=1.abc" or "c=1.abc". */
export function codeFromHash(text: string): string | null {
  const m = text.match(new RegExp(`(?:^|[#&?])${LINK_KEY}=([A-Za-z0-9._-]+)`));
  return m ? m[1] : null;
}

const MAX_ITEMS = 200;
const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0 && n < 1e12;
const isMonth = (s: unknown): s is string => typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const text = (s: unknown): s is string => typeof s === "string" && s.length <= 120;
const orNull = (n: unknown): number | null => (n === null ? null : isNum(n) ? n : NaN);

/** Check everything before use: a link is untrusted input. Unknown fields are dropped. */
export function validateInput(value: unknown): CheckupInput {
  const bad = (): never => {
    throw new LinkError("This link doesn't contain valid numbers");
  };
  const v = value as Record<string, unknown> | null;
  if (!v || typeof v !== "object") return bad();
  const { balances, profile, goals, holdings } = v as Record<string, unknown>;
  if (!Array.isArray(balances) || !Array.isArray(goals) || !Array.isArray(holdings) || !profile) return bad();
  if (balances.length > MAX_ITEMS || goals.length > MAX_ITEMS || holdings.length > MAX_ITEMS) return bad();

  const ids = new Set<string>();
  const outBalances = balances.map((b: Record<string, unknown>) => {
    if (!text(b.id) || !text(b.label) || !BUCKETS.includes(b.bucket as never) || !isNum(b.amount) || ids.has(b.id)) return bad();
    ids.add(b.id);
    return { id: b.id, label: b.label, bucket: b.bucket as never, amount: b.amount, ...(b.highInterest === true ? { highInterest: true } : {}) };
  });

  const p = profile as Record<string, unknown>;
  const outProfile = { age: orNull(p.age), takeHome: orNull(p.takeHome), spending: orNull(p.spending), saving: orNull(p.saving) };
  if (Object.values(outProfile).some((x) => Number.isNaN(x))) return bad();

  const outGoals = goals.map((g: Record<string, unknown>) => {
    if (!text(g.id) || !text(g.name) || (g.kind !== "emergency" && g.kind !== "custom") || !isNum(g.target) || !isMonth(g.date)) return bad();
    const accountIds = Array.isArray(g.accountIds) ? (g.accountIds as unknown[]).filter((x): x is string => typeof x === "string" && ids.has(x)) : undefined;
    return { id: g.id, kind: g.kind as "emergency" | "custom", name: g.name, target: g.target, date: g.date, ...(accountIds ? { accountIds } : {}) };
  });

  const outHoldings = holdings.map((h: Record<string, unknown>) => {
    if (!text(h.ticker) || !isNum(h.value)) return bad();
    return { ticker: h.ticker, value: h.value };
  });

  return { balances: outBalances, profile: outProfile, goals: outGoals, holdings: outHoldings };
}
