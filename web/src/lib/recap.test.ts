import { describe, expect, it } from "vitest";
import { buildRecap } from "./recap";
import { ADVICE_FOOTER, figuresIn, templateRecap, unmatchedFigures, unusualQuestion } from "./recapText";
import { readThresholds } from "./settings";
import type { Account, Snapshot } from "./db";
import type { Goal } from "./goals";

const acc = (id: number, name: string, kind: "asset" | "liability" = "asset"): Account => ({
  id, categoryId: "bank", institutionId: null, institutionName: null, accountTypeId: "x", accountTypeName: "x",
  name, kind, class: "cash", currency: "SGD", createdAt: 0,
});
let sid = 0;
const snap = (month: string, accountId: number, balance: number, note?: string): Snapshot => ({ id: ++sid, month, accountId, balance, note });
const goal = (id: number, name: string, target: number, month: string, allocations: [number, number][]): Goal => ({
  id, name, target, month, allocations: allocations.map(([accountId, percent]) => ({ accountId, percent })), createdAt: 0,
});

const accounts = [acc(1, "DBS Savings"), acc(2, "MariBank Savings"), acc(3, "OCBC credit card", "liability")];
const snaps = [
  snap("2026-10", 1, 5000), snap("2026-10", 2, 3000), snap("2026-10", 3, -300),
  snap("2026-11", 1, 5600), snap("2026-11", 2, 3100), snap("2026-11", 3, -100),
];
const goals = [goal(1, "Emergency fund", 15000, "2027-06", [[1, 100], [2, 100]])];

describe("buildRecap", () => {
  const r = buildRecap(accounts, snaps, goals, "2026-11");

  it("calculates net worth and the change from the previous entered month", () => {
    expect(r.netWorth).toBe(8600);
    expect(r.prevNetWorth).toBe(7700);
    expect(r.change!.amount).toBe(900);
    expect(r.change!.pct).toBeCloseTo(900 / 7700);
    expect(r.prevMonth).toBe("2026-10");
  });
  it("finds the biggest mover and orders movers by size", () => {
    expect(r.biggest!.name).toBe("DBS Savings");
    expect(r.biggest!.change).toBe(600);
    expect(r.movers.map((m) => m.name)).toEqual(["DBS Savings", "OCBC credit card", "MariBank Savings"]);
  });
  it("treats less owed as up", () => {
    const card = r.movers.find((m) => m.liability)!;
    expect(card.change).toBe(200);
  });
  it("is a first check-in when there is nothing earlier, and ignores later months", () => {
    const first = buildRecap(accounts, snaps, goals, "2026-10");
    expect(first.change).toBeNull();
    expect(first.prevMonth).toBeNull();
    expect(first.suggestion.kind).toBe("need_history");
    expect(first.netWorth).toBe(7700);
  });
  it("skips months in between: compares with the last entered month", () => {
    const gap = buildRecap(accounts, [...snaps, snap("2027-01", 1, 6000)], goals, "2027-01");
    expect(gap.prevMonth).toBe("2026-11");
  });
  it("lists accounts that were entered last time but not this month", () => {
    const partial = buildRecap(accounts, snaps.filter((s) => !(s.month === "2026-11" && s.accountId === 2)), goals, "2026-11");
    expect(partial.notEntered).toEqual(["MariBank Savings"]);
  });
});

describe("unusual moves need both thresholds", () => {
  const a = [acc(1, "Big"), acc(2, "Small")];
  const s = [
    snap("2026-10", 1, 100000), snap("2026-10", 2, 200),
    snap("2026-11", 1, 108000), snap("2026-11", 2, 230), // Big: +$8,000 but 8%; Small: +15% but only $30
  ];
  it("ignores a big dollar move that is a small percentage, and a big percentage that is small dollars", () => {
    expect(buildRecap(a, s, [], "2026-11").unusual).toEqual([]);
  });
  it("flags a move past both, and carries the note", () => {
    const s2 = [snap("2026-10", 1, 5000), snap("2026-11", 1, 6000, "Bonus")];
    const r = buildRecap([acc(1, "DBS")], s2, [], "2026-11");
    expect(r.unusual).toHaveLength(1);
    expect(r.unusual[0].note).toBe("Bonus");
    expect(r.unusual[0].snapshotId).toBe(s2[1].id);
  });
  it("uses the thresholds given, and exactly-at-threshold does not count", () => {
    const s2 = [snap("2026-10", 1, 5000), snap("2026-11", 1, 5500)]; // +$500 = 10%
    expect(buildRecap([acc(1, "DBS")], s2, [], "2026-11").unusual).toEqual([]);
    expect(buildRecap([acc(1, "DBS")], s2, [], "2026-11", { pct: 5, amount: 400 }).unusual).toHaveLength(1);
  });
  it("lets the dollar amount decide when the account started from zero", () => {
    const s2 = [snap("2026-10", 1, 0), snap("2026-11", 1, 800)];
    expect(buildRecap([acc(1, "DBS")], s2, [], "2026-11").unusual).toHaveLength(1);
  });
  it("flags a card balance jump too", () => {
    const s2 = [snap("2026-10", 3, -200), snap("2026-11", 3, -2200)];
    const u = buildRecap([acc(3, "Card", "liability")], s2, [], "2026-11").unusual;
    expect(u).toHaveLength(1);
    expect(unusualQuestion(u[0])).toContain("What you owe on Card rose by $2,000");
  });
});

describe("suggestion", () => {
  it("is exactly one, by rule", () => {
    const behind = buildRecap(accounts, snaps, [goal(1, "Emergency fund", 15000, "2027-06", [[1, 100]])], "2026-11");
    expect(behind.suggestion.kind).toBe("behind");
    expect(buildRecap(accounts, snaps, [], "2026-11").suggestion.kind).toBe("no_goals");
    // two goals that together need more than the pace: the combined message
    const two = [goal(1, "A", 15000, "2027-06", [[1, 100]]), goal(2, "B", 9000, "2027-06", [[2, 100]])];
    expect(buildRecap(accounts, snaps, two, "2026-11").suggestion.kind).toBe("short");
    const easy = buildRecap(accounts, snaps, [goal(1, "Tiny", 1000, "2027-06", [[1, 100], [2, 100]])], "2026-11");
    expect(["healthy", "unassigned"]).toContain(easy.suggestion.kind);
  });
  it("puts double-counted money before everything else", () => {
    const g = [goal(1, "A", 15000, "2027-06", [[1, 100]]), goal(2, "B", 9000, "2027-06", [[1, 100]])];
    expect(buildRecap(accounts, snaps, g, "2026-11").suggestion.kind).toBe("over_assigned");
  });
});

describe("template recap text", () => {
  const r = buildRecap(accounts, snaps, goals, "2026-11");
  const lines = templateRecap(r);
  const text = lines.join("\n");

  it("reads correctly", () => {
    expect(lines[0]).toBe("Your net worth in Nov 2026 is $8,600, up $900 (11.7%) since Oct 2026.");
    expect(text).toContain("Biggest mover: DBS Savings is up $600 (12.0%).");
  });
  it("ends advice with the guidance line", () => {
    expect(text).toContain(ADVICE_FOOTER);
  });
  it("passes its own number check", () => {
    expect(unmatchedFigures(text, r)).toEqual([]);
  });
  it("passes the number check in other situations too", () => {
    for (const month of ["2026-10", "2026-11"]) {
      const rr = buildRecap(accounts, snaps, [goal(1, "A", 15000, "2027-06", [[1, 100]]), goal(2, "B", 500, "2027-01", [[2, 50]])], month);
      expect(unmatchedFigures(templateRecap(rr).join("\n"), rr)).toEqual([]);
    }
  });
  it("catches a made-up figure", () => {
    expect(unmatchedFigures(text + " You also have $12,345.", r)).toEqual(["$12345"]);
    expect(unmatchedFigures("Net worth is up 99.9%.", r)).toEqual(["99.9%"]);
  });
  it("mentions accounts not entered this month", () => {
    const partial = buildRecap(accounts, snaps.filter((s) => !(s.month === "2026-11" && s.accountId === 2)), goals, "2026-11");
    expect(templateRecap(partial).join("\n")).toContain("MariBank Savings wasn't entered this month");
  });
});

describe("figuresIn", () => {
  it("reads dollars and percentages", () => {
    expect(figuresIn("up $1,100 (6.3%) and $2.50")).toEqual({ dollars: [1100, 2.5], percents: [6.3] });
  });
});

describe("readThresholds", () => {
  it("falls back to 10% and $500", () => {
    expect(readThresholds(undefined)).toEqual({ pct: 10, amount: 500 });
    expect(readThresholds({ pct: 5, amount: 300 })).toEqual({ pct: 5, amount: 300 });
    expect(readThresholds({ pct: -1, amount: "x" })).toEqual({ pct: 10, amount: 500 });
  });
});
