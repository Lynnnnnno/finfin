/**
 * Benchmarks and risk flags. Every threshold comes from the rules file (rules/benchmarks.json),
 * never from the code or the AI. Each flag carries the numbers behind it, so the AI summary can
 * only restate figures that were calculated here.
 */
import raw from "../../data/rules/benchmarks.json";
import { netWorth } from "./networth";
import { monthlySaving, type CheckupInput } from "./model";

export interface Benchmarks {
  emergencyFundMonths: { min: number; target: number };
  savingsRatePct: { target: number };
  cashShareMax: number;
  holdingShareMax: number;
}
export const benchmarks = raw as unknown as Benchmarks & { verified: boolean; last_checked: string };

export interface Metrics {
  emergencyMonths: number | null; // cash / monthly spending
  savingsRatePct: number | null; // saving / take-home
  idleCashShare: number | null; // cash above the emergency-fund target, as a share of non-CPF assets
  largestHolding: { ticker: string; share: number } | null; // share of listed holdings
}

export function metrics(input: CheckupInput): Metrics {
  const nw = netWorth(input.balances);
  const { spending, takeHome } = input.profile;
  const saving = monthlySaving(input.profile);
  const liquidBase = nw.assets - nw.byBucket.cpf; // CPF can't be spent freely, so it isn't part of the base
  const idle = spending && spending > 0 ? Math.max(0, nw.byBucket.cash - spending * benchmarks.emergencyFundMonths.target) : null;
  const holdingsTotal = input.holdings.reduce((s, h) => s + h.value, 0);
  const top = input.holdings.reduce<{ ticker: string; value: number } | null>((m, h) => (!m || h.value > m.value ? h : m), null);
  return {
    emergencyMonths: spending && spending > 0 ? nw.byBucket.cash / spending : null,
    savingsRatePct: takeHome && takeHome > 0 && saving !== null ? (saving / takeHome) * 100 : null,
    idleCashShare: idle !== null && liquidBase > 0 ? idle / liquidBase : null,
    largestHolding: top && holdingsTotal > 0 ? { ticker: top.ticker, share: top.value / holdingsTotal } : null,
  };
}

export type FlagId = "emergency_thin" | "overspending" | "too_much_cash" | "concentration" | "high_interest_debt";
export type Severity = "high" | "medium";

export interface Flag {
  id: FlagId;
  severity: Severity;
  /** Numbers behind the flag, by name. The summary may only use these. */
  facts: Record<string, number | string>;
}

export function riskFlags(input: CheckupInput, b: Benchmarks = benchmarks): Flag[] {
  const m = metrics(input);
  const nw = netWorth(input.balances);
  const saving = monthlySaving(input.profile);
  const flags: Flag[] = [];

  const debts = input.balances.filter((x) => x.bucket === "debt" && x.highInterest && x.amount > 0);
  if (debts.length > 0) {
    flags.push({ id: "high_interest_debt", severity: "high", facts: { owed: debts.reduce((s, d) => s + d.amount, 0), accounts: debts.length } });
  }
  if (m.emergencyMonths !== null && m.emergencyMonths < b.emergencyFundMonths.min) {
    flags.push({
      id: "emergency_thin",
      severity: "high",
      facts: { months: m.emergencyMonths, minMonths: b.emergencyFundMonths.min, cash: nw.byBucket.cash },
    });
  }
  if (saving !== null && saving < 0) {
    flags.push({ id: "overspending", severity: "high", facts: { shortfallPerMonth: -saving } });
  }
  if (m.largestHolding && m.largestHolding.share > b.holdingShareMax) {
    flags.push({
      id: "concentration",
      severity: "medium",
      facts: { ticker: m.largestHolding.ticker, sharePct: m.largestHolding.share * 100, maxPct: b.holdingShareMax * 100 },
    });
  }
  // Cash held as the emergency fund is meant to be cash, so only cash above the target counts as "too much".
  // It needs monthly spending to tell the two apart.
  if (m.idleCashShare !== null && m.idleCashShare > b.cashShareMax) {
    flags.push({ id: "too_much_cash", severity: "medium", facts: { sharePct: m.idleCashShare * 100, maxPct: b.cashShareMax * 100 } });
  }
  return flags;
}
