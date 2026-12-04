import type { Account, Snapshot } from "./db";
import type { Kind } from "./catalogue";

export interface Row {
  key: string;
  accountId: number | null;
  amount: string; // what the person typed (liabilities: the amount owed, positive)
}

let counter = 0;
export const newKey = () => `row-${++counter}`;

/** Liabilities are typed as the amount owed and stored negative. */
export function toBalance(kind: Kind, entered: number): number {
  return kind === "liability" ? -Math.abs(entered) : entered;
}

export function toEntered(kind: Kind, balance: number): number {
  return kind === "liability" ? Math.abs(balance) : balance;
}

/**
 * Starting rows for a check-in month.
 * - Month already has entries: show exactly those.
 * - Otherwise: each account's most recent entered amount from an earlier month.
 *   Accounts with no earlier entry are left out (the person adds them).
 */
export function prefillRows(accounts: Account[], snapshots: Snapshot[], month: string): Row[] {
  const byId = new Map(accounts.map((a) => [a.id!, a]));
  const fmt = (a: Account, bal: number) => String(toEntered(a.kind, bal));

  const existing = snapshots.filter((s) => s.month === month && byId.has(s.accountId));
  if (existing.length > 0) {
    return existing
      .sort((a, b) => a.accountId - b.accountId)
      .map((s) => ({ key: newKey(), accountId: s.accountId, amount: fmt(byId.get(s.accountId)!, s.balance) }));
  }

  const latest = new Map<number, Snapshot>();
  for (const s of snapshots) {
    if (s.month >= month || !byId.has(s.accountId)) continue;
    const cur = latest.get(s.accountId);
    if (!cur || s.month > cur.month) latest.set(s.accountId, s);
  }
  return [...latest.values()]
    .sort((a, b) => a.accountId - b.accountId)
    .map((s) => ({ key: newKey(), accountId: s.accountId, amount: fmt(byId.get(s.accountId)!, s.balance) }));
}

export function netWorth(balances: number[]): number {
  return balances.reduce((sum, b) => sum + b, 0);
}
