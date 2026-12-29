import { describe, expect, it } from "vitest";
import { categories } from "../catalogue";
import { compareCash, isStale, validateRates, type RatesFile } from "./cash";
import { riskFlags, metrics, type Benchmarks } from "./flags";
import { codeFromHash, decodeLink, encodeLink, isLocked, LinkError, MIN_ITERATIONS } from "./link";
import { bucketOf, emptyInput, monthlySaving, type Balance, type CheckupInput } from "./model";
import { netWorth } from "./networth";
import { emergencyTarget, plan, status, whatIf } from "./plan";

const bal = (id: string, bucket: Balance["bucket"], amount: number, extra: Partial<Balance> = {}): Balance => ({ id, label: id, bucket, amount, ...extra });

function sample(): CheckupInput {
  return {
    balances: [bal("dbs", "cash", 4200), bal("ocbc", "cash", 12000), bal("oa", "cpf", 18500), bal("tbill", "other", 5000), bal("card", "debt", 500, { highInterest: true })],
    profile: { age: 26, takeHome: 3500, spending: 2000, saving: null },
    goals: [{ id: "g1", kind: "emergency", name: "Emergency fund", target: 12000, date: "2027-06" }],
    holdings: [],
  };
}

describe("buckets", () => {
  it("every catalogue account type lands in one group, and CPF and debts get their own", () => {
    const seen = new Set<string>();
    for (const c of categories) for (const t of c.accountTypes) seen.add(bucketOf({ categoryId: c.id, kind: t.kind, class: t.class }));
    expect([...seen].sort()).toEqual(["cash", "cpf", "debt", "invested", "other"]);
    expect(bucketOf({ categoryId: "cpf", kind: "asset", class: "other" })).toBe("cpf");
    expect(bucketOf({ categoryId: "credit_card", kind: "liability", class: "other" })).toBe("debt");
  });
});

describe("net worth", () => {
  it("adds the groups and subtracts debt", () => {
    const nw = netWorth(sample().balances);
    expect(nw.byBucket).toEqual({ cash: 16200, cpf: 18500, invested: 0, other: 5000, debt: 500 });
    expect(nw.assets).toBe(39700);
    expect(nw.total).toBe(39200);
  });
  it("is zero with nothing entered", () => expect(netWorth([]).total).toBe(0));
});

describe("monthly saving", () => {
  it("prefers what was typed, else take-home minus spending, else unknown", () => {
    expect(monthlySaving({ age: null, takeHome: 3000, spending: 2000, saving: 500 })).toBe(500);
    expect(monthlySaving({ age: null, takeHome: 3000, spending: 2000, saving: null })).toBe(1000);
    expect(monthlySaving({ age: null, takeHome: 3000, spending: null, saving: null })).toBeNull();
  });
});

describe("goal status", () => {
  const today = "2026-12";
  it("works out the monthly amount and the month it is reached", () => {
    const s = status({ target: 12000, progress: 6000, date: "2027-12", saved: 550, today });
    expect(s.monthsLeft).toBe(12);
    expect(s.needed).toBe(500);
    expect(s.state).toBe("on_track");
    expect(s.reachedMonth).toBe("2027-11"); // ceil(6000 / 550) = 11 months
    expect(s.gapPerMonth).toBe(0);
  });
  it("ahead at 1.2x needed or more, behind below needed", () => {
    expect(status({ target: 12000, progress: 6000, date: "2027-12", saved: 599, today }).state).toBe("on_track");
    expect(status({ target: 12000, progress: 6000, date: "2027-12", saved: 600, today }).state).toBe("ahead"); // exactly 1.2x counts as ahead
    const behind = status({ target: 12000, progress: 6000, date: "2027-12", saved: 300, today });
    expect(behind.state).toBe("behind");
    expect(behind.gapPerMonth).toBe(200);
    expect(behind.reachedMonth).toBe("2028-08"); // 20 months at 300
  });
  it("reports reached, overdue and unknown", () => {
    expect(status({ target: 1000, progress: 1000, date: "2027-01", saved: 0, today }).state).toBe("reached");
    expect(status({ target: 5000, progress: 1000, date: "2026-12", saved: 100, today }).state).toBe("overdue");
    const unknown = status({ target: 5000, progress: 1000, date: "2027-12", saved: null, today });
    expect(unknown.state).toBe("unknown");
    expect(unknown.needed).toBeCloseTo(4000 / 12);
  });
  it("never reaches the goal when nothing is saved", () => {
    const s = status({ target: 5000, progress: 1000, date: "2027-12", saved: 0, today });
    expect(s.state).toBe("behind");
    expect(s.reachedMonth).toBeNull();
  });
});

describe("plan", () => {
  it("counts all cash toward an emergency fund by default", () => {
    const r = plan(sample(), "2026-12");
    expect(r.goals[0].status.progress).toBe(16200);
    expect(r.goals[0].status.state).toBe("reached");
  });
  it("uses only the accounts chosen for a custom goal, and ignores ones that were removed", () => {
    const input = sample();
    input.goals = [{ id: "g2", kind: "custom", name: "Trip", target: 5000, date: "2027-12", accountIds: ["dbs", "gone"] }];
    expect(plan(input, "2026-12").goals[0].status.progress).toBe(4200);
  });
  it("flags goals that together need more than is saved", () => {
    const input = sample();
    input.goals = [
      { id: "a", kind: "custom", name: "A", target: 13200, date: "2027-12", accountIds: ["dbs"] }, // 9000 left / 12 = 750
      { id: "b", kind: "custom", name: "B", target: 10200, date: "2027-12", accountIds: ["dbs"] }, // 6000 left / 12 = 500
    ];
    const r = plan(input, "2026-12"); // saving = 1500
    expect(r.totalNeeded).toBe(1250);
    expect(r.overCommitted).toBe(false);
    input.profile.saving = 1000;
    expect(plan(input, "2026-12").overCommitted).toBe(true);
  });
  it("the sliders change the numbers without touching the input", () => {
    const input = sample();
    const goal = { id: "g", kind: "custom" as const, name: "Trip", target: 10200, date: "2027-12", accountIds: ["dbs"] };
    const before = whatIf(goal, input.balances, { ...input.profile, saving: 300 }, "2026-12", {});
    const after = whatIf(goal, input.balances, { ...input.profile, saving: 300 }, "2026-12", { extraSaving: 200 });
    expect(before.state).toBe("behind");
    expect(after.saved).toBe(500);
    expect(after.state).toBe("on_track");
    expect(whatIf(goal, input.balances, input.profile, "2026-12", { target: 4200 }).state).toBe("reached");
  });
  it("emergency target is months x spending", () => expect(emergencyTarget(2000, 6)).toBe(12000));
});

const rates: RatesFile = {
  updatedAt: "2026-12-24",
  baseline: { ratePct: 0.05, sourceUrl: "https://example.org/baseline" },
  offers: [
    { id: "tb6", provider: "MAS", product: "6-month T-bill", kind: "tbill", ratePct: 2.5, termMonths: 6, sourceUrl: "https://example.org/tb" },
    { id: "bonus", provider: "Bank X", product: "Bonus savings", kind: "savings", ratePct: 3.5, maxBalance: 20000, conditions: ["salary", "card_spend"], sourceUrl: "https://example.org/x" },
    { id: "low", provider: "Bank Y", product: "Basic", kind: "savings", ratePct: 0.01, sourceUrl: "https://example.org/y" },
  ],
};

describe("where cash should sit", () => {
  it("leaves the emergency fund alone and only offers what the user qualifies for", () => {
    const a = compareCash({ cash: 20000, emergencyTarget: 12000, rates, met: [] });
    expect(a.idle).toBe(8000);
    expect(a.options.map((o) => o.offer.id)).toEqual(["tb6"]); // bonus needs conditions, low pays less than baseline
    expect(a.options[0].extraPerYear).toBeCloseTo((8000 * (2.5 - 0.05)) / 100); // $196
    expect(a.excluded).toBe(1); // the bonus offer is hidden for its conditions; "low" is dropped for paying less than the baseline
  });
  it("ranks a bonus rate first once its conditions are met, capped at its maximum balance", () => {
    const a = compareCash({ cash: 50000, emergencyTarget: 10000, rates, met: ["salary", "card_spend"] });
    expect(a.idle).toBe(40000);
    expect(a.options[0].offer.id).toBe("tb6"); // 40000 x 2.45% = 980
    expect(a.options[1].offer.id).toBe("bonus"); // only 20000 x 3.45% = 690
    expect(a.options[1].moved).toBe(20000);
    expect(a.options[1].extraPerYear).toBeCloseTo(690);
  });
  it("uses the user's own current rate when given", () => {
    const a = compareCash({ cash: 10000, emergencyTarget: null, rates, met: [], currentRatePct: 2.4 });
    expect(a.options[0].extraPerYear).toBeCloseTo(10);
  });
  it("offers nothing with no idle cash", () => {
    expect(compareCash({ cash: 5000, emergencyTarget: 12000, rates, met: [] }).options).toEqual([]);
  });
  it("knows when the data is stale", () => {
    expect(isStale(rates, new Date("2026-12-29"))).toBe(false);
    expect(isStale(rates, new Date("2027-01-05"))).toBe(true);
  });
  it("rejects a bad rates file", () => {
    expect(() => validateRates(rates)).not.toThrow();
    expect(() => validateRates({ ...rates, offers: [{ ...rates.offers[0], ratePct: 80 }] })).toThrow(/outside/);
    expect(() => validateRates({ ...rates, offers: [{ ...rates.offers[0], sourceUrl: "http://x" }] })).toThrow(/https/);
    expect(() => validateRates({ ...rates, updatedAt: "yesterday" })).toThrow();
  });
});

describe("benchmarks and flags", () => {
  const b: Benchmarks = { emergencyFundMonths: { min: 3, target: 6 }, savingsRatePct: { target: 20 }, cashShareMax: 0.5, holdingShareMax: 0.4 };
  it("measures cash cover, savings rate and idle cash", () => {
    const m = metrics(sample());
    expect(m.emergencyMonths).toBeCloseTo(8.1);
    expect(m.savingsRatePct).toBeCloseTo((1500 / 3500) * 100);
    expect(m.idleCashShare).toBeCloseTo((16200 - 12000) / (39700 - 18500)); // cash above 6 months of spending, over non-CPF assets
  });
  it("flags card debt but not a healthy emergency fund", () => {
    const f = riskFlags(sample(), b);
    expect(f.map((x) => x.id)).toEqual(["high_interest_debt"]);
    expect(f[0].facts.owed).toBe(500);
  });
  it("flags a thin emergency fund, and overspending", () => {
    const input = sample();
    input.balances = [bal("dbs", "cash", 3000)];
    input.profile = { age: 24, takeHome: 2000, spending: 2500, saving: null };
    const ids = riskFlags(input, b).map((x) => x.id);
    expect(ids).toContain("emergency_thin");
    expect(ids).toContain("overspending");
  });
  it("counts only cash above the emergency target as too much, and flags a big holding", () => {
    const input = sample();
    input.balances = [bal("c", "cash", 30000), bal("i", "invested", 5000)];
    input.profile = { age: 25, takeHome: 4000, spending: 2000, saving: null }; // target 12000, so 18000 is idle: 18000 / 35000 = 51%
    input.holdings = [{ ticker: "A", value: 3000 }, { ticker: "B", value: 2000 }];
    const flags = riskFlags(input, b);
    expect(flags.map((x) => x.id).sort()).toEqual(["concentration", "too_much_cash"]);
    expect(flags.find((x) => x.id === "concentration")!.facts).toMatchObject({ ticker: "A", sharePct: 60 });
    input.profile.spending = 12000; // cover drops to 2.5 months: nothing is idle, so only thin cover shows
    const thin = riskFlags(input, b).map((x) => x.id);
    expect(thin).toContain("emergency_thin");
    expect(thin).not.toContain("too_much_cash");
    input.profile.spending = null; // without spending finfin can't tell idle cash from the emergency fund, so it stays quiet
    expect(riskFlags(input, b).map((x) => x.id)).not.toContain("too_much_cash");
  });
  it("says nothing it can't know", () => {
    const input = emptyInput();
    expect(riskFlags(input, b)).toEqual([]);
    expect(metrics(input)).toEqual({ emergencyMonths: null, savingsRatePct: null, idleCashShare: null, largestHolding: null });
  });
});

describe("bookmark link", () => {
  it("round-trips the numbers and puts nothing readable in the link", async () => {
    const input = sample();
    const code = await encodeLink(input);
    expect(code.startsWith("1.")).toBe(true);
    expect(code).not.toContain("4200");
    expect(code).toMatch(/^1\.[A-Za-z0-9_-]+$/);
    expect(await decodeLink(code)).toEqual(input);
  });
  it("locks with a passphrase, and a wrong one fails", async () => {
    const input = sample();
    const code = await encodeLink(input, "correct horse", MIN_ITERATIONS);
    expect(isLocked(code)).toBe(true);
    expect(await decodeLink(code, "correct horse")).toEqual(input);
    await expect(decodeLink(code, "wrong passphrase")).rejects.toThrow(/Wrong passphrase/);
    await expect(decodeLink(code)).rejects.toThrow(/locked/);
  });
  it("locking uses a fresh salt each time", async () => {
    const a = await encodeLink(sample(), "correct horse", MIN_ITERATIONS);
    const b = await encodeLink(sample(), "correct horse", MIN_ITERATIONS);
    expect(a).not.toBe(b);
  });
  it("refuses short passphrases", async () => {
    await expect(encodeLink(sample(), "short", MIN_ITERATIONS)).rejects.toThrow(LinkError);
  });
  it("refuses damaged, edited and foreign links", async () => {
    const code = await encodeLink(sample());
    await expect(decodeLink(code.slice(0, 10))).rejects.toThrow(LinkError);
    await expect(decodeLink("1.!!!")).rejects.toThrow(/damaged/);
    await expect(decodeLink("9.abc")).rejects.toThrow(/different version/);
    const locked = await encodeLink(sample(), "correct horse", MIN_ITERATIONS);
    const flipped = locked.slice(0, -4) + (locked.endsWith("AAAA") ? "BBBB" : "AAAA");
    await expect(decodeLink(flipped, "correct horse")).rejects.toThrow(LinkError);
  });
  it("refuses a link that unpacks to something huge", async () => {
    const zip = new CompressionStream("deflate-raw");
    const w = zip.writable.getWriter();
    w.write(new TextEncoder().encode("x".repeat(5_000_000))).then(() => w.close());
    const bytes = new Uint8Array(await new Response(zip.readable).arrayBuffer());
    let s = "";
    for (const x of bytes) s += String.fromCharCode(x);
    const code = "1." + btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    await expect(decodeLink(code)).rejects.toThrow(/too large/);
  });
  it("validates what it unpacks: bad numbers, unknown groups and duplicate ids are rejected", async () => {
    const bad = (mutate: (i: CheckupInput) => void) => {
      const i = sample();
      mutate(i);
      return encodeLink(i).then(decodeLink);
    };
    await expect(bad((i) => (i.balances[0].amount = -5))).rejects.toThrow(/valid numbers/);
    await expect(bad((i) => (i.balances[0].amount = 1e15))).rejects.toThrow(/valid numbers/);
    await expect(bad((i) => ((i.balances[0] as { bucket: string }).bucket = "bogus"))).rejects.toThrow(/valid numbers/);
    await expect(bad((i) => (i.balances[1].id = i.balances[0].id))).rejects.toThrow(/valid numbers/);
    await expect(bad((i) => (i.goals[0].date = "2027-13"))).rejects.toThrow(/valid numbers/);
  });
  it("drops unknown fields and goal accounts that no longer exist", async () => {
    const i = sample();
    i.goals = [{ id: "g", kind: "custom", name: "Trip", target: 100, date: "2027-01", accountIds: ["dbs", "nope"] }];
    (i.balances[0] as unknown as Record<string, unknown>).evil = "<script>";
    const out = await decodeLink(await encodeLink(i));
    expect(out.goals[0].accountIds).toEqual(["dbs"]);
    expect(out.balances[0]).not.toHaveProperty("evil");
  });
  it("finds the code in a pasted address", () => {
    expect(codeFromHash("https://finfin.app/#c=1.abc_-9")).toBe("1.abc_-9");
    expect(codeFromHash("#c=L1.xyz")).toBe("L1.xyz");
    expect(codeFromHash("#app")).toBeNull();
  });
});
