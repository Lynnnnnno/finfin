import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { BackupError, MIN_PASSPHRASE, backupFileName, decryptBackup, encryptBackup, summarise, type BackupContents } from "../lib/backup";
import { exportAll, replaceAll } from "../lib/data";
import { db } from "../lib/db";
import { useBackupStatus } from "../lib/useBackupStatus";
import { Button, Card, Input, Label } from "./ui";

const fmtDate = (ms: number) => new Date(ms).toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "numeric" });

function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function StatusLine() {
  const { state, lastBackupAt } = useBackupStatus();
  const text = {
    none: "There is nothing to back up yet.",
    never: "You haven't made a backup yet.",
    changes: `You've added data since your last backup on ${lastBackupAt ? fmtDate(lastBackupAt) : ""}.`,
    stale: `Your last backup, on ${lastBackupAt ? fmtDate(lastBackupAt) : ""}, is over a month old.`,
    ok: `Backed up on ${lastBackupAt ? fmtDate(lastBackupAt) : ""}. Nothing new since.`,
  }[state];
  const warn = state === "never" || state === "changes" || state === "stale";
  return (
    <p className={`mt-1 text-sm ${warn ? "text-amber-800" : "text-slate-600"}`}>
      {warn && <span aria-hidden>! </span>}
      {text}
    </p>
  );
}

function Export() {
  const [pass, setPass] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function run() {
    setError("");
    setDone("");
    if (pass.length < MIN_PASSPHRASE) return setError(`Use a passphrase of at least ${MIN_PASSPHRASE} characters.`);
    if (pass !== again) return setError("The two passphrases don't match.");
    setBusy(true);
    try {
      const file = await encryptBackup(await exportAll(), pass);
      const name = backupFileName();
      download(file, name);
      await db.settings.put({ key: "backup", value: { at: Date.now() } });
      setDone(name);
      setPass("");
      setAgain("");
    } catch (e) {
      setError(e instanceof BackupError ? e.message : "Couldn't make the backup. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="mt-4"
      onSubmit={(e) => {
        e.preventDefault();
        run();
      }}
    >
      <h3 className="text-sm font-semibold text-slate-500">Make a backup</h3>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="bk-pass">Passphrase</Label>
          <Input id="bk-pass" type="password" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="bk-pass2">Type it again</Label>
          <Input id="bk-pass2" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        The file is encrypted with this passphrase, on your device. <b>If you forget it, the backup can't be opened and finfin can't recover it.</b> Keep the file somewhere you control.
      </p>
      <Button type="submit" className="mt-3" disabled={busy}>
        {busy ? "Encrypting…" : "Download backup"}
      </Button>
      {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
      {done && (
        <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Saved as {done}. Store it somewhere safe, and remember the passphrase.
        </p>
      )}
    </form>
  );
}

function Restore() {
  const [file, setFile] = useState<File | null>(null);
  const [pass, setPass] = useState("");
  const [opened, setOpened] = useState<BackupContents | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const mine = useLiveQuery(async () => ({ accounts: await db.accounts.count(), months: new Set((await db.snapshots.toArray()).map((s) => s.month)).size }));

  async function open() {
    setError("");
    setDone(false);
    if (!file) return setError("Choose a backup file first.");
    setBusy(true);
    try {
      setOpened(await decryptBackup(await file.text(), pass));
    } catch (e) {
      setOpened(null);
      setError(e instanceof BackupError ? e.message : "Couldn't open that file.");
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    if (!opened) return;
    setBusy(true);
    try {
      await replaceAll(opened.data);
      await db.settings.put({ key: "backup", value: { at: Date.now() } }); // what is on screen now matches that file
      setOpened(null);
      setFile(null);
      setPass("");
      setDone(true);
    } catch (e) {
      setError(e instanceof BackupError ? e.message : "Couldn't restore. Your existing data was not changed.");
    } finally {
      setBusy(false);
    }
  }

  const sum = opened ? summarise(opened) : null;
  const hasData = !!mine && (mine.accounts > 0 || mine.months > 0);
  return (
    <div className="mt-6 border-t border-slate-100 pt-4">
      <h3 className="text-sm font-semibold text-slate-500">Restore from a backup</h3>
      {!opened && (
        <form
          className="mt-2 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            open();
          }}
        >
          <div>
            <Label htmlFor="rs-file">Backup file</Label>
            <input
              id="rs-file"
              type="file"
              accept=".finfin,application/json"
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>
          <div className="sm:w-1/2">
            <Label htmlFor="rs-pass">Passphrase</Label>
            <Input id="rs-pass" type="password" autoComplete="off" value={pass} onChange={(e) => setPass(e.target.value)} />
          </div>
          <Button type="submit" variant="secondary" disabled={busy}>
            {busy ? "Opening…" : "Open backup"}
          </Button>
        </form>
      )}
      {sum && (
        <div className="mt-2 rounded-lg bg-slate-50 p-3 text-sm">
          <p>
            Backup from <b>{fmtDate(Date.parse(sum.exportedAt))}</b>: {sum.accounts} accounts, {sum.months} months of balances, {sum.goals} goals.
          </p>
          <p className={`mt-1 ${hasData ? "text-amber-800" : "text-slate-600"}`}>
            {hasData ? (
              <>
                <span aria-hidden>! </span>Restoring <b>replaces</b> what is on this device now ({mine!.accounts} accounts, {mine!.months} months). It can't be undone.
              </>
            ) : (
              "This device has no data yet, so nothing will be replaced."
            )}
          </p>
          <div className="mt-3 flex gap-2">
            <Button onClick={apply} disabled={busy}>
              {hasData ? "Replace my data" : "Restore"}
            </Button>
            <Button variant="ghost" onClick={() => setOpened(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
      {done && <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Restored. Your data is back.</p>}
    </div>
  );
}

export default function BackupCard() {
  return (
    <Card>
      <div id="backup" className="-mt-4 pt-4" />
      <h2 className="text-base font-semibold">Backup and restore</h2>
      <StatusLine />
      <p className="mt-1 text-xs text-slate-500">
        Your data lives only in this browser, so a backup is how you keep it safe or move to another device. Backups don't include the AI switch, so restoring never turns AI on.
      </p>
      <Export />
      <Restore />
    </Card>
  );
}
