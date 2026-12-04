import Dexie, { type Table } from "dexie";
import type { AssetClass, Kind } from "./catalogue";
import { toAllocations, type Allocation, type Goal } from "./goals";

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

/** Simple key-value settings, kept on this device. */
export interface Setting {
  key: string;
  value: unknown;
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
  settings!: Table<Setting, string>;

  constructor() {
    super("finfin");
    this.version(1).stores({
      accounts: "++id, categoryId",
      snapshots: "++id, month, accountId, &[month+accountId]",
      checkins: "++id, &month",
    });
    this.version(2).stores({ goals: "++id" });
    // v3: goals count a share of each account instead of the whole balance
    this.version(3)
      .stores({ goals: "++id" })
      .upgrade((tx) =>
        tx
          .table("goals")
          .toCollection()
          .modify((g: { accountIds?: number[]; allocations?: Allocation[] }) => {
            if (g.accountIds && !g.allocations) g.allocations = toAllocations(g.accountIds);
            delete g.accountIds;
          }),
      );
    this.version(4).stores({ settings: "key" });
  }
}

export const db = new FinfinDB();
