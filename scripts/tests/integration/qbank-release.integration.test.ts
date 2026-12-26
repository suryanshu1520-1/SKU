import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildRelease } from '../../qbank/final/release.js';

test('1. Release Builder: refusal while an item is undecided', async () => {
  // Attempting full release when queue items have no decisions throws Error
  await assert.rejects(
    async () => {
      await buildRelease({ preview: false });
    },
    {
      message: /Cannot build release: \d+ items are undecided/,
    }
  );
});

test('2. Release Builder: Preview mode succeeds and reports undecided items', async () => {
  const { previewReport, validatorErrors } = await buildRelease({ preview: true });
  assert.equal(validatorErrors, 0);
  assert.ok(previewReport);
  assert.equal(previewReport.counts.questions, 2240);
  assert.equal(previewReport.counts.mains, 248);
  assert.equal(previewReport.counts.manifests, 39);
  assert.equal(previewReport.counts.gaps, 58);

  // While G2 is pending, undecided_by_gate total equals queue items count (93)
  const totalUndecided = Object.values(previewReport.undecided_by_gate).reduce((a, b) => a + b, 0);
  assert.equal(totalUndecided, 93);
});
