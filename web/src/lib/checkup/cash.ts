/**
 * "Where your cash should sit": idle cash against the latest published rates.
 *
 * The rates come from rates.json, produced by the scheduled data job (see PRD section 5).
 * Nothing here knows a rate: if the file is missing or stale the page says so.
 */

export type OfferKind = "savings" | "tbill" | "ssb" | "fixed_deposit";

/** A condition a bonus rate depends on. The user says which ones they meet. */
export type Condition = "salary" | "card_spend" | "giro" | "invest" | "insure";
export const CONDITIONS: Condition[] = ["salary", "card_spend", "giro", "invest", "insure"];

export interface RateOffer {
  id: string;
  provider: string;
  product: string;
  kind: OfferKind;
  ratePct: number; // annual, e.g. 3.1 means 3.1%
  termMonths?: number; // T-bills and fixed deposits
  maxBalance?: number; // the rate only applies up to this amount
  minBalance?: number;
  conditions?: Condition[]; // all must be met to earn ratePct
  sourceUrl: string;
}

export interface RatesFile {
  updatedAt: string; // ISO date the job last published
  /** A typical rate on an ordinary account, used as "what idle cash earns now" unless the user gives their own. */
  baseline: { ratePct: number; sourceUrl: string };
  offers: RateOffer[];
}

export const STALE_DAYS = 7;

export function ageDays(updatedAt: string, now: Date): number {
  return Math.floor((now.getTime() - new Date(updatedAt).getTime()) / 86_400_000);
}

export function isStale(file: RatesFile, now: Date): boolean {
  return ageDays(file.updatedAt, now) > STALE_DAYS;
}

export interface CashOption {
  offer: RateOffer;
  moved: number; // how much of the idle cash this option would hold
  extraPerYear: number; // vs leaving that amount at the baseline rate
}

export interface CashAdvice {
  idle: number;
  baselinePct: number;
  options: CashOption[]; // best first, only ones the user qualifies for
  excluded: number; // offers hidden because a condition isn't met or the minimum isn't reached
}

/**
 * idle     = cash above what is needed as the emergency fund (all of it if spending is unknown)
 * extra/yr = moved x (offer rate - baseline) / 100, where moved is capped at the offer's maxBalance
 */
export function compareCash(args: {
  cash: number;
  emergencyTarget: number | null;
  rates: RatesFile;
  met: Condition[];
  currentRatePct?: number;
}): CashAdvice {
  const { cash, emergencyTarget, rates, met } = args;
  const idle = Math.max(0, cash - (emergencyTarget ?? 0));
  const baselinePct = args.currentRatePct ?? rates.baseline.ratePct;
  const have = new Set(met);

  let excluded = 0;
  const options: CashOption[] = [];
  for (const offer of rates.offers) {
    const qualifies = (offer.conditions ?? []).every((c) => have.has(c));
    const reachesMin = idle >= (offer.minBalance ?? 0);
    if (!qualifies || !reachesMin || idle <= 0) {
      excluded++;
      continue;
    }
    const moved = Math.min(idle, offer.maxBalance ?? idle);
    const extraPerYear = (moved * (offer.ratePct - baselinePct)) / 100;
    if (extraPerYear > 0) options.push({ offer, moved, extraPerYear });
  }
  options.sort((a, b) => b.extraPerYear - a.extraPerYear);
  return { idle, baselinePct, options, excluded };
}

/** Basic shape and range check, run by the data job and again when the app loads the file. */
export function validateRates(value: unknown): RatesFile {
  const v = value as Partial<RatesFile> | null;
  const bad = (m: string): never => {
    throw new Error(`rates.json: ${m}`);
  };
  if (!v || typeof v !== "object") return bad("not an object");
  if (typeof v.updatedAt !== "string" || Number.isNaN(Date.parse(v.updatedAt))) bad("updatedAt is not a date");
  if (!v.baseline || typeof v.baseline.ratePct !== "number") bad("baseline missing");
  if (!Array.isArray(v.offers)) return bad("offers is not a list");
  for (const o of v.offers) {
    if (typeof o.id !== "string" || typeof o.provider !== "string" || typeof o.product !== "string") bad("an offer is missing its name");
    if (typeof o.ratePct !== "number" || o.ratePct < 0 || o.ratePct > 15) bad(`${o.id}: rate outside 0-15%`);
    if (typeof o.sourceUrl !== "string" || !o.sourceUrl.startsWith("https://")) bad(`${o.id}: needs an https source`);
  }
  return v as RatesFile;
}
