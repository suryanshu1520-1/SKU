import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canonicalQuestionId,
  computeUnresolvedMistakes,
  createMistakesHandler,
} from '../../server-lib/mistakes.js';
import { createTrainingQuestionsHandler } from '../../server-lib/training-questions.js';
import { hydrateQuestions } from '../../server-lib/review-hydration.js';
import { getPool } from '../../server-lib/exam/pool.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const Q_STATIC_1 = '22222222-2222-4222-8222-222222222222';
const Q_STATIC_2 = '33333333-3333-4333-8333-333333333333';
const Q_STATIC_3 = '44444444-4444-4444-8444-444444444444';
const Q_CA_RAW = '55555555-5555-4555-8555-555555555555';
const Q_CA_MISSING_RAW = '66666666-6666-4666-8666-666666666666';
const SAMPLE_EXAM_POOL_ITEM = getPool()[0];

function createMockRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: any = null;
  return {
    headers,
    get statusCode() {
      return statusCode;
    },
    get body() {
      return body;
    },
    setHeader(key: string, value: string) {
      headers[key.toLowerCase()] = value;
    },
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: any) {
      body = payload;
      return this;
    },
    end() {
      return this;
    },
  };
}

function createFakeSupabase(opts: {
  attempts?: any[];
  staticQuestions?: any[];
  caQuestions?: any[];
  authUser?: { id: string } | null;
}) {
  const attempts = opts.attempts ?? [];
  const staticQuestions = opts.staticQuestions ?? [];
  const caQuestions = opts.caQuestions ?? [];

  const makeQuery = (table: string) => {
    let rows: any[] =
      table === 'question_attempts'
        ? [...attempts]
        : table === 'static_questions'
          ? [...staticQuestions]
          : table === 'current_affairs_mcqs'
            ? [...caQuestions]
            : [];

    const builder: any = {
      select() {
        return builder;
      },
      eq(col: string, val: any) {
        rows = rows.filter((r) => r[col] === val);
        return builder;
      },
      in(col: string, vals: any[]) {
        const set = new Set(vals);
        rows = rows.filter((r) => set.has(r[col]));
        return builder;
      },
      not(col: string, op: string, val: string) {
        if (op === 'in') {
          const list = val.replace(/^\(|\)$/g, '').split(',').filter(Boolean);
          const set = new Set(list);
          rows = rows.filter((r) => !set.has(String(r[col])));
        } else if (op === 'ilike') {
          const prefix = val.replace(/%$/, '').toLowerCase();
          rows = rows.filter((r) => !String(r[col] || '').toLowerCase().startsWith(prefix));
        }
        return builder;
      },
      ilike(col: string, val: string) {
        const prefix = val.replace(/%$/, '').toLowerCase();
        rows = rows.filter((r) => String(r[col] || '').toLowerCase().startsWith(prefix));
        return builder;
      },
      order(col: string, { ascending = true } = {}) {
        rows.sort((a, b) => {
          const cmp = String(a[col] || '').localeCompare(String(b[col] || ''));
          return ascending ? cmp : -cmp;
        });
        return builder;
      },
      limit(n: number) {
        rows = rows.slice(0, n);
        return builder;
      },
      then(resolve: any, reject?: any) {
        return Promise.resolve({ data: rows, error: null }).then(resolve, reject);
      },
    };
    return builder;
  };

  return {
    auth: {
      async getUser(token: string) {
        if (token === 'valid-token' && opts.authUser) {
          return { data: { user: opts.authUser }, error: null };
        }
        return { data: { user: null }, error: { message: 'invalid token' } };
      },
    },
    from: (table: string) => makeQuery(table),
  };
}

test('computeUnresolvedMistakes keeps latest false, excludes latest true or null, and tracks mistakeCount', () => {
  const result = computeUnresolvedMistakes([
    // Q1 missed twice, never answered right -> unresolved, count = 2
    { question_id: Q_STATIC_1, is_correct: false, subject_category: 'Polity', selected_option: 'A', created_at: '2026-01-01T10:00:00Z' },
    { question_id: Q_STATIC_1, is_correct: false, subject_category: 'Polity', selected_option: 'C', created_at: '2026-01-03T10:00:00Z' },
    // Q2 missed then answered right -> graduated (excluded)
    { question_id: Q_STATIC_2, is_correct: false, subject_category: 'Economy', selected_option: 'B', created_at: '2026-01-01T10:00:00Z' },
    { question_id: Q_STATIC_2, is_correct: true, subject_category: 'Economy', selected_option: 'D', created_at: '2026-01-04T10:00:00Z' },
    // Q3 left blank (null) -> excluded
    { question_id: Q_STATIC_3, is_correct: null, subject_category: 'History', selected_option: null, created_at: '2026-01-02T10:00:00Z' },
    // Exam hall db_<uuid> missed, then raw <uuid> answered right -> graduated via canonicalQuestionId
    { question_id: `db_${Q_STATIC_3}`, is_correct: false, subject_category: 'History', selected_option: 'A', created_at: '2026-01-01T09:00:00Z' },
    { question_id: Q_STATIC_3, is_correct: true, subject_category: 'History', selected_option: 'B', created_at: '2026-01-05T09:00:00Z' },
    // CA question missed once -> unresolved, count = 1
    { question_id: `ca_${Q_CA_RAW}`, is_correct: false, subject_category: 'Current Affairs', selected_option: 'D', created_at: '2026-01-06T10:00:00Z' },
  ]);

  assert.equal(canonicalQuestionId(`db_${Q_STATIC_1}`), Q_STATIC_1);
  assert.deepEqual(
    result.map((r) => ({ id: r.questionId, count: r.mistakeCount, last: r.lastMissedAt })),
    [
      { id: `ca_${Q_CA_RAW}`, count: 1, last: '2026-01-06T10:00:00Z' },
      { id: Q_STATIC_1, count: 2, last: '2026-01-03T10:00:00Z' },
    ]
  );
});

test('GET /api/mistakes enforces auth, sets Cache-Control: no-store, filters by subject, and handles ca_* & db_* safely', async () => {
  const supabase = createFakeSupabase({
    authUser: { id: USER_ID },
    attempts: [
      { user_id: USER_ID, question_id: Q_STATIC_1, is_correct: false, subject_category: 'Polity', selected_option: 'A', created_at: '2026-01-02T10:00:00Z' },
      { user_id: USER_ID, question_id: `ca_${Q_CA_RAW}`, is_correct: false, subject_category: 'Current Affairs', selected_option: 'B', created_at: '2026-01-03T10:00:00Z' },
      { user_id: USER_ID, question_id: `ca_${Q_CA_MISSING_RAW}`, is_correct: false, subject_category: 'Current Affairs', selected_option: 'C', created_at: '2026-01-01T10:00:00Z' },
      { user_id: USER_ID, question_id: SAMPLE_EXAM_POOL_ITEM.id, is_correct: false, subject_category: SAMPLE_EXAM_POOL_ITEM.subject, selected_option: 'D', created_at: '2026-01-04T10:00:00Z' },
    ],
    staticQuestions: [
      {
        id: Q_STATIC_1,
        question_text: 'Which Article deals with Money Bills?',
        options_matrix: { A: '108', B: '110', C: '112', D: '117' },
        correct_option: 'B',
        subject_category: 'Polity',
        conceptual_explanation: 'Article 110 defines Money Bills.',
      },
    ],
    caQuestions: [
      {
        id: Q_CA_RAW,
        question: 'Which ministry launched the new digital mission?',
        options: ['MeitY', 'Finance', 'Home', 'Defence'],
        correct_index: 0,
        explanation: 'Launched by MeitY.',
        subject: 'Current Affairs',
      },
    ],
  });

  const handler = createMistakesHandler({ getSupabase: () => supabase });

  // Unauthenticated -> 401 + no-store
  const unauthRes = createMockRes();
  await handler({ method: 'GET', headers: {}, query: {} }, unauthRes);
  assert.equal(unauthRes.statusCode, 401);
  assert.equal(unauthRes.headers['cache-control'], 'no-store');

  // Authenticated -> all 4 unresolved mistakes returned without failing on missing ca_*
  const res = createMockRes();
  await handler({ method: 'GET', headers: { authorization: 'Bearer valid-token' }, query: {} }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.equal(res.body.totalCount, 4);
  assert.equal(res.body.mistakes.length, 4);
  const missingCa = res.body.mistakes.find((m: any) => m.questionId === `ca_${Q_CA_MISSING_RAW}`);
  assert.equal(missingCa.unavailable, true);
  const examMistake = res.body.mistakes.find((m: any) => m.questionId === SAMPLE_EXAM_POOL_ITEM.id);
  assert.ok(examMistake.questionText && examMistake.questionText.length > 10);

  // Subject filter -> Polity only
  const polityRes = createMockRes();
  await handler(
    { method: 'GET', headers: { authorization: 'Bearer valid-token' }, query: { subject: 'Polity' } },
    polityRes
  );
  assert.equal(polityRes.statusCode, 200);
  assert.equal(polityRes.body.totalCount, 4);
  assert.equal(polityRes.body.mistakes.length, 1);
  assert.equal(polityRes.body.mistakes[0].questionId, Q_STATIC_1);
});

test('POST /api/training-questions in mistakes mode does not exclude seenIds, never backfills, sets no-store, and skips missing ca_* safely', async () => {
  const supabase = createFakeSupabase({
    attempts: [
      { user_id: USER_ID, question_id: Q_STATIC_1, is_correct: false, subject_category: 'Polity', created_at: '2026-01-02T10:00:00Z' },
      { user_id: USER_ID, question_id: `ca_${Q_CA_RAW}`, is_correct: false, subject_category: 'Current Affairs', created_at: '2026-01-03T10:00:00Z' },
      { user_id: USER_ID, question_id: `ca_${Q_CA_MISSING_RAW}`, is_correct: false, subject_category: 'Current Affairs', created_at: '2026-01-01T10:00:00Z' },
      // Q_STATIC_2 was answered right, so must NOT appear in mistakes pool
      { user_id: USER_ID, question_id: Q_STATIC_2, is_correct: true, subject_category: 'Polity', created_at: '2026-01-04T10:00:00Z' },
    ],
    staticQuestions: [
      {
        id: Q_STATIC_1,
        exam_origin_tag: 'UPSC CSE 2022 Prelims',
        subject_category: 'Polity',
        difficulty_level: 'medium',
        question_text: 'Money Bill question',
        options_matrix: { A: '108', B: '110', C: '112', D: '117' },
        is_generated: false,
      },
      {
        id: Q_STATIC_2,
        exam_origin_tag: 'UPSC CSE 2022 Prelims',
        subject_category: 'Polity',
        difficulty_level: 'medium',
        question_text: 'Already mastered Polity question',
        options_matrix: { A: 'A', B: 'B', C: 'C', D: 'D' },
        is_generated: false,
      },
      {
        id: Q_STATIC_3,
        exam_origin_tag: 'UPSC CSE 2023 Prelims',
        subject_category: 'Polity',
        difficulty_level: 'medium',
        question_text: 'Unseen Polity question that must NOT be backfilled',
        options_matrix: { A: 'A', B: 'B', C: 'C', D: 'D' },
        is_generated: false,
      },
    ],
    caQuestions: [
      {
        id: Q_CA_RAW,
        headline: 'Digital Mission',
        question: 'Which ministry launched the new digital mission?',
        options: ['MeitY', 'Finance', 'Home', 'Defence'],
        explanation: 'MeitY',
        subject: 'Current Affairs',
        edition_date: '2026-01-03',
      },
    ],
  });

  const handler = createTrainingQuestionsHandler({ getSupabase: () => supabase });

  // 1. pool: 'mistakes' asking for 10 Polity questions -> returns only the 1 unresolved mistake, no backfill
  const mistakeRes = createMockRes();
  await handler(
    {
      method: 'POST',
      body: {
        subjects: ['Polity'],
        count: 10,
        userId: USER_ID,
        pool: 'mistakes',
      },
    },
    mistakeRes
  );
  assert.equal(mistakeRes.statusCode, 200);
  assert.equal(mistakeRes.headers['cache-control'], 'no-store');
  assert.equal(mistakeRes.body.isBackfilled, false);
  assert.equal(mistakeRes.body.shortPool, true);
  assert.equal(mistakeRes.body.availableCount, 1);
  assert.deepEqual(
    mistakeRes.body.questions.map((q: any) => q.id),
    [Q_STATIC_1]
  );

  // 2. Explicit questionIds with mixed static, ca_*, missing ca_*, and db_* -> resolves all valid without failing
  const explicitRes = createMockRes();
  await handler(
    {
      method: 'POST',
      body: {
        userId: USER_ID,
        pool: 'mistakes',
        questionIds: [Q_STATIC_1, `ca_${Q_CA_RAW}`, `ca_${Q_CA_MISSING_RAW}`, SAMPLE_EXAM_POOL_ITEM.id],
      },
    },
    explicitRes
  );
  assert.equal(explicitRes.statusCode, 200);
  assert.equal(explicitRes.headers['cache-control'], 'no-store');
  assert.equal(explicitRes.body.isBackfilled, false);
  assert.deepEqual(
    explicitRes.body.questions.map((q: any) => q.id),
    [Q_STATIC_1, `ca_${Q_CA_RAW}`, SAMPLE_EXAM_POOL_ITEM.id]
  );
});

test('hydrateQuestions resolves Exam Hall db_* IDs cleanly for grading and review', async () => {
  const supabase = createFakeSupabase({});
  const map = await hydrateQuestions(supabase, [SAMPLE_EXAM_POOL_ITEM.id], { strictDb: true });
  const hydrated = map.get(SAMPLE_EXAM_POOL_ITEM.id);
  assert.ok(hydrated);
  assert.equal(hydrated.questionId, SAMPLE_EXAM_POOL_ITEM.id);
  assert.equal(hydrated.correctOption, SAMPLE_EXAM_POOL_ITEM.key);
  assert.equal(hydrated.subject, SAMPLE_EXAM_POOL_ITEM.subject);
});
