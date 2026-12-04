# api

A small, stateless FastAPI service. It forwards recap requests to Groq and keeps the AI key out of the browser.

- Keeps nothing between requests: no database, no cache.
- **Never logs request or response bodies**, because they contain the user's numbers. There is a test for this.
- Never calculates a figure. The browser sends figures already formatted as text, and the service only checks that the AI copied them exactly. If the answer has a figure that was not in the request, or reads like trading advice, it retries once and then returns 502, and the app shows its own template recap.

## Run it

```
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --port 8000
```

The key is read from `api/.env` or the repository's main `.env` (see `.env.example`), so no shell sourcing is needed. Real environment variables take priority, which is how a host like Render sets them. Never commit `.env`; it is git-ignored.

Then in `../web`, copy `.env.example` to `.env.local` and start the app. The AI summary switch is on the Accounts tab.

## Test

```
.venv/bin/python -m pytest
```

The tests use a fake AI, so they need no key and make no network calls.

## Notes

- `GROQ_MODEL` is `openai/gpt-oss-120b` in the main `.env`. It is a reasoning model, so the service asks for low reasoning effort and allows 1,500 output tokens; with too small a limit the thinking uses it all and the answer comes back empty (Groq then returns HTTP 400). If you switch to a non-reasoning model, the reasoning setting is skipped automatically.
- Groq's free limits on this model, as reported in its response headers when this was set up: 8,000 tokens per minute and 1,000 requests per day. One recap uses roughly 1,500 to 2,000 tokens, so about four or five recaps a minute. Past that Groq answers HTTP 429 and the app simply shows its standard recap. The app also keeps each recap's AI text in memory so reopening it makes no new call.
- The AI is given the app's own standard recap text and asked to reword it, not to write from scratch. The service then checks every figure and for trading words, retries once, and otherwise returns 502.
- `ALLOWED_ORIGINS` lists the sites allowed to call the API (your Vercel address in production).
- The free host can take about a minute to wake after idling. The app pings `/health` early when AI is on and never makes the user wait.
- There is no rate limiting of our own yet. Add one before sharing the address widely.
- Check Groq's current data-use terms before launch (the PRD asks for a provider that does not train on prompts).
