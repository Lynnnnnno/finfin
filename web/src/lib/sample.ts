import { buildAccount } from "./accounts";
import type { BackupData } from "./backup";
import { addMonths, currentMonth } from "./months";
import type { Account, CheckInLog, Snapshot } from "./db";
import type { Goal } from "./goals";

/** Nine months of invented numbers for "Try with sample data". Nothing here is anyone's real money. */
const MONTHS = 9;

// One row per account, oldest month first. Liabilities are negative.
const BALANCES: Record<string, number[]> = {
  dbs: [3200, 3450, 3300, 3900, 4100, 4000, 4650, 5100, 5700],
  mari: [2000, 2300, 2500, 2700, 2900, 3000, 4800, 5000, 5200],
  syfe: [4000, 4150, 4300, 4250, 4500, 4700, 4900, 5050, 5300],
  moomoo: [5200, 5400, 5300, 5800, 6100, 6000, 6400, 6900, 7400],
  ssb: [5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000],
  card: [-650, -400, -520, -300, -450, -380, -250, -300, -150],
  loan: [-14000, -13800, -13600, -13400, -13200, -13000, -12800, -12600, -12400],
};

export function sampleData(now = new Date()): BackupData {
  const accounts: Account[] = (
    [
      ["dbs", { categoryId: "bank", institutionId: "dbs", accountTypeId: "savings" }],
      ["mari", { categoryId: "bank", institutionId: "maribank", accountTypeId: "savings" }],
      ["syfe", { categoryId: "robo", institutionId: "syfe", accountTypeId: "portfolio" }],
      ["moomoo", { categoryId: "brokerage", institutionId: "moomoo", accountTypeId: "brokerage-account" }],
      ["ssb", { categoryId: "gov", institutionId: null, accountTypeId: "singapore-savings-bond-ssb", customName: "Singapore Savings Bond" }],
      ["card", { categoryId: "credit_card", institutionId: "ocbc", accountTypeId: "credit-card-balance" }],
      ["loan", { categoryId: "loan", institutionId: "moe", accountTypeId: "student---tuition-loan" }],
    ] as const
  ).map(([, input], i) => ({ ...buildAccount(input), id: i + 1, createdAt: now.getTime() - 86_400_000 * 300 }));
  const idOf = (key: string) => Object.keys(BALANCES).indexOf(key) + 1;

  const end = currentMonth(now);
  const months = Array.from({ length: MONTHS }, (_, i) => addMonths(end, i - (MONTHS - 1)));
  const snapshots: Snapshot[] = [];
  const checkins: CheckInLog[] = [];
  let sid = 0;
  months.forEach((month, i) => {
    for (const key of Object.keys(BALANCES)) {
      const note = key === "mari" && i === 6 ? "Year-end bonus went in here" : undefined;
      snapshots.push({ id: ++sid, month, accountId: idOf(key), balance: BALANCES[key][i], ...(note ? { note } : {}) });
    }
    checkins.push({ id: i + 1, month, durationSec: 95 - i * 5, savedAt: now.getTime() - (MONTHS - 1 - i) * 30 * 86_400_000 });
  });

  const goals: Goal[] = [
    { id: 1, name: "Emergency fund", target: 15000, month: addMonths(end, 8), createdAt: now.getTime(), allocations: [{ accountId: idOf("dbs"), percent: 100 }, { accountId: idOf("mari"), percent: 70 }] },
    { id: 2, name: "BTO downpayment", target: 40000, month: addMonths(end, 24), createdAt: now.getTime(), allocations: [{ accountId: idOf("syfe"), percent: 100 }, { accountId: idOf("moomoo"), percent: 100 }, { accountId: idOf("ssb"), percent: 100 }] },
    { id: 3, name: "Holiday", target: 4000, month: addMonths(end, 6), createdAt: now.getTime(), allocations: [{ accountId: idOf("mari"), percent: 30 }] },
  ];
  return { accounts, snapshots, checkins, goals, settings: [] };
}
