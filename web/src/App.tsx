import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import AccountsPage from "./components/AccountsPage";
import AddAccountDialog from "./components/AddAccountDialog";
import CheckInForm, { MonthPicker } from "./components/CheckInForm";
import HistoryPage from "./components/HistoryPage";
import { Button, Card } from "./components/ui";
import { db } from "./lib/db";
import { currentMonth } from "./lib/months";

type Tab = "checkin" | "history" | "accounts";
const TABS: { id: Tab; label: string }[] = [
  { id: "checkin", label: "Check-in" },
  { id: "history", label: "History" },
  { id: "accounts", label: "Accounts" },
];

export default function App() {
  const [tab, setTab] = useState<Tab>("checkin");
  const [month, setMonth] = useState(currentMonth());
  const [adding, setAdding] = useState(false);
  const [seed, setSeed] = useState<{ accountId: number; amount: string } | null>(null);

  const accounts = useLiveQuery(() => db.accounts.orderBy("id").toArray());
  const snapshots = useLiveQuery(() => db.snapshots.toArray());
  const logs = useLiveQuery(() => db.checkins.toArray());
  const ready = accounts && snapshots && logs;

  return (
    <div className="mx-auto min-h-screen max-w-2xl px-4 pb-16">
      <header className="flex items-center justify-between py-5">
        <div>
          <h1 className="text-xl font-bold tracking-tight">finfin</h1>
          <p className="text-xs text-slate-500">Your data stays on this device.</p>
        </div>
        <nav className="flex gap-1 rounded-xl bg-slate-200/60 p-1" aria-label="Sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                tab === t.id ? "bg-white shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {ready && (
        <>
          {/* Kept mounted (just hidden) so unsaved rows survive a visit to another tab */}
          <div hidden={tab !== "checkin"}>
            {accounts.length === 0 ? (
              <Card className="text-center">
                <h2 className="text-base font-semibold">Welcome to finfin</h2>
                <p className="mx-auto mt-1 max-w-sm text-sm text-slate-600">
                  Add the accounts you want to track, then enter a balance for each. It takes about two minutes a month.
                </p>
                <Button className="mt-4" onClick={() => setAdding(true)}>
                  Add your first account
                </Button>
                {adding && (
                  <AddAccountDialog
                    onClose={() => setAdding(false)}
                    onAdded={(accountId, amount) => {
                      setSeed({ accountId, amount });
                      setAdding(false);
                    }}
                  />
                )}
              </Card>
            ) : (
              <>
                <MonthPicker
                  month={month}
                  onChange={(m) => {
                    setSeed(null);
                    setMonth(m);
                  }}
                />
                <CheckInForm key={`${month}-${seed?.accountId ?? ""}`} month={month} accounts={accounts} snapshots={snapshots} seed={seed} />
              </>
            )}
          </div>
          {tab === "history" && <HistoryPage snapshots={snapshots} logs={logs} />}
          {tab === "accounts" && <AccountsPage accounts={accounts} />}
        </>
      )}
    </div>
  );
}
