# Tark 1.0 — Competitive Exam Testing Arena & AI Current Affairs

Sterile, minimalist, analytical testing arena and daily UPSC/current affairs intelligence engine.

## Routing

| Task | Go to | Role |
|---|---|---|
| Understand system architecture & database | `docs/` | Comprehensive technical manuals |
| Audit edit impact before modifying code | `map/` | System Map (nouns, verbs, change matrix) |
| Frontend components & test arena UI | `src/` | React 19 + Tailwind v4 + Lucide |
| Backend endpoints & cron workers | `server-lib/` & `api/` | Express + Vercel serverless |
| Database schema, RLS & migrations | `supabase/` | Postgres migrations & RPCs |
| Ingestion & scraping scripts | `scripts/` | Scrapers & test harnesses |
| Visual knowledge & graph navigation | `Vault Map.md` | Obsidian knowledge hub |

## Quick Commands

- **Dev Server**: `npm run dev` (starts Express + Vite on port 5173 / 3000)
- **Full Lint** (CI `lint`): `npm run lint` (runs `npm run lint:web` and `npm run lint:api`)
  - **Lint Web**: `npm run lint:web`
  - **Lint API**: `npm run lint:api`
- **Unit Tests** (CI `test-unit`): `npm run test:unit` (also invoked by `npm test`; hermetic — requires no `.env`, Supabase credentials, or `_raw_source_archive/` files)
- **Integration Tests**: `npm run test:integration` (requires `.env.local` / `.env` with `VITE_SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` for live Supabase read endpoints, plus local `_raw_source_archive/qbank-quality/final-2026-10/` and `scripts/tests/fixtures/pib/2325286.html` fixtures)
- **Production Build** (CI `build`): `npm run build` (Vite client + esbuild backend)
- **Validate Model IDs** (CI `validate-models`, optional): `npx tsx scripts/validate-model-ids.ts` (requires `GEMINI_API_KEY` and/or `GROQ_API_KEY`; skips cleanly when unset)

## Operational Invariants

1. **Auth**: All protected client requests must use `fetchWithAuth()` with valid Bearer token.
2. **Evaluation**: Quiz scoring and answers are validated strictly server-side (`server-lib/submit-quiz.ts`).
3. **Payments**: Tark is free for everyone. Contributions are voluntary, any amount within `src/lib/support.ts` limits (checked on the server), and never change an account.
4. **Ingestion**: Scrapers in `server-lib/cron/` enforce `CRON_SECRET` and execute background AI distillation via `waitUntil()`.
