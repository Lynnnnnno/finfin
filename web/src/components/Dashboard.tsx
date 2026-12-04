import { useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { accountHistory, breakdownForMonth, changeVsPrevious, netWorthSeries, type Change } from "../lib/dashboard";
import { alignmentSummary } from "../lib/alignment";
import type { Account, CheckInLog, Snapshot } from "../lib/db";
import type { Goal } from "../lib/goals";
import { fromMonthIndex, monthIndex, monthLabel, shortMonthLabel } from "../lib/months";
import { formatAxis, formatDuration, formatSGD, formatSGDWhole } from "../lib/money";
import FundingLine from "./FundingLine";
import { Button, Card } from "./ui";

// Colours follow the reference data-viz palette (categorical slots 1-3, de-emphasis grey).
const SERIES = "#257de0";
const GRID = "#e8e8e8";
const TEXT_2 = "#666666";
const MUTED_LINE = "#b5b5b5";

function DeltaText({ change, liability }: { change: number; liability?: boolean }) {
  if (change === 0) return <span className="text-slate-500">no change</span>;
  const up = change > 0;
  const good = up; // balances are signed, so up is always good (less owed is up for a liability)
  const amount = formatSGD(Math.abs(change));
  const words = liability ? (up ? `${amount} less owed` : `${amount} more owed`) : `${amount}`;
  return (
    <span className={good ? "text-emerald-700" : "text-rose-700"}>
      <span aria-hidden>{up ? "▲" : "▼"}</span> <span className="sr-only">{up ? "up " : "down "}</span>
      {words}
    </span>
  );
}

function Hero({ netWorth, month, change, lastLog }: { netWorth: number; month: string; change: Change | null; lastLog?: CheckInLog }) {
  return (
    <Card>
      <div className="text-sm text-slate-500">Net worth · {monthLabel(month)}</div>
      <div className="mt-1 text-5xl font-semibold tracking-tight">{formatSGDWhole(netWorth)}</div>
      <div className="mt-2 text-sm">
        {change ? (
          <>
            <DeltaText change={change.amount} />
            {change.pct !== null && <span className="text-slate-500"> ({(change.pct * 100).toFixed(1)}%)</span>}
            <span className="text-slate-500"> vs {monthLabel(change.from)}</span>
          </>
        ) : (
          <span className="text-slate-500">Your first check-in. The change shows after your next one.</span>
        )}
      </div>
      {lastLog && (
        <div className="mt-3 text-xs text-slate-400">
          Last check-in ({monthLabel(lastLog.month)}) took {formatDuration(lastLog.durationSec)}
        </div>
      )}
    </Card>
  );
}

interface TipProps {
  active?: boolean;
  payload?: { payload: { month: string; value: number } }[];
}
function TrendTip({ active, payload }: TipProps) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg bg-white px-3 py-2 text-sm shadow-lg ring-1 ring-slate-200">
      <div className="text-xs text-slate-500">{monthLabel(p.month)}</div>
      <div className="flex items-center gap-2">
        <span className="inline-block h-0.5 w-3" style={{ background: SERIES }} />
        <span className="font-semibold tabular-nums">{formatSGD(p.value)}</span>
        <span className="text-xs text-slate-500">Net worth</span>
      </div>
    </div>
  );
}

function thinTicks(xs: number[], max = 6): number[] {
  if (xs.length <= max) return xs;
  const step = Math.ceil((xs.length - 1) / (max - 1));
  const out = xs.filter((_, i) => i % step === 0);
  if (out[out.length - 1] !== xs[xs.length - 1]) out.push(xs[xs.length - 1]);
  return out;
}

function Trend({ series }: { series: { month: string; netWorth: number }[] }) {
  const data = series.map((p) => ({ x: monthIndex(p.month), month: p.month, value: p.netWorth }));
  const [table, setTable] = useState(false);
  const last = data.length - 1;
  return (
    <Card>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-base font-semibold">Net worth over time</h2>
        <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => setTable((t) => !t)} aria-pressed={table}>
          {table ? "Show chart" : "Show table"}
        </Button>
      </div>
      {data.length < 2 ? (
        <p className="py-6 text-sm text-slate-500">The trend line appears after your second check-in.</p>
      ) : table ? (
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-slate-500">
            <tr>
              <th className="pb-2 font-medium">Month</th>
              <th className="pb-2 text-right font-medium">Net worth</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {[...series].reverse().map((p) => (
              <tr key={p.month}>
                <td className="py-1.5">{monthLabel(p.month)}</td>
                <td className="py-1.5 text-right tabular-nums">{formatSGD(p.netWorth)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div role="img" aria-label={`Net worth by month, from ${formatSGD(data[0].value)} in ${monthLabel(data[0].month)} to ${formatSGD(data[last].value)} in ${monthLabel(data[last].month)}`}>
          <ResponsiveContainer width="100%" height={240}>
            <ComposedChart data={data} margin={{ top: 16, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis
                dataKey="x"
                type="number"
                domain={["dataMin", "dataMax"]}
                ticks={thinTicks(data.map((d) => d.x))}
                tickFormatter={(i: number) => shortMonthLabel(fromMonthIndex(i))}
                tick={{ fill: TEXT_2, fontSize: 12 }}
                axisLine={{ stroke: GRID }}
                tickLine={false}
                padding={{ left: 16, right: 16 }}
              />
              <YAxis
                domain={["auto", "auto"]}
                tickFormatter={formatAxis}
                tick={{ fill: TEXT_2, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={48}
              />
              <Tooltip content={<TrendTip />} cursor={{ stroke: "#c9c9c9", strokeWidth: 1 }} />
              <Area dataKey="value" stroke="none" fill={SERIES} fillOpacity={0.1} isAnimationActive={false} activeDot={false} />
              <Line
                dataKey="value"
                stroke={SERIES}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                isAnimationActive={false}
                dot={(p: { cx?: number; cy?: number; index?: number }) =>
                  p.index === last ? (
                    <circle key="end" cx={p.cx} cy={p.cy} r={4} fill={SERIES} stroke="#fff" strokeWidth={2} />
                  ) : (
                    <g key={`d${p.index}`} />
                  )
                }
                activeDot={{ r: 5, fill: SERIES, stroke: "#fff", strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

const PARTS = [
  { key: "cash", label: "Cash", color: "#257de0" },
  { key: "invested", label: "Invested", color: "#f47230" },
  { key: "other", label: "Other", color: "#00b894" },
] as const;

function Breakdown({ accounts, snapshots, month }: { accounts: Account[]; snapshots: Snapshot[]; month: string }) {
  const b = breakdownForMonth(accounts, snapshots, month);
  const parts = PARTS.map((p) => ({ ...p, value: b[p.key] })).filter((p) => p.value > 0);
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <Card>
      <h2 className="mb-3 text-base font-semibold">Where your money is</h2>
      {total === 0 ? (
        <p className="text-sm text-slate-500">No assets entered for {monthLabel(month)}.</p>
      ) : (
        <>
          <div
            className="flex h-2 gap-0.5 overflow-hidden rounded-full"
            role="img"
            aria-label={parts.map((p) => `${p.label} ${Math.round((p.value / total) * 100)}%`).join(", ")}
          >
            {parts.map((p) => (
              <div key={p.key} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} title={`${p.label} ${formatSGD(p.value)}`} />
            ))}
          </div>
          <ul className="mt-3 space-y-1.5 text-sm">
            {parts.map((p) => (
              <li key={p.key} className="flex items-center gap-2">
                <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
                <span className="flex-1">{p.label}</span>
                <span className="tabular-nums">{formatSGDWhole(p.value)}</span>
                <span className="w-12 text-right text-slate-500 tabular-nums">{Math.round((p.value / total) * 100)}%</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {b.liabilities > 0 && (
        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
          <span>Owed (cards, loans)</span>
          <span className="tabular-nums">−{formatSGDWhole(b.liabilities)}</span>
        </div>
      )}
    </Card>
  );
}

function AlignmentCard({ accounts, snapshots, goals, onOpen }: { accounts: Account[]; snapshots: Snapshot[]; goals: Goal[]; onOpen: () => void }) {
  const sum = alignmentSummary(accounts, goals, snapshots);
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-base font-semibold">Your goals together</h2>
        <Button variant="secondary" className="shrink-0 px-3 py-1.5 text-xs" onClick={onOpen}>
          See alignment
        </Button>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-slate-700">
        {sum.healthy} of {goals.length} {goals.length === 1 ? "goal is" : "goals are"} on track, ahead or reached. <FundingLine funding={sum.funding} />
      </p>
      {sum.unassigned > 0 && <p className="mt-1 text-sm text-slate-500">{formatSGDWhole(sum.unassigned)} of your savings isn't assigned to any goal.</p>}
      {sum.overAssigned > 0 && (
        <p className="mt-1 text-sm text-amber-800">
          <span aria-hidden>! </span>
          Some money is counted toward more than one goal. Open the alignment page to fix it.
        </p>
      )}
    </Card>
  );
}

function Spark({ values }: { values: number[] }) {
  const w = 88;
  const h = 28;
  if (values.length < 2) return <svg width={w} height={h} aria-hidden />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [4 + (i / (values.length - 1)) * (w - 8), h - 4 - ((v - min) / span) * (h - 8)] as const);
  const last = pts[pts.length - 1];
  return (
    <svg width={w} height={h} aria-hidden>
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={MUTED_LINE} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r={4} fill={SERIES} stroke="#fff" strokeWidth={2} />
    </svg>
  );
}

function AccountRow({ account, snapshots }: { account: Account; snapshots: Snapshot[] }) {
  const [open, setOpen] = useState(false);
  const history = accountHistory(account.id!, snapshots);
  const last = history[history.length - 1];
  const liability = account.kind === "liability";
  return (
    <li className="py-2.5">
      <button
        type="button"
        className="flex w-full items-center gap-3 text-left"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{account.name}</div>
          <div className="text-xs">
            {last && last.change !== null ? <DeltaText change={last.change} liability={liability} /> : <span className="text-slate-500">{last ? "First entry" : "No entries yet"}</span>}
          </div>
        </div>
        <Spark values={history.map((h) => h.balance)} />
        <div className="w-24 text-right text-sm tabular-nums">
          {last ? formatSGD(Math.abs(last.balance)) : "–"}
          {last && liability && <div className="text-xs text-slate-500">owed</div>}
        </div>
        <span className="text-slate-400" aria-hidden>{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <table className="mt-2 w-full text-sm">
          <thead className="text-left text-xs text-slate-500">
            <tr>
              <th className="pb-1 font-medium">Month</th>
              <th className="pb-1 text-right font-medium">{liability ? "Owed" : "Balance"}</th>
              <th className="pb-1 text-right font-medium">Change</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {[...history].reverse().map((h) => (
              <tr key={h.month}>
                <td className="py-1">
                  {monthLabel(h.month)}
                  {h.note && <div className="text-xs italic text-slate-500">“{h.note}”</div>}
                </td>
                <td className="py-1 text-right tabular-nums">{formatSGD(Math.abs(h.balance))}</td>
                <td className="py-1 text-right text-xs tabular-nums">{h.change === null ? "–" : <DeltaText change={h.change} liability={liability} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </li>
  );
}

export default function Dashboard({
  accounts,
  snapshots,
  logs,
  goals,
  onCheckIn,
  onOpenAlignment,
}: {
  accounts: Account[];
  snapshots: Snapshot[];
  logs: CheckInLog[];
  goals: Goal[];
  onCheckIn: () => void;
  onOpenAlignment: () => void;
}) {
  const series = netWorthSeries(accounts, snapshots);
  if (series.length === 0) {
    return (
      <Card className="text-center">
        <h2 className="text-base font-semibold">Nothing to show yet</h2>
        <p className="mx-auto mt-1 max-w-sm text-sm text-slate-600">Save your first check-in and your net worth, trend and breakdown will appear here.</p>
        <Button className="mt-4" onClick={onCheckIn}>
          Do a check-in
        </Button>
      </Card>
    );
  }
  const latest = series[series.length - 1];
  const lastLog = [...logs].sort((a, b) => b.savedAt - a.savedAt)[0];
  return (
    <div className="space-y-4">
      <Hero netWorth={latest.netWorth} month={latest.month} change={changeVsPrevious(series)} lastLog={lastLog} />
      <Trend series={series} />
      <Breakdown accounts={accounts} snapshots={snapshots} month={latest.month} />
      {goals.length > 0 && <AlignmentCard accounts={accounts} snapshots={snapshots} goals={goals} onOpen={onOpenAlignment} />}
      <Card>
        <h2 className="mb-1 text-base font-semibold">Your accounts</h2>
        <p className="mb-2 text-xs text-slate-500">Tap an account to see its history.</p>
        <ul className="divide-y divide-slate-100">
          {accounts.map((a) => (
            <AccountRow key={a.id} account={a} snapshots={snapshots} />
          ))}
        </ul>
      </Card>
    </div>
  );
}
