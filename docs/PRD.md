# finfin — PRD

finfin is a monthly net-worth check-in for young Singaporeans. You type in your balances once a month in under 2 minutes, and AI tells you whether you're on track for your goals. finfin never stores your data, and investment tracking comes next.

> **Note:** "finfin" is the app's name for now.
>
> **Revision:** this version replaces the earlier statement-upload concept (DBS/OCBC CSV import, transaction categorisation, budgets). That version is in git history.

## 1. Overview and problem

People starting to manage their money don't need every transaction. They need to know once a month whether they're getting closer to their goals. Spreadsheet net-worth templates do this, but they're manual, give no insight and stop at cash. finfin keeps the monthly habit, makes entering numbers instant with AI, explains what changed, and grows into investment tracking.

The problem:

- **Tracking every expense is too much work.** Most beginners give up on expense trackers because logging every transaction is tedious.
- **Money is scattered.** Bank accounts, CPF, SRS, T-bills and SSBs, robo-advisors and brokerages each show their own number, and nothing adds them up.
- **Numbers without meaning.** Even people who track their net worth can't easily tell whether they're on pace for a goal, or why this month went down.
- **Privacy fear.** Many people won't connect bank accounts or upload statements to an unknown app.

## 2. Goals and success metrics

### Goals

1. A monthly check-in that takes under 2 minutes.
2. One number for total net worth across every account and asset.
3. Users always know whether each goal is on track, and why things changed.
4. Nothing is stored on finfin's servers.

### Success metrics

The targets below are proposals, to be confirmed after the first round of user testing.

| Metric | Proposed target | How it's measured |
| --- | --- | --- |
| Time to complete a monthly check-in | < 2 minutes | Timed in the app (stored locally) and in user testing |
| One-line entry parsed correctly | ≥ 95% of fields | Evaluation set of 100+ sample entries |
| Monthly recap numbers correct | 100% | Recap figures checked against the calculated values |
| Testers who say they'd check in again next month | ≥ 70% | Post-test survey |
| Testers who can say whether they're on track for their goal | ≥ 80% | Post-test question |

## 3. Target users

**Primary:** Singapore students with part-time income and fresh grads in their first jobs. They have little money to play with, a few accounts (a spending account, a savings account, CPF, maybe a robo-advisor), and a goal they care about, such as an emergency fund, a BTO downpayment, a car or a wedding.

**Job to be done:** "Once a month, I want to see if I'm moving toward my goal and what to change, without logging every coffee."

**Next:** young investors who hold a few stocks and ETFs and want one view across their bank accounts, CPF and investments.

## 4. Features — v1 (monthly check-in)

### Must-have

- [ ] **Account setup:** add accounts from SG presets (DBS/POSB, OCBC, UOB, digital banks, CPF OA/SA/MA, SRS, T-bills/SSBs, robo-advisor, brokerage, crypto) or custom ones. Each is tagged as an asset or a liability (loans, card balances), and as cash, CPF, invested or other.
- [ ] **Monthly check-in:** a form pre-filled with the most recent entered values, so the user only changes what moved. They can check in for the current month or fill in a past month. Only what the user enters is saved: a skipped month stays empty, with no filled-in values and no nagging.
- [ ] **One-line AI entry:** type "DBS 4.2k, OCBC 12k, CPF OA 18.5k, owe 500 on card". AI turns it into the right fields, and the user confirms before anything is saved. If the AI is slow or unreachable, the form is always available.
- [ ] **Net worth dashboard:**
  - total net worth and the month-on-month change
  - a trend line
  - a breakdown by type (cash, CPF, invested, liabilities)
  - each account's history
- [ ] **Goals:** a name, target amount, target date, and which accounts count toward it, chosen by the user for each goal (e.g. "BTO downpayment — $30,000 by Dec 2028, counts OCBC + CPF OA"). Progress is the sum of the chosen accounts' latest balances. The app shows progress, the monthly amount needed and whether it's on track, ahead or behind. CPF balances are typed in by the user like any other account; finfin does not track CPF contributions (see section 8).
- [ ] **AI monthly recap:** generated after each check-in. It covers what changed and by how much, the biggest mover, goal status and one suggestion. If an account moves by more than both the percentage and the dollar threshold (defaults 10% and $500, editable in settings), it asks "What happened?" and saves the answer as a note on that account's snapshot for the month.
- [ ] **Ask finfin:** questions about the user's own history, e.g. "How much has my cash grown since March?" or "When do I hit $50k at this pace?"
- [ ] **Backup and restore:** export a backup file protected by a passphrase, and import it on any device. The app shows when the last backup was made.
- [ ] **Sample data:** "Try with sample data" loads a fake profile so anyone can see the dashboard and recap without entering real numbers (used in Flow 1, demos and tests).
- [ ] **Evaluation set and harness:** the 100+ sample entries, recap-number check and tool-selection test set are built alongside the features they test, not after (see section 9).

### Nice-to-have (v1.5)

- [ ] **What-if planner:** e.g. "If I save $300 more a month, when do I reach my goal?" This also enables the `what_if` tool in Ask finfin.
- [ ] **Health checks:** how many months of expenses the emergency fund covers (the user enters monthly expenses once), cash vs invested ratio, and debt ratio.
- [ ] **Monthly reminder:** a downloadable calendar (.ics) event that repeats each month.
- [ ] **Milestones:** e.g. "You crossed $10k net worth!"
- [ ] **CSV export:** net worth and per-account history as CSV, for the Power BI net-worth report.
- [ ] Evaluation results published in the README.

## 5. Features — v2 (investment tracking)

- [ ] **Holdings:** the user enters ticker, units, average cost and currency for each stock or ETF. This covers SGX and US-listed holdings. Holdings belong to a brokerage account; once an account has holdings, its balance is calculated from them and is no longer typed in (avoids counting it twice).
- [ ] **Live prices:** fetched from a free market-data API through the backend and cached. Values are converted to SGD at the latest exchange rate.
- [ ] **Portfolio view:**
  - total value, unrealised profit/loss, and return %
  - allocation by asset class, region and currency
- [ ] **Into net worth:** investment value flows into net worth automatically. Each check-in saves a snapshot of the portfolio value.
- [ ] **Manual-value assets:** CPF, SRS, SSBs and robo-advisor balances stay as monthly entered values.
- [ ] **AI portfolio recap:** what moved the portfolio this month and concentration warnings (e.g. "one stock is 40% of your portfolio"). It describes facts only and never recommends buying or selling.
- [ ] **Optional Google Drive sync** (see section 8).
- [ ] **Later (v3):** import CSV exports from brokerages (e.g. IBKR, moomoo, Tiger) and log dividends.

## 6. Non-goals

- Storing user data on finfin's servers, including user accounts and server databases.
- Bank or brokerage connections (SGFinDex, open banking APIs, login scraping).
- Transaction-level expense tracking or statement uploads.
- Buy/sell recommendations or naming specific products to invest in.
- Executing trades or moving money.
- Tax calculations.

## 7. User flows

### Flow 1 — First run (goal: under 3 minutes)

1. The user opens finfin and either clicks "Try with sample data" or "Start".
2. They add accounts from the presets.
3. They enter this month's balances, by typing one line or filling in the form.
4. They set one goal.
5. The dashboard and first recap appear.
6. finfin offers to download the monthly reminder and to export a backup.

### Flow 2 — Monthly check-in

1. The reminder fires and the user opens finfin.
2. They type one line, e.g. "DBS 4.5k, OCBC 12.3k, CPF OA 19k".
3. They confirm the parsed values.
4. The recap shows what changed, the biggest mover and goal status. If something is unusual, finfin asks why and saves the answer as a note.
5. finfin prompts the user to export a backup.

### Flow 3 — Ask finfin

1. The user asks, e.g., "When will I hit $30k at this pace?"
2. AI decides which calculation is needed.
3. Code runs the calculation on the user's local data.
4. AI explains the result in plain language and shows the numbers.

### Flow 4 — Investments (v2)

1. The user adds holdings (ticker, units, average cost).
2. Live prices load and values are converted to SGD.
3. The portfolio view and allocation appear.
4. The portfolio value flows into that month's net worth.

## 8. Data and privacy

finfin is local-first: user data lives only on the user's device, or in storage the user owns. finfin's servers never store it. Some data does leave the device to reach the AI (see "What the AI sees"), so the app says "never stores", not "never leaves".

- **Where data lives:** IndexedDB in the user's browser. There are no user accounts and no database. The app asks the browser for persistent storage, and shows a warning if it is refused, because browsers (Safari in particular) can clear site data after a period of inactivity, which matters for a monthly app.
- **Backup:** an export file encrypted with a passphrase the user chooses (AES-GCM through the browser's built-in Web Crypto API, with the key derived from the passphrase using PBKDF2 and a high iteration count). The user keeps it wherever they like. Backup files are never committed to git.
- **Sync (v2, optional):** the user signs in with Google and finfin saves one file to their own Google Drive, using a permission scope that only covers files finfin created.
- **What the AI sees:** account labels and amounts only, never real names, account numbers or NRIC. Because users type free text (one-line entry, Ask finfin questions, custom account names, month notes), that text is redacted in the browser before it is sent: NRIC/FIN, phone numbers, emails and long digit runs are removed.
- **Backend logging:** the backend only passes requests on to the LLM and the price API. It does not log request bodies.
- **Bring your own key (optional):** a setting lets users paste their own LLM key, so requests go straight from their browser to the provider.
- **Local-only mode:** a toggle turns off all AI. Check-ins, the dashboard and goals still work.
- **Delete everything:** one button clears all local data.
- **CPF:** finfin never connects to CPF and does not track contributions. CPF OA/SA/MA are accounts whose balances the user types in from their own CPF statement or app, so the numbers stay on the user's side and finfin cannot check them.

The privacy promise shown in the app: "finfin never stores your data. It lives on your device or in your own Google Drive."

## 9. AI design and guardrails

The core rule: the LLM interprets and explains, and code does all the arithmetic. The LLM never calculates a figure the user sees.

| AI feature | How it works | How it's checked |
| --- | --- | --- |
| One-line entry | The LLM returns JSON `{account, amount}` matched to the user's account list. The user confirms before saving. | Field accuracy on 100+ sample entries (slang like "4.2k", typos, "owe 500") |
| Monthly recap | Code calculates every change and goal status. The LLM writes the summary from those numbers only. | Every number in the recap must match a calculated value; checked automatically |
| Ask finfin | The LLM picks a tool (`get_history`, `project_goal`, `compare_months`, and `what_if` from v1.5). Code runs it, and the LLM explains the result. | Tool-selection accuracy on a set of test questions |
| Unusual-month prompt | Code flags any account whose balance moves by more than both the percentage and the dollar threshold in settings (defaults 10% and $500), and the LLM writes the question to ask the user. | Manual review |

### Guardrails

- No buy/sell advice and no naming specific products. Investment questions get general information only.
- Every advice-style answer ends with "General guidance, not financial advice."
- If the LLM can't be reached, the app falls back to a template recap with the same numbers. Check-ins never depend on AI.
- The free backend can take about a minute to wake after being idle. One-line entry has a short timeout (about 10 seconds), after which the form is shown, so the 2-minute target holds. The app can send a wake-up request when it opens.

## 10. Technical approach

Everything runs on free tiers. The backend is stateless: it has no database and keeps nothing between requests.

| Layer | Choice |
| --- | --- |
| Frontend | React + TypeScript, Vite, Tailwind, shadcn/ui, Recharts; hosted on Vercel |
| Local data | IndexedDB via Dexie; Web Crypto (AES-GCM) for encrypted backups |
| Backend | Python FastAPI, stateless, hosted on Render free. It forwards LLM and price requests, and keeps API keys out of the browser. |
| LLM | Groq free tier, with JSON output and tool calling, validated with Pydantic. Check Groq's current data-use terms before launch. |
| Market data (v2) | A free price API plus an exchange-rate API, cached on the backend to stay within free limits |
| Quality | Vitest, pytest, and an evaluation script for entry parsing, recap numbers and tool choice; all run in GitHub Actions CI |
| BI | Export to CSV for a Power BI net-worth report (v1.5) |

### Data model

- **accounts:** id, name, institution, type (asset or liability), class (cash, CPF, invested, other), currency
- **snapshots:** month, account_id, balance, note (the answer to "What happened?"). One row only for months the user entered. Months with no entry have no rows.
- **goals:** name, target, date, account_ids
- **settings:** local-only mode, own LLM key, last backup date, reminder preference, unusual-move thresholds (percentage and dollar amount, defaults 10% and $500), monthly expenses (v1.5)
- **holdings (v2):** ticker, units, avg_cost, currency, account_id
- **prices (v2):** cached in memory only

v1 balances are in SGD. A non-SGD account needs an exchange rate, which arrives with v2; until then, users enter the SGD value.

## 11. Release plan

| Release | What ships | Rough effort | Done when |
| --- | --- | --- | --- |
| v1 | Accounts, monthly check-in, one-line entry, dashboard, goals, AI recap, Ask finfin, encrypted backup, sample data, evaluation set | ~1 week (to be re-estimated, see note) | 5 testers complete two check-ins (one past month, one current month) |
| v1.5 | What-if planner, health checks, .ics reminder, milestones, CSV export, evaluation results in the README | ~3 days | Evaluation targets met |
| v2 | Investments: holdings, live prices, conversion to SGD, allocation, portfolio recap; optional Google Drive sync | ~1 week | Portfolio value flows into net worth correctly |
| v3 | Brokerage CSV import, dividends | Later | — |

**Note:** the v1 list is eight features plus the evaluation harness and CI. Re-estimate after the first build slice (see Next steps).

### Next steps (build order)

1. ~~Settle the open questions that change the data model~~ (done: goal accounts, late check-ins, unusual-move threshold; see section 12).
2. Build the evaluation set for one-line entry and tune the prompt on it. This is the riskiest AI feature, and the 95% target gates it.
3. Data model, Dexie, account setup, and the check-in form (no AI). This is already a usable product.
4. Dashboard and goals, all calculated in code.
5. Template recap first, then the LLM recap with the automatic number check.
6. One-line entry in the UI, with form fallback.
7. Ask finfin with the three v1 tools.
8. Encrypted backup, restore and sample data.
9. Test with 5 people. Ask the positioning question directly.

## 12. Open questions

### Decided

- [x] **Goal accounts:** the user chooses which accounts count toward each goal, since it depends on the goal. CPF is manual balance entry only, with no contribution tracking, because CPF data is sensitive and finfin has no way to check it. The account picker shows a short hint that CPF funds usually can't be withdrawn freely.
- [x] **Late check-ins:** only what the user enters is saved. A skipped month stays empty and there is no reminder to catch up. Bank statements show spending, not the remaining balance, so finfin can't fill the gap. Consequences: the trend line joins the months that exist, "change" compares with the last entered month and says which month that was (e.g. "vs Aug"), and goal projections use real dates between entries.
- [x] **Unusual move:** the "What happened?" prompt appears only when both are true: the account's move is over the percentage threshold and over the dollar threshold. Defaults are 10% and $500, and the user can change both in settings. The answer is stored as a note on that snapshot.

### Still open

- [ ] **Backups:** how hard should finfin push them, given that data is lost if the browser is cleared?
  *Proposed:* prompt after every check-in, show the date of the last backup, and warn if it is more than 1 month old.
- [ ] **Price API:** which free provider covers both SGX and US tickers within its free limits? Check before v2.
- [ ] **Positioning:** is AI entry + recap enough reason to switch from a spreadsheet template? Ask testers directly.
