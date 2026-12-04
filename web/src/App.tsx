import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import AccountsPage from "./components/AccountsPage";
import AddAccountDialog from "./components/AddAccountDialog";
import CheckInForm, { MonthPicker } from "./components/CheckInForm";
import Dashboard from "./components/Dashboard";
import Faq from "./components/Faq";
import LogoMark from "./components/LogoMark";
import Recap from "./components/Recap";
import GoalsPage, { type GoalsView } from "./components/GoalsPage";
import { Button, Card } from "./components/ui";
import { deleteAll, loadSample } from "./lib/data";
import { db } from "./lib/db";
import { currentMonth } from "./lib/months";
import { readAiSettings, readThresholds } from "./lib/settings";
import { wakeServer } from "./lib/aiRecap";

type Tab = "dashboard" | "checkin" | "recap" | "goals" | "accounts" | "faq";
const TABS: { id: Tab; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "checkin", label: "Check-in" },
  { id: "recap", label: "Recap" },
  { id: "goals", label: "Goals" },
  { id: "accounts", label: "Settings" },
  { id: "faq", label: "FAQ" },
];

export default function App() {
  const [chosenTab, setTab] = useState<Tab | null>(null);
  const [month, setMonth] = useState(currentMonth());
  const [recapMonth, setRecapMonth] = useState<string | null>(null);
  const [goalsView, setGoalsView] = useState<GoalsView>("goals");
  const [adding, setAdding] = useState(false);
  const [seed, setSeed] = useState<{ accountId: number; amount: string } | null>(null);

  const accounts = useLiveQuery(() => db.accounts.orderBy("id").toArray());
  const snapshots = useLiveQuery(() => db.snapshots.toArray());
  const logs = useLiveQuery(() => db.checkins.toArray());
  const goals = useLiveQuery(() => db.goals.orderBy("id").toArray());
  const settings = useLiveQuery(() => db.settings.toArray());
  const ready = accounts && snapshots && logs && goals && settings;
  const sampleActive = (settings?.find((s) => s.key === "sample")?.value as { active?: boolean } | undefined)?.active === true;
  const hasData = !!snapshots && snapshots.length > 0;
  const thresholds = readThresholds(settings?.find((s) => s.key === "thresholds")?.value);
  const ai = readAiSettings(settings?.find((s) => s.key === "ai")?.value);

  // Once there is real data, ask the browser not to clear it. It may or may not agree (see Settings).
  useEffect(() => {
    if (hasData && !sampleActive) navigator.storage?.persist?.().catch(() => {});
  }, [hasData, sampleActive]);

  function openBackup() {
    setTab("accounts");
    setTimeout(() => document.getElementById("backup")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  async function startSample() {
    await loadSample();
    setTab("dashboard");
  }

  async function clearSample() {
    if (!confirm("Clear the sample data and start with your own?")) return;
    await deleteAll();
    setTab("checkin");
  }

  // The free server sleeps when idle: wake it early if AI is on. Sends no data.
  useEffect(() => {
    if (ai.enabled) wakeServer();
  }, [ai.enabled]);

  // Until the person picks a tab: the dashboard if they have data, otherwise the check-in.
  const tab: Tab = chosenTab ?? (snapshots && snapshots.length > 0 ? "dashboard" : "checkin");

  return (
    <div className="mx-auto min-h-screen max-w-2xl px-4 pb-16">
      <header className="flex flex-wrap items-center justify-between gap-3 py-5">
        <a href="#intro" className="flex items-center gap-2 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500" title="Replay the intro">
          <LogoMark size={26} />
          <h1 className="text-xl font-bold tracking-tight">finfin</h1>
        </a>
        <nav className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-slate-200/60 p-1" aria-label="Sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? "page" : undefined}
              className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors sm:px-3 ${
                tab === t.id ? "bg-white shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {ready && sampleActive && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
          <span>
            You're looking at <b>sample data</b>. Nothing here is real.
          </span>
          <Button variant="secondary" className="px-3 py-1.5 text-xs" onClick={clearSample}>
            Clear it and start my own
          </Button>
        </div>
      )}

      {ready && (
        <>
          {tab === "dashboard" && (
            <Dashboard
              accounts={accounts}
              snapshots={snapshots}
              logs={logs}
              goals={goals}
              onCheckIn={() => setTab("checkin")}
              onOpenAlignment={() => {
                setGoalsView("alignment");
                setTab("goals");
              }}
            />
          )}
          {/* Kept mounted (just hidden) so unsaved amounts survive a visit to another tab */}
          <div hidden={tab !== "checkin"}>
            {accounts.length === 0 ? (
              <Card className="text-center">
                <h2 className="text-base font-semibold">Welcome to finfin</h2>
                <p className="mx-auto mt-1 max-w-sm text-sm text-slate-600">
                  Add the accounts you want to track, then enter a balance for each. It takes about two minutes a month.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Button onClick={() => setAdding(true)}>Add your first account</Button>
                  <Button variant="secondary" onClick={startSample}>
                    Try with sample data
                  </Button>
                </div>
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
                <CheckInForm
                  key={`${month}-${seed?.accountId ?? ""}`}
                  month={month}
                  accounts={accounts}
                  snapshots={snapshots}
                  seed={seed}
                  onSaved={(m) => {
                    setRecapMonth(m);
                    setTab("recap");
                  }}
                />
              </>
            )}
          </div>
          {tab === "recap" && (
            <Recap
              accounts={accounts}
              snapshots={snapshots}
              goals={goals}
              logs={logs}
              thresholds={thresholds}
              aiEnabled={ai.enabled}
              month={recapMonth}
              onMonth={setRecapMonth}
              onCheckIn={() => setTab("checkin")}
              onOpenSettings={() => setTab("accounts")}
              onOpenBackup={openBackup}
            />
          )}
          {tab === "goals" && <GoalsPage accounts={accounts} snapshots={snapshots} goals={goals} view={goalsView} onView={setGoalsView} />}
          {tab === "accounts" && <AccountsPage accounts={accounts} thresholds={thresholds} ai={ai} onSampleLoaded={() => setTab("dashboard")} />}
          {tab === "faq" && <Faq />}
        </>
      )}
    </div>
  );
}
