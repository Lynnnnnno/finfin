/**
 * Goal status. All arithmetic lives here; the AI only describes the result.
 *
 * - progress = the balances the user chose for the goal (an emergency fund defaults to all cash)
 * - needed   = (target - progress) / months from this month to the target month
 * - saved    = the user's monthly saving
 * - ahead if saved >= 1.2 x needed, on track if saved >= needed, otherwise behind
 */
import { addMonths, monthsBetween } from "../months";
import { sumOf } from "./networth";
import { monthlySaving, type Balance, type CheckupInput, type Goal, type Profile } from "./model";

/** Saving at or above needed x this counts as "ahead" rather than "on track". */
export const AHEAD_FACTOR = 1.2;

export type GoalState = "reached" | "overdue" | "unknown" | "ahead" | "on_track" | "behind";

export interface GoalStatus {
  state: GoalState;
  target: number;
  progress: number;
  remaining: number;
  pct: number; // 0..1, for a progress bar
  monthsLeft: number;
  needed: number | null; // per month; null when reached or overdue
  saved: number | null; // the user's monthly saving, null if not given
  reachedMonth: string | null; // when the target is reached at the current saving
  gapPerMonth: number | null; // extra saving needed to be on track, 0 if already on track
}

export function emergencyTarget(spending: number, months: number): number {
  return spending * months;
}

/** How much of the user's money counts toward a goal today. */
export function goalProgress(goal: Goal, balances: Balance[]): number {
  if (goal.accountIds) return sumOf(balances, goal.accountIds);
  if (goal.kind === "emergency") return balances.filter((b) => b.bucket === "cash").reduce((s, b) => s + b.amount, 0);
  return 0;
}

/** The pure core: numbers in, status out. The sliders on the page call this with changed numbers. */
export function status(args: { target: number; progress: number; date: string; saved: number | null; today: string }): GoalStatus {
  const { target, progress, date, saved, today } = args;
  const remaining = Math.max(0, target - progress);
  const pct = target > 0 ? Math.min(1, Math.max(0, progress / target)) : 1;
  const base = { target, progress, remaining, pct, saved, needed: null, reachedMonth: null, gapPerMonth: null };
  if (remaining <= 0) return { ...base, state: "reached", monthsLeft: 0, gapPerMonth: 0 };

  const monthsLeft = monthsBetween(today, date);
  if (monthsLeft <= 0) return { ...base, state: "overdue", monthsLeft };

  const needed = remaining / monthsLeft;
  if (saved === null) return { ...base, state: "unknown", monthsLeft, needed };

  const reachedMonth = saved > 0 ? addMonths(today, Math.ceil(remaining / saved)) : null;
  const gapPerMonth = Math.max(0, needed - Math.max(0, saved));
  const state: GoalState = saved >= needed * AHEAD_FACTOR ? "ahead" : saved >= needed ? "on_track" : "behind";
  return { ...base, state, monthsLeft, needed, reachedMonth, gapPerMonth };
}

export interface PlanResult {
  goals: { goal: Goal; status: GoalStatus }[];
  /** What all open goals together need each month, against the monthly saving. */
  totalNeeded: number;
  saved: number | null;
  /** True when the goals can't all be funded at once from the saving. */
  overCommitted: boolean;
}

export function plan(input: CheckupInput, today: string): PlanResult {
  const saved = monthlySaving(input.profile);
  const goals = input.goals.map((goal) => ({
    goal,
    status: status({ target: goal.target, progress: goalProgress(goal, input.balances), date: goal.date, saved, today }),
  }));
  const totalNeeded = goals.reduce((s, g) => s + (g.status.needed ?? 0), 0);
  return { goals, totalNeeded, saved, overCommitted: saved !== null && totalNeeded > Math.max(0, saved) };
}

/** What the sliders change. Anything left out stays as it is. */
export interface Tweak {
  extraSaving?: number;
  date?: string;
  target?: number;
}

export function whatIf(goal: Goal, balances: Balance[], profile: Profile, today: string, tweak: Tweak): GoalStatus {
  const saved = monthlySaving(profile);
  return status({
    target: tweak.target ?? goal.target,
    progress: goalProgress(goal, balances),
    date: tweak.date ?? goal.date,
    saved: saved === null ? null : saved + (tweak.extraSaving ?? 0),
    today,
  });
}
