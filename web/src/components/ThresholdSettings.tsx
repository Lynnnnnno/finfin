import { useEffect, useState } from "react";
import { db } from "../lib/db";
import { parseAmount, sanitizeAmount } from "../lib/money";
import { DEFAULT_THRESHOLDS, type Thresholds } from "../lib/settings";
import { Button, Card, Input, Label } from "./ui";

/** When finfin asks "What happened?". Both limits must be passed, so small accounts don't trigger it constantly. */
export default function ThresholdSettings({ thresholds }: { thresholds: Thresholds }) {
  const [pct, setPct] = useState(String(thresholds.pct));
  const [amount, setAmount] = useState(String(thresholds.amount));
  const [error, setError] = useState("");
  useEffect(() => {
    setPct(String(thresholds.pct));
    setAmount(String(thresholds.amount));
  }, [thresholds.pct, thresholds.amount]);

  async function save() {
    const p = Number(pct);
    const a = parseAmount(amount);
    if (!pct || !(p >= 1 && p <= 100)) return setError("Enter a percentage from 1 to 100.");
    if (a === null) return setError("Enter a dollar amount, for example 500.");
    setError("");
    await db.settings.put({ key: "thresholds", value: { pct: p, amount: a } satisfies Thresholds });
  }
  async function reset() {
    setError("");
    await db.settings.put({ key: "thresholds", value: DEFAULT_THRESHOLDS });
  }

  return (
    <Card>
      <h2 className="text-base font-semibold">Recap settings</h2>
      <p className="mt-1 text-xs text-slate-500">
        finfin asks "What happened?" when an account moves by more than both of these in a month.
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div>
          <Label htmlFor="thr-pct">More than (%)</Label>
          <Input id="thr-pct" inputMode="numeric" className="w-24 text-right" value={pct} onChange={(e) => setPct(e.target.value.replace(/\D/g, "").slice(0, 3))} onBlur={save} />
        </div>
        <div>
          <Label htmlFor="thr-amt">and more than ($)</Label>
          <Input id="thr-amt" inputMode="decimal" className="w-32 text-right" value={amount} onChange={(e) => setAmount(sanitizeAmount(e.target.value))} onBlur={save} />
        </div>
        <Button variant="ghost" className="text-xs" onClick={reset}>
          Reset to {DEFAULT_THRESHOLDS.pct}% and ${DEFAULT_THRESHOLDS.amount}
        </Button>
      </div>
      {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
    </Card>
  );
}
