# finfin

[![CI/CD](https://github.com/Lynnnnnno/finfin/actions/workflows/ci.yml/badge.svg)](https://github.com/Lynnnnnno/finfin/actions/workflows/ci.yml)

A monthly net-worth check-in for young Singaporeans. Enter your balances once a month, and AI tells you whether you're on track for your goals. finfin never stores your data. Early development.

| Folder | Contents |
| --- | --- |
| [web](web/) | React + TypeScript frontend |
| [api](api/) | Stateless FastAPI service that forwards LLM and price requests |
| [eval](eval/) | Evaluation of recap numbers and tool choice (entry parsing is parked) |
| [powerbi](powerbi/) | Power BI net-worth report |
| [docs](docs/) | [Product requirements](docs/PRD.md) |

Never commit real bank statements. Use synthetic data only.

## CI/CD

[.github/workflows/ci.yml](.github/workflows/ci.yml) runs on every push to `main` and every pull request:

| Job | What it checks |
| --- | --- |
| Repository hygiene | No `.env` file, backup file or key-looking string is committed |
| Web | Type check, unit tests, production build, and that the build contains no local address or key |
| API | The API's tests (a fake AI, so no key or network) |
| Evaluation set | The evaluation cases are valid and their tests pass |
| Deploy to Vercel | Only after all of the above pass. `main` goes to production, pull requests get a preview link |

The deploy job skips itself (with a notice) until the Vercel secrets exist. To switch it on, once:

1. In `web/`, run `npx vercel login`, then `npx vercel link` and create a project called `finfin`. Leave "Root Directory" empty (the pipeline deploys from `web/`). This writes `web/.vercel/project.json`, which holds your `orgId` and `projectId`.
2. Create a token at vercel.com, under Account Settings, Tokens.
3. In GitHub, under Settings, Secrets and variables, Actions, add three repository secrets: `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`.
4. In the Vercel project settings, leave the Git integration disconnected, so a deploy only happens after the checks pass.

The public build has no AI server address, so the AI switch shows as "not set up". To enable it, deploy the API (see [api/README.md](api/README.md)), add `VITE_API_URL` to the Vercel project's environment variables, and add the Vercel address to the API's `ALLOWED_ORIGINS`.
