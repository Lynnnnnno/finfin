import { describe, expect, it } from "vitest";
import { alignmentRows, alignmentSummary, combinedFunding, latestBalances, remainingShare, setShare, splitEvenly, usedPercent } from "./alignment";
import { goalStatus, toAllocations, type Goal } from "./goals";
import type { Account, Snapshot } from "./db";

const acc = (id: number, kind: "asset" | "liability" = "asset"): Account => ({
  id, categoryId: "bank", institutionId: null, institutionName: null, accountTypeId: "x", accountTypeName: "x",
  name: `a${id}`, kind, class: "cash", currency: "SGD", createdAt: 0,
});
const snap = (month: string, accountId: number, balance: number): Snapshot => ({ month, accountId, balance });
const goal = (id: number, allocations: [number, number][], target = 1000, month = "2027-06"): Goal => ({
  id, name: `g${id}`, target, month, allocations: allocations.map(([accountId, percent]) => ({ accountId, percent })), createdAt: 0,
});

describe("shares of an account", () => {
  const goals = [goal(1, [[1, 60]]), goal(2, [[1, 30], [2, 100]])];
  it("adds up what other goals use, and what is left", () => {
    expect(usedPercent(goals, 1)).toBe(90);
    expect(usedPercent(goals, 1, 1)).toBe(30);
    expect(remainingShare(goals, 1)).toBe(10);
    expect(remainingShare(goals, 2)).toBe(0);
    expect(remainingShare([goal(1, [[1, 80]]), goal(2, [[1, 80]])], 1)).toBe(0);
  });
  it("setShare adds, replaces, clamps and removes", () => {
    const a = toAllocations([1]);
    expect(setShare(a, 2, 40)).toEqual([{ accountId: 1, percent: 100 }, { accountId: 2, percent: 40 }]);
    expect(setShare(a, 1, 25)).toEqual([{ accountId: 1, percent: 25 }]);
    expect(setShare(a, 1, 250)).toEqual([{ accountId: 1, percent: 100 }]);
    expect(setShare(a, 1, 0)).toEqual([]);
  });
});

describe("goal progress uses the share of each account", () => {
  const snaps = [snap("2026-10", 1, 1000), snap("2026-11", 1, 1200)];
  it("counts only the goal's share of the balance", () => {
    const s = goalStatus(goal(1, [[1, 50]], 1000), snaps);
    expect(s.current).toBe(600);
    const full = goalStatus(goal(2, [[1, 100]], 1000), snaps);
    expect(full.current).toBe(1200);
  });
  it("two goals splitting an account no longer double count it", () => {
    const a = goalStatus(goal(1, [[1, 60]], 5000), snaps).current;
    const b = goalStatus(goal(2, [[1, 40]], 5000), snaps).current;
    expect(a + b).toBe(1200);
  });
});

describe("migration of old goals", () => {
  it("turns ticked accounts into 100% shares", () => {
    expect(toAllocations([3, 5])).toEqual([{ accountId: 3, percent: 100 }, { accountId: 5, percent: 100 }]);
  });
});

describe("alignmentRows", () => {
  const accounts = [acc(1), acc(2), acc(3), acc(4, "liability")];
  const snaps = [snap("2026-11", 1, 1000), snap("2026-11", 2, 500), snap("2026-11", 3, 800), snap("2026-11", 4, -200)];
  const goals = [goal(1, [[1, 60], [2, 100]]), goal(2, [[1, 40], [3, 70]]), goal(3, [[2, 50]])];
  const rows = alignmentRows(accounts, goals, snaps);
  const row = (id: number) => rows.find((r) => r.account.id === id)!;

  it("lists asset accounts only", () => {
    expect(rows.map((r) => r.account.id)).toEqual([1, 2, 3]);
  });
  it("marks full, over, partial and unassigned accounts", () => {
    expect(row(1).state).toBe("full");
    expect(row(2).state).toBe("over");
    expect(row(2).overBy).toBe(50);
    expect(row(3).state).toBe("partial");
    expect(row(3).freeAmount).toBeCloseTo(240); // 30% of 800
    expect(alignmentRows([acc(9)], [], []).at(0)!.state).toBe("unassigned");
  });
  it("uses each account's latest balance", () => {
    expect(latestBalances([snap("2026-09", 1, 1), snap("2026-11", 1, 9), snap("2026-10", 1, 5)]).get(1)).toBe(9);
  });
});

describe("splitEvenly", () => {
  it("splits between the goals using an account, always totalling 100", () => {
    const goals = [goal(1, [[1, 100]]), goal(2, [[1, 80]]), goal(3, [[1, 50]])];
    const out = splitEvenly(goals, 1);
    const shares = [1, 2, 3].map((id) => out.get(id)!.find((a) => a.accountId === 1)!.percent);
    expect(shares).toEqual([34, 33, 33]);
    expect(shares.reduce((s, p) => s + p, 0)).toBe(100);
  });
  it("does nothing when no goal uses the account", () => {
    expect(splitEvenly([goal(1, [[2, 100]])], 1).size).toBe(0);
  });
});

describe("combinedFunding", () => {
  const status = (needed: number | null, pace: number | null) => ({ needed, pace }) as never;
  it("is covered when pace meets total need", () => {
    const f = combinedFunding([status(300, 400), status(200, 100), status(null, null)]);
    expect(f).toMatchObject({ state: "covered", needed: 500, pace: 500, goalsCounted: 2 });
  });
  it("is short, with the gap, when pace is below need", () => {
    const f = combinedFunding([status(1000, 600), status(950, 480)]);
    expect(f).toMatchObject({ state: "short", needed: 1950, pace: 1080, gap: 870 });
  });
  it("is unknown when any open goal has no pace yet, and none when all are done", () => {
    expect(combinedFunding([status(300, 400), status(200, null)]).state).toBe("unknown");
    expect(combinedFunding([status(null, null)]).state).toBe("none");
    expect(combinedFunding([]).state).toBe("none");
  });
});

describe("alignmentSummary", () => {
  it("totals free money, over-assigned accounts and healthy goals", () => {
    const accounts = [acc(1), acc(2)];
    const snaps = [snap("2026-10", 1, 1000), snap("2026-11", 1, 1000), snap("2026-10", 2, 500), snap("2026-11", 2, 500)];
    const goals = [goal(1, [[1, 100]], 800), goal(2, [[2, 60]], 5000)];
    const s = alignmentSummary(accounts, goals, snaps);
    expect(s.unassigned).toBe(200); // 40% of account 2
    expect(s.overAssigned).toBe(0);
    expect(s.healthy).toBe(1); // goal 1 is reached
  });
});
