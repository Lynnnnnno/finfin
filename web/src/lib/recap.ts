import { alignmentSummary } from "./alignment";
import { netWorthSeries } from "./dashboard";
import type { Account, Snapshot } from "./db";
import { goalStatus, type Goal, type GoalStatus } from "./goals";
import { DEFAULT_THRESHOLDS, type Thresholds } from "./settings";
import type { CombinedFunding } from "./alignment";

/** How one account's balance changed between two checked-in months. Balances are signed (liabilities negative). */
export interface Mover {
  accountId: number;
  name: string;
  liability: boolean;
  from: number;
  to: number;
  change: number; // up is always good: for a liability, up means less owed
  pct: number | null; // change as a fraction of the earlier balance; null if that was 0
}

export interface UnusualMove extends Mover {
  snapshotId: number;
  note?: string;
}

export type SuggestionKind = "over_assigned" | "short" | "behind" | "overdue" | "unassigned" | "healthy" | "need_history" | "no_goals" | "first";

export interface Recap {
  month: string;
  prevMonth: string | null;
  netWorth: number;
  prevNetWorth: number | null;
  change: { amount: number; pct: number | null } | null;
  movers: Mover[]; // accounts that changed, biggest first
  biggest: Mover | null;
  notEntered: string[]; // accounts entered last time but not this month
  goals: { goal: Goal; status: GoalStatus }[];
  funding: CombinedFunding;
  unassigned: number;
  overAssigned: number;
  unusual: UnusualMove[];
  suggestion: { kind: SuggestionKind; goalName?: string; amount?: number; amount2?: number };
}

/**
 * Everything the recap says, calculated here. The text (template or AI) only
 * describes these numbers and never calculates its own.
 * Uses data up to and including `month`, so a past month's recap is what it
 * would have said at the time.
 */
export function buildRecap(
  accounts: Account[],
  allSnapshots: Snapshot[],
  goals: Goal[],
  month: string,
  thresholds: Thresholds = DEFAULT_THRESHOLDS,
): Recap {
  const snapshots = allSnapshots.filter((s) => s.month <= month);
  const series = netWorthSeries(accounts, snapshots);
  const cur = series.find((p) => p.month === month);
  const prev = [...series].reverse().find((p) => p.month < month) ?? null;
  const byId = new Map(accounts.map((a) => [a.id!, a]));

  const now = new Map(snapshots.filter((s) => s.month === month).map((s) => [s.accountId, s]));
  const before = new Map(prev ? snapshots.filter((s) => s.month === prev.month).map((s) => [s.accountId, s]) : []);

  const movers: Mover[] = [];
  const unusual: UnusualMove[] = [];
  for (const [id, s] of now) {
    const a = byId.get(id);
    const p = before.get(id);
    if (!a || !p) continue;
    const change = s.balance - p.balance;
    if (change === 0) continue;
    const m: Mover = {
      accountId: id,
      name: a.name,
      liability: a.kind === "liability",
      from: p.balance,
      to: s.balance,
      change,
      pct: p.balance === 0 ? null : change / Math.abs(p.balance),
    };
    movers.push(m);
    // unusual = past BOTH thresholds (a move from zero has no percentage, so the dollar amount decides)
    if (Math.abs(change) > thresholds.amount && (m.pct === null || Math.abs(m.pct) * 100 > thresholds.pct)) {
      unusual.push({ ...m, snapshotId: s.id!, note: s.note });
    }
  }
  movers.sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
  unusual.sort((a, b) => Math.abs(b.change) - Math.abs(a.change));

  const notEntered = [...before.keys()].filter((id) => !now.has(id)).map((id) => byId.get(id)?.name).filter((n): n is string => !!n);

  const align = alignmentSummary(accounts, goals, snapshots);
  const netWorth = cur?.netWorth ?? 0;
  const change = prev && cur ? { amount: netWorth - prev.netWorth, pct: prev.netWorth === 0 ? null : (netWorth - prev.netWorth) / Math.abs(prev.netWorth) } : null;

  return {
    month,
    prevMonth: prev?.month ?? null,
    netWorth,
    prevNetWorth: prev?.netWorth ?? null,
    change,
    movers,
    biggest: movers[0] ?? null,
    notEntered,
    goals: align.statuses.map((s) => ({ goal: s.goal, status: goalStatus(s.goal, snapshots) })),
    funding: align.funding,
    unassigned: align.unassigned,
    overAssigned: align.overAssigned,
    unusual,
    suggestion: pickSuggestion(align, prev === null),
  };
}

/** Exactly one suggestion, chosen by rule, in order of how much it matters. */
function pickSuggestion(align: ReturnType<typeof alignmentSummary>, first: boolean): Recap["suggestion"] {
  const { statuses, funding } = align;
  if (statuses.length === 0) return { kind: first ? "first" : "no_goals" };
  if (align.overAssigned > 0) return { kind: "over_assigned" };
  if (funding.state === "short" && funding.goalsCounted >= 2) return { kind: "short", amount: funding.needed, amount2: funding.gap ?? 0 };
  const behind = statuses.find((s) => s.status.state === "behind" && s.status.needed !== null && s.status.pace !== null);
  if (behind) return { kind: "behind", goalName: behind.goal.name, amount: behind.status.needed!, amount2: behind.status.needed! - behind.status.pace! };
  const overdue = statuses.find((s) => s.status.state === "overdue");
  if (overdue) return { kind: "overdue", goalName: overdue.goal.name };
  if (align.unassigned > 0 && statuses.some((s) => s.status.state !== "reached")) return { kind: "unassigned", amount: align.unassigned };
  // Only say everything is fine when every goal's pace is actually known and good.
  if (statuses.some((s) => s.status.state === "unknown" || s.status.state === "no-data")) return { kind: "need_history" };
  return { kind: "healthy" };
}
