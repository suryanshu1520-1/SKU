import test from 'node:test';
import assert from 'node:assert/strict';
import { formatFilenameDate, formatPrintDate, formatPrintFilename } from './printUtils.js';

test('formatPrintFilename joins non-empty parts and strips unsafe path characters', () => {
  const result = formatPrintFilename([
    'Tark Brief',
    'Cabinet approves: National Mission / Phase II? *2026*',
    '2026-12-26',
  ]);
  assert.equal(result, 'Tark Brief - Cabinet approves National Mission Phase II 2026 - 2026-12-26');
});

test('formatPrintFilename falls back to default title when all parts are empty', () => {
  assert.equal(formatPrintFilename([null, undefined, '   ', '///']), 'Tark Revision Notes');
});

test('formatPrintFilename truncates long filenames cleanly with ellipsis', () => {
  const longHeadline = 'A'.repeat(160);
  const result = formatPrintFilename(['Tark Brief', longHeadline], 60);
  assert.ok(result.length <= 60, `expected length <= 60, got ${result.length}`);
  assert.ok(result.endsWith('…'));
});

test('formatFilenameDate preserves YYYY-MM-DD strings and formats ISO timestamps in IST', () => {
  assert.equal(formatFilenameDate('2026-12-26'), '2026-12-26');
  // 2026-12-26T20:00:00Z is 2026-12-27 01:30 IST
  assert.equal(formatFilenameDate('2026-12-26T20:00:00Z'), '2026-12-27');
  assert.equal(formatFilenameDate('invalid-date'), '');
  assert.equal(formatFilenameDate(null), '');
});

test('formatPrintDate formats valid dates and handles empty or invalid inputs gracefully', () => {
  const formatted = formatPrintDate('2026-12-26T10:00:00Z');
  assert.match(formatted, /26 Dec 2026/);
  assert.equal(formatPrintDate(null), '');
  assert.equal(formatPrintDate('not-a-date'), 'not-a-date');
});
