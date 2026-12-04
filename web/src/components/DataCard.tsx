import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { deleteAll, isEmpty, loadSample } from "../lib/data";
import { db } from "../lib/db";
import { Button, Card } from "./ui";

export default function DataCard({ onSampleLoaded }: { onSampleLoaded: () => void }) {
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const empty = useLiveQuery(async () => (await db.accounts.count()) === 0 && (await db.snapshots.count()) === 0);
  const supported = typeof navigator !== "undefined" && !!navigator.storage?.persisted;

  useEffect(() => {
    if (supported) navigator.storage.persisted().then(setPersisted);
  }, [supported]);

  async function keep() {
    setPersisted(await navigator.storage.persist());
  }
  async function wipe() {
    await deleteAll();
    setConfirming(false);
  }
  async function sample() {
    try {
      if (await isEmpty()) {
        await loadSample();
        onSampleLoaded();
      }
    } catch {
      setError("Couldn't load the sample data.");
    }
  }

  return (
    <Card>
      <h2 className="text-base font-semibold">Your data on this device</h2>

      {supported && (
        <div className="mt-2 text-sm">
          {persisted ? (
            <p className="text-slate-600">
              <span aria-hidden className="text-emerald-700">✓ </span>Your browser has agreed to keep this data. A backup is still the only real protection.
            </p>
          ) : (
            <p className="text-amber-800">
              <span aria-hidden>! </span>Your browser may clear this data if the device is low on space or finfin isn't opened for a while (Safari can do this after about a week).{" "}
              <button type="button" className="font-medium underline" onClick={keep}>
                Ask the browser to keep it
              </button>
              , and make a backup.
            </p>
          )}
        </div>
      )}

      {empty && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <h3 className="text-sm font-semibold text-slate-500">Sample data</h3>
          <p className="mt-1 text-xs text-slate-500">A made-up profile with nine months of balances and three goals, to try everything without entering your own numbers.</p>
          <Button variant="secondary" className="mt-2" onClick={sample}>
            Load sample data
          </Button>
        </div>
      )}

      <div className="mt-4 border-t border-slate-100 pt-4">
        <h3 className="text-sm font-semibold text-slate-500">Delete everything</h3>
        {!confirming ? (
          <>
            <p className="mt-1 text-xs text-slate-500">Removes every account, balance, goal, note and setting from this device.</p>
            <Button variant="danger" className="mt-2 ring-1 ring-rose-200" onClick={() => setConfirming(true)}>
              Delete everything…
            </Button>
          </>
        ) : (
          <div className="mt-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-900">
            <p>
              This deletes all your accounts, balances, goals, notes and settings on this device. <b>It can't be undone</b>, unless you have a backup.
            </p>
            <div className="mt-3 flex gap-2">
              <Button variant="danger" className="bg-white ring-1 ring-rose-300" onClick={wipe}>
                Yes, delete everything
              </Button>
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
    </Card>
  );
}
