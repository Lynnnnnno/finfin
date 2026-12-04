import { useLiveQuery } from "dexie-react-hooks";
import { backupState, type BackupState } from "./backup";
import { lastChangeAt } from "./data";
import { db } from "./db";

/** Whether a backup is due, and when the last one was made. Sample data never needs a backup. */
export function useBackupStatus(): { state: BackupState; lastBackupAt: number | null; ready: boolean } {
  const info = useLiveQuery(async () => {
    const [backup, sample, change] = await Promise.all([db.settings.get("backup"), db.settings.get("sample"), lastChangeAt()]);
    const at = (backup?.value as { at?: number } | undefined)?.at ?? null;
    const isSample = (sample?.value as { active?: boolean } | undefined)?.active === true;
    return { at, change: isSample ? null : change };
  });
  if (!info) return { state: "none", lastBackupAt: null, ready: false };
  return { state: backupState(info.at, info.change), lastBackupAt: info.at, ready: true };
}
