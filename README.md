# finfin

A monthly net-worth check-in for young Singaporeans. Enter your balances once a month, and AI tells you whether you're on track for your goals. finfin never stores your data. Early development.

| Folder | Contents |
| --- | --- |
| [web](web/) | React + TypeScript frontend |
| [api](api/) | Stateless FastAPI service that forwards LLM and price requests |
| [eval](eval/) | Evaluation of recap numbers and tool choice (entry parsing is parked) |
| [powerbi](powerbi/) | Power BI net-worth report |
| [docs](docs/) | [Product requirements](docs/PRD.md) |

Never commit real bank statements. Use synthetic data only.
