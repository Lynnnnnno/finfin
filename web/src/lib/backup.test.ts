import { describe, expect, it } from "vitest";
import { BackupError, backupFileName, backupState, decryptBackup, encryptBackup, summarise, validateBackup, type BackupContents } from "./backup";
import { sampleData } from "./sample";
import { netWorthSeries } from "./dashboard";
import { goalStatus } from "./goals";
import { buildRecap } from "./recap";

const contents = (now = new Date("2026-12-04T10:00:00Z")): BackupContents => ({ app: "finfin", schema: 1, exportedAt: now.toISOString(), data: sampleData(now) });
const FAST = 100_000; // the minimum allowed, to keep tests quick

describe("encrypted backup", () => {
  it("round-trips with the right passphrase", async () => {
    const c = contents();
    const file = await encryptBackup(c, "correct horse battery", FAST);
    expect(await decryptBackup(file, "correct horse battery")).toEqual(c);
  });
  it("does not contain anything readable in the file", async () => {
    const file = await encryptBackup(contents(), "correct horse battery", FAST);
    for (const word of ["DBS", "Emergency fund", "balance", "MariBank", "bonus"]) expect(file).not.toContain(word);
  });
  it("gives a different file every time (fresh salt and IV)", async () => {
    const a = await encryptBackup(contents(), "correct horse battery", FAST);
    const b = await encryptBackup(contents(), "correct horse battery", FAST);
    expect(a).not.toBe(b);
  });
  it("rejects a wrong passphrase", async () => {
    const file = await encryptBackup(contents(), "correct horse battery", FAST);
    await expect(decryptBackup(file, "wrong passphrase!!")).rejects.toThrow("Wrong passphrase");
  });
  it("rejects a passphrase that is too short", async () => {
    await expect(encryptBackup(contents(), "short", FAST)).rejects.toThrow("at least 8");
  });
  it("rejects a file with any part changed", async () => {
    const env = JSON.parse(await encryptBackup(contents(), "correct horse battery", FAST));
    const flip = (s: string) => (s[5] === "A" ? s.slice(0, 5) + "B" + s.slice(6) : s.slice(0, 5) + "A" + s.slice(6));
    for (const field of ["data", "iv", "salt"] as const) {
      await expect(decryptBackup(JSON.stringify({ ...env, [field]: flip(env[field]) }), "correct horse battery")).rejects.toThrow(BackupError);
    }
    // changing the header's cost setting changes the key and the authenticated header
    await expect(decryptBackup(JSON.stringify({ ...env, iterations: 200_000 }), "correct horse battery")).rejects.toThrow(BackupError);
  });
  it("refuses files that are not finfin backups, newer versions, and absurd cost settings", async () => {
    await expect(decryptBackup("hello", "x".repeat(8))).rejects.toThrow("isn't a finfin backup");
    await expect(decryptBackup(JSON.stringify({ format: "other" }), "x".repeat(8))).rejects.toThrow("isn't a finfin backup");
    const env = JSON.parse(await encryptBackup(contents(), "correct horse battery", FAST));
    await expect(decryptBackup(JSON.stringify({ ...env, v: 99 }), "correct horse battery")).rejects.toThrow("newer version");
    await expect(decryptBackup(JSON.stringify({ ...env, iterations: 900_000_000 }), "correct horse battery")).rejects.toThrow("damaged");
    await expect(decryptBackup(JSON.stringify({ ...env, iterations: 1 }), "correct horse battery")).rejects.toThrow("damaged");
  });
});

describe("validateBackup", () => {
  const ok = () => JSON.parse(JSON.stringify(contents()));
  it("accepts good data", () => {
    expect(() => validateBackup(ok())).not.toThrow();
  });
  it("rejects bad shapes and broken links", () => {
    const cases: [string, (c: BackupContents) => void][] = [
      ["not finfin", (c) => ((c as unknown as { app: string }).app = "other")],
      ["balance on unknown account", (c) => (c.data.snapshots[0].accountId = 999)],
      ["bad month", (c) => (c.data.snapshots[0].month = "2026-13")],
      ["bad number", (c) => (c.data.snapshots[0].balance = NaN as number)],
      ["duplicate balance", (c) => c.data.snapshots.push({ ...c.data.snapshots[0], id: 9999 })],
      ["duplicate account", (c) => c.data.accounts.push({ ...c.data.accounts[0] })],
      ["goal share over 100", (c) => (c.data.goals[0].allocations[0].percent = 150)],
      ["goal on unknown account", (c) => (c.data.goals[0].allocations[0].accountId = 999)],
      ["missing table", (c) => delete (c.data as Partial<typeof c.data>).goals],
      ["newer schema", (c) => (c.schema = 2)],
    ];
    for (const [name, mutate] of cases) {
      const c = ok();
      mutate(c);
      expect(() => validateBackup(c), name).toThrow(BackupError);
    }
  });
});

describe("backupState", () => {
  const DAY = 86_400_000;
  const now = Date.parse("2026-12-04T00:00:00Z");
  it("nudges at the right moments", () => {
    expect(backupState(null, null, now)).toBe("none");
    expect(backupState(null, now - DAY, now)).toBe("never");
    expect(backupState(now - 5 * DAY, now - 2 * DAY, now)).toBe("changes");
    expect(backupState(now - 40 * DAY, now - 50 * DAY, now)).toBe("stale");
    expect(backupState(now - 5 * DAY, now - 9 * DAY, now)).toBe("ok");
  });
  it("names files by date", () => {
    expect(backupFileName(new Date(2026, 11, 4))).toBe("finfin-backup-2026-12-04.finfin");
  });
});

describe("sample data", () => {
  const now = new Date("2026-12-04T10:00:00Z");
  const d = sampleData(now);
  it("passes the same checks as a real backup", () => {
    expect(() => validateBackup({ app: "finfin", schema: 1, exportedAt: "", data: d })).not.toThrow();
  });
  it("ends in the current month and covers nine", () => {
    const months = [...new Set(d.snapshots.map((s) => s.month))].sort();
    expect(months).toHaveLength(9);
    expect(months.at(-1)).toBe("2026-12");
    expect(months[0]).toBe("2026-04");
  });
  it("has assets, liabilities (negative), goals that share an account without double counting", () => {
    expect(d.accounts.some((a) => a.kind === "liability")).toBe(true);
    expect(d.snapshots.filter((s) => d.accounts.find((a) => a.id === s.accountId)!.kind === "liability").every((s) => s.balance < 0)).toBe(true);
    const mari = d.accounts.findIndex((a) => a.name === "MariBank Savings") + 1;
    expect(d.goals.reduce((sum, g) => sum + (g.allocations.find((a) => a.accountId === mari)?.percent ?? 0), 0)).toBe(100);
  });
  it("shows off the app: growing net worth, mixed goal states, an unusual move with a note", () => {
    const series = netWorthSeries(d.accounts, d.snapshots);
    expect(series.at(-1)!.netWorth).toBeGreaterThan(series[0].netWorth);
    const states = new Set(d.goals.map((g) => goalStatus(g, d.snapshots).state));
    expect(states.size).toBeGreaterThanOrEqual(2);
    expect(d.snapshots.some((s) => s.note)).toBe(true);
    const latest = buildRecap(d.accounts, d.snapshots, d.goals, "2026-12");
    expect(latest.unusual.length).toBeGreaterThanOrEqual(1);
    expect(latest.prevMonth).toBe("2026-11");
  });
  it("is deterministic and summarises", () => {
    expect(sampleData(now)).toEqual(d);
    expect(summarise({ app: "finfin", schema: 1, exportedAt: "x", data: d })).toMatchObject({ accounts: 7, months: 9, goals: 3 });
  });
});
