# PYQ Research Staging Queue (`content/staging/pyq-research/`)

This directory holds low-confidence or ambiguous PYQ syllabus reclassifications produced by `scripts/reclassify-syllabus-fallback.ts` under Tark's **Zero-Hallucination Gate**.

## Guardrails

1. Every staged record carries `verification_status: "needs_human_key_check"`.
2. Automated pipelines **never** invent, paraphrase, or guess a PYQ year, wording, or official UPSC answer key.
3. Staged records remain excluded from live reclassification updates until an editorial reviewer verifies both the canonical `syllabus_nodes.id` (among the 137 canonical nodes) and the official UPSC answer key.

## Running the Reclassification Pipeline

```bash
# Dry-run against Supabase (stages ambiguous items without mutating DB)
npx tsx scripts/reclassify-syllabus-fallback.ts --dry-run

# Live reclassification + pyq_node_analytics recomputation (requires SUPABASE_SERVICE_ROLE_KEY)
npx tsx scripts/reclassify-syllabus-fallback.ts
```
