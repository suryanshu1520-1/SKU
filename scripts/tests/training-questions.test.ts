import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractYearFromOriginTag,
  normalizeDifficulty,
  matchesCognitiveType,
  filterTrainingQuestions,
  shouldSkipBackfill,
  fetchByIds,
} from '../../server-lib/training-questions.js';

const SAMPLE_ROWS = [
  {
    id: 'pyq-2024-env-pair',
    exam_origin_tag: 'UPSC CSE 2024 Prelims',
    subject_category: 'Environment',
    difficulty_level: 'hard',
    question_text: 'Consider the following pairs of wetlands and states. How many of the above pairs are correctly matched?',
    options_matrix: { A: 'Only one pair', B: 'Only two pairs', C: 'All three pairs', D: 'None' },
    is_generated: false,
  },
  {
    id: 'pyq-2021-pol-stmt',
    exam_origin_tag: 'UPSC Prelims 2021 GS-1',
    subject_category: 'Polity',
    difficulty_level: 'intermediate',
    question_text: 'Consider the following statements regarding writs: 1. Mandamus... 2. Certiorari... Which of the statements given above is/are correct?',
    options_matrix: { A: '1 only', B: '2 only', C: 'Both 1 and 2', D: 'Neither 1 nor 2' },
    is_generated: false,
  },
  {
    id: 'pyq-2016-eco-direct',
    exam_origin_tag: '2016 UPSC CSE',
    subject_category: 'Economy',
    difficulty_level: 'foundation',
    question_text: 'Which one of the following best describes Repo Rate?',
    options_matrix: { A: 'Rate at which RBI lends', B: 'Tax rate', C: 'Inflation index', D: 'Fiscal deficit' },
    is_generated: false,
  },
  {
    id: 'gen-2025-env',
    exam_origin_tag: 'Tark AI Practice 2025',
    subject_category: 'Environment',
    difficulty_level: 'crucible',
    question_text: 'Consider the following pairs of national parks. How many pairs are correctly matched?',
    options_matrix: { A: 'Only one pair', B: 'Only two pairs', C: 'All three pairs', D: 'None' },
    is_generated: true,
  },
];

test('extractYearFromOriginTag extracts normalized 4-digit year', () => {
  assert.strictEqual(extractYearFromOriginTag('UPSC CSE 2024 Prelims'), 2024);
  assert.strictEqual(extractYearFromOriginTag('PYQ (2019) GS-I'), 2019);
  assert.strictEqual(extractYearFromOriginTag('Daily Intelligence (Today)'), null);
  assert.strictEqual(extractYearFromOriginTag(null), null);
});

test('normalizeDifficulty maps aliases to canonical easy/medium/hard', () => {
  assert.strictEqual(normalizeDifficulty('easy'), 'easy');
  assert.strictEqual(normalizeDifficulty('foundation'), 'easy');
  assert.strictEqual(normalizeDifficulty('intermediate'), 'medium');
  assert.strictEqual(normalizeDifficulty('medium'), 'medium');
  assert.strictEqual(normalizeDifficulty('crucible'), 'hard');
  assert.strictEqual(normalizeDifficulty('hard'), 'hard');
  assert.strictEqual(normalizeDifficulty('all'), null);
  assert.strictEqual(normalizeDifficulty(undefined), null);
});

test('matchesCognitiveType distinguishes Pair-Matching, Multi-Statement, and Direct', () => {
  assert.strictEqual(matchesCognitiveType(SAMPLE_ROWS[0], 'Pair-Matching'), true);
  assert.strictEqual(matchesCognitiveType(SAMPLE_ROWS[0], 'Direct'), false);
  assert.strictEqual(matchesCognitiveType(SAMPLE_ROWS[1], 'Multi-Statement'), true);
  assert.strictEqual(matchesCognitiveType(SAMPLE_ROWS[1], 'Pair-Matching'), false);
  assert.strictEqual(matchesCognitiveType(SAMPLE_ROWS[2], 'Direct'), true);
  assert.strictEqual(matchesCognitiveType(SAMPLE_ROWS[2], 'All'), true);
});

test('filterTrainingQuestions filters by pyq_only, year range, difficulty, and cognitiveType', () => {
  const pyq2020to2025 = filterTrainingQuestions(SAMPLE_ROWS, {
    source: 'pyq_only',
    yearFrom: 2020,
    yearTo: 2025,
  });
  assert.deepStrictEqual(pyq2020to2025.map((r) => r.id), ['pyq-2024-env-pair', 'pyq-2021-pol-stmt']);

  const pairHard = filterTrainingQuestions(SAMPLE_ROWS, {
    source: 'pyq_only',
    yearFrom: 2020,
    yearTo: 2025,
    difficulty: 'hard',
    cognitiveType: 'Pair-Matching',
  });
  assert.deepStrictEqual(pairHard.map((r) => r.id), ['pyq-2024-env-pair']);

  const practiceOnly = filterTrainingQuestions(SAMPLE_ROWS, {
    source: 'practice_only',
    difficulty: 'hard',
  });
  assert.deepStrictEqual(practiceOnly.map((r) => r.id), ['gen-2025-env']);

  // Swapped year bounds are handled gracefully
  const swapped = filterTrainingQuestions(SAMPLE_ROWS, {
    source: 'pyq_only',
    yearFrom: 2025,
    yearTo: 2020,
  });
  assert.deepStrictEqual(swapped.map((r) => r.id), ['pyq-2024-env-pair', 'pyq-2021-pol-stmt']);
});

test('shouldSkipBackfill is true for pyq_only, explicit year, or cognitiveType filters and false otherwise', () => {
  assert.strictEqual(shouldSkipBackfill({}), false);
  assert.strictEqual(shouldSkipBackfill({ source: 'all' }), false);
  assert.strictEqual(shouldSkipBackfill({ source: 'practice_only', difficulty: 'medium' }), false);
  assert.strictEqual(shouldSkipBackfill({ source: 'pyq_only' }), true);
  assert.strictEqual(shouldSkipBackfill({ yearFrom: 2020 }), true);
  assert.strictEqual(shouldSkipBackfill({ yearTo: 2025 }), true);
  assert.strictEqual(shouldSkipBackfill({ cognitiveType: 'Pair-Matching' }), true);
});

test('fetchByIds asks for long id lists in pieces and joins the answers', async () => {
  const asked: number[] = [];
  const query = () => ({
    in: async (_column: string, ids: string[]) => {
      asked.push(ids.length);
      return { data: ids.map((id) => ({ id })), error: null };
    },
  });
  const ids = Array.from({ length: 320 }, (_, i) => `q${i}`);
  const { data, error } = await fetchByIds(query, ids);
  assert.deepStrictEqual(asked, [150, 150, 20]);
  assert.strictEqual(error, null);
  assert.strictEqual(data.length, 320);
  assert.deepStrictEqual(await fetchByIds(query, []), { data: [], error: null });
});
