import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planLoad } from '../../qbank/final/load.js';
import { runParity } from '../../qbank/final/parity.js';

test('4. Loader: preview planning & column isolation', async () => {
  const { plan, rowsByTable } = await planLoad({ preview: true });

  assert.equal(plan.release_id, 'final-2026-10');
  assert.ok(plan.tables.qbank_releases);
  assert.ok(plan.tables.qbank_questions);
  assert.ok(plan.tables.qbank_keys);
  assert.ok(plan.tables.qbank_explanations);
  assert.ok(plan.tables.qbank_mains_questions);

  // qbank_questions rows must NOT carry key or explanation properties
  const qRows = rowsByTable.qbank_questions;
  assert.ok(qRows.length > 0, 'Must have planned question rows');
  for (const row of qRows.slice(0, 10)) {
    assert.equal((row as any).key, undefined, 'qbank_questions row must not have key');
    assert.equal((row as any).answer, undefined, 'qbank_questions row must not have answer');
    assert.equal(
      (row as any).explanation,
      undefined,
      'qbank_questions row must not have explanation'
    );
    assert.ok(row.content_sha256, 'Must compute content_sha256');
  }

  // qbank_explanations rows must have display_policy: 'internal_only'
  const expRows = rowsByTable.qbank_explanations;
  assert.ok(expRows.length > 0, 'Must have planned explanation rows');
  for (const row of expRows.slice(0, 10)) {
    assert.equal(row.display_policy, 'internal_only');
  }
});

test('5. Parity report against legacy pool', async () => {
  // Run parity check against canonical archive
  const report = await runParity();
  assert.ok(report.matched >= 600, `Matched should be >= 600, got ${report.matched}`);
  assert.ok(report.unmatched >= 0, `Unmatched should be >= 0, got ${report.unmatched}`);
  assert.ok(Array.isArray(report.key_disagreements));
  assert.ok(
    report.key_disagreements.length > 0,
    'Expected known disagreements with legacy pool'
  );

  const sample = report.key_disagreements[0];
  assert.ok(sample.pool_id);
  assert.ok(sample.canonical_id);
  assert.ok(sample.pool_key);
  assert.ok(sample.canonical_authority);
});
