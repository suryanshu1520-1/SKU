# Staged PYQ Research & Explanation Sign-Off (`content/staging/pyq-research/`)

This Git-tracked directory is the **mandatory staging gate** for small, reviewable paper batches for UPSC CSE Prelims key verification receipts, Examiner's Psyche notes, and editorial distractor explanations before human verification and promotion into canonical `qbank_*` tables.

## Zero-Hallucination Gate

1. **Never invent, paraphrase, or guess** a PYQ year, question text, or official UPSC answer key.
2. Every staged paper batch and item **must default to `verification_status: "needs_human_key_check"`**.
3. Papers without a verified official UPSC key PDF (e.g., recent Prelims before UPSC publishes the final key) **must stay at `verification_status: "needs_human_key_check"`** with `key_receipt.authority` set to `"secondary-claimed"` or `"unavailable"` and `key_receipt.key: null` when unavailable (per `server-lib/qbank/README.md` Rule 1).
4. No staged explanation may be promoted to `display_policy = 'public'` in `public.qbank_explanations` unless:
   - `review_state === 'approved'` (human editorial sign-off), **AND**
   - the linked `public.qbank_keys` row has `authority === 'official-final'` backed by a SHA-256 official UPSC PDF receipt.
5. **Never ship to production**: `content/staging/pyq-research/` is excluded from Vercel deployments (`.vercelignore` and `vercel.json` `includeFiles`), Vite/esbuild `dist/` bundles, and public sitemaps (`server-lib/seo/sitemap.ts`).

## File Naming Convention

- `schema.json` — Canonical JSON Schema (draft 2020-12) for staged paper batches.
- `template.batch.json` — Empty zero-hallucination starter template (`verification_status: "needs_human_key_check"`).
- `sample-template.staged.json` — Draft research batch template (`verification_status: "needs_human_key_check"`).
- `<year>-<paper>.batch.json` — One atomic paper batch per staging PR (for example, `2024-GS-1.batch.json` or `2026-GS-1.batch.json`).

## Editorial Review Workflow

1. Open an atomic PR adding or updating one `<year>-<paper>.batch.json` file with `verification_status: "needs_human_key_check"`.
2. Attach SHA-256 receipts (`key_verification_receipts`) for any official UPSC key PDFs and `paper_series_join` provenance notes.
3. Inspect each item's booklet series alignment, `key_receipt`, and `distractor_explanations` (why the official key is right and why each distractor fails).
4. Once human verification is complete:
   - Set `signoff.reviewer`, `signoff.reviewed_at`, and `signoff.notes`.
   - Flip `verification_status` to `"verified_human_signoff"` and item `explanation.review_state` to `"approved"`.
5. Validate the batch with `validateStagedBatch` (`scripts/qbank/final/staging.ts`), run `npm run validate:pyq-staging` (also enforced in CI to guarantee zero leakage into `dist/`), and run `npm run test:qbank` before merging.
