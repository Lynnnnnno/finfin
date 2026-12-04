/**
 * Clean what is typed or pasted into an amount box: digits and one decimal
 * point only, at most 2 decimal places and 12 whole digits. Anything else
 * (symbols, commas, letters, minus) is removed. Liabilities are entered as
 * the amount owed, so no sign is needed.
 */
export function sanitizeAmount(input: string): string {
  let s = input.replace(/[^\d.]/g, "");
  const dot = s.indexOf(".");
  if (dot !== -1) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, "");
  if (s.startsWith(".")) s = "0" + s;
  const [whole, frac] = s.split(".");
  const w = whole.slice(0, 12);
  return frac === undefined ? w : `${w}.${frac.slice(0, 2)}`;
}

/** Parse an amount box: "1200" or "1200.50". Returns null if empty or not a plain number. */
export function parseAmount(input: string): number | null {
  const t = input.trim();
  if (!/^\d+\.?\d{0,2}$/.test(t)) return null;
  return Number(t);
}

const sgd = new Intl.NumberFormat("en-SG", { style: "currency", currency: "SGD" });

export function formatSGD(n: number): string {
  return sgd.format(n);
}

/** Whole dollars, for headline figures. */
const sgdWhole = new Intl.NumberFormat("en-SG", { style: "currency", currency: "SGD", maximumFractionDigits: 0 });
export function formatSGDWhole(n: number): string {
  return sgdWhole.format(n);
}

/** Axis ticks: in full under 10,000, compact above ("12K"). */
export function formatAxis(n: number): string {
  const abs = Math.abs(n);
  if (abs < 10000) return n.toLocaleString("en-SG", { maximumFractionDigits: 0 });
  if (abs < 1_000_000) return `${+(n / 1000).toFixed(1)}K`;
  return `${+(n / 1_000_000).toFixed(2)}M`;
}

export function formatDuration(sec: number): string {
  const s = Math.round(sec);
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
}
