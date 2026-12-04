import type { Snapshot } from "./db";
import { addMonths, monthsBetween } from "./months";

export interface Goal {
  id?: number;
  name: string;
  target: number;
  month: string; // target month, YYYY-MM
  accountIds: number[]; // the accounts the person chose to count toward this goal
  createdAt: number;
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

/** The chosen accounts' combined balance at each month where any of them was entered. */
export function goalSeries(accountIds: number[], snapshots: Snapshot[]): { month: string; total: number }[] {
  const ids = new Set(accountIds);
  const months = [...new Set(snapshots.filter((s) => ids.has(s.accountId)).map((s) => s.month))].sort();
  return months.map((month) => ({
    month,
    total: accountIds.reduce((sum, id) => sum + asOfBalance(snapshots, id, month), 0),
  }));
}

/**
 * Where a goal stands. All arithmetic lives here; the AI only describes the result.
 *
 * - progress = the chosen accounts' latest balances, as of their latest entered month
 * - needed   = (target - progress) / months from that month to the target month
 * - pace     = average monthly change over the last PACE_WINDOW_MONTHS of entries
 * - ahead if pace >= 1.2 x needed, on track if pace >= needed, otherwise behind
 */
export function goalStatus(goal: Pick<Goal, "target" | "month" | "accountIds">, snapshots: Snapshot[]): GoalStatus {
  const series = goalSeries(goal.accountIds, snapshots);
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
