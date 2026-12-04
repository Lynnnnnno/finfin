import { formatSGDWhole } from "./money";
import { monthLabel } from "./months";
import { redact } from "./redact";
import type { Recap } from "./recap";
import { biggestMoverLine, goalLines, headline, suggestionText, unmatchedFigures } from "./recapText";

/** The address of finfin's small server (set when building the app). Without it, AI is unavailable. */
export const API_URL: string | undefined = import.meta.env.VITE_API_URL?.replace(/\/$/, "") || undefined;

/** What the AI writes. */
export interface AiText {
  headline: string;
  goals: string;
  suggestion: string;
}

const money = (n: number) => formatSGDWhole(Math.abs(n));
const pct = (p: number) => `${Math.abs(p * 100).toFixed(1)}%`;

/**
 * The facts sent to the AI: labels and already-formatted figures, nothing else.
 * Notes the user wrote, their history and everything not in this recap stay on the device.
 */
export function buildAiRequest(r: Recap) {
  const dir = (n: number) => (n === 0 ? "flat" : n > 0 ? "up" : "down");
  return {
    month: monthLabel(r.month),
    prev_month: r.prevMonth ? monthLabel(r.prevMonth) : null,
    net_worth: formatSGDWhole(r.netWorth),
    change_direction: r.change ? dir(r.change.amount) : null,
    change_amount: r.change ? money(r.change.amount) : null,
    change_pct: r.change?.pct != null ? pct(r.change.pct) : null,
    movers: r.movers.slice(0, 5).map((m) => ({
      name: redact(m.name),
      direction: m.change > 0 ? "up" : "down",
      amount: money(m.change),
      pct: m.pct === null ? null : pct(m.pct),
      liability: m.liability,
    })),
    not_entered: r.notEntered.slice(0, 10).map(redact),
    goals: r.goals.slice(0, 10).map(({ goal, status: s }) => ({
      name: redact(goal.name),
      state: s.state,
      current: formatSGDWhole(s.current),
      target: formatSGDWhole(goal.target),
      target_month: monthLabel(goal.month),
      needed_per_month: s.needed === null ? null : money(s.needed),
      pace_per_month: s.pace === null ? null : formatSGDWhole(s.pace),
      projected_month: s.projectedMonth ? monthLabel(s.projectedMonth) : null,
    })),
    funding: {
      state: r.funding.state,
      needed_per_month: r.funding.state === "none" ? null : money(r.funding.needed),
      pace_per_month: r.funding.pace === null ? null : formatSGDWhole(r.funding.pace),
      gap_per_month: r.funding.gap === null ? null : money(r.funding.gap),
    },
    unassigned: r.unassigned > 0 ? money(r.unassigned) : null,
    suggestion: {
      kind: r.suggestion.kind,
      goal_name: r.suggestion.goalName ? redact(r.suggestion.goalName) : null,
      amount: r.suggestion.amount != null ? money(r.suggestion.amount) : null,
      amount2: r.suggestion.amount2 != null ? money(r.suggestion.amount2) : null,
    },
    unusual_count: Math.min(50, r.unusual.length),
    // The recap the app already wrote from its own calculations. The AI rewords this instead of writing from scratch.
    standard: {
      headline: headline(r),
      biggest_mover: biggestMoverLine(r),
      goals: goalLines(r),
      suggestion: suggestionText(r),
    },
  };
}

const BANNED = /\b(buy|sell|short[- ]sell|purchase|invest in|stocks?|etfs?|crypto(?:currency)?|bitcoin)\b/i;

/**
 * The recap rule, enforced in the browser (the server checks too, but the
 * browser is the one that holds the real numbers): every figure must match a
 * calculated value, nothing may read as trading advice.
 */
export function validateAi(ai: AiText, r: Recap): { ok: boolean; problems: string[] } {
  const problems: string[] = [];
  const text = [ai.headline, ai.goals, ai.suggestion].join("\n");
  if (!ai.headline.trim() || !ai.suggestion.trim()) problems.push("missing text");
  if (r.goals.length > 0 && !ai.goals.trim()) problems.push("missing goals text");
  const bad = unmatchedFigures(text, r);
  if (bad.length) problems.push(`figures not calculated by finfin: ${bad.join(", ")}`);
  if (BANNED.test(text)) problems.push("reads like trading advice");
  return { ok: problems.length === 0, problems };
}

export const AI_TIMEOUT_MS = 75_000; // the free server can take about a minute to wake up

export async function fetchAiRecap(r: Recap, signal?: AbortSignal): Promise<AiText> {
  if (!API_URL) throw new Error("AI is not set up");
  const res = await fetch(`${API_URL}/recap`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(buildAiRequest(r)),
    signal,
  });
  if (!res.ok) throw new Error(`AI unavailable (${res.status})`);
  const ai = (await res.json()) as AiText;
  const v = validateAi(ai, r);
  if (!v.ok) throw new Error(`AI answer rejected: ${v.problems.join("; ")}`);
  return ai;
}

/** Wakes the free server early so the recap isn't slow. Sends no data. */
export function wakeServer(): void {
  if (API_URL) fetch(`${API_URL}/health`).catch(() => {});
}
