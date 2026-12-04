# finfin — PRD

finfin is a monthly net-worth check-in for young Singaporeans. You enter your balances once a month in under 2 minutes, and AI tells you whether you're on track for your goals. finfin never stores your data, and investment tracking comes next.

> **Note:** "finfin" is the app's name for now.
>
> **Revision:** this version replaces the earlier statement-upload concept (DBS/OCBC CSV import, transaction categorisation, budgets). That version is in git history.

## 1. Overview and problem

People starting to manage their money don't need every transaction. They need to know once a month whether they're getting closer to their goals. Spreadsheet net-worth templates do this, but they're manual, give no insight and stop at cash. finfin keeps the monthly habit, makes entering numbers quick with a fixed list of Singapore accounts, explains what changed, and grows into investment tracking.

The problem:

- **Tracking every expense is too much work.** Most beginners give up on expense trackers because logging every transaction is tedious.
- **Money is scattered.** Bank accounts, SRS, T-bills and SSBs, robo-advisors and brokerages each show their own number, and nothing adds them up.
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
| Accounts found in the list, without using "Other" | ≥ 90% of accounts | Counted locally during user testing |
| Monthly recap numbers correct | 100% | Recap figures checked against the calculated values |
| Testers who say they'd check in again next month | ≥ 70% | Post-test survey |
| Testers who can say whether they're on track for their goal | ≥ 80% | Post-test question |

## 3. Target users

**Primary:** Singapore students with part-time income and fresh grads in their first jobs. They have little money to play with, a few accounts (a spending account, a savings account, maybe a robo-advisor), and a goal they care about, such as an emergency fund, a BTO downpayment, a car or a wedding.

**Job to be done:** "Once a month, I want to see if I'm moving toward my goal and what to change, without logging every coffee."

**Next:** young investors who hold a few stocks and ETFs and want one view across their bank accounts and investments.

## 4. Features — v1 (monthly check-in)

### Must-have

- [ ] **Intro page (home):** the home page is a short intro **shown once per device**, and the app lives at `#app`. After the first time (the scroll ends, or the user skips), returning visitors open straight into the app; the "seen" flag is kept in browser storage, separate from the app's data, so "Delete everything" does not bring the intro back. The logo in the app header replays it at `#intro`.
  - *Look:* light and friendly. Warm cream with soft peach, lavender, sky and butter-yellow colour, white cards, and a multi-colour ring as the logo. The app's own accent (buttons, focus outlines) is indigo to match. Green is kept only where it means "good" (ahead or on track, upward changes, saved).
  - *Motion:* calm, with no rotation, no sideways movement and no spiral line. Four cards are layered in front of the logo (what finfin is, one net worth number, goals, privacy). Scrolling zooms gently toward the logo: the card being read grows slightly and fades as you pass through it while the next comes up from behind in a soft crossfade, so the screen is never empty and never more than two cards are visible. After the last card the logo settles at the centre and grows until its hole fills the screen and the live app shows through it.
  - *Rules:* a "Skip to the app" button is always there; a direct link to `#app` and a reload inside the app skip the intro; Back from the app returns to the top of the intro and never re-enters by itself; people who ask their device for reduced motion get the same words as a plain page with an "Open finfin" button. No animation library: the motion is a few tested formulas (`web/src/lib/zoom.ts`).
- [ ] **Account setup:** the user adds accounts by choosing from a fixed list of Singapore accounts, not by typing names (list in [web/src/data/sg-accounts.json](../web/src/data/sg-accounts.json)). They pick a category, then an institution, then an account type, e.g. Banks → MariBank → Savings, or Brokerages → moomoo → Brokerage account.
  - Categories: banks, digital banks and wallets (DBS, POSB, OCBC, UOB, Standard Chartered, Citibank, HSBC, Maybank, CIMB, RHB, Bank of China, ICBC, GXS Bank, MariBank, Trust Bank, Revolut, Wise, YouTrip, GrabPay); brokerages (moomoo, Tiger, Interactive Brokers, Webull, Saxo, FSMOne, POEMS, OCBC Securities, UOB Kay Hian, CGS International, DBS Vickers, Maybank Securities, Gotrade); robo-advisors (Syfe, StashAway, Endowus, AutoWealth, MoneyOwl, Kristal.AI); government securities (SSB, T-bills, SGS bonds); crypto; credit cards; loans; buy now pay later; other assets.
  - Asset or liability, and cash, invested or other, are set automatically by the account type, so the user never tags them.
  - Every category has an "Other" choice with a custom name, so nobody is stuck if their provider isn't listed. CPF is not in v1 (see "Later, optional" below).
- [ ] **Monthly check-in:** a list of rows, each with an **account dropdown** (the user's own accounts, e.g. OCBC Savings) and an **amount** (e.g. OCBC, 1200; DBS, 3000). Rows start pre-filled with the most recent entered amounts, so the user only changes what moved, and "Add account" opens the setup picker without leaving the page. Liabilities (cards, loans) are entered as the amount owed and counted as negative. They can check in for the current month or fill in a past month. Only what the user enters is saved: a skipped month stays empty, with no filled-in values and no nagging.
- [ ] **Net worth dashboard:**
  - total net worth and the month-on-month change
  - a trend line
  - a breakdown by type (cash, invested, liabilities)
  - each account's history
- [ ] **Goals:** a name, target amount, target date, and which accounts count toward it, chosen by the user for each goal (e.g. "BTO downpayment — $30,000 by Dec 2028, counts OCBC + GXS"). A user can have several goals, and an account can feed more than one goal by giving each goal a percentage share of it (e.g. MariBank 60% to the emergency fund, 40% to a holiday). Progress is the sum of each chosen account's latest balance times its share. The app shows progress, the monthly amount needed and whether it's on track, ahead or behind.
- [ ] **Goal alignment:** a page (under Goals) and a summary card on the dashboard. It shows a grid of accounts against goals with editable shares, how much of each account is not assigned to any goal, a warning if an account's shares add to more than 100% (the same money would count twice), and whether the goals can be funded together: the combined monthly amount all open goals need against the pace savings are currently growing at. "Split evenly" fixes an over-assigned account. New goals default to the share of an account that other goals have not used, and a goal cannot be saved if it takes an account over 100%.
- [ ] **Monthly recap:** shown right after each check-in, and available for any past month. It covers what changed and by how much, the biggest mover, goal status and one suggestion. Every figure is calculated in code. It is built in two steps: a **template version** that assembles the text from the calculated numbers (always available, and the fallback if AI can't be reached), then an **AI version** that only rewrites the same numbers into friendlier prose.
  - *What changed* is compared with the last month the user entered, and the recap says which month that was. If an account entered last time is missing this month, the recap warns that net worth may look lower than it is.
  - *One suggestion* is chosen by rule, most important first: money counted toward more than one goal; all goals together needing more than the current pace; one goal behind pace (with the extra monthly amount that would fix it); a goal past its date; money not assigned to any goal; otherwise "keep going". With only one month of data it says to check in again, never "on track". Advice-style text ends with "General guidance, not financial advice."
  - *Unusual moves:* if an account moves by more than both the percentage and the dollar threshold (defaults 10% and $500, editable on the Settings tab), the recap asks "What happened?" and saves the answer as a note on that account's snapshot for the month. Notes stay on the device and show in the account's history.
  - *AI version (built):* opt-in, **off by default**, switched on under "AI summary" on the Settings tab (this is the local-only switch: off means nothing is ever sent). The template shows straight away and the AI text replaces it only if it arrives and passes the checks, so a check-in never waits for AI. The browser sends only already-formatted figures plus account and goal names (identifiers removed first), never the user's notes or other months. The server adds the AI key, asks Groq for JSON, checks every figure and for trading words, retries once with feedback, and otherwise returns an error so the app falls back to the template. It stores and logs nothing.
  - *Number check:* every dollar amount and percentage in a recap text must match a value the code calculated. This is checked automatically, and the template recap is tested against it.
- [ ] **Ask finfin:** questions about the user's own history, e.g. "How much has my cash grown since March?" or "When do I hit $50k at this pace?"
- [ ] **Backup and restore:** (Settings tab) export one backup file protected by a passphrase, and import it on any device.
  - *Encryption:* AES-256-GCM through the browser's Web Crypto API, with the key derived from the passphrase by PBKDF2-SHA256 at 600,000 iterations and a fresh random salt and IV for every file. The file header is authenticated, so editing it makes opening fail. The passphrase must be at least 8 characters and is typed twice. A forgotten passphrase cannot be recovered, and the screen says so.
  - *What is in it:* accounts, balances and notes, check-in timings, goals and the recap thresholds. The AI switch and backup bookkeeping are left out, so a restore can never turn on sending data.
  - *Restore:* the user picks the file and passphrase, sees a summary (date, accounts, months, goals) and what will be replaced, then confirms. It replaces what is on the device, all or nothing, and the file is checked completely (shapes, links between accounts, balances and goals) before anything is written. Merging is out of scope.
  - *Reminders (decision on the open question):* after each check-in the recap offers "Back up now" until a backup newer than the latest data exists, and the Settings tab shows the date of the last backup and warns if it is over 30 days old. Sample data never triggers reminders.
  - *Storage:* the app asks the browser to keep the data (`navigator.storage.persist`) once there is real data, and Settings says whether the browser agreed, because browsers can clear site data.
- [ ] **Delete everything:** one button on the Settings tab, behind a confirmation, clears every table including settings.
- [ ] **Sample data:** "Try with sample data" on the first screen (and in Settings) loads a fake profile (seven accounts, nine months ending in the current month, three goals that share an account, one unusual move with a note) so anyone can see the dashboard and recap without entering real numbers. It can only be loaded when the device has no data, shows a banner while active, and "Clear it and start my own" removes it. Used in Flow 1, demos and tests.
- [ ] **Evaluation set and harness:** the recap-number check and the tool-selection test set are built alongside the features they test, not after (see section 9).

### Nice-to-have (v1.5)

- [ ] **What-if planner:** e.g. "If I save $300 more a month, when do I reach my goal?" This also enables the `what_if` tool in Ask finfin.
- [ ] **Health checks:** how many months of expenses the emergency fund covers (the user enters monthly expenses once), cash vs invested ratio, and debt ratio.
- [ ] **Monthly reminder:** a downloadable calendar (.ics) event that repeats each month.
- [ ] **Milestones:** e.g. "You crossed $10k net worth!"
- [ ] **CSV export:** net worth and per-account history as CSV, for the Power BI net-worth report.
- [ ] Evaluation results published in the README.
- [ ] **Later, optional: one-line AI entry.** Type or paste "DBS 4.2k, OCBC 12k, owe 500 on card" and AI fills the rows for the user to confirm. Dropped from v1 because dropdown rows are fast enough and need no AI. The evaluation set for it is already built and parked (see eval/README.md).
- [ ] **Later, optional: CPF accounts (OA/SA/MA).** Turned on in settings, manual balance entry only. Goals can then count them, with a hint that CPF funds usually can't be withdrawn freely. The evaluation set already has CPF cases for this (see eval/README.md).

## 5. Features — v2 (investment tracking)

- [ ] **Holdings:** the user enters ticker, units, average cost and currency for each stock or ETF. This covers SGX and US-listed holdings. Holdings belong to a brokerage account; once an account has holdings, its balance is calculated from them and is no longer typed in (avoids counting it twice).
- [ ] **Live prices:** fetched from a free market-data API through the backend and cached. Values are converted to SGD at the latest exchange rate.
- [ ] **Portfolio view:**
  - total value, unrealised profit/loss, and return %
  - allocation by asset class, region and currency
- [ ] **Into net worth:** investment value flows into net worth automatically. Each check-in saves a snapshot of the portfolio value.
- [ ] **Manual-value assets:** SRS, SSBs and robo-advisor balances stay as monthly entered values.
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
2. They add accounts by picking from the fixed list.
3. They enter this month's balances in the account and amount rows.
4. They set one goal.
5. The dashboard and first recap appear.
6. finfin offers to download the monthly reminder and to export a backup.

### Flow 2 — Monthly check-in

1. The reminder fires and the user opens finfin.
2. They update the amount next to each account (DBS, OCBC, Syfe...), and add a row for anything new.
3. They review the rows and save.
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
- **What the AI sees:** account labels and amounts only, never real names, account numbers or NRIC. Account names come from the fixed list, so most data sent is not free text. The free text that remains (Ask finfin questions, "Other" account names, month notes) is redacted in the browser before it is sent: NRIC/FIN, phone numbers, emails and long digit runs are removed.
- **Backend logging:** the backend only passes requests on to the LLM and the price API. It does not log request bodies.
- **Bring your own key (optional):** a setting lets users paste their own LLM key, so requests go straight from their browser to the provider.
- **Local-only mode:** a toggle turns off all AI. Check-ins, the dashboard and goals still work.
- **Delete everything:** one button clears all local data.
- **CPF:** not supported in v1. If it is added later as an optional account type, it will be manual balance entry only: finfin will never connect to CPF or track contributions, because CPF data is sensitive and finfin cannot check it.

The privacy promise, shown in the app's FAQ (not in the page header): "finfin never stores your data. It lives on your device or in your own Google Drive." The FAQ also holds the other explanations (how goals are judged, how skipped months work, what the AI sees) so the main screens stay uncluttered. It must only describe features that exist.

## 9. AI design and guardrails

The core rule: the LLM interprets and explains, and code does all the arithmetic. The LLM never calculates a figure the user sees.

| AI feature | How it works | How it's checked |
| --- | --- | --- |
| Monthly recap | Code calculates every change and goal status. The LLM writes the summary from those numbers only. | Every number in the recap must match a calculated value; checked automatically |
| Ask finfin | The LLM picks a tool (`get_history`, `project_goal`, `compare_months`, and `what_if` from v1.5). Code runs it, and the LLM explains the result. | Tool-selection accuracy on a set of test questions |
| Unusual-month prompt | Code flags any account whose balance moves by more than both the percentage and the dollar threshold in settings (defaults 10% and $500), and the LLM writes the question to ask the user. | Manual review |

### Guardrails

- No buy/sell advice and no naming specific products. Investment questions get general information only.
- Every advice-style answer ends with "General guidance, not financial advice."
- If the LLM can't be reached, the app falls back to a template recap with the same numbers. Check-ins never depend on AI.
- The free backend can take about a minute to wake after being idle. Check-ins never wait for it: the recap shows a template version straight away and the AI version replaces it when it arrives. The app can send a wake-up request when it opens.

## 10. Technical approach

Everything runs on free tiers. The backend is stateless: it has no database and keeps nothing between requests.

| Layer | Choice |
| --- | --- |
| Frontend | React + TypeScript, Vite, Tailwind, shadcn/ui, Recharts; hosted on Vercel |
| Local data | IndexedDB via Dexie; Web Crypto (AES-GCM) for encrypted backups |
| Backend | Python FastAPI, stateless, hosted on Render free. It forwards LLM and price requests, and keeps API keys out of the browser. |
| LLM | Groq free tier, with JSON output and tool calling, validated with Pydantic. Check Groq's current data-use terms before launch. |
| Market data (v2) | A free price API plus an exchange-rate API, cached on the backend to stay within free limits |
| Quality | Vitest, pytest, and an evaluation script for recap numbers and tool choice (and entry parsing, if one-line entry is added); all run in GitHub Actions CI (type check, tests, build, a check that no secrets are committed) on every push and pull request |
| Deploy | GitHub Actions deploys the web app to Vercel after the checks pass: `main` to production, pull requests to a preview. The API is deployed separately to Render |
| BI | Export to CSV for a Power BI net-worth report (v1.5) |

### Data model

- **accounts:** id, category, institution, account_type (all three from the fixed list; institution and account_type may be a custom name under "Other"), nickname (optional), type (asset or liability) and class (cash, invested, other), both set from the account type (CPF may be added later as an optional class), currency
- **snapshots:** month, account_id, balance, note (the answer to "What happened?"). One row only for months the user entered. Months with no entry have no rows.
- **goals:** name, target, date, allocations (each: account_id and a whole-number percent share of that account)
- **settings:** local-only mode, own LLM key, last backup date, reminder preference, unusual-move thresholds (percentage and dollar amount, defaults 10% and $500), monthly expenses (v1.5)
- **holdings (v2):** ticker, units, avg_cost, currency, account_id
- **prices (v2):** cached in memory only

v1 balances are in SGD. A non-SGD account needs an exchange rate, which arrives with v2; until then, users enter the SGD value.

## 11. Release plan

| Release | What ships | Rough effort | Done when |
| --- | --- | --- | --- |
| v1 | Accounts (fixed Singapore list), monthly check-in, dashboard, goals, AI recap, Ask finfin, encrypted backup, sample data, evaluation set | ~1 week (to be re-estimated, see note) | 5 testers complete two check-ins (one past month, one current month) |
| v1.5 | What-if planner, health checks, .ics reminder, milestones, CSV export, evaluation results in the README | ~3 days | Evaluation targets met |
| v2 | Investments: holdings, live prices, conversion to SGD, allocation, portfolio recap; optional Google Drive sync | ~1 week | Portfolio value flows into net worth correctly |
| v3 | Brokerage CSV import, dividends | Later | — |

**Note:** the v1 list is seven features plus the evaluation harness and CI. Re-estimate after the first build slice (see Next steps).

### Next steps (build order)

1. ~~Settle the open questions that change the data model~~ (done: goal accounts, late check-ins, unusual-move threshold; see section 12).
2. Review the account list in sg-accounts.json (does it cover your testers' accounts?), then build the data model, Dexie, account setup and the check-in rows (no AI). This is already a usable product.
3. Build the recap-number check and the tool-selection test set before the features that use them.
4. Dashboard and goals, all calculated in code.
5. Template recap first, then the LLM recap with the automatic number check.
6. Time the check-in against the 2-minute target and simplify until it fits.
7. Ask finfin with the three v1 tools.
8. Encrypted backup, restore and sample data.
9. Test with 5 people. Ask the positioning question directly.

## 12. Open questions

### Decided

- [x] **Goal accounts:** the user chooses which accounts count toward each goal, since it depends on the goal. CPF is out of v1; see section 8.
- [x] **Late check-ins:** only what the user enters is saved. A skipped month stays empty and there is no reminder to catch up. Bank statements show spending, not the remaining balance, so finfin can't fill the gap. Consequences: the trend line joins the months that exist, "change" compares with the last entered month and says which month that was (e.g. "vs Aug"), and goal projections use real dates between entries.
- [x] **On track, ahead or behind:** worked out in code, never by the LLM. Needed per month = (target − current progress) ÷ months from the latest entered month to the target month. Pace = average monthly change over the last 6 months of check-ins. Pace at or above needed is on track, at or above 1.2× needed is ahead, and below needed is behind. It needs two check-ins to judge the pace. A goal also shows reached, past its date, or no balances yet. Progress is the combined latest balance of the accounts the user ticked for that goal.
- [x] **Unusual move:** the "What happened?" prompt appears only when both are true: the account's move is over the percentage threshold and over the dollar threshold. Defaults are 10% and $500, and the user can change both in settings. The answer is stored as a note on that snapshot.

### Still open

- [ ] **Backups:** how hard should finfin push them, given that data is lost if the browser is cleared?
  *Proposed:* prompt after every check-in, show the date of the last backup, and warn if it is more than 1 month old.
- [ ] **Price API:** which free provider covers both SGX and US tickers within its free limits? Check before v2.
- [ ] **Positioning:** is AI entry + recap enough reason to switch from a spreadsheet template? Ask testers directly.
