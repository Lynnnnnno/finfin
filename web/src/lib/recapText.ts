import { formatSGDWhole } from "./money";
import { monthLabel } from "./months";
import type { Mover, Recap } from "./recap";

export const ADVICE_FOOTER = "General guidance, not financial advice.";

const money = (n: number) => formatSGDWhole(Math.abs(n));
const pct = (p: number) => `${Math.abs(p * 100).toFixed(1)}%`;

/** "MariBank Savings is up $300" / "OCBC credit card: you owe $100 less". */
export function moverPhrase(m: Mover): string {
  const up = m.change > 0;
  if (m.liability) return `${m.name}: you owe ${money(m.change)} ${up ? "less" : "more"}`;
  return `${m.name} is ${up ? "up" : "down"} ${money(m.change)}`;
}

export function headline(r: Recap): string {
  if (!r.change || !r.prevMonth) {
    return `This is your first check-in. Your net worth in ${monthLabel(r.month)} is ${money(r.netWorth)}. Check in next month and finfin will show what changed.`;
  }
  const dir = r.change.amount === 0 ? "unchanged" : r.change.amount > 0 ? "up" : "down";
  if (dir === "unchanged") return `Your net worth in ${monthLabel(r.month)} is ${money(r.netWorth)}, unchanged since ${monthLabel(r.prevMonth)}.`;
  const p = r.change.pct === null ? "" : ` (${pct(r.change.pct)})`;
  return `Your net worth in ${monthLabel(r.month)} is ${money(r.netWorth)}, ${dir} ${money(r.change.amount)}${p} since ${monthLabel(r.prevMonth)}.`;
}

export function biggestMoverLine(r: Recap): string | null {
  if (!r.biggest) return r.prevMonth ? "No account changed since last time." : null;
  const m = r.biggest;
  const p = m.pct === null ? "" : ` (${pct(m.pct)})`;
  return `Biggest mover: ${moverPhrase(m)}${p}.`;
}

export function goalLines(r: Recap): string[] {
  return r.goals.map(({ goal, status: s }) => {
    switch (s.state) {
      case "reached":
        return `${goal.name}: reached. You have ${money(s.current)} toward ${money(goal.target)}.`;
      case "no-data":
        return `${goal.name}: no balances yet for the accounts you chose.`;
      case "overdue":
        return `${goal.name}: the target date has passed with ${money(s.remaining)} still to go.`;
      case "unknown":
        return `${goal.name}: ${money(s.current)} of ${money(goal.target)}. You need ${money(s.needed ?? 0)} a month to get there by ${monthLabel(goal.month)}. One more check-in and finfin can judge your pace.`;
      default: {
        const label = s.state === "ahead" ? "ahead" : s.state === "on_track" ? "on track" : "behind";
        return `${goal.name}: ${label}. ${money(s.current)} of ${money(goal.target)}, needing ${money(s.needed ?? 0)} a month against your pace of ${money(s.pace ?? 0)}.`;
      }
    }
  });
}

export function suggestionText(r: Recap): string {
  const s = r.suggestion;
  switch (s.kind) {
    case "first":
      return "Set a goal, like an emergency fund, so finfin can tell you each month whether you're on track.";
    case "no_goals":
      return "Set a goal so finfin can tell you whether you're on track.";
    case "over_assigned":
      return "Some of your money counts toward more than one goal. Open the alignment page and split those accounts so each dollar is counted once.";
    case "short":
      return `Together your goals need ${money(s.amount!)} a month and your pace is ${money(s.amount! - s.amount2!)}. Closing the ${money(s.amount2!)} a month gap, or moving a target date back, would put them all on track.`;
    case "behind":
      return `${s.goalName} needs ${money(s.amount!)} a month. Adding ${money(s.amount2!)} a month would put it on track.`;
    case "overdue":
      return `${s.goalName} is past its target date. Edit its date or target so finfin can track it properly.`;
    case "unassigned":
      return `${money(s.amount!)} of your savings isn't assigned to any goal. Assign it on the alignment page so it counts toward one.`;
    case "healthy":
      return "Everything is on track. Keep checking in monthly.";
    case "need_history":
      return "Check in again next month and finfin can judge whether your goals are on track.";
  }
}

export function caveats(r: Recap): string[] {
  const out: string[] = [];
  if (r.notEntered.length > 0) {
    out.push(`${r.notEntered.join(", ")} ${r.notEntered.length === 1 ? "wasn't" : "weren't"} entered this month, so the net worth change may look lower than it really is.`);
  }
  return out;
}

export function unusualQuestion(m: Mover): string {
  const dir = m.change > 0 ? (m.liability ? "fell" : "rose") : m.liability ? "rose" : "fell";
  const what = m.liability ? `What you owe on ${m.name}` : m.name;
  const p = m.pct === null ? "" : ` (${pct(m.pct)})`;
  return `${what} ${dir} by ${money(m.change)}${p}, from ${money(m.from)} to ${money(m.to)}. What happened?`;
}

/** The whole template recap, in reading order. */
export function templateRecap(r: Recap): string[] {
  const lines = [headline(r)];
  const big = biggestMoverLine(r);
  if (big) lines.push(big);
  lines.push(...goalLines(r));
  lines.push(`Suggestion: ${suggestionText(r)} ${ADVICE_FOOTER}`);
  lines.push(...caveats(r));
  return lines;
}

// ---- Automatic number check ------------------------------------------------

const MONEY_RE = /\$\s?\d[\d,]*(?:\.\d+)?/g;
const PERCENT_RE = /\d+(?:\.\d+)?%/g;

/** Every dollar amount and percentage that appears in a recap text. */
export function figuresIn(text: string): { dollars: number[]; percents: number[] } {
  return {
    dollars: (text.match(MONEY_RE) ?? []).map((t) => Number(t.replace(/[$,\s]/g, ""))),
    percents: (text.match(PERCENT_RE) ?? []).map((t) => Number(t.replace("%", ""))),
  };
}

/** Every figure the code calculated for this recap: the only numbers a text may use. */
export function allowedFigures(r: Recap): { dollars: number[]; percents: number[] } {
  const dollars: number[] = [r.netWorth, Math.abs(r.change?.amount ?? 0)];
  const percents: number[] = [];
  const add = (n: number | null | undefined) => n !== null && n !== undefined && dollars.push(Math.abs(n));
  for (const m of r.movers) {
    add(m.change); add(m.from); add(m.to);
    if (m.pct !== null) percents.push(Math.abs(m.pct * 100));
  }
  if (r.change?.pct != null) percents.push(Math.abs(r.change.pct * 100));
  for (const { goal, status: s } of r.goals) {
    add(goal.target); add(s.current); add(s.remaining); add(s.needed); add(s.pace);
  }
  add(r.funding.needed); add(r.funding.pace); add(r.funding.gap); add(r.unassigned);
  add(r.suggestion.amount); add(r.suggestion.amount2);
  return { dollars, percents };
}

/**
 * The recap rule: every number in a recap text must match a calculated value.
 * Returns the figures that don't, so an empty list means the text is clean.
 * Dollar amounts match to the nearest dollar, percentages to one decimal place.
 */
export function unmatchedFigures(text: string, r: Recap): string[] {
  const used = figuresIn(text);
  const ok = allowedFigures(r);
  const bad: string[] = [];
  for (const d of used.dollars) if (!ok.dollars.some((x) => Math.abs(Math.round(x) - d) < 0.5 || Math.abs(x - d) < 0.5)) bad.push(`$${d}`);
  for (const p of used.percents) if (!ok.percents.some((x) => Math.abs(x - p) < 0.051)) bad.push(`${p}%`);
  return bad;
}
