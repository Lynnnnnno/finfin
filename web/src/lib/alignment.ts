import type { Account, Snapshot } from "./db";
import { goalStatus, type Allocation, type Goal, type GoalStatus } from "./goals";

/** Total share of an account already given to goals (optionally leaving one goal out). */
export function usedPercent(goals: Goal[], accountId: number, excludeGoalId?: number): number {
  let used = 0;
  for (const g of goals) {
    if (g.id === excludeGoalId) continue;
    used += g.allocations.find((a) => a.accountId === accountId)?.percent ?? 0;
  }
  return used;
}

/** What is left of an account for a goal that wants to use it (never below 0). */
export function remainingShare(goals: Goal[], accountId: number, excludeGoalId?: number): number {
  return Math.max(0, 100 - usedPercent(goals, accountId, excludeGoalId));
}

/** New allocation list for a goal with one account's share set. 0 removes the account from the goal. */
export function setShare(allocations: Allocation[], accountId: number, percent: number): Allocation[] {
  const rest = allocations.filter((a) => a.accountId !== accountId);
  const p = Math.max(0, Math.min(100, Math.round(percent)));
  return p > 0 ? [...rest, { accountId, percent: p }] : rest;
}

/** Latest entered balance of each account. */
export function latestBalances(snapshots: Snapshot[]): Map<number, number> {
  const latest = new Map<number, Snapshot>();
  for (const s of snapshots) {
    const cur = latest.get(s.accountId);
    if (!cur || s.month > cur.month) latest.set(s.accountId, s);
  }
  return new Map([...latest].map(([id, s]) => [id, s.balance]));
}

export type RowState = "unassigned" | "partial" | "full" | "over";

export interface AlignRow {
  account: Account;
  balance: number;
  shares: Map<number, number>; // goal id -> percent
  total: number; // percent assigned across goals
  state: RowState;
  freeAmount: number; // money in this account not assigned to any goal
  overBy: number; // percent above 100
}

/** One row per asset account: how its balance is split across goals. */
export function alignmentRows(accounts: Account[], goals: Goal[], snapshots: Snapshot[]): AlignRow[] {
  const balances = latestBalances(snapshots);
  return accounts
    .filter((a) => a.kind === "asset")
    .map((account) => {
      const balance = Math.max(0, balances.get(account.id!) ?? 0);
      const shares = new Map<number, number>();
      for (const g of goals) {
        const p = g.allocations.find((a) => a.accountId === account.id)?.percent ?? 0;
        if (p > 0) shares.set(g.id!, p);
      }
      const total = [...shares.values()].reduce((s, p) => s + p, 0);
      const state: RowState = total === 0 ? "unassigned" : total < 100 ? "partial" : total === 100 ? "full" : "over";
      return {
        account,
        balance,
        shares,
        total,
        state,
        freeAmount: (balance * Math.max(0, 100 - total)) / 100,
        overBy: Math.max(0, total - 100),
      };
    });
}

/** Evenly split an account between the goals that currently use it. Shares always total exactly 100. */
export function splitEvenly(goals: Goal[], accountId: number): Map<number, Allocation[]> {
  const users = goals.filter((g) => g.allocations.some((a) => a.accountId === accountId && a.percent > 0));
  const out = new Map<number, Allocation[]>();
  if (users.length === 0) return out;
  const base = Math.floor(100 / users.length);
  let extra = 100 - base * users.length;
  for (const g of users) {
    const p = base + (extra-- > 0 ? 1 : 0);
    out.set(g.id!, setShare(g.allocations, accountId, p));
  }
  return out;
}

export type FundingState = "none" | "unknown" | "covered" | "short";

export interface CombinedFunding {
  state: FundingState;
  needed: number; // per month, all goals still to be funded
  pace: number | null; // per month, null if any of those goals has no pace yet
  gap: number | null; // needed - pace, when short
  goalsCounted: number;
}

/**
 * Can the goals all be funded together? Adds up what each unfinished goal needs
 * per month and the pace the money is currently being added at.
 */
export function combinedFunding(statuses: GoalStatus[]): CombinedFunding {
  const open = statuses.filter((s) => s.needed !== null);
  if (open.length === 0) return { state: "none", needed: 0, pace: null, gap: null, goalsCounted: 0 };
  const needed = open.reduce((sum, s) => sum + (s.needed ?? 0), 0);
  if (open.some((s) => s.pace === null)) return { state: "unknown", needed, pace: null, gap: null, goalsCounted: open.length };
  const pace = open.reduce((sum, s) => sum + (s.pace ?? 0), 0);
  return pace >= needed
    ? { state: "covered", needed, pace, gap: null, goalsCounted: open.length }
    : { state: "short", needed, pace, gap: needed - pace, goalsCounted: open.length };
}

export interface AlignmentSummary {
  statuses: { goal: Goal; status: GoalStatus }[];
  rows: AlignRow[];
  funding: CombinedFunding;
  unassigned: number; // money not assigned to any goal
  overAssigned: number; // accounts whose shares add to more than 100%
  healthy: number; // goals that are ahead, on track or reached
}

export function alignmentSummary(accounts: Account[], goals: Goal[], snapshots: Snapshot[]): AlignmentSummary {
  const statuses = goals.map((goal) => ({ goal, status: goalStatus(goal, snapshots) }));
  const rows = alignmentRows(accounts, goals, snapshots);
  return {
    statuses,
    rows,
    funding: combinedFunding(statuses.map((s) => s.status)),
    unassigned: rows.reduce((sum, r) => sum + r.freeAmount, 0),
    overAssigned: rows.filter((r) => r.state === "over").length,
    healthy: statuses.filter((s) => ["ahead", "on_track", "reached"].includes(s.status.state)).length,
  };
}
