import { useEffect, useState } from "react";
import { alignmentSummary, setShare, splitEvenly, type AlignRow } from "../lib/alignment";
import { db, type Account, type Snapshot } from "../lib/db";
import type { Goal } from "../lib/goals";
import { monthLabel } from "../lib/months";
import { formatSGDWhole } from "../lib/money";
import FundingLine from "./FundingLine";
import GoalChip from "./GoalChip";
import { Button, Card } from "./ui";

/** A share box: type a whole number 0-100, saved when you leave the box or press Enter. */
function ShareInput({ value, label, onCommit }: { value: number; label: string; onCommit: (n: number) => void }) {
  const [draft, setDraft] = useState(value ? String(value) : "");
  useEffect(() => setDraft(value ? String(value) : ""), [value]);
  const commit = () => {
    const n = draft === "" ? 0 : Number(draft);
    if (n !== value) onCommit(n);
    else setDraft(value ? String(value) : "");
  };
  return (
    <div className="flex items-center justify-end gap-0.5">
      <input
        aria-label={label}
        inputMode="numeric"
        placeholder="–"
        className="w-12 rounded-md border-0 bg-white px-1.5 py-1 text-right text-sm tabular-nums ring-1 ring-slate-300 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        value={draft}
        onChange={(e) => {
          const d = e.target.value.replace(/\D/g, "").slice(0, 3);
          setDraft(d === "" ? "" : String(Math.min(100, Number(d))));
        }}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), e.currentTarget.blur())}
      />
      <span className="text-xs text-slate-400">%</span>
    </div>
  );
}

function Assigned({ row }: { row: AlignRow }) {
  switch (row.state) {
    case "full":
      return <span className="text-emerald-700"><span aria-hidden>✓</span> All assigned</span>;
    case "over":
      return <span className="text-amber-800"><span aria-hidden>!</span> Over by {row.overBy}%</span>;
    case "partial":
      return <span className="text-slate-600">{formatSGDWhole(row.freeAmount)} free ({100 - row.total}%)</span>;
    case "unassigned":
      return <span className="text-slate-500">{row.balance > 0 ? `${formatSGDWhole(row.freeAmount)} free` : "No balance"}</span>;
  }
}

export default function AlignmentPage({
  accounts,
  snapshots,
  goals,
  onNewGoal,
}: {
  accounts: Account[];
  snapshots: Snapshot[];
  goals: Goal[];
  onNewGoal: () => void;
}) {
  const sum = alignmentSummary(accounts, goals, snapshots);

  if (goals.length === 0) {
    return (
      <Card className="text-center">
        <h2 className="text-base font-semibold">Goal alignment</h2>
        <p className="mx-auto mt-1 max-w-sm text-sm text-slate-600">
          Once you have goals, this page shows which of your accounts feed which goal, and whether your savings can cover them all at once.
        </p>
        <Button className="mt-4" onClick={onNewGoal}>
          Set your first goal
        </Button>
      </Card>
    );
  }

  async function changeShare(goal: Goal, accountId: number, percent: number) {
    await db.goals.update(goal.id!, { allocations: setShare(goal.allocations, accountId, percent) });
  }

  async function fixEvenly(accountId: number) {
    const updates = splitEvenly(goals, accountId);
    await db.transaction("rw", db.goals, async () => {
      for (const [id, allocations] of updates) await db.goals.update(id, { allocations });
    });
  }

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="text-base font-semibold">Can your goals all be funded?</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-700">
          <FundingLine funding={sum.funding} />
        </p>
        <ul className="mt-3 space-y-1 text-sm text-slate-600">
          <li>
            {sum.healthy} of {goals.length} {goals.length === 1 ? "goal is" : "goals are"} on track, ahead or reached.
          </li>
          {sum.unassigned > 0 && <li>{formatSGDWhole(sum.unassigned)} of your savings isn't assigned to any goal.</li>}
          {sum.overAssigned > 0 && (
            <li className="text-amber-800">
              <span aria-hidden>! </span>
              {sum.overAssigned} {sum.overAssigned === 1 ? "account is" : "accounts are"} assigned more than 100%, so some money is counted twice. Fix it in the grid below.
            </li>
          )}
        </ul>
      </Card>

      <Card>
        <h2 className="text-base font-semibold">Which account feeds which goal</h2>
        <p className="mt-1 text-xs text-slate-500">
          Type the share of each account that goes to each goal. An account's shares should add up to 100% or less, so the same money is never counted twice.
        </p>
        {sum.rows.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Add an asset account first.</p>
        ) : (
          <div className="-mx-5 mt-3 overflow-x-auto px-5">
            <table className="w-full min-w-[28rem] text-sm">
              <thead className="text-left text-xs text-slate-500">
                <tr>
                  <th className="pb-2 pr-3 font-medium">Account</th>
                  {goals.map((g) => (
                    <th key={g.id} className="px-1 pb-2 text-right font-medium">
                      <span className="block max-w-24 truncate" title={g.name}>
                        {g.name}
                      </span>
                    </th>
                  ))}
                  <th className="pb-2 pl-3 text-right font-medium">Left over</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sum.rows.map((r) => (
                  <tr key={r.account.id} className={r.state === "over" ? "bg-amber-50/60" : undefined}>
                    <td className="py-2 pr-3">
                      <div className="font-medium">{r.account.name}</div>
                      <div className="text-xs text-slate-500 tabular-nums">{formatSGDWhole(r.balance)}</div>
                    </td>
                    {goals.map((g) => (
                      <td key={g.id} className="px-1 py-2">
                        <ShareInput
                          value={r.shares.get(g.id!) ?? 0}
                          label={`Share of ${r.account.name} for ${g.name}`}
                          onCommit={(n) => changeShare(g, r.account.id!, n)}
                        />
                      </td>
                    ))}
                    <td className="py-2 pl-3 text-right text-xs">
                      <Assigned row={r} />
                      {r.shares.size >= 2 && r.total !== 100 && (
                        <button type="button" className="mt-0.5 block w-full text-right font-medium text-emerald-700 underline" onClick={() => fixEvenly(r.account.id!)}>
                          Split evenly
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <h2 className="mb-1 text-base font-semibold">How each goal is doing</h2>
        <ul className="divide-y divide-slate-100">
          {sum.statuses.map(({ goal, status }) => (
            <li key={goal.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{goal.name}</div>
                <div className="text-xs text-slate-500 tabular-nums">
                  {formatSGDWhole(status.current)} of {formatSGDWhole(goal.target)} by {monthLabel(goal.month)}
                  {status.needed !== null && ` · needs ${formatSGDWhole(status.needed)} a month`}
                </div>
              </div>
              <GoalChip state={status.state} short />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
