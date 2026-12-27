import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  assembleCanonicalRecords,
  clearQBankCache,
  fetchCanonicalQBankById,
  fetchCanonicalQBankByIds,
  fetchCanonicalQBankRecords,
  type CanonicalPYQRecord,
  type QBankDiscrepancyRow,
  type QBankExplanationRow,
  type QBankKeyRow,
  type QBankQuestionRow,
} from '../../server-lib/qbank/adapter.js';
import { selectScoredCanonicalQuestions } from '../../server-lib/questions.js';
import { resolveCanonicalPyqExplanation } from '../../server-lib/explanation.js';
import {
  gradeSingleAttempt,
  resolveCanonicalPyqGradingEntry,
} from '../../server-lib/submit-quiz.js';
import {
  computeCorpusCensus,
  filterPYQItems,
  getCorpusCensus,
  getPYQById,
  queryMasterPYQs,
} from '../../server-lib/analytics/pyq_explorer.js';
import { buildCanonicalGs1Pool } from '../build-exam-pool.js';
import { validateStagingDirectory } from '../qbank/validate-staging.js';

// ---------------------------------------------------------------------------
// Test fixtures & mock Supabase client
// ---------------------------------------------------------------------------

const RELEASE_ID = 'final-2026-10';

const SAMPLE_QUESTIONS: QBankQuestionRow[] = [
  {
    release_id: RELEASE_ID,
    canonical_id: 'UPSC_CSE_Prelims_2023_GS-1_Q001_en',
    year: 2023,
    stage: 'Prelims',
    paper: 'GS-1',
    booklet_series: 'A',
    question_number: 1,
    stem: 'Consider the following rivers: 1. Jhelum 2. Krishna 3. Gandak. Which of the above directly feed Wular Lake?',
    statements: null,
    passage: null,
    options: [
      { key: 'a', text: '1 only' },
      { key: 'b', text: '2 only' },
      { key: 'c', text: '1 and 3 only' },
      { key: 'd', text: '1, 2 and 3' },
    ],
    format: 'statements',
    topic: 'Geography',
    difficulty: 'intermediate',
    status: 'complete',
    eligibility: {
      authentic: true,
      text_complete: true,
      key_verified: true,
      scored: true,
      reference_only: false,
      blocking: [],
    },
    content_sha256: 'a'.repeat(64),
  },
  {
    release_id: RELEASE_ID,
    canonical_id: 'UPSC_CSE_Prelims_2024_GS-1_Q002_en',
    year: 2024,
    stage: 'Prelims',
    paper: 'GS-1',
    booklet_series: 'A',
    question_number: 2,
    stem: 'Which of the following statements regarding the Finance Commission of India is correct?',
    statements: null,
    passage: null,
    options: [
      { key: 'a', text: 'It is a statutory body under RBI Act.' },
      { key: 'b', text: 'It is constituted under Article 280 of the Constitution.' },
      { key: 'c', text: 'Its recommendations are binding on Parliament.' },
      { key: 'd', text: 'It is chaired by the Prime Minister.' },
    ],
    format: 'single',
    topic: 'Polity',
    difficulty: 'intermediate',
    status: 'complete',
    eligibility: {
      authentic: true,
      text_complete: true,
      key_verified: false,
      scored: false,
      reference_only: true,
      blocking: ['key_unavailable'],
    },
    content_sha256: 'b'.repeat(64),
  },
  {
    release_id: RELEASE_ID,
    canonical_id: 'UPSC_CSE_Prelims_2022_GS-1_Q003_en',
    year: 2022,
    stage: 'Prelims',
    paper: 'GS-1',
    booklet_series: 'A',
    question_number: 3,
    stem: 'With reference to Indian history, which question was formally withdrawn/dropped by UPSC?',
    statements: null,
    passage: null,
    options: [
      { key: 'a', text: 'Statement A text' },
      { key: 'b', text: 'Statement B text' },
      { key: 'c', text: 'Statement C text' },
      { key: 'd', text: 'Statement D text' },
    ],
    format: 'single',
    topic: 'History',
    difficulty: 'hard',
    status: 'complete',
    eligibility: {
      authentic: true,
      text_complete: true,
      key_verified: false,
      scored: false,
      reference_only: true,
      blocking: ['key_unavailable'],
    },
    content_sha256: 'c'.repeat(64),
  },
  {
    release_id: RELEASE_ID,
    canonical_id: 'UPSC_CSE_Prelims_2021_GS-1_Q004_en',
    year: 2021,
    stage: 'Prelims',
    paper: 'GS-1',
    booklet_series: 'A',
    question_number: 4,
    stem: 'Question with secondary-claimed coaching key must never be treated as official-final scored.',
    statements: null,
    passage: null,
    options: [
      { key: 'a', text: 'First substantive option' },
      { key: 'b', text: 'Second substantive option' },
      { key: 'c', text: 'Third substantive option' },
      { key: 'd', text: 'Fourth substantive option' },
    ],
    format: 'single',
    topic: 'Economy',
    difficulty: 'intermediate',
    status: 'complete',
    eligibility: {
      authentic: true,
      text_complete: true,
      key_verified: false,
      scored: true, // Even if stale JSONB claimed scored: true, secondary-claimed key must fail gating
      reference_only: false,
      blocking: [],
    },
    content_sha256: 'd'.repeat(64),
  },
  {
    release_id: RELEASE_ID,
    canonical_id: 'UPSC_CSE_Prelims_2021_GS-1_Q005_en',
    year: 2021,
    stage: 'Prelims',
    paper: 'GS-1',
    booklet_series: 'A',
    question_number: 5,
    stem: 'Question where UPSC officially accepted multiple keys in the final answer key.',
    statements: null,
    passage: null,
    options: [
      { key: 'a', text: 'Alpha option text' },
      { key: 'b', text: 'Beta option text' },
      { key: 'c', text: 'Gamma option text' },
      { key: 'd', text: 'Delta option text' },
    ],
    format: 'single',
    topic: 'Environment',
    difficulty: 'intermediate',
    status: 'complete',
    eligibility: {
      authentic: true,
      text_complete: true,
      key_verified: true,
      scored: true,
      reference_only: false,
      blocking: [],
    },
    content_sha256: 'e'.repeat(64),
  },
];

const SAMPLE_KEYS: QBankKeyRow[] = [
  {
    release_id: RELEASE_ID,
    canonical_id: 'UPSC_CSE_Prelims_2023_GS-1_Q001_en',
    authority: 'official-final',
    key: 'a',
  },
  {
    release_id: RELEASE_ID,
    canonical_id: 'UPSC_CSE_Prelims_2024_GS-1_Q002_en',
    authority: 'unavailable',
    key: null,
  },
  {
    release_id: RELEASE_ID,
    canonical_id: 'UPSC_CSE_Prelims_2022_GS-1_Q003_en',
    authority: 'withdrawn',
    key: null,
  },
  {
    release_id: RELEASE_ID,
    canonical_id: 'UPSC_CSE_Prelims_2021_GS-1_Q004_en',
    authority: 'secondary-claimed',
    key: 'b',
  },
  {
    release_id: RELEASE_ID,
    canonical_id: 'UPSC_CSE_Prelims_2021_GS-1_Q005_en',
    authority: 'official-final',
    key: 'b',
    accepted_keys: ['b', 'd'],
  },
];

const SAMPLE_DISCREPANCIES: QBankDiscrepancyRow[] = [
  {
    id: 1,
    release_id: RELEASE_ID,
    canonical_id: 'UPSC_CSE_Prelims_2024_GS-1_Q002_en',
    code: 'key_unavailable',
    detail: 'Official final key not yet published',
    resolved: false,
  },
];

const SAMPLE_EXPLANATIONS: QBankExplanationRow[] = [
  {
    release_id: RELEASE_ID,
    canonical_id: 'UPSC_CSE_Prelims_2023_GS-1_Q001_en',
    provenance: 'editorial',
    review_state: 'approved',
    text: 'Jhelum flows directly through Wular Lake in Jammu & Kashmir.',
    display_policy: 'public',
  },
  {
    release_id: RELEASE_ID,
    canonical_id: 'UPSC_CSE_Prelims_2021_GS-1_Q005_en',
    provenance: 'model-authored',
    review_state: 'unreviewed',
    text: 'INTERNAL ONLY DRAFT — MUST NOT APPEAR PUBLICLY',
    display_policy: 'internal_only',
  },
];

function createMockSupabase() {
  const tables: Record<string, any[]> = {
    qbank_releases: [{ release_id: RELEASE_ID, created_at: '2026-10-22T00:00:00Z' }],
    qbank_questions: SAMPLE_QUESTIONS,
    qbank_keys: SAMPLE_KEYS,
    qbank_discrepancies: SAMPLE_DISCREPANCIES,
    qbank_explanations: SAMPLE_EXPLANATIONS,
  };

  return {
    from(table: string) {
      let rows = [...(tables[table] || [])];
      const chain: any = {
        select() {
          return chain;
        },
        eq(col: string, val: any) {
          rows = rows.filter((r) => r[col] === val);
          return chain;
        },
        in(col: string, vals: any[]) {
          const set = new Set(vals);
          rows = rows.filter((r) => set.has(r[col]));
          return chain;
        },
        order() {
          return chain;
        },
        limit(n: number) {
          rows = rows.slice(0, n);
          return Promise.resolve({ data: rows, error: null });
        },
        range(from: number, to: number) {
          return Promise.resolve({ data: rows.slice(from, to + 1), error: null });
        },
        then(resolve: any, reject: any) {
          return Promise.resolve({ data: rows, error: null }).then(resolve, reject);
        },
      };
      return chain;
    },
  };
}

// ---------------------------------------------------------------------------
// 1. Canonical QBank Adapter Tests
// ---------------------------------------------------------------------------

test('adapter: joins all 4 qbank_* tables, enforces official-final gating, and hides internal_only explanations', async () => {
  clearQBankCache();
  const mockClient = createMockSupabase();

  const all = await fetchCanonicalQBankRecords({ client: mockClient });
  assert.equal(all.length, 5);

  const scored = await fetchCanonicalQBankRecords({ client: mockClient, scoredOnly: true });
  assert.equal(scored.length, 2);
  assert.deepEqual(
    scored.map((r) => r.canonical_id),
    ['UPSC_CSE_Prelims_2023_GS-1_Q001_en', 'UPSC_CSE_Prelims_2021_GS-1_Q005_en']
  );

  // Public explanation is exposed
  const q1 = all.find((r) => r.canonical_id === 'UPSC_CSE_Prelims_2023_GS-1_Q001_en')!;
  assert.equal(q1.correct_option, 'A');
  assert.equal(q1.key_status, 'verified');
  assert.equal(q1.eligibility_tier, 'scored');
  assert.match(q1.public_explanation || '', /Wular Lake/);

  // internal_only explanation is strictly hidden
  const q5 = all.find((r) => r.canonical_id === 'UPSC_CSE_Prelims_2021_GS-1_Q005_en')!;
  assert.equal(q5.correct_option, 'B');
  assert.deepEqual(q5.accepted_keys, ['B', 'D']);
  assert.equal(q5.public_explanation, null);

  // Unavailable key stays key_unavailable with null correct_option
  const q2 = all.find((r) => r.canonical_id === 'UPSC_CSE_Prelims_2024_GS-1_Q002_en')!;
  assert.equal(q2.key_status, 'key_unavailable');
  assert.equal(q2.correct_option, null);
  assert.equal(q2.eligibility_tier, 'reference_only');

  // Withdrawn question stays withdrawn with null correct_option
  const q3 = all.find((r) => r.canonical_id === 'UPSC_CSE_Prelims_2022_GS-1_Q003_en')!;
  assert.equal(q3.key_status, 'withdrawn');
  assert.equal(q3.correct_option, null);
  assert.equal(q3.eligibility.scored, false);

  // Secondary-claimed key is rejected from scored mode even if stale eligibility JSONB claimed scored: true
  const q4 = all.find((r) => r.canonical_id === 'UPSC_CSE_Prelims_2021_GS-1_Q004_en')!;
  assert.equal(q4.key_status, 'key_unavailable');
  assert.equal(q4.correct_option, null);
  assert.equal(q4.eligibility.scored, false);
  assert.equal(q4.eligibility_tier, 'reference_only');
});

test('adapter: Rule 1 — unknown year stays null and never defaults to 2020', () => {
  const assembled = assembleCanonicalRecords(
    [
      {
        ...SAMPLE_QUESTIONS[0],
        canonical_id: 'UPSC_CSE_Prelims_UNKNOWN_GS-1_Q099_en',
        year: null,
      },
    ],
    [],
    [],
    []
  );
  assert.equal(assembled[0].year, null);
  assert.equal(assembled[0].correct_option, null);
  assert.equal(assembled[0].key_status, 'key_unavailable');
});

test('adapter: fetchCanonicalQBankById and fetchCanonicalQBankByIds strip pyq_ prefix', async () => {
  const mockClient = createMockSupabase();
  const single = await fetchCanonicalQBankById('pyq_UPSC_CSE_Prelims_2023_GS-1_Q001_en', {
    client: mockClient,
  });
  assert.ok(single);
  assert.equal(single.correct_option, 'A');

  const batch = await fetchCanonicalQBankByIds(
    ['pyq_UPSC_CSE_Prelims_2023_GS-1_Q001_en', 'UPSC_CSE_Prelims_2024_GS-1_Q002_en'],
    { client: mockClient }
  );
  assert.equal(batch.size, 2);
  assert.equal(batch.get('UPSC_CSE_Prelims_2023_GS-1_Q001_en')?.correct_option, 'A');
  assert.equal(batch.get('UPSC_CSE_Prelims_2024_GS-1_Q002_en')?.correct_option, null);
});

// ---------------------------------------------------------------------------
// 2. Explanation & Submit-Quiz Zero-'C'-Fallback Tests
// ---------------------------------------------------------------------------

test('explanation: never emits "C" when key is missing, empty, withdrawn, or not official-final', async () => {
  const mockClient = createMockSupabase();
  const all = await fetchCanonicalQBankRecords({ client: mockClient });

  // Missing record
  const missingRes = resolveCanonicalPyqExplanation(null);
  assert.equal(missingRes.correct_option, null);
  assert.equal(missingRes.key_status, 'key_unavailable');

  // Unavailable key
  const q2 = all.find((r) => r.canonical_id === 'UPSC_CSE_Prelims_2024_GS-1_Q002_en')!;
  const q2Res = resolveCanonicalPyqExplanation(q2);
  assert.equal(q2Res.correct_option, null);
  assert.equal(q2Res.key_status, 'key_unavailable');
  assert.equal(q2Res.eligibility_tier, 'reference_only');

  // Withdrawn key
  const q3 = all.find((r) => r.canonical_id === 'UPSC_CSE_Prelims_2022_GS-1_Q003_en')!;
  const q3Res = resolveCanonicalPyqExplanation(q3);
  assert.equal(q3Res.correct_option, null);
  assert.equal(q3Res.key_status, 'withdrawn');

  // Secondary-claimed key
  const q4 = all.find((r) => r.canonical_id === 'UPSC_CSE_Prelims_2021_GS-1_Q004_en')!;
  const q4Res = resolveCanonicalPyqExplanation(q4);
  assert.equal(q4Res.correct_option, null);
  assert.equal(q4Res.key_status, 'key_unavailable');

  // Official-final verified key
  const q1 = all.find((r) => r.canonical_id === 'UPSC_CSE_Prelims_2023_GS-1_Q001_en')!;
  const q1Res = resolveCanonicalPyqExplanation(q1);
  assert.equal(q1Res.correct_option, 'A');
  assert.equal(q1Res.key_status, 'verified');
  assert.equal(q1Res.eligibility_tier, 'scored');
});

test('submit-quiz: never emits "C" for missing/non-official-final keys and excludes reference_only from scored accuracy', async () => {
  const mockClient = createMockSupabase();
  const all = await fetchCanonicalQBankRecords({ client: mockClient });

  // Missing record -> excluded, never 'C'
  const missingEntry = resolveCanonicalPyqGradingEntry(null);
  assert.equal(missingEntry.correct_option, null);
  assert.equal(missingEntry.key_status, 'key_unavailable');
  assert.equal(missingEntry.scored, false);
  const missingGrade = gradeSingleAttempt(missingEntry, 'C', false);
  assert.equal(missingGrade.isCorrect, null);
  assert.equal(missingGrade.excludedFromScore, true);
  assert.equal(missingGrade.correct_option, null);

  // Unavailable key -> selecting 'C' is NOT marked correct!
  const q2 = all.find((r) => r.canonical_id === 'UPSC_CSE_Prelims_2024_GS-1_Q002_en')!;
  const q2Entry = resolveCanonicalPyqGradingEntry(q2);
  assert.equal(q2Entry.correct_option, null);
  assert.equal(q2Entry.key_status, 'key_unavailable');
  const q2Grade = gradeSingleAttempt(q2Entry, 'C', false);
  assert.equal(q2Grade.isCorrect, null);
  assert.equal(q2Grade.excludedFromScore, true);

  // Withdrawn question -> excluded from score
  const q3 = all.find((r) => r.canonical_id === 'UPSC_CSE_Prelims_2022_GS-1_Q003_en')!;
  const q3Entry = resolveCanonicalPyqGradingEntry(q3);
  assert.equal(q3Entry.key_status, 'withdrawn');
  assert.equal(q3Entry.correct_option, null);
  const q3Grade = gradeSingleAttempt(q3Entry, 'A', false);
  assert.equal(q3Grade.isCorrect, null);
  assert.equal(q3Grade.excludedFromScore, true);

  // Secondary-claimed key -> excluded from score
  const q4 = all.find((r) => r.canonical_id === 'UPSC_CSE_Prelims_2021_GS-1_Q004_en')!;
  const q4Entry = resolveCanonicalPyqGradingEntry(q4);
  assert.equal(q4Entry.key_status, 'key_unavailable');
  assert.equal(q4Entry.correct_option, null);
  const q4Grade = gradeSingleAttempt(q4Entry, 'B', false);
  assert.equal(q4Grade.excludedFromScore, true);

  // Official-final with multiple accepted_keys (B and D)
  const q5 = all.find((r) => r.canonical_id === 'UPSC_CSE_Prelims_2021_GS-1_Q005_en')!;
  const q5Entry = resolveCanonicalPyqGradingEntry(q5);
  assert.equal(q5Entry.scored, true);
  assert.equal(gradeSingleAttempt(q5Entry, 'B', false).isCorrect, true);
  assert.equal(gradeSingleAttempt(q5Entry, 'D', false).isCorrect, true);
  assert.equal(gradeSingleAttempt(q5Entry, 'A', false).isCorrect, false);
});

// ---------------------------------------------------------------------------
// 3. Questions Endpoint & PYQ Explorer Tests
// ---------------------------------------------------------------------------

test('questions: selectScoredCanonicalQuestions returns only scored official-final rows and zero withdrawn/reference_only rows', async () => {
  const mockClient = createMockSupabase();
  const all = await fetchCanonicalQBankRecords({ client: mockClient });
  const selected = selectScoredCanonicalQuestions(all, { limit: 20 });

  assert.equal(selected.length, 2);
  assert.deepEqual(
    selected.map((q) => q.canonical_id),
    ['UPSC_CSE_Prelims_2023_GS-1_Q001_en', 'UPSC_CSE_Prelims_2021_GS-1_Q005_en']
  );
  // Must never leak internal_only explanation or correct_option
  const q5 = selected.find((q) => q.canonical_id === 'UPSC_CSE_Prelims_2021_GS-1_Q005_en')!;
  assert.equal(q5.ai_insights, undefined);
  assert.equal((q5 as any).correct_option, undefined);
});

test('pyq_explorer: returns reference_only with explicit key_unavailable/withdrawn status while excluding them from scored stats', async () => {
  const mockClient = createMockSupabase();
  const res = await queryMasterPYQs({ era: 'All', limit: 20 }, { client: mockClient });

  assert.equal(res.total, 5);
  assert.equal(res.sliceStats.scoredCount, 2);
  assert.equal(res.sliceStats.referenceOnlyCount, 3);
  assert.equal(res.sliceStats.withdrawnCount, 1);
  // Key distribution is computed ONLY over the 2 scored items (1 A, 1 B -> 50.0% each, 0.0% C/D)
  assert.equal(res.sliceStats.pctA, '50.0');
  assert.equal(res.sliceStats.pctB, '50.0');
  assert.equal(res.sliceStats.pctC, '0.0');
  assert.equal(res.sliceStats.pctD, '0.0');

  const withdrawnItem = res.data.find((d) => d.id === 'UPSC_CSE_Prelims_2022_GS-1_Q003_en')!;
  assert.equal(withdrawnItem.key_status, 'withdrawn');
  assert.equal(withdrawnItem.correctKey, null);
  assert.equal(withdrawnItem.eligibility_tier, 'reference_only');

  const census = await getCorpusCensus({ client: mockClient });
  assert.equal(census.totalItems, 5);
  assert.equal(census.scoredItems, 2);
  assert.equal(census.referenceOnlyItems, 3);
  assert.equal(census.withdrawnItems, 1);

  const byId = await getPYQById('UPSC_CSE_Prelims_2024_GS-1_Q002_en', { client: mockClient });
  assert.ok(byId);
  assert.equal(byId.key_status, 'key_unavailable');
  assert.equal(byId.correctKey, null);

  // Verify scoredOnly filter excludes reference_only & withdrawn
  const scoredRes = filterPYQItems(res.data, { era: 'All', scoredOnly: true });
  assert.equal(scoredRes.total, 2);
  assert.ok(scoredRes.data.every((i) => i.eligibility_tier === 'scored' && i.key_status === 'verified'));
});

// ---------------------------------------------------------------------------
// 4. Canonical Exam Pool Builder Test
// ---------------------------------------------------------------------------

test('build-exam-pool: keeps only scored official-final GS-1 rows and hides internal_only explanations', async () => {
  const mockClient = createMockSupabase();
  const all = await fetchCanonicalQBankRecords({ client: mockClient });
  const pool = buildCanonicalGs1Pool(all);

  assert.equal(pool.length, 2);
  assert.deepEqual(
    pool.map((p) => p.id),
    ['UPSC_CSE_Prelims_2021_GS-1_Q005_en', 'UPSC_CSE_Prelims_2023_GS-1_Q001_en']
  );
  // internal_only explanation is stripped
  assert.equal(pool[0].explanation, '');
  // public explanation is preserved
  assert.match(pool[1].explanation, /Wular Lake/);
});

// ---------------------------------------------------------------------------
// 5. Staging Gate & Leak Validator Tests
// ---------------------------------------------------------------------------

test('staging gate: repo content/staging/pyq-research passes validation', () => {
  const res = validateStagingDirectory({ rootDir: process.cwd() });
  assert.equal(res.ok, true, `Expected staging validation to pass, got errors: ${res.errors.join('; ')}`);
  assert.ok(res.checkedFiles >= 1);
});

test('staging gate: fails when staged file lacks verification_status: needs_human_key_check or leaks into dist/', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'tark-staging-test-'));
  try {
    const stagingDir = path.join(tmpRoot, 'content', 'staging', 'pyq-research');
    const distDir = path.join(tmpRoot, 'dist');
    fs.mkdirSync(stagingDir, { recursive: true });
    fs.mkdirSync(distDir, { recursive: true });

    fs.writeFileSync(path.join(stagingDir, 'README.md'), '# Staging\n');
    fs.writeFileSync(
      path.join(stagingDir, 'schema.json'),
      JSON.stringify({ properties: { verification_status: { const: 'needs_human_key_check' } } })
    );

    // 1. Invalid verification_status fails
    fs.writeFileSync(
      path.join(stagingDir, 'bad-batch.json'),
      JSON.stringify({
        batch_id: 'bad-batch-001',
        verification_status: 'approved',
        created_at: '2026-10-29T00:00:00Z',
        source_notes: 'Unverified coaching notes',
        items: [],
      })
    );
    const badRes = validateStagingDirectory({ rootDir: tmpRoot, stagingDir, distDir });
    assert.equal(badRes.ok, false);
    assert.ok(badRes.errors.some((e) => e.includes('needs_human_key_check')));

    // 2. Fix batch status, but simulate a dist/ leak -> must fail
    fs.writeFileSync(
      path.join(stagingDir, 'bad-batch.json'),
      JSON.stringify({
        batch_id: 'leaked-batch-999',
        verification_status: 'needs_human_key_check',
        created_at: '2026-10-29T00:00:00Z',
        source_notes: 'Unverified coaching notes',
        items: [],
      })
    );
    fs.writeFileSync(path.join(distDir, 'bundle.js'), 'const x = "leaked-batch-999";');
    const leakRes = validateStagingDirectory({ rootDir: tmpRoot, stagingDir, distDir });
    assert.equal(leakRes.ok, false);
    assert.ok(leakRes.errors.some((e) => e.includes('leaked into dist/')));
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 6. Static Source Guard: Zero Legacy Reads or Hardcoded 'C' Fallback
// ---------------------------------------------------------------------------

test('static guard: runtime PYQ files have zero pyq_prelims, legacy JSON dump, or || "C" references', () => {
  const files = [
    'server-lib/questions.ts',
    'server-lib/explanation.ts',
    'server-lib/submit-quiz.ts',
    'server-lib/analytics/pyq_explorer.ts',
  ];

  for (const rel of files) {
    const content = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
    assert.ok(!content.includes('verified_pyqs_15yr.json'), `${rel} must not reference verified_pyqs_15yr.json`);
    assert.ok(!content.includes('master_7841_pyqs.json'), `${rel} must not reference master_7841_pyqs.json`);
    assert.ok(!content.includes('pyq_prelims'), `${rel} must not reference pyq_prelims`);
    assert.ok(!/\|\|\s*['"]C['"]/.test(content), `${rel} must not contain a hardcoded || 'C' fallback`);
  }
});
