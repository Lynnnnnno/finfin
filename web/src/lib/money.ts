/**
 * Parse what a person types into an amount box: "1200", "1,200.50", "$1,200".
 * Returns null if it isn't a plain number. Shorthand like "4.2k" is deliberately
 * not accepted here (it is ambiguous, see eval/README.md).
 */
export function parseAmount(input: string): number | null {
  const cleaned = input.trim().replace(/^S?\$/i, "").replace(/,/g, "").replace(/\s/g, "");
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Number(cleaned);
}

const sgd = new Intl.NumberFormat("en-SG", { style: "currency", currency: "SGD" });

export function formatSGD(n: number): string {
  return sgd.format(n);
}

export function formatDuration(sec: number): string {
  const s = Math.round(sec);
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
}
