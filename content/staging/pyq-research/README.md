# PYQ Research Staging & Explanation Sign-Off (`content/staging/pyq-research/`)

This Git-tracked directory holds staged PYQ research artifacts under Tark's **Zero-Hallucination Gate**:

1. **QBank Key Verification & Editorial Explanation Batches** — small, reviewable paper batches for UPSC CSE Prelims key verification receipts and editorial distractor explanations before promotion into the canonical QBank release.
2. **Syllabus Reclassification Staging Queue** — low-confidence or ambiguous PYQ syllabus reclassifications produced by `scripts/reclassify-syllabus-fallback.ts`.

## Zero-Hallucination Gate

1. **Never invent, paraphrase, or guess** a PYQ year, question text, or official UPSC answer key.
2. Every staged paper batch, item, and reclassification record **must default to `verification_status: "needs_human_key_check"`**.
3. Papers without a verified official UPSC key PDF (e.g., recent Prelims before UPSC publishes the final key) **must stay at `verification_status: "needs_human_key_check"`** with `key_receipt.authority` set to `"secondary-claimed"` or `"unavailable"` and `key_receipt.key: null` when unavailable.
4. No staged explanation may be promoted to `display_policy = 'public'` in `public.qbank_explanations` unless:
   - `review_state === 'approved'` (human editorial sign-off), **AND**
   - the linked `public.qbank_keys` row has `authority === 'official-final'` backed by a SHA-256 official UPSC PDF receipt.
5. Staged syllabus reclassification records remain excluded from live reclassification updates until an editorial reviewer verifies both the canonical `syllabus_nodes.id` (among the 137 canonical nodes) and the official UPSC answer key.

## File Naming Convention

- `schema.json` — Canonical JSON Schema (draft 2020-12) for staged paper batches.
- `template.batch.json` — Empty zero-hallucination starter template (`verification_status: "needs_human_key_check"`).
- `<year>-<paper>.batch.json` — One atomic paper batch per staging PR (for example, `2024-GS-1.batch.json` or `2026-GS-1.batch.json`).
- `needs-human-key-check.json` — Ambiguous/low-confidence syllabus reclassification candidates emitted by `scripts/reclassify-syllabus-fallback.ts`.

## Editorial Review Workflow (QBank Paper Batches)

1. Open an atomic PR adding or updating one `<year>-<paper>.batch.json` file with `verification_status: "needs_human_key_check"`.
2. Attach SHA-256 receipts (`key_verification_receipts`) for any official UPSC key PDFs and `paper_series_join` provenance notes.
3. Inspect each item's booklet series alignment, `key_receipt`, and `distractor_explanations` (why the official key is right and why each distractor fails).
4. Once human verification is complete:
   - Set `signoff.reviewer`, `signoff.reviewed_at`, and `signoff.notes`.
   - Flip `verification_status` to `"verified_human_signoff"` and item `explanation.review_state` to `"approved"`.
5. Validate the batch with `validateStagedBatch` (`scripts/qbank/final/staging.ts`) and run `npm run test:qbank` before merging.

## Running the Syllabus Reclassification Pipeline

```bash
# Dry-run against Supabase (stages ambiguous items without mutating DB)
npx tsx scripts/reclassify-syllabus-fallback.ts --dry-run

# Live reclassification + pyq_node_analytics recomputation (requires SUPABASE_SERVICE_ROLE_KEY)
npx tsx scripts/reclassify-syllabus-fallback.ts
```
