import { BackupError, EXCLUDED_SETTINGS, type BackupContents, type BackupData, validateBackup } from "./backup";
import { db } from "./db";
import { sampleData } from "./sample";

/** What's on this device, in the shape that gets backed up. */
export async function exportAll(now = new Date()): Promise<BackupContents> {
  const [accounts, snapshots, checkins, goals, settings] = await Promise.all([
    db.accounts.toArray(),
    db.snapshots.toArray(),
    db.checkins.toArray(),
    db.goals.toArray(),
    db.settings.toArray(),
  ]);
  return {
    app: "finfin",
    schema: 1,
    exportedAt: now.toISOString(),
    data: { accounts, snapshots, checkins, goals, settings: settings.filter((s) => !EXCLUDED_SETTINGS.has(s.key)) },
  };
}

/** Replaces everything on this device. All or nothing: a failure leaves the existing data untouched. */
export async function replaceAll(data: BackupData, keepSettings: string[] = ["ai", "backup"]): Promise<void> {
  validateBackup({ app: "finfin", schema: 1, exportedAt: "", data }); // never write unchecked data
  await db.transaction("rw", [db.accounts, db.snapshots, db.checkins, db.goals, db.settings], async () => {
    const kept = (await db.settings.toArray()).filter((s) => keepSettings.includes(s.key));
    await Promise.all([db.accounts.clear(), db.snapshots.clear(), db.checkins.clear(), db.goals.clear(), db.settings.clear()]);
    await db.accounts.bulkAdd(data.accounts);
    await db.snapshots.bulkAdd(data.snapshots);
    await db.checkins.bulkAdd(data.checkins);
    await db.goals.bulkAdd(data.goals);
    await db.settings.bulkAdd([...data.settings.filter((s) => !EXCLUDED_SETTINGS.has(s.key)), ...kept]);
  });
}

/** One button: clears every table, including settings. */
export async function deleteAll(): Promise<void> {
  await db.transaction("rw", [db.accounts, db.snapshots, db.checkins, db.goals, db.settings], async () => {
    await Promise.all([db.accounts.clear(), db.snapshots.clear(), db.checkins.clear(), db.goals.clear(), db.settings.clear()]);
  });
}

export async function isEmpty(): Promise<boolean> {
  return (await db.accounts.count()) === 0 && (await db.snapshots.count()) === 0;
}

/** Loads the sample profile. Refuses if there is real data, so it can never overwrite someone's numbers. */
export async function loadSample(now = new Date()): Promise<void> {
  if (!(await isEmpty())) throw new BackupError("Sample data can only be loaded when there is no data yet.");
  await replaceAll(sampleData(now));
  await db.settings.put({ key: "sample", value: { active: true } });
}

/** The most recent time the person entered or changed data. Used to decide when to remind about a backup. */
export async function lastChangeAt(): Promise<number | null> {
  const [checkins, accounts, goals] = await Promise.all([db.checkins.toArray(), db.accounts.toArray(), db.goals.toArray()]);
  const times = [...checkins.map((c) => c.savedAt), ...accounts.map((a) => a.createdAt), ...goals.map((g) => g.createdAt)];
  return times.length ? Math.max(...times) : null;
}
