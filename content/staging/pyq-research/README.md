# PYQ Research Staging Directory (`content/staging/pyq-research/`)

This directory is the **mandatory staging gate** for all newly collected or unverified UPSC PYQ batches and Examiner's Psyche notes before human verification and promotion to canonical `qbank_*` tables.

## Rules

1. **Mandatory `verification_status`**: Every staged research file (`.json` or `.jsonl`, excluding `schema.json`) MUST set:
   ```json
   "verification_status": "needs_human_key_check"
   ```
   on both the batch envelope and every individual item in `items[]`.
2. **Never claim `official-final` in staging**: Unverified research drafts must use `key_authority: "unavailable"` or `"secondary-claimed"` (never `"official-final"`). Unknown keys must remain `null` (`key_unavailable`) per `server-lib/qbank/README.md` Rule 1.
3. **Never ship to production**: `content/staging/pyq-research/` is excluded from Vercel deployments (`.vercelignore` and `vercel.json` `includeFiles`), Vite/esbuild `dist/` bundles, and public sitemaps (`server-lib/seo/sitemap.ts`).
4. **Promotion workflow**:
   - Researcher drafts candidate items here conforming to `schema.json`.
   - CI runs `npm run validate:pyq-staging` on every PR and blocks merge if any file violates the schema or leaks into `dist/`.
   - A human reviewer verifies primary UPSC PDFs and official final answer keys, then promotes verified records via the canonical QBank release pipeline (`scripts/qbank/final/`).

## Validation

```sh
npm run validate:pyq-staging
```
