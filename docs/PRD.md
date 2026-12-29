# finfin — PRD

finfin is an on-demand money check-up for young Singaporeans. Open it whenever you want to know your net worth or whether you're on track for a goal. Type in your numbers in about a minute, and get a full picture built on live Singapore data: rates, COE premiums and BTO rules. Nothing is saved anywhere.

> **Revision 4 (this version):** finfin is repositioned from a stateless check-up on the user's own numbers to an on-demand check-up built on **live Singapore data** (savings and T-bill/SSB rates, COE premiums, BTO and CPF rules). It adds one-line AI entry, goal planners (BTO, car, emergency fund, custom, "something to buy"), a "where your cash should sit" comparison, a rules engine, a scheduled data pipeline, and bookmark links as the optional way to come back. Earlier versions (statement upload, monthly check-in with local storage, one-time stateless check-up) are in git history.

## 1. Overview and problem

Young Singaporeans ask the same few money questions: how much am I worth, am I on track for a BTO or a car, and is my cash in the right place. Today they need a spreadsheet for the first, HDB and CPF calculators for the second, and comparison sites for the third. ChatGPT can't answer these reliably either, because it doesn't know today's rates or this year's rules. finfin answers all three on one screen, on demand.

The problem:

- **Scattered:** bank accounts, CPF, T-bills/SSBs and investments each show their own number, and nothing adds them up.
- **Rules are hard:** BTO grants, income ceilings, CPF usage and COE premiums change every year and interact with each other.
- **Rates move:** the best place for idle cash changes every few weeks, and most people never check.
- **Trackers fail:** monthly logging apps need discipline and store your data. People want an answer when they ask, not a chore.

## 2. Goals, metrics and target users

### Goals

1. Typing numbers in to seeing the full picture takes under 90 seconds.
2. One screen covers net worth, every goal, where cash should sit, and risk flags.
3. Every rate, premium and rule shown is current and cites its source and a last-updated date.
4. Nothing is stored on finfin's servers, and nothing is stored on the device unless the user asks.

### Success metrics

The targets below are proposals, to be confirmed after the first round of user testing.

| Metric | Proposed target | How it's measured |
| --- | --- | --- |
| Typing in numbers to seeing results | < 90 seconds | Timed in user testing |
| Data freshness | Rates ≤ 7 days old; COE equal to the latest bidding exercise | Data job logs plus the timestamp shown in the app |
| Rules accuracy | 100% match on 30 test cases | Grant and eligibility test cases checked against official HDB and CPF calculators |
| One-line entry parsed correctly | ≥ 95% of fields | Evaluation set of 100+ sample entries |
| Testers who learn something actionable | ≥ 80% | Post-test question: "Name one thing you'll change" |
| Testers who'd come back to check again | ≥ 70% | Post-test survey |

**Primary users:** Singaporeans aged 21–32, from final-year students to first-jobbers, with goals such as an emergency fund, a BTO flat, a car or a wedding.

**Job to be done:** "When I wonder whether I'm doing okay with money, I want a straight answer with today's numbers, without signing up or logging anything."

## 3. The check-up (v1)

### What the user types in (about 60 seconds)

- [ ] **Balances,** in one line ("DBS 4.2k, OCBC 12k, CPF OA 18.5k, T-bill 5k, owe 500 card") or with a form. AI turns the line into fields, and the user confirms them.
- [ ] **Monthly take-home pay** and monthly spending, or just the amount saved per month.
- [ ] **Age,** which is used for CPF rules and benchmarks.
- [ ] **Goals:** pick a template (BTO, car, emergency fund, wedding, travel) or a custom one.
- [ ] **Holdings (optional):** ticker and units for each stock or ETF.

### What the user gets (one screen)

- [ ] **Net worth now:** total, with a breakdown into cash, CPF, invested and debt. Investments are priced live, and US-dollar holdings are converted to SGD.
- [ ] **Goal status** for each goal:
  - the amount needed per month vs the amount saved now
  - the date the goal will actually be reached
  - on track, ahead or behind
  - sliders for save more, change the target date, or change the target amount
- [ ] **Where your cash should sit:** idle cash is compared with this week's best savings-account, T-bill, SSB and fixed-deposit rates.
  - Shows the extra interest per year, e.g. "Moving $8k to the 6-month T-bill earns about $X more a year."
  - Takes into account conditions the user meets, such as salary crediting or card spend.
- [ ] **Benchmarks:** emergency fund in months of spending, savings rate, cash vs invested ratio, and how these compare with the thresholds in the rules file.
- [ ] **Risk flags:** emergency fund too thin, one holding too large a share of investments, too much cash, high-interest debt.
- [ ] **AI summary:** three specific next steps, built from the calculated numbers. Every figure is shown with its source.
- [ ] **Download a one-page PDF** of the results.

## 4. Goal planners

Each planner turns a goal into a target amount, the money still needed and a date, using the rules file and live data.

### BTO flat

- The user enters: applying as a couple/family or a single aged 35+; household monthly income; flat type and estimated price; CPF OA balance; target application year.
- finfin calculates:
  - whether the household is under the income ceiling
  - the Enhanced CPF Housing Grant (EHG) amount for that income band
  - the downpayment, split between cash and CPF
  - the loan amount
  - the months left to save, at the current savings rate
- Shown: "Rules as of <date>" with a link to HDB, and a note that HDB's own calculator is the final word.

### Car

- The user enters: COE category (A or B), car price before COE (or a total quote), and loan tenure.
- finfin calculates:
  - the total price, using the latest COE premium
  - the upfront cash needed, using the car-loan limit from the rules file
  - the cost per month over the car's 10-year life
  - the months left to save
- Shown: the bidding exercise the COE premium comes from, plus an "if COE moves ±$10k" slider.

### Emergency fund

- Target: months of spending (default from the rules file, adjustable by the user) × monthly spending.
- Shown: the gap to the target, and which accounts count toward it (cash only, by default).

### Custom goal (wedding, travel, master's degree)

- The user enters: a target amount, a date, and which accounts count toward it.
- finfin calculates: progress and the amount needed per month.

### Something to buy (e.g. a bag)

The user just types what they want, e.g. "Coach Brooklyn 28". finfin searches the web for that product's price in the user's country and currency, the user taps the right match, and it becomes a goal. No link pasting.

1. The user types the product name and finfin finds the country: by default from the browser's language and time-zone settings (no IP lookup), and the user can change it. The country sets the currency (SGD for Singapore).
2. finfin searches with a web search API for queries like `"Coach Brooklyn 28" price Singapore`. Results are ranked toward a per-country list of trusted shops: official brand sites, then major local department stores and retailers.
3. finfin reads the price from the top 3–5 result pages:
   1. first, structured product data on the page (schema.org Product / Offer: name, price, currency, availability)
   2. if that's missing, meta price tags
   3. if neither exists, the LLM reads the page text
4. The LLM checks each page is exactly the right product. It checks model, size (28 vs 25), material and new vs pre-owned, and gives a match confidence. Low-confidence matches are hidden.
5. The user sees 1–3 price cards: product image, shop name, price in their local currency, the date it was checked and a link. One tap picks a card. If no local price is found, finfin shows the brand's price in another country converted at today's rate, clearly labelled "converted".
6. The goal is created: target = chosen price + an optional buffer slider for brands that raise prices.
7. The goal shows:
   - months to afford it at the current savings rate
   - whether buying it delays a bigger goal (e.g. "pushes your BTO downpayment back by 2 months")
   - how much of your emergency fund it would use if bought today
8. The bookmark link stores the product name, the chosen shop and the price when the goal was set. Reopening the bookmark checks the price again and shows "Price is up $X since you set this goal".
9. If nothing reliable is found, the user types the price. The goal still works.

**Cost and limits:**

- Search API: Tavily's free plan (1,000 credits a month, no card) covers search plus reading the pages. Each lookup uses about 2 credits, so roughly 500 lookups a month before caching.
- Caching: results for the same product + country are cached for 24 hours. The cache holds public prices only, no user data, so popular items cost nothing extra.
- Fallback: Brave Search API, which gives $5 of free credit a month but needs a card. Google's Custom Search JSON API isn't an option, because it's closed to new users.
- Fetching pages: only when a user searches, respect robots.txt, never fetch pages that need a login, and send a clear user-agent.

## 5. Live data sources

All the data finfin shows is public data. A scheduled job collects it into small JSON files that the app reads, so collecting data never involves any user data.

| Data | Source | How it's collected | Refresh |
| --- | --- | --- | --- |
| T-bill and SSB yields | MAS bonds and bills pages | The JSON endpoint behind the MAS pages, as used by the open-source sgfixedincome package. It's undocumented, so fall back to scraping the page if it breaks. | Weekly, plus after each auction |
| COE premiums | data.gov.sg — COE Bidding Results / Prices (LTA) | Official open-data API, Singapore Open Data Licence | After each bidding exercise (every 2 weeks) |
| Savings-account and fixed-deposit rates | Each bank's official rates page (DBS/POSB, OCBC, UOB, Standard Chartered, digital banks) | Weekly scrape with Apify or Playwright, then a quick manual check before publishing. Check each site's terms first. | Weekly |
| Exchange rates | MAS statistics — exchange rates | MAS data, or a free exchange-rate API | Daily |
| Stock and ETF prices | A free market-data API (to be chosen; it must cover SGX and US tickers) | Fetched through the backend when the user asks, cached for 15 minutes | On demand |
| BTO grants and income ceilings | HDB, CPF Board and MND pages | Hand-maintained rules file (section 6) | After each Budget, National Day Rally or HDB announcement |
| Benchmarks (income, savings) | MOM and SingStat datasets via data.gov.sg | Yearly download | Yearly |
| Product prices (shopping goals) | Web search API (Tavily free plan; Brave as fallback), then the top result pages: brand sites and local retailers | Search when the user types a product, read structured price data from the pages, LLM reads the page and checks the match if needed; manual entry if nothing reliable | When the user searches or reopens a bookmark; cached 24 hours per product + country |

**The pipeline:**

1. A GitHub Actions job runs on a schedule (free) and calls the scrapers and APIs.
2. It checks each value: the format is right, the value is within a sensible range, and it hasn't jumped more than a set limit since the last run.
3. If everything passes, it commits `rates.json` and `coe.json` to the repo, and the app reads them from the CDN.
4. If a check fails, the old file is kept and an alert is sent to you. The app always shows when each number was last updated.

## 6. Rules engine

Rules aren't scraped. They change a few times a year and need human judgement, so they live in versioned JSON files with sources. Code applies them, and AI never makes them up.

```json
{
  "rule": "ehg_bto_family",
  "effective_from": "YYYY-MM-DD",
  "source_url": "https://www.hdb.gov.sg/...",
  "last_checked": "YYYY-MM-DD",
  "income_bands": [{"max_income": 0, "grant": 0}]
}
```

| Rules file | Contents | Where to check it |
| --- | --- | --- |
| `bto.json` | Income ceilings by flat type and applicant type, EHG grant bands, downpayment and loan rules | HDB and CPF Board grant pages |
| `car.json` | COE categories, car-loan limits, the 10-year COE life | LTA OneMotoring, MAS car financing rules |
| `cpf.json` | Contribution and allocation rates by age, CPF OA use for housing | CPF Board |
| `benchmarks.json` | Emergency-fund months, savings-rate guidance | A cited Singapore source (still to be chosen) |

**What's verified so far, still to be confirmed against HDB before launch:**

- Eligible first-timer families buying a BTO can get an EHG of up to $120,000; first-timer singles up to $60,000 (MND).
- National Day Rally 2026 raised the BTO income ceiling for families from $14,000 to $16,000, and for singles aged 35+ from $7,000 to $8,000 (Home & Decor).

**Quality checks:**

- 30+ test cases, each checked against HDB's and CPF Board's own calculators.
- CI fails if any rules file has a `last_checked` date older than 6 months.
- The app shows "Rules as of <date>".

## 7. Saving without storing

By default, nothing is kept: close the tab and the numbers are gone. Two optional ways to come back faster, and neither involves finfin's servers:

- **Bookmark link:** the user's numbers are packed, compressed and encoded after the `#` in the URL. Browsers never send that part of a URL to a server. Bookmarking it is the save, and opening it fills everything in again.
  - The user can also lock the link with a passphrase (encrypted in the browser with the built-in Web Crypto API).
  - The app warns that anyone holding an unlocked link can see the numbers.
- **Compare with last time:** paste or open an older link next to the current numbers. finfin shows what changed (net worth, goal dates) without ever having stored the history.

Every screen shows: "finfin doesn't store your numbers. They exist only in this tab, or in a link you choose to keep."

## 8. AI design and guardrails

AI turns what the user types into structured data and explains the results. Code and the rules file produce every number, and the AI never calculates or makes up a figure, rate or rule.

| AI feature | How it works | How it's checked |
| --- | --- | --- |
| One-line entry | The LLM returns JSON `{account, type, amount}`. The user confirms before anything is used. | Field accuracy on 100+ sample entries ("4.2k", typos, "owe 500") |
| Summary and next steps | Code produces a facts list (gaps, rate differences, flags). The LLM ranks the facts and writes three actions using only those numbers. | Automatic check that every number in the summary appears in the facts list |
| Ask finfin | The LLM picks a tool (`project_goal`, `compare_cash_options`, `bto_eligibility`, `car_cost`, `what_if`). Code runs it, and the LLM explains the result. | Tool-selection accuracy on a set of test questions |
| Product price search | The LLM writes the search query for the user's country, reads the price when a page has no structured data, and checks each result is the exact product (model, size, material, new vs pre-owned) with a confidence score. The user picks a card to confirm. | Test set of 30 products × 2–3 countries with prices checked by hand: right product found, and price within 1% |

**Guardrails:**

- No buy/sell advice on specific stocks or funds, and no naming insurance or investment products.
- Comparing government-issued instruments and bank deposit rates is factual information, so it's allowed, with sources.
- Every advice-style answer ends with "General information, not financial advice. Check official sources before acting."
- Only the numbers needed for an answer go to the LLM, never names or account numbers. The backend doesn't log anything.
- If the LLM can't be reached, the app shows a template summary with the same numbers. The check-up never depends on AI.

## 9. Non-goals

- Storing user data: no user accounts, no database, no saved history on servers.
- Monthly tracking or reminders. finfin is a check-up, not a tracker.
- Bank or brokerage connections (SGFinDex, open banking, login scraping).
- Transaction-level expense tracking.
- Product recommendations, trading or moving money.
- Tax filing, and replacing HDB's, CPF Board's or LTA's official calculators. finfin links to them as the final word.

## 10. Technical approach

The app runs mostly in the browser, with a small backend that keeps nothing, and everything runs on free tiers.

| Layer | Choice |
| --- | --- |
| Frontend | React + TypeScript, Vite, Tailwind, shadcn/ui, Recharts; hosted on Vercel. All calculations run in the browser. |
| Rules and calculations | A TypeScript module that reads the `rules/*.json` files; tested with Vitest using the HDB and CPF test cases |
| Data pipeline | Python scrapers and API clients (MAS, data.gov.sg, bank pages, with Apify where needed), run by GitHub Actions on a schedule. They publish checked JSON files. |
| Backend | FastAPI on Render free, stateless. It forwards LLM calls and market-price calls, keeping keys out of the browser, and logs nothing. |
| LLM | Groq free tier; JSON output and tool calling, validated with Pydantic |
| Save and share | Links that carry the numbers after `#`, with optional Web Crypto encryption; PDF export in the browser |
| Quality | Vitest, pytest, the evaluation script, and checks that the data files are fresh, all in CI |

## 11. Release plan

| Release | What ships | Rough effort | Done when |
| --- | --- | --- | --- |
| v1 | Net worth, emergency-fund and custom goals, "where your cash should sit" (T-bills, SSBs, bank rates), one-line entry, AI summary, bookmark link | ~1.5 weeks | 5 testers each name one thing they'll change |
| v1.1 | BTO planner and car (COE) planner with rules files and test cases | ~1 week | All 30 rules test cases match the official calculators |
| v1.2 | Live investment prices and US-dollar conversion, compare with an older link, PDF export, Ask finfin | ~1 week | Evaluation targets met |
| Later | CPF projections, a wedding/BTO joint planner for couples | — | — |

## 12. Open questions

- [ ] **Bank rates:** do the banks' website terms allow scraping their rates pages? If not, update a curated JSON by hand each week, with a "last verified" date.
- [ ] **MAS endpoint:** the T-bill/SSB endpoint is undocumented. Is there an official MAS API catalogue alternative?
- [ ] **Loan rules:** what are the current HDB loan limits, bank loan limits and car-loan caps? Confirm them on official pages before writing `bto.json` and `car.json`.
- [ ] **Benchmarks source:** which Singapore source should set the emergency-fund months and savings-rate guidance?
- [ ] **Price API:** which free provider covers SGX and US tickers within its free limits?
- [ ] **Positioning:** do testers value the live Singapore data enough to come back without a reminder?
- [ ] **Product search:** how often does search return a correct local price? Test 30 popular items (bags, phones, sneakers) in Singapore and one other country, and list which shops block automated visits, before launching product search.

## Sources

- MAS — T-bills statistics
- sgfixedincome package — MAS API client
- data.gov.sg — COE Bidding Results / Prices
- MND — housing grants
- CPF Board — guide to EHG and PHG
- Home & Decor — NDR 2026 housing updates
