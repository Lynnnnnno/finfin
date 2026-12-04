import { useState } from "react";
import { remainingShare, usedPercent } from "../lib/alignment";
import { db, type Account } from "../lib/db";
import type { Goal } from "../lib/goals";
import { currentMonth } from "../lib/months";
import { parseAmount, sanitizeAmount } from "../lib/money";
import { Button, Input, Label } from "./ui";

const cleanPercent = (v: string) => {
  const digits = v.replace(/\D/g, "").slice(0, 3);
  return digits === "" ? "" : String(Math.min(100, Number(digits)));
};

export default function GoalDialog({
  goal,
  goals,
  accounts,
  onClose,
}: {
  goal?: Goal;
  goals: Goal[]; // every goal, so shares already given to other goals are known
  accounts: Account[]; // the accounts that can count toward a goal (assets)
  onClose: () => void;
}) {
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal ? String(goal.target) : "");
  const [month, setMonth] = useState(goal?.month ?? "");
  // account id -> share of that account (as typed) for the accounts ticked for this goal
  const [shares, setShares] = useState<Record<number, string>>(
    Object.fromEntries((goal?.allocations ?? []).map((a) => [a.accountId, String(a.percent)])),
  );
  const [error, setError] = useState("");
  const others = (id: number) => usedPercent(goals, id, goal?.id);

  const tick = (id: number) => setShares((s) => ({ ...s, [id]: String(remainingShare(goals, id, goal?.id)) }));
  const untick = (id: number) =>
    setShares((s) => {
      const n = { ...s };
      delete n[id];
      return n;
    });

  async function save() {
    const t = parseAmount(target);
    if (!name.trim()) return setError("Give the goal a name.");
    if (t === null || t <= 0) return setError("Enter a target amount above 0.");
    if (!month) return setError("Choose the month you want to reach it by.");
    if (month < currentMonth()) return setError("Choose a month that hasn't passed yet.");
    const chosen = Object.entries(shares).map(([id, p]) => ({ accountId: Number(id), percent: Number(p) }));
    if (chosen.length === 0) return setError("Choose at least one account that counts toward this goal.");
    for (const c of chosen) {
      const acc = accounts.find((a) => a.id === c.accountId);
      if (!acc) continue;
      if (!(c.percent >= 1)) return setError(`Enter how much of ${acc.name} counts (1 to 100%).`);
      if (c.percent + others(c.accountId) > 100) {
        const left = remainingShare(goals, c.accountId, goal?.id);
        return setError(
          left === 0
            ? `${acc.name} is fully assigned to other goals. Free some up on the Alignment page, or use a different account.`
            : `${acc.name} would be over 100%: other goals already use ${others(c.accountId)}% of it. Give this goal ${left}% or less.`,
        );
      }
    }
    const data = { name: name.trim(), target: t, month, allocations: chosen.sort((a, b) => a.accountId - b.accountId) };
    if (goal?.id) await db.goals.update(goal.id, data);
    else await db.goals.add({ ...data, createdAt: Date.now() });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center" onClick={onClose}>
      <form
        role="dialog"
        aria-label={goal ? "Edit goal" : "New goal"}
        className="max-h-full w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 text-left shadow-xl"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <h2 className="text-base font-semibold">{goal ? "Edit goal" : "New goal"}</h2>
        <div className="mt-4 space-y-3">
          <div>
            <Label htmlFor="gname">Goal name</Label>
            <Input id="gname" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. BTO downpayment" />
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <Label htmlFor="gtarget">Target amount</Label>
              <Input id="gtarget" inputMode="decimal" value={target} onChange={(e) => setTarget(sanitizeAmount(e.target.value))} placeholder="e.g. 30000" />
            </div>
            <div className="flex-1">
              <Label htmlFor="gmonth">Reach it by</Label>
              <Input id="gmonth" type="month" min={currentMonth()} value={month} onChange={(e) => setMonth(e.target.value)} />
            </div>
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <Label>Which accounts count, and how much of each?</Label>
              <Button type="button" variant="ghost" className="px-2 py-0.5 text-xs" onClick={() => setShares({})}>
                None
              </Button>
            </div>
            {accounts.length === 0 ? (
              <p className="text-sm text-slate-500">Add an account first.</p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-lg ring-1 ring-slate-200">
                {accounts.map((a) => {
                  const id = a.id!;
                  const on = id in shares;
                  const used = others(id);
                  return (
                    <li key={id} className="flex items-center gap-3 px-3 py-2 text-sm">
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                        <input type="checkbox" className="h-4 w-4 shrink-0 accent-emerald-600" checked={on} onChange={() => (on ? untick(id) : tick(id))} />
                        <span className="min-w-0">
                          <span className="block truncate">{a.name}</span>
                          {used > 0 && <span className="block text-xs text-slate-500">{used}% used by other goals</span>}
                        </span>
                      </label>
                      {on && (
                        <div className="flex shrink-0 items-center gap-1">
                          <Input
                            aria-label={`Share of ${a.name}`}
                            inputMode="numeric"
                            className="w-16 text-right"
                            value={shares[id]}
                            onChange={(e) => setShares((s) => ({ ...s, [id]: cleanPercent(e.target.value) }))}
                          />
                          <span className="text-slate-500">%</span>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-1 text-xs text-slate-500">
              When an account is shared between goals, each goal gets its own slice, so the same money is never counted twice.
            </p>
          </div>
          {error && <p className="text-sm text-rose-600">{error}</p>}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{goal ? "Save" : "Add goal"}</Button>
        </div>
      </form>
    </div>
  );
}
