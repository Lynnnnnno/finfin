import { describe, expect, it } from "vitest";
import { buildAccount } from "./accounts";
import { prefillRows, toBalance, toEntered } from "./checkin";
import { parseAmount } from "./money";
import type { Account, Snapshot } from "./db";

describe("parseAmount", () => {
  it("accepts plain numbers", () => {
    expect(parseAmount("1200")).toBe(1200);
    expect(parseAmount("1,200.50")).toBe(1200.5);
    expect(parseAmount("$12,300")).toBe(12300);
    expect(parseAmount("S$500")).toBe(500);
    expect(parseAmount("0")).toBe(0);
  });
  it("rejects shorthand and junk", () => {
    expect(parseAmount("4.2k")).toBeNull();
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
    expect(parseAmount("1.234")).toBeNull();
  });
});

describe("liability sign", () => {
  it("stores amounts owed as negative and shows them positive", () => {
    expect(toBalance("liability", 500)).toBe(-500);
    expect(toBalance("liability", -500)).toBe(-500);
    expect(toBalance("asset", 500)).toBe(500);
    expect(toEntered("liability", -500)).toBe(500);
  });
});

describe("buildAccount", () => {
  it("names accounts from the fixed list", () => {
    expect(buildAccount({ categoryId: "bank", institutionId: "maribank", accountTypeId: "savings" }).name).toBe("MariBank Savings");
    expect(buildAccount({ categoryId: "brokerage", institutionId: "moomoo", accountTypeId: "brokerage-account" }).name).toBe("moomoo");
    expect(buildAccount({ categoryId: "credit_card", institutionId: "dbs", accountTypeId: "credit-card-balance" }).name).toBe("DBS credit card");
  });
  it("sets asset/liability and class from the account type", () => {
    const card = buildAccount({ categoryId: "credit_card", institutionId: "ocbc", accountTypeId: "credit-card-balance" });
    expect(card.kind).toBe("liability");
    const broker = buildAccount({ categoryId: "brokerage", institutionId: "moomoo", accountTypeId: "brokerage-account" });
    expect(broker.class).toBe("invested");
  });
  it("needs a name for Other", () => {
    expect(() => buildAccount({ categoryId: "bank", institutionId: "other-bank-or-wallet", accountTypeId: "savings" })).toThrow();
    const a = buildAccount({ categoryId: "bank", institutionId: "other-bank-or-wallet", accountTypeId: "savings", customName: "Aspire" });
    expect(a.name).toBe("Aspire Savings");
  });
  it("needs a name for categories with no institutions", () => {
    expect(() => buildAccount({ categoryId: "other_asset", institutionId: null, accountTypeId: "other-asset" })).toThrow();
    expect(buildAccount({ categoryId: "other_asset", institutionId: null, accountTypeId: "other-asset", customName: "Gold" }).name).toBe("Gold");
  });
  it("uses a nickname when given", () => {
    expect(buildAccount({ categoryId: "bank", institutionId: "dbs", accountTypeId: "savings", nickname: "Emergency fund" }).name).toBe("Emergency fund");
  });
});

describe("prefillRows", () => {
  const acc = (id: number, kind: "asset" | "liability" = "asset"): Account => ({
    id, categoryId: "bank", institutionId: null, institutionName: null, accountTypeId: "x", accountTypeName: "x",
    name: `a${id}`, kind, class: "cash", currency: "SGD", createdAt: 0,
  });
  const snap = (month: string, accountId: number, balance: number): Snapshot => ({ month, accountId, balance });
  const accounts = [acc(1), acc(2, "liability")];

  it("uses each account's most recent earlier amount", () => {
    const snaps = [snap("2026-09", 1, 100), snap("2026-10", 1, 200), snap("2026-08", 2, -50)];
    const rows = prefillRows(accounts, snaps, "2026-11");
    expect(rows.map((r) => [r.accountId, r.amount])).toEqual([[1, "200"], [2, "50"]]);
  });
  it("shows exactly the saved rows when the month already has entries", () => {
    const snaps = [snap("2026-10", 1, 200), snap("2026-11", 1, 300)];
    const rows = prefillRows(accounts, snaps, "2026-11");
    expect(rows.map((r) => [r.accountId, r.amount])).toEqual([[1, "300"]]);
  });
  it("ignores later months when filling in a past month", () => {
    const snaps = [snap("2026-10", 1, 200)];
    expect(prefillRows(accounts, snaps, "2026-09")).toEqual([]);
  });
  it("is empty with no history", () => {
    expect(prefillRows(accounts, [], "2026-11")).toEqual([]);
  });
});
