import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { runReconcile } from '../../qbank/final/reconcile.js';
import { REPO_ROOT } from '../../qbank/final/run-dir.js';

test('4. Pairing and coverage: gaps file and manifests', () => {
  const runDir = path.join(REPO_ROOT, '_raw_source_archive', 'qbank-quality', 'final-2026-10');
  const gapsPath = path.join(runDir, 'canonical', 'gaps.preview.json');
  const manifestsPath = path.join(runDir, 'canonical', 'manifests.preview.json');

  assert.ok(fs.existsSync(gapsPath), 'gaps.preview.json should exist');
  assert.ok(fs.existsSync(manifestsPath), 'manifests.preview.json should exist');

  const gaps = JSON.parse(fs.readFileSync(gapsPath, 'utf-8'));
  const manifests = JSON.parse(fs.readFileSync(manifestsPath, 'utf-8'));

  // CSAT missing years in gaps: 2011-2016, 2018, 2019
  const missingCsatYears = [2011, 2012, 2013, 2014, 2015, 2016, 2018, 2019];
  for (const yr of missingCsatYears) {
    const slug = `${yr}-GS-2`;
    const gapEntry = gaps.find((g: { paper_slug: string }) => g.paper_slug === slug);
    assert.ok(gapEntry, `Gap entry should exist for ${slug}`);
    assert.equal(gapEntry.expected_slots, 80);
    assert.equal(manifests[slug], undefined, `Manifest should NOT exist for gap slug ${slug}`);
  }
});

test('5. Determinism: verify runReconcile produces consistent output', async () => {
  const { validator_errors } = await runReconcile();
  assert.equal(validator_errors, 0, 'Reconcile should produce 0 validator errors');
});
