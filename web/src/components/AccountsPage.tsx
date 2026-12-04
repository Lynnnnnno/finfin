import { useState } from "react";
import { db, type Account } from "../lib/db";
import type { AiSettings as Ai, Thresholds } from "../lib/settings";
import AiSettings from "./AiSettings";
import BackupCard from "./BackupCard";
import DataCard from "./DataCard";
import AddAccountDialog from "./AddAccountDialog";
import ThresholdSettings from "./ThresholdSettings";
import { Button, Card } from "./ui";

export default function AccountsPage({ accounts, thresholds, ai, onSampleLoaded }: { accounts: Account[]; thresholds: Thresholds; ai: Ai; onSampleLoaded: () => void }) {
  const [adding, setAdding] = useState(false);

  async function remove(a: Account) {
    if (!confirm(`Remove ${a.name}? Its saved balances will be deleted too.`)) return;
    await db.transaction("rw", db.accounts, db.snapshots, db.goals, async () => {
      await db.snapshots.where("accountId").equals(a.id!).delete();
      await db.accounts.delete(a.id!);
      // a removed account stops counting toward any goal
      for (const g of await db.goals.toArray()) {
        if (g.allocations.some((x) => x.accountId === a.id)) await db.goals.update(g.id!, { allocations: g.allocations.filter((x) => x.accountId !== a.id) });
      }
    });
  }

  return (
    <div className="space-y-4">
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-semibold">Your accounts</h2>
        <Button onClick={() => setAdding(true)}>+ Add account</Button>
      </div>
      {accounts.length === 0 ? (
        <p className="text-sm text-slate-500">No accounts yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {accounts.map((a) => (
            <li key={a.id} className="flex items-center justify-between py-2.5">
              <div>
                <div className="text-sm font-medium">{a.name}</div>
                <div className="text-xs text-slate-500">
                  {a.kind === "liability" ? "Owed" : "Asset"} · {a.class} · {a.accountTypeName}
                </div>
              </div>
              <Button variant="danger" onClick={() => remove(a)}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      {adding && <AddAccountDialog showAmount={false} onClose={() => setAdding(false)} onAdded={() => setAdding(false)} />}
    </Card>
    <ThresholdSettings thresholds={thresholds} />
    <AiSettings ai={ai} />
    <BackupCard />
    <DataCard onSampleLoaded={onSampleLoaded} />
    </div>
  );
}
