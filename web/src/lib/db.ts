import Dexie, { type Table } from "dexie";
import type { AssetClass, Kind } from "./catalogue";
import type { Goal } from "./goals";

export interface Account {
  id?: number;
  categoryId: string;
  institutionId: string | null;
  institutionName: string | null; // the custom name when "Other" was chosen
  accountTypeId: string;
  accountTypeName: string;
  nickname?: string;
  name: string; // display name, derived when the account is created
  kind: Kind;
  class: AssetClass;
  currency: "SGD";
  createdAt: number;
}

/** balance is signed: liabilities are stored negative. */
export interface Snapshot {
  id?: number;
  month: string; // YYYY-MM
  accountId: number;
  balance: number;
  note?: string;
}

/** How long each check-in took, stored locally to measure the 2-minute target. */
export interface CheckInLog {
  id?: number;
  month: string;
  durationSec: number;
  savedAt: number;
}

class FinfinDB extends Dexie {
  accounts!: Table<Account, number>;
  snapshots!: Table<Snapshot, number>;
  checkins!: Table<CheckInLog, number>;
  goals!: Table<Goal, number>;

  constructor() {
    super("finfin");
    this.version(1).stores({
      accounts: "++id, categoryId",
      snapshots: "++id, month, accountId, &[month+accountId]",
      checkins: "++id, &month",
    });
    this.version(2).stores({ goals: "++id" });
  }
}

export const db = new FinfinDB();
