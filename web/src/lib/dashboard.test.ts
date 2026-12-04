import { describe, expect, it } from "vitest";
import { accountHistory, breakdownForMonth, changeVsPrevious, netWorthSeries } from "./dashboard";
import { goalSeries, goalStatus } from "./goals";
import { addMonths, monthLabel, monthsBetween, shortMonthLabel } from "./months";
import type { Account, Snapshot } from "./db";

const acc = (id: number, kind: "asset" | "liability", cls: "cash" | "invested" | "other" = "cash"): Account => ({
  id, categoryId: "bank", institutionId: null, institutionName: null, accountTypeId: "x", accountTypeName: "x",
  name: `a${id}`, kind, class: cls, currency: "SGD", createdAt: 0,
});
const snap = (month: string, accountId: number, balance: number): Snapshot => ({ month, accountId, balance });

const accounts = [acc(1, "asset", "cash"), acc(2, "asset", "invested"), acc(3, "liability")];
const snaps = [
  snap("2026-09", 1, 1000), snap("2026-09", 3, -200),
  snap("2026-11", 1, 1500), snap("2026-11", 2, 3000), snap("2026-11", 3, -100),
];

describe("months", () => {
  it("names months the same way everywhere", () => {
    expect(monthLabel("2026-09")).toBe("Sep 2026");
    expect(shortMonthLabel("2026-09")).toBe("Sep 26");
  });
  it("measures gaps and adds months across years", () => {
    expect(monthsBetween("2026-09", "2026-11")).toBe(2);
    expect(monthsBetween("2026-11", "2027-02")).toBe(3);
    expect(addMonths("2026-11", 3)).toBe("2027-02");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });
});

describe("netWorthSeries", () => {
  it("sums only the months checked in, assets minus what is owed", () => {
    const s = netWorthSeries(accounts, snaps);
    expect(s.map((p) => [p.month, p.netWorth, p.assets, p.liabilities])).toEqual([
      ["2026-09", 800, 1000, 200],
      ["2026-11", 4400, 4500, 100],
    ]);
  });
  it("ignores snapshots of removed accounts", () => {
    expect(netWorthSeries([acc(1, "asset")], [snap("2026-09", 99, 500)])).toEqual([]);
  });
});

describe("changeVsPrevious", () => {
  it("compares with the previous entered month, not the previous calendar month", () => {
    const c = changeVsPrevious(netWorthSeries(accounts, snaps))!;
    expect(c.from).toBe("2026-09");
    expect(c.amount).toBe(3600);
    expect(c.pct).toBeCloseTo(4.5);
  });
  it("is null with one month, and pct is null when the earlier value is 0", () => {
    expect(changeVsPrevious(netWorthSeries(accounts, [snap("2026-09", 1, 5)]))).toBeNull();
    const c = changeVsPrevious(netWorthSeries(accounts, [snap("2026-09", 1, 0), snap("2026-10", 1, 50)]))!;
    expect(c.pct).toBeNull();
  });
});

describe("breakdownForMonth", () => {
  it("splits assets by class and keeps liabilities separate", () => {
    expect(breakdownForMonth(accounts, snaps, "2026-11")).toEqual({ cash: 1500, invested: 3000, other: 0, assets: 4500, liabilities: 100 });
  });
});

describe("accountHistory", () => {
  it("lists balances with the change from the previous entry", () => {
    expect(accountHistory(1, snaps)).toEqual([
      { month: "2026-09", balance: 1000, change: null },
      { month: "2026-11", balance: 1500, change: 500 },
    ]);
  });
});

describe("goalSeries", () => {
  it("carries each chosen account's latest balance to each month", () => {
    // account 1 entered Sep and Nov, account 2 only Nov: Sep total excludes it
    expect(goalSeries([{ accountId: 1, percent: 100 }, { accountId: 2, percent: 100 }], snaps)).toEqual([
      { month: "2026-09", total: 1000 },
      { month: "2026-11", total: 4500 },
    ]);
  });
});

describe("goalStatus", () => {
  const sn = (rows: [string, number][]) => rows.map(([m, b]) => snap(m, 1, b));
  const goal = (target: number, month: string) => ({ target, month, allocations: [{ accountId: 1, percent: 100 }] });

  it("has no data without entries", () => {
    expect(goalStatus(goal(1000, "2027-01"), []).state).toBe("no-data");
  });
  it("is reached when the balance meets the target", () => {
    const s = goalStatus(goal(1000, "2027-01"), sn([["2026-10", 1200]]));
    expect(s.state).toBe("reached");
    expect(s.pct).toBe(1);
  });
  it("needs history to judge the pace, but still gives the amount needed", () => {
    const s = goalStatus(goal(1200, "2027-01"), sn([["2026-10", 600]]));
    expect(s.state).toBe("unknown");
    expect(s.monthsLeft).toBe(3);
    expect(s.needed).toBe(200);
  });
  it("is on track when the pace covers what is needed", () => {
    // 100/month pace, 600 left over 6 months = 100 needed
    const s = goalStatus(goal(1000, "2027-04"), sn([["2026-09", 300], ["2026-10", 400]]));
    expect(s.pace).toBe(100);
    expect(s.needed).toBe(100);
    expect(s.state).toBe("on_track");
    expect(s.projectedMonth).toBe("2027-04");
  });
  it("is ahead when the pace is well above what is needed", () => {
    const s = goalStatus(goal(1000, "2027-04"), sn([["2026-09", 300], ["2026-10", 700]]));
    expect(s.state).toBe("ahead");
  });
  it("is behind when the pace is below what is needed, and says when it would be reached", () => {
    const s = goalStatus(goal(1000, "2027-04"), sn([["2026-09", 300], ["2026-10", 350]]));
    expect(s.state).toBe("behind");
    expect(s.projectedMonth).toBe("2027-11"); // 650 left at 50/month = 13 months after Oct 2026
  });
  it("has no projected date when savings are flat or falling", () => {
    const s = goalStatus(goal(1000, "2027-04"), sn([["2026-09", 500], ["2026-10", 400]]));
    expect(s.state).toBe("behind");
    expect(s.projectedMonth).toBeNull();
  });
  it("is overdue when the date has passed", () => {
    const s = goalStatus(goal(1000, "2026-10"), sn([["2026-10", 400]]));
    expect(s.state).toBe("overdue");
  });
  it("measures pace across a gap in check-ins using real months", () => {
    const s = goalStatus(goal(1000, "2027-05"), sn([["2026-08", 200], ["2026-10", 400]]));
    expect(s.pace).toBe(100);
  });
});
