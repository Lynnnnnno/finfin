import type { GoalState } from "../lib/goals";

const CHIP: Record<GoalState, { icon: string; label: string; cls: string }> = {
  reached: { icon: "✓", label: "Reached", cls: "bg-blue-50 text-blue-800" },
  ahead: { icon: "▲", label: "Ahead", cls: "bg-emerald-50 text-emerald-800" },
  on_track: { icon: "✓", label: "On track", cls: "bg-emerald-50 text-emerald-800" },
  behind: { icon: "▼", label: "Behind", cls: "bg-amber-50 text-amber-900" },
  overdue: { icon: "!", label: "Past the target date", cls: "bg-amber-50 text-amber-900" },
  unknown: { icon: "…", label: "Need one more check-in to judge the pace", cls: "bg-slate-100 text-slate-700" },
  "no-data": { icon: "…", label: "No balances yet", cls: "bg-slate-100 text-slate-700" },
};

export default function GoalChip({ state, short }: { state: GoalState; short?: boolean }) {
  const c = CHIP[state];
  const label = short && state === "unknown" ? "Pace unknown" : c.label;
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${c.cls}`}>
      <span aria-hidden>{c.icon}</span> {label}
    </span>
  );
}
