/** When a move counts as unusual and finfin asks "What happened?". Both must be exceeded. */
export interface Thresholds {
  pct: number; // whole percent, e.g. 10
  amount: number; // dollars, e.g. 500
}

export const DEFAULT_THRESHOLDS: Thresholds = { pct: 10, amount: 500 };

export function readThresholds(value: unknown): Thresholds {
  const v = (value ?? {}) as Partial<Thresholds>;
  return {
    pct: typeof v.pct === "number" && v.pct > 0 ? v.pct : DEFAULT_THRESHOLDS.pct,
    amount: typeof v.amount === "number" && v.amount >= 0 ? v.amount : DEFAULT_THRESHOLDS.amount,
  };
}
