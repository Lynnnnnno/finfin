import { useMemo, useRef, useState } from "react";
import { newKey, netWorth, prefillRows, toBalance, type Row } from "../lib/checkin";
import { db, type Account, type Snapshot } from "../lib/db";
import { currentMonth, monthLabel } from "../lib/months";
import { formatDuration, formatSGD, parseAmount } from "../lib/money";
import AddAccountDialog from "./AddAccountDialog";
import { Button, Card, Input, Select } from "./ui";

export default function CheckInForm({
  month,
  accounts,
  snapshots,
  seed,
}: {
  month: string;
  accounts: Account[];
  snapshots: Snapshot[];
  /** an account (and balance) just added from the welcome screen */
  seed?: { accountId: number; amount: string } | null;
}) {
  const [rows, setRows] = useState<Row[]>(() => {
    const r = prefillRows(accounts, snapshots, month);
    if (r.length) return r;
    return seed ? [{ key: newKey(), accountId: seed.accountId, amount: seed.amount }] : [];
  });
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<{ total: number; sec: number } | null>(null);
  const startedAt = useRef(Date.now()); // the form is remounted per month, so this times one check-in
  const byId = useMemo(() => new Map(accounts.map((a) => [a.id!, a])), [accounts]);
  const alreadySaved = snapshots.some((s) => s.month === month);

  const update = (key: string, patch: Partial<Row>) => {
    setSaved(null);
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const total = netWorth(
    rows.flatMap((r) => {
      const a = r.accountId ? byId.get(r.accountId) : undefined;
      const n = parseAmount(r.amount);
      return a && n !== null ? [toBalance(a.kind, n)] : [];
    }),
  );

  async function save() {
    setError("");
    const filled = rows.filter((r) => r.accountId !== null || r.amount.trim() !== "");
    const toSave: { accountId: number; balance: number }[] = [];
    for (const r of filled) {
      const a = r.accountId === null ? undefined : byId.get(r.accountId);
      if (!a) return setError("Choose an account for each amount.");
      const n = parseAmount(r.amount);
      if (n === null) return setError(`Enter a number for ${a.name} (e.g. 1200 or 1,200.50).`);
      toSave.push({ accountId: a.id!, balance: toBalance(a.kind, n) });
    }
    if (toSave.length === 0) return setError("Add at least one account and amount.");

    const keep = new Set(toSave.map((s) => s.accountId));
    await db.transaction("rw", db.snapshots, db.checkins, async () => {
      const existing = await db.snapshots.where("month").equals(month).toArray();
      const stale = existing.filter((s) => !keep.has(s.accountId)).map((s) => s.id!);
      await db.snapshots.bulkDelete(stale);
      for (const s of toSave) {
        const prev = existing.find((e) => e.accountId === s.accountId);
        await db.snapshots.put({ ...prev, month, accountId: s.accountId, balance: s.balance });
      }
      const sec = (Date.now() - startedAt.current) / 1000;
      const log = await db.checkins.where("month").equals(month).first();
      await db.checkins.put({ ...log, month, durationSec: sec, savedAt: Date.now() });
    });
    setSaved({ total: netWorth(toSave.map((s) => s.balance)), sec: (Date.now() - startedAt.current) / 1000 });
  }

  const usedElsewhere = (key: string) => new Set(rows.filter((r) => r.key !== key && r.accountId).map((r) => r.accountId));

  return (
    <Card>
      <div className="mb-4 flex items-baseline justify-between">
        <h2 className="text-base font-semibold">
          {alreadySaved ? "Edit" : "Check in for"} {monthLabel(month)}
        </h2>
        <span className="text-xs text-slate-500">Only change what moved</span>
      </div>

      <div className="space-y-2">
        {rows.map((r) => {
          const a = r.accountId ? byId.get(r.accountId) : undefined;
          const taken = usedElsewhere(r.key);
          return (
            <div key={r.key} className="flex items-center gap-2">
              <Select
                aria-label="Account"
                className="flex-1"
                value={r.accountId ?? ""}
                onChange={(e) => update(r.key, { accountId: e.target.value ? Number(e.target.value) : null })}
              >
                {!a && <option value="">Choose account…</option>}
                {accounts
                  .filter((x) => !taken.has(x.id!))
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
              </Select>
              <div className="relative w-36">
                <Input
                  aria-label="Amount"
                  inputMode="decimal"
                  placeholder={a?.kind === "liability" ? "Amount owed" : "Amount"}
                  value={r.amount}
                  onChange={(e) => update(r.key, { amount: e.target.value })}
                />
              </div>
              <Button
                variant="ghost"
                aria-label="Remove row"
                className="px-2"
                onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
              >
                ✕
              </Button>
            </div>
          );
        })}
      </div>

      {rows.length === 0 && (
        <p className="py-2 text-sm text-slate-500">No balances yet for {monthLabel(month)}. Add your first one below.</p>
      )}

      <Button variant="ghost" className="mt-2" onClick={() => setAdding(true)}>
        + Add account
      </Button>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <div className="text-xs text-slate-500">Net worth from these rows</div>
          <div className="text-lg font-semibold tabular-nums">{formatSGD(total)}</div>
        </div>
        <Button onClick={save}>Save check-in</Button>
      </div>

      {error && <p className="mt-3 text-sm text-rose-600">{error}</p>}
      {saved && (
        <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Saved {monthLabel(month)} · net worth {formatSGD(saved.total)} · took {formatDuration(saved.sec)}
          {saved.sec < 120 ? " ✓ under 2 minutes" : ""}
        </p>
      )}

      {adding && (
        <AddAccountDialog
          existing={accounts.filter((x) => !rows.some((r) => r.accountId === x.id))}
          onClose={() => setAdding(false)}
          onAdded={(id, amount) => {
            setSaved(null);
            setRows((rs) => [...rs, { key: newKey(), accountId: id, amount }]);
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
