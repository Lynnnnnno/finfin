import { describe, expect, it } from "vitest";
import { buildAiRequest, validateAi } from "./aiRecap";
import { redact } from "./redact";
import { buildRecap } from "./recap";
import type { Account, Snapshot } from "./db";
import type { Goal } from "./goals";

const acc = (id: number, name: string, kind: "asset" | "liability" = "asset"): Account => ({
  id, categoryId: "bank", institutionId: null, institutionName: null, accountTypeId: "x", accountTypeName: "x",
  name, kind, class: "cash", currency: "SGD", createdAt: 0,
});
let sid = 0;
const snap = (month: string, accountId: number, balance: number, note?: string): Snapshot => ({ id: ++sid, month, accountId, balance, note });
const goal = (id: number, name: string, target: number, month: string, a: [number, number][]): Goal => ({
  id, name, target, month, allocations: a.map(([accountId, percent]) => ({ accountId, percent })), createdAt: 0,
});

const accounts = [acc(1, "DBS Savings"), acc(2, "MariBank Savings"), acc(3, "OCBC credit card", "liability")];
const snaps = [
  snap("2026-10", 1, 5000), snap("2026-10", 2, 3000), snap("2026-10", 3, -300),
  snap("2026-11", 1, 5600, "Salary bonus from Acme"), snap("2026-11", 2, 4200), snap("2026-11", 3, -100),
];
const goals = [goal(1, "Emergency fund", 15000, "2027-06", [[1, 100], [2, 100]])];
const recap = buildRecap(accounts, snaps, goals, "2026-11");

describe("buildAiRequest", () => {
  const req = buildAiRequest(recap);
  it("sends already-formatted figures, not raw numbers to calculate with", () => {
    expect(req.net_worth).toBe("$9,700");
    expect(req.change_amount).toBe("$2,000");
    expect(req.change_pct).toBe("26.0%");
    expect(req.movers[0]).toMatchObject({ name: "MariBank Savings", direction: "up", amount: "$1,200", pct: "40.0%" });
  });
  it("never sends the notes the user wrote", () => {
    expect(JSON.stringify(req)).not.toContain("Acme");
    expect(JSON.stringify(req)).not.toContain("bonus");
  });
  it("removes personal identifiers from names", () => {
    const r = buildAiRequest(buildRecap([acc(1, "Mum S1234567A 91234567")], [snap("2026-10", 1, 100), snap("2026-11", 1, 9000)], [], "2026-11"));
    expect(r.movers[0].name).not.toMatch(/S1234567A|91234567/);
  });
  it("includes the standard recap for the AI to reword, with only calculated figures", () => {
    expect(req.standard.headline).toBe("Your net worth in Nov 2026 is $9,700, up $2,000 (26.0%) since Oct 2026.");
    expect(req.standard.suggestion.length).toBeGreaterThan(10);
    expect(JSON.stringify(req.standard)).not.toContain("Acme"); // notes never reach it
  });
  it("caps lists so the request stays small", () => {
    expect(req.movers.length).toBeLessThanOrEqual(5);
  });
});

describe("redact", () => {
  it("removes emails, NRIC/FIN, phone numbers and long digit runs", () => {
    expect(redact("mail me a.b@x.com")).toBe("mail me [removed]");
    expect(redact("S1234567A")).toBe("[removed]");
    expect(redact("call +65 9123 4567")).toBe("call [removed]");
    expect(redact("acct 123-456-789-0")).toBe("acct [removed]");
    expect(redact("DBS Savings")).toBe("DBS Savings");
    expect(redact("Emergency fund 2027")).toBe("Emergency fund 2027");
  });
});

describe("validateAi", () => {
  const good = {
    headline: "Your net worth in Nov 2026 is $9,700, up $2,000 (26.0%) since Oct 2026.",
    goals: "Your emergency fund is moving along.",
    suggestion: "Keep checking in monthly.",
  };
  it("accepts text that only uses calculated figures", () => {
    expect(validateAi(good, recap)).toEqual({ ok: true, problems: [] });
  });
  it("rejects a figure finfin did not calculate", () => {
    const v = validateAi({ ...good, headline: "Net worth is $9,750." }, recap);
    expect(v.ok).toBe(false);
    expect(v.problems[0]).toContain("$9750");
  });
  it("rejects rounded shorthand, trading advice and empty text", () => {
    expect(validateAi({ ...good, headline: "Net worth is $9.7k." }, recap).ok).toBe(false);
    expect(validateAi({ ...good, suggestion: "Consider buying ETFs." }, recap).ok).toBe(false);
    expect(validateAi({ ...good, headline: "" }, recap).ok).toBe(false);
    expect(validateAi({ ...good, goals: "" }, recap).ok).toBe(false);
  });
});
