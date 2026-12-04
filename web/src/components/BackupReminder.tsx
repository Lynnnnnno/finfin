import { useState } from "react";
import { useBackupStatus } from "../lib/useBackupStatus";
import { Button, Card } from "./ui";

const fmt = (ms: number) => new Date(ms).toLocaleDateString("en-SG", { day: "numeric", month: "short" });

/** Shown on the recap after a check-in, until the person backs up (or says not now for this visit). */
export default function BackupReminder({ onBackup }: { onBackup: () => void }) {
  const { state, lastBackupAt } = useBackupStatus();
  const [hidden, setHidden] = useState(false);
  if (hidden || state === "none" || state === "ok") return null;
  const text = {
    never: "Your data lives only in this browser. A backup protects it if the browser clears it or you change device.",
    changes: `You've added data since your last backup${lastBackupAt ? ` on ${fmt(lastBackupAt)}` : ""}.`,
    stale: `Your last backup${lastBackupAt ? ` (${fmt(lastBackupAt)})` : ""} is over a month old.`,
  }[state];
  return (
    <Card className="ring-amber-300">
      <p className="text-sm font-medium">Back up your data?</p>
      <p className="mt-1 text-sm text-slate-600">{text}</p>
      <div className="mt-3 flex gap-2">
        <Button onClick={onBackup}>Back up now</Button>
        <Button variant="ghost" onClick={() => setHidden(true)}>
          Not now
        </Button>
      </div>
    </Card>
  );
}
