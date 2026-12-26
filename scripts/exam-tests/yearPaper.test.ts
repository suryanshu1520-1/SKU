import test from 'node:test';
import assert from 'node:assert/strict';
import { assemblePaper, PaperUnavailableError } from '../../server-lib/exam/assemble.js';
import { toPaperItem, yearPaperDurationSeconds } from '../../server-lib/exam/papers.js';
import { getPool, getPoolItem, getYearPaperCatalog, getYearPaperPool, poolCountsBySubject } from '../../server-lib/exam/pool.js';
import { offeredSectionSubjects } from '../../server-lib/exam/papers.js';
import { calculateMockCp } from '../../server-lib/exam/handlers.js';
import type { ExamResult, PoolItem } from '../../server-lib/exam/types.js';

test('yearPaperDurationSeconds scales proportionally and clamps bounds', () => {
  assert.strictEqual(yearPaperDurationSeconds(100), 7200);
  assert.strictEqual(yearPaperDurationSeconds(120), 7200);
  assert.strictEqual(yearPaperDurationSeconds(90), 6480); // 108 min
  assert.strictEqual(yearPaperDurationSeconds(50), 3600); // 60 min
  assert.strictEqual(yearPaperDurationSeconds(25), 1800); // 30 min
  assert.strictEqual(yearPaperDurationSeconds(5), 600);   // min 10 min
});

test('getYearPaperCatalog exposes 2024 and 2025 alongside 2011–2023 sorted newest first', () => {
  const catalog = getYearPaperCatalog();
  assert.ok(catalog.length >= 12, `Expected at least 12 year papers, got ${catalog.length}`);

  const years = catalog.map((y) => y.year);
  assert.ok(years.includes(2025), 'Expected 2025 in yearPaperCatalog');
  assert.ok(years.includes(2024), 'Expected 2024 in yearPaperCatalog');
  assert.ok(years.includes(2023), 'Expected 2023 in yearPaperCatalog');
  assert.ok(years.includes(2011), 'Expected 2011 in yearPaperCatalog');

  for (let i = 1; i < years.length; i++) {
    assert.ok(years[i - 1] > years[i], 'Year papers should be sorted descending');
  }

  const y2024 = catalog.find((y) => y.year === 2024)!;
  assert.strictEqual(y2024.durationSeconds, yearPaperDurationSeconds(y2024.questionCount));
  assert.ok(y2024.questionCount > 0 && y2024.questionCount <= 100);
});

test('assemblePaper builds GS1_YEAR_PAPER containing only questions from the chosen year', () => {
  const yearPool = getYearPaperPool();
  const items2024 = assemblePaper(yearPool, {
    paperCode: 'GS1_YEAR_PAPER',
    year: 2024,
    seenIds: new Set(),
    seed: 42,
  });

  assert.ok(items2024.length >= 50 && items2024.length <= 100);
  assert.ok(items2024.every((item) => item.year === 2024));
  assert.strictEqual(new Set(items2024.map((i) => i.id)).size, items2024.length);

  // Every assembled item must be resolvable via getPoolItem and never leak key via toPaperItem
  for (let idx = 0; idx < items2024.length; idx++) {
    const item = items2024[idx];
    const resolved = getPoolItem(item.id);
    assert.ok(resolved, `getPoolItem should resolve ${item.id}`);
    const paperItem = toPaperItem(resolved, idx + 1);
    assert.strictEqual('key' in paperItem, false);
    assert.strictEqual('explanation' in paperItem, false);
    assert.strictEqual(paperItem.options.length, 4);
  }
});

test('assemblePaper throws PaperUnavailableError for missing or invalid year', () => {
  const miniPool: PoolItem[] = [
    { id: 'q1', year: 2024, subject: 'Polity', format: 'single', stem: 'Q1', options: ['a', 'b', 'c', 'd'], key: 'A', explanation: '' },
  ];
  assert.throws(
    () => assemblePaper(miniPool, { paperCode: 'GS1_YEAR_PAPER', seenIds: new Set(), seed: 1 }),
    PaperUnavailableError
  );
  assert.throws(
    () => assemblePaper(miniPool, { paperCode: 'GS1_YEAR_PAPER', year: 1999, seenIds: new Set(), seed: 1 }),
    PaperUnavailableError
  );
});

test('existing getPool and offeredSectionSubjects remain backward-compatible', () => {
  const realPool = getPool();
  assert.strictEqual(realPool.length, 647);
  const offered = offeredSectionSubjects(poolCountsBySubject());
  assert.deepStrictEqual(offered, ['Mixed', 'Economy', 'Environment', 'Geography', 'History']);
});

test('calculateMockCp scales proportionally for GS1_YEAR_PAPER', () => {
  const baseResult: ExamResult = {
    attemptId: 'att-1',
    paperCode: 'GS1_YEAR_PAPER',
    year: 2024,
    rules: 'exam_day',
    questionCount: 90,
    durationSeconds: 6480,
    startedAt: '2026-01-01T00:00:00Z',
    submittedAt: '2026-01-01T01:30:00Z',
    submitMode: 'manual',
    correct: 50,
    wrong: 10,
    invalid: 0,
    blank: 30,
    grossHundredths: 10000,
    penaltyHundredths: 660,
    netHundredths: 9340,
    maxHundredths: 18000,
    bySubject: {},
    byConfidence: {
      sure: { attempted: 0, correct: 0, wrong: 0, netHundredths: 0 },
      fifty: { attempted: 0, correct: 0, wrong: 0, netHundredths: 0 },
      guess: { attempted: 0, correct: 0, wrong: 0, netHundredths: 0 },
      untagged: { attempted: 0, correct: 0, wrong: 0, netHundredths: 0 },
    },
    byStruckCount: {
      '0': { attempted: 0, correct: 0, wrong: 0, netHundredths: 0 },
      '1': { attempted: 0, correct: 0, wrong: 0, netHundredths: 0 },
      '2': { attempted: 0, correct: 0, wrong: 0, netHundredths: 0 },
      '3': { attempted: 0, correct: 0, wrong: 0, netHundredths: 0 },
    },
    discipline: {
      circledNotBubbled: 0,
      circledNotBubbledCorrect: 0,
      changedAtTransfer: 0,
      changedRightToWrong: 0,
      changedWrongToRight: 0,
    },
    pace: [],
    timeUsedSeconds: 5400,
    awaySeconds: 0,
    awayCount: 0,
    items: [],
  };

  const { cpEarned, cutoffCleared } = calculateMockCp(baseResult);
  assert.strictEqual(cutoffCleared, true);
  assert.ok(cpEarned > 0);
});
