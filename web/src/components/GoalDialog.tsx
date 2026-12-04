import { useState } from "react";
import { db, type Account } from "../lib/db";
import type { Goal } from "../lib/goals";
import { currentMonth } from "../lib/months";
import { parseAmount, sanitizeAmount } from "../lib/money";
import { Button, Input, Label } from "./ui";

export default function GoalDialog({
  goal,
  accounts,
  onClose,
}: {
  goal?: Goal;
  accounts: Account[]; // the accounts that can count toward a goal (assets)
  onClose: () => void;
}) {
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal ? String(goal.target) : "");
  const [month, setMonth] = useState(goal?.month ?? "");
  const [ids, setIds] = useState<Set<number>>(new Set(goal?.accountIds ?? []));
  const [error, setError] = useState("");

  const toggle = (id: number) =>
    setIds((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  async function save() {
    const t = parseAmount(target);
    if (!name.trim()) return setError("Give the goal a name.");
    if (t === null || t <= 0) return setError("Enter a target amount above 0.");
    if (!month) return setError("Choose the month you want to reach it by.");
    if (month < currentMonth()) return setError("Choose a month that hasn't passed yet.");
    if (ids.size === 0) return setError("Choose at least one account that counts toward this goal.");
    const data = { name: name.trim(), target: t, month, accountIds: [...ids].sort((a, b) => a - b) };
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
              <Label>Which accounts count toward it?</Label>
              <div className="flex gap-1">
                <Button type="button" variant="ghost" className="px-2 py-0.5 text-xs" onClick={() => setIds(new Set(accounts.map((a) => a.id!)))}>
                  All
                </Button>
                <Button type="button" variant="ghost" className="px-2 py-0.5 text-xs" onClick={() => setIds(new Set())}>
                  None
                </Button>
              </div>
            </div>
            {accounts.length === 0 ? (
              <p className="text-sm text-slate-500">Add an account first.</p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-lg ring-1 ring-slate-200">
                {accounts.map((a) => (
                  <li key={a.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm">
                      <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={ids.has(a.id!)} onChange={() => toggle(a.id!)} />
                      {a.name}
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-1 text-xs text-slate-500">Progress is the combined latest balance of the accounts you tick.</p>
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
