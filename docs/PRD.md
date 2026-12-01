# finfin — PRD

A free web app that turns DBS and OCBC statements into one view of where a student's or fresh grad's money goes, with budgets, a savings goal and an AI assistant, and with no manual logging.

> **Note:** "finfin" is the app's name for now.
>
> **v1 focus: privacy by design.** Sensitive details are redacted in the browser before anything is sent to AI, and raw statements never leave the user's device.

## 1. Overview

People new to managing money give up because logging every expense is a habit they can't keep, and their money is spread across several bank accounts. finfin removes the logging: users upload their bank statements, and every transaction is categorised automatically across all their accounts. They get a dashboard, budget alerts, a savings goal projection and an AI assistant that tells them what they can afford and what to cut.

## 2. Problem

- **Logging doesn't stick.** Beginners want to track spending, but entering each expense by hand is tedious and they stop after a few weeks.
- **Money is split across banks.** Many people keep a spending account and a savings account, often at different banks. Each bank app only shows its own accounts, so there is no single view.
- **No sense of what's reasonable.** Beginners don't know what a sensible budget is, or how much they can realistically put toward a goal like a car, a home or a wedding.

## 3. Goals and success metrics

### Goals

1. Zero manual logging: statements in, categorised spending out.
2. One view across all of a user's DBS and OCBC accounts.
3. After the first session, users know what they can do with their money and what to stop doing.
4. Privacy by design: users keep control of their data, and personal identifiers are not sent to AI.

### Success metrics

The targets below are proposals, to be confirmed after the first round of user testing.

| Metric | Proposed target | How it's measured |
| --- | --- | --- |
| Time from upload to first insight | < 2 minutes | Timed in user testing |
| Personal identifiers in outbound requests | 0 on the test set | Automated redaction tests on synthetic statements |
| Categorisation accuracy | ≥ 90% | Labelled evaluation set |
| Correction rate | < 10% of transactions | Corrections ÷ transactions, logged in the app |
| Can name one thing to cut after the first session | ≥ 80% of testers | Post-test question |
| Would upload again next month (retention signal) | ≥ 70% of testers | Post-test survey |

## 4. Target users

**Primary:** Singapore students with part-time income, and fresh grads on their first salary. They have little money to play with, at least two bank accounts (e.g. one for spending, one for savings), and are new to budgeting.

**Job to be done:** "When my statement comes in, I want to see where my money went and what to stop, so I can save toward my goal."

**Later, not v1:** couples saving for a BTO flat, and people tracking investments.

## 5. Privacy and security (v1 focus)

### Where sensitive data appears

- **Statement headers:** name, address and account number are mostly in the lines at the top of the CSV export, not in the transaction rows. finfin accepts CSVs only, never PDFs.
- **Transaction descriptions (the less obvious risk):** PayNow and transfer lines can contain other people's names, phone numbers, account numbers and references. These are the lines that could reach the LLM.

### Requirements

1. **Parse in the browser and discard the header.** Read only the transaction rows. Header lines are never stored, and no raw file goes into IndexedDB.
2. **Redact before anything leaves the device.** Scrub all text sent to the API, including transaction descriptions and Ask AI questions:
   - phone numbers (8 digits starting with 8 or 9, with or without +65)
   - NRIC/FIN (letter, 7 digits, letter)
   - account and card numbers (long digit runs)
   - email addresses
   - names after "PAYNOW TO" or "FROM", replaced with `[PERSON]`
3. **Send as little as possible.** For categorisation, send merchant strings only: never amounts, dates or balances. PayNow and transfer lines skip the LLM completely and are handled by rules.
4. **No fallback to a provider that may train on prompts.** Use Groq, with no Gemini fallback. If Groq fails, fall back to rules and mark the transaction "Uncategorised".
5. **Local-only mode.** A "Don't send anything to AI" toggle. Rules and the merchant cache still work.
6. **No server storage or logs.** The FastAPI endpoint must not log request bodies, and the README says so.
7. **No real statements in git.** Real statements and real labelled data stay local and are listed in `.gitignore`. A synthetic data generator produces fake DBS and OCBC-format CSVs with realistic Singapore merchants for the public repo, demo and evaluation set. Evaluation results are reported on both synthetic and real data.
8. **Testers keep their data.** Their CSVs never leave their own browser. They share only correction counts and feedback. The upload screen shows a one-line privacy notice.
9. **Delete all my data.** One button clears IndexedDB.

### PDPA

The design is informed by Singapore's Personal Data Protection Act (PDPA): finfin keeps no user data on a server, which should keep obligations minimal. This is not legal advice. Review the PDPA properly before adding accounts or cloud storage.

## 6. Features

### Must-have (v1, this week)

- [ ] **PII redaction:** identifiers are scrubbed in the browser before any API call (see [section 5](#5-privacy-and-security-v1-focus)).
- [ ] **Privacy controls:** local-only mode, "Delete all my data" button and a privacy notice on the upload screen.
- [ ] **Synthetic data generator:** fake DBS and OCBC-format CSVs for the demo, tests and evaluation.
- [ ] **Multi-bank import:** upload DBS/POSB and OCBC CSVs. At upload, the user tags each file's account as Spending or Savings with one dropdown, so setup stays light.
- [ ] **Auto-categorisation:** rules, then the merchant cache, then the LLM. A review queue shows low-confidence rows, and every correction is remembered for next time.
- [ ] **Transfer handling:** transfers between the user's own accounts are detected and excluded from spending, so the same money isn't counted twice. PayNow to other people counts as spending by default, and the user can recategorise it.
- [ ] **Dashboard:** monthly spend, category breakdown, trend over time and top merchants, across all accounts.
- [ ] **Budgets:** three modes, chosen at setup.
  - *Set my own:* the user enters a monthly amount for each category.
  - *Suggest for me:* the app proposes budgets from the last 3 months of spending.
  - *Just track:* no budgets, only the dashboard and insights.
- [ ] **Budget alerts:** checked every time a statement is uploaded. A category at 80% of its budget shows a warning, and at 100% shows as over. On a mid-month upload, the app projects month-end spend from the pace so far, e.g. "On track to go over Food by $45". Each alert comes with one suggested fix.
- [ ] **Ask AI:**
  - answers questions about the user's own data, e.g. "How much did I spend on Grab in October?"
  - gives budgeting advice within the guardrails in [section 9](#9-technical-notes-and-constraints)

### Nice-to-have

- [ ] **Savings goal:** a name and target amount, e.g. "Car — $20,000". Monthly saveable amount = income − total budgets. The app shows a projected date to reach the goal and progress each month.
- [ ] **"What changed" report:** each new upload shows what moved compared with last month and progress toward the goal. This is the main reason to come back each month.
- [ ] **Monthly reminder:** a button downloads a repeating calendar event (.ics) that reminds the user to upload their statement.
- [ ] **UOB parser**
- [ ] **Income allocation templates**, e.g. a 50/30/20 split of needs, wants and savings.

## 7. Non-goals (v1)

- Recommending specific stocks, funds or financial products. The AI talks only about the user's spending and budgets.
- Investment tracking. Bank statement CSVs don't include investment holdings, so this comes in a later version.
- Live bank connections such as SGFinDex or bank APIs.
- Manual expense entry as the main way to add data.
- User accounts, cloud sync or multiple devices.
- Email or push notifications. With no accounts and no server-side data, the app can't send them.

## 8. User flows

### Flow 1 — First-time setup (goal: under 2 minutes)

1. The user opens the app and either clicks "Try sample data" or uploads a CSV.
2. They tag each file as a Spending or Savings account.
3. Transactions are categorised automatically, and the user reviews any flagged rows (expected: fewer than 10%).
4. They choose a budget mode: Set my own, Suggest for me, or Just track.
5. The dashboard opens with budget alerts and three things to cut.

### Flow 2 — Monthly return

1. The calendar reminder fires and the user uploads their new statement.
2. Transactions already loaded are skipped automatically.
3. The app shows budget alerts, the "what changed" report and progress toward the savings goal.

### Flow 3 — Ask AI

1. The user asks about their spending, e.g. "Why was November higher?"
2. The answer comes back with real numbers from their own data.
3. They follow up for advice, e.g. "How do I cut $100 a month?", and get budget-level suggestions.
4. If they ask about investing, they get general educational information plus the disclaimer, and no specific products are named.

## 9. Technical notes and constraints

- **Privacy:** all transactions stay in the browser (IndexedDB). See [section 5](#5-privacy-and-security-v1-focus) for what may be sent to the LLM.
- **No server-side alerts:** with no accounts, budget alerts are calculated in the browser on each upload, and reminders use a calendar (.ics) file.
- **Detecting own-account transfers:** an outflow from one tagged account matched to an inflow of the same amount into another within 2 days, plus keywords such as "FUND TRANSFER" or "OWN ACCOUNT".
- **AI guardrails:** the system prompt sets these rules.
  - The AI may describe spending, suggest budget changes and give general money-management tips.
  - For investment questions, it gives general education only and never names specific stocks, funds or products.
  - Every advice answer ends with: "This is general guidance, not financial advice. Please consider your own situation or consult a licensed adviser."
- **Ask AI keeps data in the browser:** the LLM turns the question into a structured query, and the browser runs it over IndexedDB.
- **Infrastructure:** everything runs on free tiers, as set out in the Deployment section of the plan tab. The API may take about a minute to wake after it has been idle.

## 10. Open questions

- [ ] **Credit cards:** if a user uploads both a card statement and a bank statement, the card bill payment from the bank account would count the same spending twice. Should the app exclude card payments, or support bank statements only in v1?
- [ ] **Mid-month exports:** can DBS and OCBC users export current-month transactions mid-month, and in the same CSV format? Mid-month pace alerts depend on this.
- [ ] **PayNow to friends:** should it default to a "Transfers to others" category instead of being spread across spending categories?
- [ ] **Suggested budgets:** should "Suggest for me" budgets be set a little below the 3-month average to nudge saving, and by how much?
- [ ] **Ask AI and privacy:** personalised advice may need spending totals. Can aggregated totals be sent to the LLM, or must advice be built without them?
- [ ] **Local-only mode and Ask AI:** is Ask AI switched off entirely in this mode?
- [ ] **Redaction limits:** pattern rules can miss names in other formats. What other description formats do DBS and OCBC use?
- [ ] **Positioning:** is a single view across banks enough reason to use this instead of the DBS and OCBC apps? Ask testers directly.
