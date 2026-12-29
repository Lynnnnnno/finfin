/**
 * The check-up's input model. Nothing here is stored: it lives in memory for the
 * life of the tab, or in a bookmark link the user chooses to keep (see link.ts).
 */
import type { AssetClass, Kind } from "../catalogue";

/** The groups shown in the net worth breakdown. "other" holds SRS, SSBs, T-bills and other assets so totals reconcile. */
export type Bucket = "cash" | "cpf" | "invested" | "other" | "debt";
export const BUCKETS: Bucket[] = ["cash", "cpf", "invested", "other", "debt"];

/** One line the user typed: an account (from the fixed list or "Other") and an amount. Debts are the amount owed, positive. */
export interface Balance {
  id: string;
  label: string;
  bucket: Bucket;
  amount: number;
  /** Cards and pay-later balances: the comparison with savings rates makes these a "high-interest debt" risk. */
  highInterest?: boolean;
}

/** Everything about the person other than balances. null means "not given", and the checks that need it say so. */
export interface Profile {
  age: number | null;
  takeHome: number | null; // monthly, SGD
  spending: number | null; // monthly, SGD
  saving: number | null; // monthly, SGD; if null it is takeHome - spending when both are given
}

export const EMPTY_PROFILE: Profile = { age: null, takeHome: null, spending: null, saving: null };

/** An optional stock or ETF holding, valued in SGD (live pricing arrives in v1.2). */
export interface Holding {
  ticker: string;
  value: number;
}

export type GoalKind = "emergency" | "custom";

export interface Goal {
  id: string;
  kind: GoalKind;
  name: string;
  target: number;
  date: string; // target month, YYYY-MM
  /** Balances that count toward it, by Balance.id. Omitted on an emergency fund means "all cash". */
  accountIds?: string[];
}

export interface CheckupInput {
  balances: Balance[];
  profile: Profile;
  goals: Goal[];
  holdings: Holding[];
}

export function emptyInput(): CheckupInput {
  return { balances: [], profile: { ...EMPTY_PROFILE }, goals: [], holdings: [] };
}

const HIGH_INTEREST_CATEGORIES = new Set(["credit_card", "paylater"]);

/** Which breakdown group an account belongs to. Set from the catalogue, so the user never tags it. */
export function bucketOf(a: { categoryId: string; kind: Kind; class: AssetClass }): Bucket {
  if (a.kind === "liability") return "debt";
  if (a.categoryId === "cpf") return "cpf";
  if (a.class === "cash") return "cash";
  if (a.class === "invested") return "invested";
  return "other";
}

export function isHighInterest(categoryId: string): boolean {
  return HIGH_INTEREST_CATEGORIES.has(categoryId);
}

/** Monthly amount saved: what the user typed, else take-home minus spending, else unknown. */
export function monthlySaving(p: Profile): number | null {
  if (p.saving !== null) return p.saving;
  if (p.takeHome !== null && p.spending !== null) return p.takeHome - p.spending;
  return null;
}
