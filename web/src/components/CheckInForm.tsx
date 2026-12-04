import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { initialAmounts, lastEntered, netWorth, toBalance } from "../lib/checkin";
import { db, type Account, type Snapshot } from "../lib/db";
import { currentMonth, monthLabel } from "../lib/months";
import { formatDuration, formatSGD, parseAmount, sanitizeAmount } from "../lib/money";
import AddAccountDialog from "./AddAccountDialog";
import { Button, Card, Input } from "./ui";

export default function CheckInForm({
  month,
  accounts,
  snapshots,
  seed,
  onViewDashboard,
}: {
  month: string;
  accounts: Account[];
  snapshots: Snapshot[];
  /** an account (and balance) just added from the welcome screen */
  seed?: { accountId: number; amount: string } | null;
  onViewDashboard?: () => void;
}) {
  // Every account is always in the form. This holds what is typed in each box.
  const [amounts, setAmounts] = useState<Record<number, string>>(() => {
    const a = initialAmounts(accounts, snapshots, month);
    if (seed && !a[seed.accountId]) a[seed.accountId] = seed.amount;
    return a;
  });
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<{ total: number; sec: number } | null>(null);
  const startedAt = useRef(Date.now()); // the form is remounted per month, so this times one check-in
  const formRef = useRef<HTMLFormElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const earlier = useMemo(() => lastEntered(snapshots, month), [snapshots, month]);
  const alreadySaved = snapshots.some((s) => s.month === month);

  const value = (a: Account) => amounts[a.id!] ?? "";
  const setAmount = (id: number, v: string) => {
    setSaved(null);
    setAmounts((m) => ({ ...m, [id]: sanitizeAmount(v) }));
  };

  const total = netWorth(
    accounts.flatMap((a) => {
      const n = parseAmount(value(a));
      return n === null ? [] : [toBalance(a.kind, n)];
    }),
  );

  /** Enter moves to the next account's amount; on the last one it moves to Save. */
  function onEnter(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const inputs = [...(formRef.current?.querySelectorAll<HTMLInputElement>("input[data-amount]") ?? [])];
    const next = inputs[inputs.indexOf(e.currentTarget) + 1];
    if (next) next.focus();
    else saveRef.current?.focus();
  }

  async function save() {
    setError("");
    const toSave: { accountId: number; balance: number }[] = [];
    for (const a of accounts) {
      const text = value(a).trim();
      if (text === "") continue; // left blank: not saved for this month
      const n = parseAmount(text);
      if (n === null) return setError(`Enter a number for ${a.name} (e.g. 1200 or 1200.50).`);
      toSave.push({ accountId: a.id!, balance: toBalance(a.kind, n) });
    }
    if (toSave.length === 0) return setError("Enter at least one amount.");

    const keep = new Set(toSave.map((s) => s.accountId));
    const sec = (Date.now() - startedAt.current) / 1000;
    await db.transaction("rw", db.snapshots, db.checkins, async () => {
      const existing = await db.snapshots.where("month").equals(month).toArray();
      await db.snapshots.bulkDelete(existing.filter((s) => !keep.has(s.accountId)).map((s) => s.id!));
      for (const s of toSave) {
        const prev = existing.find((e) => e.accountId === s.accountId);
        await db.snapshots.put({ ...prev, month, accountId: s.accountId, balance: s.balance });
      }
      const log = await db.checkins.where("month").equals(month).first();
      await db.checkins.put({ ...log, month, durationSec: sec, savedAt: Date.now() });
    });
    setSaved({ total: netWorth(toSave.map((s) => s.balance)), sec });
  }

  return (
    <Card>
      <div className="mb-4 flex items-baseline justify-between">
        <h2 className="text-base font-semibold">
          {alreadySaved ? "Edit" : "Update"} {monthLabel(month)}
        </h2>
      </div>

      <form
        ref={formRef}
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <ul className="divide-y divide-slate-100">
          {accounts.map((a) => {
            const prev = earlier.get(a.id!);
            return (
              <li key={a.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{a.name}</div>
                  <div className="text-xs text-slate-500">
                    {prev
                      ? `${monthLabel(prev.month)}: ${formatSGD(Math.abs(prev.balance))}${a.kind === "liability" ? " owed" : ""}`
                      : a.kind === "liability"
                        ? "Amount owed"
                        : "New this month"}
                  </div>
                </div>
                <Input
                  aria-label={`${a.name} amount`}
                  data-amount
                  className="w-36 text-right tabular-nums"
                  inputMode="decimal"
                  placeholder={a.kind === "liability" ? "Owed" : "Amount"}
                  value={value(a)}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => setAmount(a.id!, e.target.value)}
                  onKeyDown={onEnter}
                />
              </li>
            );
          })}
        </ul>

        <Button type="button" variant="ghost" className="mt-2" onClick={() => setAdding(true)}>
          + Add account
        </Button>

        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
          <div>
            <div className="text-xs text-slate-500">Net worth from these amounts</div>
            <div className="text-lg font-semibold tabular-nums">{formatSGD(total)}</div>
          </div>
          <Button ref={saveRef} type="submit">
            Save check-in
          </Button>
        </div>
      </form>

      {error && <p className="mt-3 text-sm text-rose-600">{error}</p>}
      {saved && (
        <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Saved {monthLabel(month)} · net worth {formatSGD(saved.total)} · took {formatDuration(saved.sec)}
          {saved.sec < 120 ? " ✓ under 2 minutes" : ""}
          {onViewDashboard && (
            <button type="button" className="ml-2 font-medium underline" onClick={onViewDashboard}>
              See dashboard →
            </button>
          )}
        </p>
      )}

      {adding && (
        <AddAccountDialog
          onClose={() => setAdding(false)}
          onAdded={(id, amount) => {
            if (amount) setAmount(id, amount);
            setAdding(false);
          }}
        />
      )}
    </Card>
  );
}

export function MonthPicker({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <label htmlFor="month" className="text-sm font-medium text-slate-700">
        Month
      </label>
      <Input
        id="month"
        type="month"
        className="w-44"
        value={month}
        max={currentMonth()}
        onChange={(e) => e.target.value && onChange(e.target.value)}
      />
    </div>
  );
}
