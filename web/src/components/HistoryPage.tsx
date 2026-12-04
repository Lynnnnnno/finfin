import { netWorth } from "../lib/checkin";
import type { CheckInLog, Snapshot } from "../lib/db";
import { monthLabel } from "../lib/months";
import { formatDuration, formatSGD } from "../lib/money";
import { Card } from "./ui";

/** Stand-in until the dashboard: one line per month that was checked in. */
export default function HistoryPage({ snapshots, logs }: { snapshots: Snapshot[]; logs: CheckInLog[] }) {
  const months = [...new Set(snapshots.map((s) => s.month))].sort().reverse();
  return (
    <Card>
      <h2 className="mb-3 text-base font-semibold">Saved check-ins</h2>
      {months.length === 0 ? (
        <p className="text-sm text-slate-500">Nothing saved yet.</p>
      ) : (
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-slate-500">
            <tr>
              <th className="pb-2 font-medium">Month</th>
              <th className="pb-2 font-medium">Accounts</th>
              <th className="pb-2 text-right font-medium">Net worth</th>
              <th className="pb-2 text-right font-medium">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {months.map((m) => {
              const rows = snapshots.filter((s) => s.month === m);
              const log = logs.find((l) => l.month === m);
              return (
                <tr key={m}>
                  <td className="py-2">{monthLabel(m)}</td>
                  <td className="py-2">{rows.length}</td>
                  <td className="py-2 text-right tabular-nums">{formatSGD(netWorth(rows.map((r) => r.balance)))}</td>
                  <td className="py-2 text-right text-slate-500">{log ? formatDuration(log.durationSec) : "–"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Card>
  );
}
