import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { deleteAll, exportAll, isEmpty, loadSample, replaceAll } from "./data";
import { BackupError } from "./backup";
import { db } from "./db";
import { sampleData } from "./sample";

const NOW = new Date("2026-12-04T10:00:00Z");
beforeEach(async () => {
  await deleteAll();
});

describe("loadSample", () => {
  it("loads the sample into an empty device and marks it as sample", async () => {
    await loadSample(NOW);
    expect(await db.accounts.count()).toBe(7);
    expect(await db.snapshots.count()).toBe(63);
    expect((await db.settings.get("sample"))?.value).toEqual({ active: true });
  });
  it("refuses to touch real data", async () => {
    await db.accounts.add({ ...sampleData(NOW).accounts[0], id: undefined });
    await expect(loadSample(NOW)).rejects.toThrow(BackupError);
    expect(await db.accounts.count()).toBe(1);
  });
});

describe("export and restore", () => {
  it("restores exactly what was exported, with the same ids", async () => {
    await replaceAll(sampleData(NOW));
    const before = await exportAll(NOW);
    await deleteAll();
    expect(await isEmpty()).toBe(true);
    await replaceAll(before.data);
    expect((await exportAll(NOW)).data).toEqual(before.data);
  });
  it("replaces what is on the device instead of mixing", async () => {
    await replaceAll(sampleData(NOW));
    const other = sampleData(NOW);
    other.accounts = other.accounts.slice(0, 2);
    other.snapshots = other.snapshots.filter((s) => s.accountId <= 2);
    other.goals = [];
    await replaceAll(other);
    expect(await db.accounts.count()).toBe(2);
    expect(await db.goals.count()).toBe(0);
  });
  it("leaves existing data alone if the backup is bad", async () => {
    await replaceAll(sampleData(NOW));
    const bad = sampleData(NOW);
    bad.snapshots[0].accountId = 999;
    await expect(replaceAll(bad)).rejects.toThrow(BackupError);
    expect(await db.accounts.count()).toBe(7);
  });
});

describe("what is and isn't backed up", () => {
  it("never exports the AI switch or backup bookkeeping", async () => {
    await replaceAll(sampleData(NOW));
    await db.settings.bulkPut([
      { key: "ai", value: { enabled: true } },
      { key: "backup", value: { at: 1 } },
      { key: "thresholds", value: { pct: 5, amount: 300 } },
    ]);
    const keys = (await exportAll(NOW)).data.settings.map((s) => s.key);
    expect(keys).toEqual(["thresholds"]);
  });
  it("a restore keeps this device's AI choice and never switches it on from a file", async () => {
    await db.settings.put({ key: "ai", value: { enabled: false } });
    const data = sampleData(NOW);
    data.settings = [{ key: "ai", value: { enabled: true } }, { key: "thresholds", value: { pct: 5, amount: 300 } }];
    await replaceAll(data);
    expect((await db.settings.get("ai"))?.value).toEqual({ enabled: false });
    expect((await db.settings.get("thresholds"))?.value).toEqual({ pct: 5, amount: 300 });
  });
});

describe("deleteAll", () => {
  it("clears everything, settings included", async () => {
    await loadSample(NOW);
    await db.settings.put({ key: "ai", value: { enabled: true } });
    await deleteAll();
    expect(await db.accounts.count() + (await db.snapshots.count()) + (await db.goals.count()) + (await db.checkins.count()) + (await db.settings.count())).toBe(0);
  });
});
