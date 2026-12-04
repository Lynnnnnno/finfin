import { useState } from "react";
import { db, type Account, type Snapshot } from "../lib/db";
import { goalStatus, type Goal } from "../lib/goals";
import { monthLabel } from "../lib/months";
import { formatSGDWhole } from "../lib/money";
import AlignmentPage from "./AlignmentPage";
import GoalChip from "./GoalChip";
import GoalDialog from "./GoalDialog";
import { Button, Card } from "./ui";

function GoalCard({ goal, accounts, snapshots, onEdit }: { goal: Goal; accounts: Account[]; snapshots: Snapshot[]; onEdit: () => void }) {
  const s = goalStatus(goal, snapshots);
  const counted = goal.allocations
    .map((al) => {
      const name = accounts.find((a) => a.id === al.accountId)?.name;
      return name ? (al.percent < 100 ? `${name} (${al.percent}%)` : name) : null;
    })
    .filter(Boolean);

  async function remove() {
    if (confirm(`Delete the goal "${goal.name}"?`)) await db.goals.delete(goal.id!);
  }

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">{goal.name}</h3>
          <div className="text-xs text-slate-500">
            {formatSGDWhole(goal.target)} by {monthLabel(goal.month)}
          </div>
        </div>
        <GoalChip state={s.state} />
      </div>

      <div className="mt-4">
        <div className="mb-1 flex items-baseline justify-between text-sm">
          <span className="font-semibold tabular-nums">{formatSGDWhole(s.current)}</span>
          <span className="text-slate-500 tabular-nums">{Math.round(s.pct * 100)}% of {formatSGDWhole(goal.target)}</span>
        </div>
        <div
          className="h-2.5 overflow-hidden rounded-full bg-[#cce3fd]"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(s.pct * 100)}
          aria-label={`${goal.name} progress`}
        >
          <div className="h-full rounded-full bg-[#257de0]" style={{ width: `${s.pct * 100}%` }} />
        </div>
        {s.asOf && <div className="mt-1 text-xs text-slate-400">As of {monthLabel(s.asOf)}</div>}
      </div>

      <dl className="mt-3 space-y-1 text-sm">
        {s.needed !== null && s.monthsLeft !== null && (
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Needed each month ({s.monthsLeft} months left)</dt>
            <dd className="font-medium tabular-nums">{formatSGDWhole(s.needed)}</dd>
          </div>
        )}
        {s.pace !== null && (
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Your recent pace</dt>
            <dd className="font-medium tabular-nums">{formatSGDWhole(s.pace)} a month</dd>
          </div>
        )}
        {s.pace !== null && s.state !== "reached" && (
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">At this pace</dt>
            <dd className="font-medium">{s.projectedMonth ? `reach it around ${monthLabel(s.projectedMonth)}` : "you won't reach it"}</dd>
          </div>
        )}
        {s.state === "overdue" && (
          <div className="text-slate-600">{formatSGDWhole(s.remaining)} still to go. Edit the goal to move the date.</div>
        )}
      </dl>

      <div className="mt-3 flex items-end justify-between gap-3 border-t border-slate-100 pt-3">
        <div className="text-xs text-slate-500">Counts: {counted.length ? counted.join(", ") : "no accounts"}</div>
        <div className="flex shrink-0 gap-1">
          <Button variant="ghost" className="px-2 py-1 text-xs" onClick={onEdit}>
            Edit
          </Button>
          <Button variant="danger" className="px-2 py-1 text-xs" onClick={remove}>
            Delete
          </Button>
        </div>
      </div>
    </Card>
  );
}

export type GoalsView = "goals" | "alignment";

export default function GoalsPage({
  accounts,
  snapshots,
  goals,
  view,
  onView,
}: {
  accounts: Account[];
  snapshots: Snapshot[];
  goals: Goal[];
  view: GoalsView;
  onView: (v: GoalsView) => void;
}) {
  const [editing, setEditing] = useState<Goal | "new" | null>(null);
  const assets = accounts.filter((a) => a.kind === "asset");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-xl bg-slate-200/60 p-1" role="tablist" aria-label="Goals view">
          {(["goals", "alignment"] as const).map((v) => (
            <button
              key={v}
              role="tab"
              aria-selected={view === v}
              onClick={() => onView(v)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${view === v ? "bg-white shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
            >
              {v === "goals" ? "Goals" : "Alignment"}
            </button>
          ))}
        </div>
        <Button onClick={() => setEditing("new")}>+ New goal</Button>
      </div>

      {view === "alignment" ? (
        <AlignmentPage accounts={accounts} snapshots={snapshots} goals={goals} onNewGoal={() => setEditing("new")} />
      ) : goals.length === 0 ? (
        <Card className="text-center">
          <p className="mx-auto max-w-sm text-sm text-slate-600">
            Set a goal, like an emergency fund or a BTO downpayment, and finfin shows whether you're on track.
          </p>
          <Button className="mt-4" onClick={() => setEditing("new")}>
            Set your first goal
          </Button>
        </Card>
      ) : (
        goals.map((g) => <GoalCard key={g.id} goal={g} accounts={accounts} snapshots={snapshots} onEdit={() => setEditing(g)} />)
      )}
      {editing && (
        <GoalDialog goal={editing === "new" ? undefined : editing} goals={goals} accounts={assets} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
