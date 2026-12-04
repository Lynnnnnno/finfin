import { useMemo, useState } from "react";
import { db, type Account, type CheckInLog, type Snapshot } from "../lib/db";
import type { Goal } from "../lib/goals";
import { API_URL } from "../lib/aiRecap";
import { monthLabel } from "../lib/months";
import { formatDuration } from "../lib/money";
import { buildRecap, type Mover } from "../lib/recap";
import { ADVICE_FOOTER, biggestMoverLine, caveats, goalLines, headline, moverPhrase, suggestionText, unusualQuestion } from "../lib/recapText";
import type { Thresholds } from "../lib/settings";
import { useAiRecap } from "../lib/useAiRecap";
import BackupReminder from "./BackupReminder";
import GoalChip from "./GoalChip";
import { Button, Card, Select } from "./ui";

function Arrow({ m }: { m: Mover }) {
  const up = m.change > 0;
  return (
    <span className={up ? "text-emerald-700" : "text-rose-700"} aria-hidden>
      {up ? "▲" : "▼"}
    </span>
  );
}

/** "What happened?" for one unusual move. The answer is saved as a note on that account's snapshot, on this device. */
function UnusualCard({ move }: { move: Mover & { snapshotId: number; note?: string } }) {
  const [draft, setDraft] = useState(move.note ?? "");
  const [saved, setSaved] = useState(!!move.note);
  async function save() {
    await db.snapshots.update(move.snapshotId, { note: draft.trim() || undefined });
    setSaved(draft.trim() !== "");
  }
  return (
    <Card className="ring-amber-300">
      <p className="text-sm font-medium">{unusualQuestion(move)}</p>
      <label className="sr-only" htmlFor={`note-${move.snapshotId}`}>
        What happened with {move.name}?
      </label>
      <textarea
        id={`note-${move.snapshotId}`}
        rows={2}
        maxLength={500}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          setSaved(false);
        }}
        placeholder="e.g. Bonus, paid for a trip, moved money to another account"
        className="mt-2 w-full rounded-lg border-0 bg-white px-3 py-2 text-sm ring-1 ring-slate-300 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
      />
      <div className="mt-2 flex items-center justify-between">
        <span className="text-xs text-slate-500">Saved as a note on this month. It stays on your device.</span>
        <Button variant="secondary" className="px-3 py-1.5 text-xs" onClick={save} disabled={saved}>
          {saved ? "Saved ✓" : "Save note"}
        </Button>
      </div>
    </Card>
  );
}

export default function Recap({
  accounts,
  snapshots,
  goals,
  logs,
  thresholds,
  aiEnabled,
  month,
  onMonth,
  onCheckIn,
  onOpenSettings,
  onOpenBackup,
}: {
  accounts: Account[];
  snapshots: Snapshot[];
  goals: Goal[];
  logs: CheckInLog[];
  thresholds: Thresholds;
  aiEnabled: boolean;
  month: string | null;
  onMonth: (m: string) => void;
  onCheckIn: () => void;
  onOpenSettings: () => void;
  onOpenBackup: () => void;
}) {
  const months = useMemo(() => [...new Set(snapshots.map((s) => s.month))].sort().reverse(), [snapshots]);
  const selected = month && months.includes(month) ? month : months[0];
  const r = useMemo(
    () => (selected ? buildRecap(accounts, snapshots, goals, selected, thresholds) : null),
    [accounts, snapshots, goals, selected, thresholds],
  );

  const { status, ai } = useAiRecap(r, aiEnabled);
  const [standard, setStandard] = useState(false);
  const useAi = status === "ready" && ai !== null && !standard;

  if (!r || !selected) {
    return (
      <Card className="text-center">
        <h2 className="text-base font-semibold">No recap yet</h2>
        <p className="mx-auto mt-1 max-w-sm text-sm text-slate-600">Save a check-in and finfin will tell you what changed and whether you're on track.</p>
        <Button className="mt-4" onClick={onCheckIn}>
          Do a check-in
        </Button>
      </Card>
    );
  }

  const log = logs.find((l) => l.month === selected);
  const big = biggestMoverLine(r);
  const lines = goalLines(r);
  const notes = caveats(r);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Recap</h2>
        {months.length > 1 && (
          <Select aria-label="Month" className="w-40" value={selected} onChange={(e) => onMonth(e.target.value)}>
            {months.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </Select>
        )}
      </div>

      <BackupReminder onBackup={onOpenBackup} />

      <Card>
        <p className="text-lg font-medium leading-snug">{useAi ? ai.headline : headline(r)}</p>
        {status === "loading" && <p className="mt-2 text-xs text-slate-500">Writing a friendlier summary with AI… the standard recap is below meanwhile.</p>}
        {status === "failed" && <p className="mt-2 text-xs text-slate-500">The AI summary isn't available right now, so this is the standard recap.</p>}
        {status === "ready" && (
          <p className="mt-2 text-xs text-slate-500">
            Written by AI from your numbers. Every figure was checked against finfin's own calculations.{" "}
            <button type="button" className="font-medium underline" onClick={() => setStandard((v) => !v)}>
              {standard ? "Show AI version" : "Show standard version"}
            </button>
          </p>
        )}
        {log && (
          <p className="mt-2 text-xs text-slate-500">
            Check-in took {formatDuration(log.durationSec)}
            {log.durationSec < 120 ? " ✓ under 2 minutes" : ""}
          </p>
        )}

        {r.movers.length > 0 && (
          <div className="mt-4">
            <h3 className="mb-1 text-sm font-semibold text-slate-500">What changed</h3>
            <ul className="space-y-1 text-sm">
              {r.movers.slice(0, 5).map((m) => (
                <li key={m.accountId} className="flex items-baseline gap-2">
                  <Arrow m={m} />
                  <span>{moverPhrase(m)}</span>
                </li>
              ))}
              {r.movers.length > 5 && <li className="text-slate-500">and {r.movers.length - 5} more</li>}
            </ul>
            {big && !useAi && <p className="mt-2 text-sm text-slate-600">{big}</p>}
          </div>
        )}
        {r.movers.length === 0 && big && <p className="mt-3 text-sm text-slate-600">{big}</p>}

        {notes.map((n) => (
          <p key={n} className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <span aria-hidden>! </span>
            {n}
          </p>
        ))}
      </Card>

      {r.unusual.map((u) => (
        <UnusualCard key={u.snapshotId} move={u} />
      ))}

      {r.goals.length > 0 && (
        <Card>
          <h3 className="mb-2 text-sm font-semibold text-slate-500">Your goals</h3>
          <ul className="divide-y divide-slate-100">
            {useAi && <li className="pb-2.5 text-sm">{ai.goals}</li>}
            {r.goals.map(({ goal, status: gs }, i) => (
              <li key={goal.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5">
                <p className="min-w-0 flex-1 text-sm">{useAi ? goal.name : lines[i]}</p>
                <GoalChip state={gs.state} short />
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="bg-emerald-50/60 ring-emerald-200">
        <h3 className="mb-1 text-sm font-semibold text-emerald-900">One suggestion</h3>
        <p className="text-sm leading-relaxed text-slate-800">{useAi ? ai.suggestion : suggestionText(r)}</p>
        <p className="mt-2 text-xs text-slate-500">{ADVICE_FOOTER}</p>
      </Card>

      {API_URL && !aiEnabled && (
        <Card className="text-center">
          <p className="text-sm text-slate-600">Want this written in a friendlier way? Turn on the AI summary. It sends figures only, and you can see exactly what in the settings.</p>
          <Button variant="secondary" className="mt-3" onClick={onOpenSettings}>
            See AI settings
          </Button>
        </Card>
      )}

      <p className="text-center text-xs text-slate-400">Summary written from your numbers. Every figure is calculated by finfin.</p>
    </div>
  );
}
