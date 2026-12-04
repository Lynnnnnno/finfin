import type { Account, Snapshot } from "./db";
import type { Kind } from "./catalogue";

/** Liabilities are typed as the amount owed and stored negative. */
export function toBalance(kind: Kind, entered: number): number {
  return kind === "liability" ? -Math.abs(entered) : entered;
}

export function toEntered(kind: Kind, balance: number): number {
  return kind === "liability" ? Math.abs(balance) : balance;
}

/** Each account's most recent entry from a month before `month`. */
export function lastEntered(snapshots: Snapshot[], month: string): Map<number, Snapshot> {
  const latest = new Map<number, Snapshot>();
  for (const s of snapshots) {
    if (s.month >= month) continue;
    const cur = latest.get(s.accountId);
    if (!cur || s.month > cur.month) latest.set(s.accountId, s);
  }
  return latest;
}

/**
 * Starting amounts for a month's update form. Every account is in the form;
 * this only decides what each box starts with.
 * - Saved for this month: that amount.
 * - Otherwise: the account's most recent earlier amount.
 * - Otherwise (new account): empty.
 */
export function initialAmounts(accounts: Account[], snapshots: Snapshot[], month: string): Record<number, string> {
  const thisMonth = new Map(snapshots.filter((s) => s.month === month).map((s) => [s.accountId, s]));
  const earlier = lastEntered(snapshots, month);
  const out: Record<number, string> = {};
  for (const a of accounts) {
    const s = thisMonth.get(a.id!) ?? earlier.get(a.id!);
    out[a.id!] = s ? String(toEntered(a.kind, s.balance)) : "";
  }
  return out;
}

export function netWorth(balances: number[]): number {
  return balances.reduce((sum, b) => sum + b, 0);
}
