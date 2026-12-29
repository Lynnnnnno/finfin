import { BUCKETS, type Balance, type Bucket } from "./model";

export interface NetWorth {
  total: number;
  assets: number;
  debt: number; // positive: the amount owed
  byBucket: Record<Bucket, number>; // debt is positive here too; it is subtracted in total
}

export function netWorth(balances: Balance[]): NetWorth {
  const byBucket = Object.fromEntries(BUCKETS.map((b) => [b, 0])) as Record<Bucket, number>;
  for (const b of balances) byBucket[b.bucket] += b.amount;
  const debt = byBucket.debt;
  const assets = byBucket.cash + byBucket.cpf + byBucket.invested + byBucket.other;
  return { total: assets - debt, assets, debt, byBucket };
}

/** Sum of the chosen balances. Unknown ids count as 0, so a removed account never breaks a goal. */
export function sumOf(balances: Balance[], ids: string[]): number {
  const want = new Set(ids);
  return balances.reduce((s, b) => (want.has(b.id) && b.bucket !== "debt" ? s + b.amount : s), 0);
}
