import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { REPO_ROOT } from '../../qbank/final/run-dir.js';
import {
  createEmptyStagedBatch,
  DEFAULT_VERIFICATION_STATUS,
  validateStagedBatch,
  type StagedPyqBatch,
} from '../../qbank/final/staging.js';

const STAGING_DIR = path.join(REPO_ROOT, 'content', 'staging', 'pyq-research');

test('1. Staging directory has documented README, JSON Schema, and valid template batch', () => {
  const readmePath = path.join(STAGING_DIR, 'README.md');
  const schemaPath = path.join(STAGING_DIR, 'schema.json');
  const templatePath = path.join(STAGING_DIR, 'template.batch.json');

  assert.ok(fs.existsSync(readmePath), 'content/staging/pyq-research/README.md must exist');
  assert.ok(fs.existsSync(schemaPath), 'content/staging/pyq-research/schema.json must exist');
  assert.ok(
    fs.existsSync(templatePath),
    'content/staging/pyq-research/template.batch.json must exist'
  );

  const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf-8'));
  assert.equal(schema.properties.verification_status.default, 'needs_human_key_check');
  assert.equal(
    schema.properties.items.items.properties.verification_status.default,
    'needs_human_key_check'
  );

  const template = JSON.parse(fs.readFileSync(templatePath, 'utf-8'));
  assert.equal(template.verification_status, 'needs_human_key_check');
  const res = validateStagedBatch(template);
  assert.equal(res.ok, true, `Template batch should validate cleanly: ${JSON.stringify(res.errors)}`);
});

test('2. createEmptyStagedBatch defaults to needs_human_key_check and validates cleanly', () => {
  assert.equal(DEFAULT_VERIFICATION_STATUS, 'needs_human_key_check');
  const batch = createEmptyStagedBatch(2025, 'GS-1');
  assert.equal(batch.verification_status, 'needs_human_key_check');
  assert.equal(batch.paper_slug, '2025-GS-1');
  assert.deepEqual(batch.items, []);
  const res = validateStagedBatch(batch);
  assert.equal(res.ok, true);
});

test('3. validateStagedBatch enforces Zero-Hallucination Gate and human sign-off rules', () => {
  const sha = '1'.repeat(64);

  // Reject verified_human_signoff without signoff metadata
  const missingSignoff: StagedPyqBatch = {
    ...createEmptyStagedBatch(2024, 'GS-1'),
    verification_status: 'verified_human_signoff',
    signoff: null,
  };
  const resMissing = validateStagedBatch(missingSignoff);
  assert.equal(resMissing.ok, false);
  assert.ok(resMissing.errors.some((e) => e.field === 'signoff'));

  // Reject approved explanation while item is still needs_human_key_check
  const prematureApproval: StagedPyqBatch = {
    ...createEmptyStagedBatch(2026, 'GS-1'),
    items: [
      {
        canonical_id: 'UPSC_CSE_Prelims_2026_GS-1_Q001_en',
        question_number: 1,
        official_booklet_series: null,
        official_question_number: null,
        verification_status: 'needs_human_key_check',
        key_receipt: {
          authority: 'secondary-claimed',
          key: 'a',
        },
        explanation: {
          provenance: 'editorial',
          review_state: 'approved',
          text: 'Draft explanation',
          distractor_explanations: { a: 'why a', b: 'why not b' },
        },
      },
    ],
  };
  const resPremature = validateStagedBatch(prematureApproval);
  assert.equal(resPremature.ok, false);
  assert.ok(resPremature.errors.some((e) => e.field === 'items[0].explanation.review_state'));

  // Accept properly verified batch with SHA-256 receipt and human signoff
  const validSignedOff: StagedPyqBatch = {
    ...createEmptyStagedBatch(2024, 'GS-1'),
    verification_status: 'verified_human_signoff',
    key_verification_receipts: [
      {
        source_document_id: 'upsc:2024-GS-1:key:en',
        source_url: 'https://www.upsc.gov.in/sites/default/files/2024-gs1-key.pdf',
        sha256: sha,
        retrieved_at: '2026-10-22T00:00:00.000Z',
        booklet_series: 'B',
        authority: 'official-final',
        paper_series_join: 'Verified against official UPSC 2024 GS-1 Series B key PDF',
      },
    ],
    signoff: {
      reviewer: 'editorial-lead',
      reviewed_at: '2026-10-25T10:00:00.000Z',
      notes: 'Verified official UPSC Series B key PDF receipt and distractor explanations.',
    },
    items: [
      {
        canonical_id: 'UPSC_CSE_Prelims_2024_GS-1_Q001_en',
        question_number: 1,
        official_booklet_series: 'B',
        official_question_number: 1,
        verification_status: 'verified_human_signoff',
        key_receipt: {
          authority: 'official-final',
          key: 'b',
          source_ref_sha256: sha,
          paper_series_join: 'Series B Q1 matched to official UPSC key PDF',
        },
        explanation: {
          provenance: 'editorial',
          review_state: 'approved',
          reviewed_at: '2026-10-25T10:00:00.000Z',
          text: 'Verified explanation citing primary statute.',
          distractor_explanations: {
            a: 'Incorrect because of scope limitation.',
            b: 'Correct per official UPSC key.',
            c: 'Incorrect chronology.',
            d: 'Incorrect jurisdiction.',
          },
        },
      },
    ],
  };
  const resValid = validateStagedBatch(validSignedOff);
  assert.equal(resValid.ok, true, `Expected valid signed-off batch: ${JSON.stringify(resValid.errors)}`);
});
