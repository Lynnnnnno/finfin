import type { Account, Snapshot } from "./db";

export interface MonthPoint {
  month: string;
  netWorth: number;
  assets: number;
  liabilities: number; // positive: the amount owed
  entries: number; // how many accounts were entered that month
}

/**
 * Net worth for each month the person checked in, oldest first.
 * Only accounts entered that month count: a skipped account is not assumed to
 * be zero or carried forward (the PRD saves only what the user enters).
 */
export function netWorthSeries(accounts: Account[], snapshots: Snapshot[]): MonthPoint[] {
  const byId = new Map(accounts.map((a) => [a.id!, a]));
  const months = new Map<string, MonthPoint>();
  for (const s of snapshots) {
    const a = byId.get(s.accountId);
    if (!a) continue;
    const p = months.get(s.month) ?? { month: s.month, netWorth: 0, assets: 0, liabilities: 0, entries: 0 };
    if (a.kind === "liability") p.liabilities += Math.abs(s.balance);
    else p.assets += s.balance;
    p.entries += 1;
    months.set(s.month, p);
  }
  return [...months.values()]
    .map((p) => ({ ...p, netWorth: p.assets - p.liabilities }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

export interface Change {
  amount: number;
  pct: number | null; // null when the earlier value is 0
  from: string; // the earlier month it is compared with
}

/** Change from the previous entered month (which may not be the previous calendar month). */
export function changeVsPrevious(series: MonthPoint[]): Change | null {
  if (series.length < 2) return null;
  const last = series[series.length - 1];
  const prev = series[series.length - 2];
  const amount = last.netWorth - prev.netWorth;
  return { amount, pct: prev.netWorth === 0 ? null : amount / Math.abs(prev.netWorth), from: prev.month };
}

export interface Breakdown {
  cash: number;
  invested: number;
  other: number;
  assets: number;
  liabilities: number;
}

/** Split one month's balances by type. Liabilities are shown separately, not inside the asset split. */
export function breakdownForMonth(accounts: Account[], snapshots: Snapshot[], month: string): Breakdown {
  const byId = new Map(accounts.map((a) => [a.id!, a]));
  const out: Breakdown = { cash: 0, invested: 0, other: 0, assets: 0, liabilities: 0 };
  for (const s of snapshots) {
    const a = byId.get(s.accountId);
    if (!a || s.month !== month) continue;
    if (a.kind === "liability") out.liabilities += Math.abs(s.balance);
    else {
      out[a.class] += s.balance;
      out.assets += s.balance;
    }
  }
  return out;
}

export interface HistoryRow {
  month: string;
  balance: number; // signed: liabilities negative
  change: number | null; // vs the previous entered month
  note?: string; // what the person said happened, if asked
}

export function accountHistory(accountId: number, snapshots: Snapshot[]): HistoryRow[] {
  const rows = snapshots
    .filter((s) => s.accountId === accountId)
    .sort((a, b) => a.month.localeCompare(b.month));
  return rows.map((r, i) => ({ month: r.month, balance: r.balance, change: i === 0 ? null : r.balance - rows[i - 1].balance, note: r.note }));
}
