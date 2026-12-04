# web

React + TypeScript frontend (Vite, Tailwind, Dexie). Data is stored in the browser's IndexedDB only.

```
npm install
npm run dev     # http://localhost:5173
npm test        # unit tests for the check-in logic
npm run build
```

AI summary (optional): copy `.env.example` to `.env.local` and start the API in [../api](../api/README.md). Without it the app works fully and the AI option shows as not set up.

- `src/data/sg-accounts.json`: the fixed list of Singapore accounts
- `src/lib/`: account building, check-in logic (pure functions, tested), Dexie schema
- `src/components/`: check-in form, add-account dialog, accounts and history pages
