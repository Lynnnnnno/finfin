import { describe, expect, it } from "vitest";
import { buildAccount } from "./accounts";
import { initialAmounts, toBalance, toEntered } from "./checkin";
import { parseAmount, sanitizeAmount } from "./money";
import type { Account, Snapshot } from "./db";

describe("sanitizeAmount", () => {
  it("keeps digits and one decimal point", () => {
    expect(sanitizeAmount("1200")).toBe("1200");
    expect(sanitizeAmount("1200.5")).toBe("1200.5");
    expect(sanitizeAmount("1200.50")).toBe("1200.50");
    expect(sanitizeAmount("")).toBe("");
  });
  it("strips symbols, commas, letters and minus signs", () => {
    expect(sanitizeAmount("$1,200")).toBe("1200");
    expect(sanitizeAmount("S$1,234.56")).toBe("1234.56");
    expect(sanitizeAmount("-500")).toBe("500");
    expect(sanitizeAmount("4.2k")).toBe("4.2");
    expect(sanitizeAmount("abc")).toBe("");
    expect(sanitizeAmount("1 200")).toBe("1200");
  });
  it("limits to 2 decimal places and one decimal point", () => {
    expect(sanitizeAmount("12.345")).toBe("12.34");
    expect(sanitizeAmount("1.2.3")).toBe("1.23");
    expect(sanitizeAmount("..5")).toBe("0.5");
  });
  it("starts a leading decimal point with 0 and caps whole digits", () => {
    expect(sanitizeAmount(".5")).toBe("0.5");
    expect(sanitizeAmount("1234567890123456")).toBe("123456789012");
  });
});

describe("parseAmount", () => {
  it("accepts plain numbers with up to 2 decimals", () => {
    expect(parseAmount("1200")).toBe(1200);
    expect(parseAmount("1200.5")).toBe(1200.5);
    expect(parseAmount("1200.50")).toBe(1200.5);
    expect(parseAmount("0")).toBe(0);
    expect(parseAmount("5.")).toBe(5);
  });
  it("rejects everything else", () => {
    for (const bad of ["", "abc", "1.234", "4.2k", "1,200", "$500", "-5", "5.123"]) expect(parseAmount(bad)).toBeNull();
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

describe("initialAmounts", () => {
  const acc = (id: number, kind: "asset" | "liability" = "asset"): Account => ({
    id, categoryId: "bank", institutionId: null, institutionName: null, accountTypeId: "x", accountTypeName: "x",
    name: `a${id}`, kind, class: "cash", currency: "SGD", createdAt: 0,
  });
  const snap = (month: string, accountId: number, balance: number): Snapshot => ({ month, accountId, balance });
  const accounts = [acc(1), acc(2, "liability"), acc(3)];

  it("lists every account, starting from its most recent earlier amount", () => {
    const snaps = [snap("2026-09", 1, 100), snap("2026-10", 1, 200), snap("2026-08", 2, -50)];
    expect(initialAmounts(accounts, snaps, "2026-11")).toEqual({ 1: "200", 2: "50", 3: "" });
  });
  it("uses this month's saved amount when there is one", () => {
    const snaps = [snap("2026-10", 1, 200), snap("2026-11", 1, 300)];
    expect(initialAmounts(accounts, snaps, "2026-11")).toEqual({ 1: "300", 2: "", 3: "" });
  });
  it("ignores later months when filling in a past month", () => {
    expect(initialAmounts(accounts, [snap("2026-10", 1, 200)], "2026-09")).toEqual({ 1: "", 2: "", 3: "" });
  });
  it("is all empty with no history", () => {
    expect(initialAmounts(accounts, [], "2026-11")).toEqual({ 1: "", 2: "", 3: "" });
  });
});
