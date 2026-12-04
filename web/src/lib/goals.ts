import type { Snapshot } from "./db";
import { addMonths, monthsBetween } from "./months";

/** How much of one account counts toward one goal. An account's shares across all goals should total at most 100. */
export interface Allocation {
  accountId: number;
  percent: number; // whole number, 1-100
}

export interface Goal {
  id?: number;
  name: string;
  target: number;
  month: string; // target month, YYYY-MM
  allocations: Allocation[]; // the accounts (and shares of them) the person chose for this goal
  createdAt: number;
}

/** Goals saved before shares existed counted each ticked account in full. */
export function toAllocations(accountIds: number[]): Allocation[] {
  return accountIds.map((accountId) => ({ accountId, percent: 100 }));
}

export type GoalState = "reached" | "no-data" | "overdue" | "unknown" | "ahead" | "on_track" | "behind";

export interface GoalStatus {
  state: GoalState;
  current: number;
  target: number;
  pct: number; // 0..1, for the progress bar
  remaining: number;
  asOf: string | null; // the month the progress is measured at
  monthsLeft: number | null;
  needed: number | null; // per month, to reach the target by the date
  pace: number | null; // per month, recent average
  projectedMonth: string | null; // when the target is reached at the current pace
}

/** The pace is averaged over the most recent months so old history doesn't dominate. */
export const PACE_WINDOW_MONTHS = 6;
/** Pace at or above needed x this counts as "ahead" rather than "on track". */
export const AHEAD_FACTOR = 1.2;

function asOfBalance(snapshots: Snapshot[], accountId: number, month: string): number {
  let best: Snapshot | undefined;
  for (const s of snapshots) {
    if (s.accountId !== accountId || s.month > month) continue;
    if (!best || s.month > best.month) best = s;
  }
  return best?.balance ?? 0;
}

/** The goal's share of its accounts, combined, at each month where any of those accounts was entered. */
export function goalSeries(allocations: Allocation[], snapshots: Snapshot[]): { month: string; total: number }[] {
  const ids = new Set(allocations.filter((a) => a.percent > 0).map((a) => a.accountId));
  const months = [...new Set(snapshots.filter((s) => ids.has(s.accountId)).map((s) => s.month))].sort();
  return months.map((month) => ({
    month,
    total: allocations.reduce((sum, a) => sum + (asOfBalance(snapshots, a.accountId, month) * a.percent) / 100, 0),
  }));
}

/**
 * Where a goal stands. All arithmetic lives here; the AI only describes the result.
 *
 * - progress = each chosen account's latest balance x the share given to this goal
 * - needed   = (target - progress) / months from that month to the target month
 * - pace     = average monthly change over the last PACE_WINDOW_MONTHS of entries
 * - ahead if pace >= 1.2 x needed, on track if pace >= needed, otherwise behind
 */
export function goalStatus(goal: Pick<Goal, "target" | "month" | "allocations">, snapshots: Snapshot[]): GoalStatus {
  const series = goalSeries(goal.allocations, snapshots);
  const base = { target: goal.target, monthsLeft: null, needed: null, pace: null, projectedMonth: null };
  if (series.length === 0) {
    return { ...base, state: "no-data", current: 0, pct: 0, remaining: goal.target, asOf: null };
  }
  const last = series[series.length - 1];
  const current = last.total;
  const remaining = goal.target - current;
  const pct = Math.min(1, Math.max(0, current / goal.target));
  const common = { ...base, current, pct, remaining, asOf: last.month };
  if (remaining <= 0) return { ...common, state: "reached", remaining: 0 };

  const monthsLeft = monthsBetween(last.month, goal.month);
  if (monthsLeft <= 0) return { ...common, state: "overdue", monthsLeft };
  const needed = remaining / monthsLeft;

  const recent = series.filter((p) => monthsBetween(p.month, last.month) <= PACE_WINDOW_MONTHS);
  const first = recent[0];
  const span = monthsBetween(first.month, last.month);
  if (recent.length < 2 || span <= 0) return { ...common, state: "unknown", monthsLeft, needed };

  const pace = (last.total - first.total) / span;
  const projectedMonth = pace > 0 ? addMonths(last.month, Math.ceil(remaining / pace)) : null;
  const state: GoalState = pace >= needed * AHEAD_FACTOR ? "ahead" : pace >= needed ? "on_track" : "behind";
  return { ...common, state, monthsLeft, needed, pace, projectedMonth };
}
