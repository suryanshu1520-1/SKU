import test from 'node:test';
import assert from 'node:assert/strict';
import { createSubmitQuizHandler, GuestRateLimiter } from '../../server-lib/submit-quiz.js';
import { resolveRoute } from '../../src/lib/routes.js';

const Q1 = '11111111-1111-4111-8111-111111111111';
const Q2 = '22222222-2222-4222-8222-222222222222';
const CA_ROW = '33333333-3333-4333-8333-333333333333';
const CA = `ca_${CA_ROW}`;
const ATTEMPT = '44444444-4444-4444-8444-444444444444';

interface MockResponse {
  statusCode: number;
  body: any;
  headers: Record<string, string>;
  ended: boolean;
  status(code: number): MockResponse;
  json(payload: any): MockResponse;
  setHeader(key: string, value: string): void;
  end(): MockResponse;
}

function createMockRes(): MockResponse {
  const res: MockResponse = {
    statusCode: 200,
    body: null,
    headers: {},
    ended: false,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
    setHeader(key: string, value: string) {
      this.headers[key] = value;
    },
    end() {
      this.ended = true;
      return this;
    },
  };
  return res;
}

interface MockDbState {
  quizSessions: any[];
  trainingSessions: any[];
  questionAttempts: any[];
  vanguardIncrements: string[];
}

function createMockSupabase(state: MockDbState, validTokens: Record<string, { id: string }> = {}) {
  const staticQuestions = [
    { id: Q1, correct_option: 'A', subject_category: 'Polity', primary_operator: null },
    { id: Q2, correct_option: 'C', subject_category: 'Economy', primary_operator: null },
  ];
  const caMcqs = [
    { id: CA_ROW, correct_index: 1, subject: 'Current Affairs' }, // B
  ];

  return {
    auth: {
      async getUser(token: string) {
        const user = validTokens[token];
        if (!user) return { data: { user: null }, error: { message: 'Invalid JWT' } };
        return { data: { user }, error: null };
      },
    },
    async rpc(name: string, params: any) {
      if (name === 'get_user_percentile') {
        return { data: 82.5, error: null };
      }
      if (name === 'increment_vanguard_count') {
        state.vanguardIncrements.push(params.user_id_param);
        return { data: null, error: null };
      }
      return { data: null, error: null };
    },
    from(table: string) {
      if (table === 'static_questions') {
        return {
          select() {
            return {
              async in(_col: string, ids: string[]) {
                return { data: staticQuestions.filter((q) => ids.includes(q.id)), error: null };
              },
            };
          },
        };
      }
      if (table === 'current_affairs_mcqs') {
        return {
          select() {
            return {
              async in(_col: string, ids: string[]) {
                return { data: caMcqs.filter((q) => ids.includes(q.id)), error: null };
              },
            };
          },
        };
      }
      if (table === 'quiz_sessions' || table === 'training_sessions') {
        const rows = table === 'quiz_sessions' ? state.quizSessions : state.trainingSessions;
        return {
          select() {
            const filters: Record<string, any> = {};
            const chain: any = {
              eq(col: string, val: any) {
                filters[col] = val;
                return chain;
              },
              async maybeSingle() {
                const found = rows.find(
                  (r) =>
                    (!filters.user_id || r.user_id === filters.user_id) &&
                    (!filters.id || r.id === filters.id)
                );
                return { data: found || null, error: null };
              },
            };
            return chain;
          },
          insert(row: any) {
            return {
              select() {
                return {
                  async single() {
                    if (
                      row.id && rows.some((r) => r.id === row.id)
                    ) {
                      return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
                    }
                    const created = { id: `${table}-${rows.length + 1}`, ...row };
                    rows.push(created);
                    return { data: { id: created.id }, error: null };
                  },
                };
              },
            };
          },
        };
      }
      if (table === 'question_attempts') {
        return {
          select() {
            const filters: Record<string, any> = {};
            const chain: any = {
              eq(col: string, val: any) {
                filters[col] = val;
                return chain;
              },
              async limit(n: number) {
                const found = state.questionAttempts.filter((row) => Object.entries(filters).every(([col, val]) => row[col] === val));
                return { data: found.slice(0, n), error: null };
              },
            };
            return chain;
          },
          async insert(rows: any[]) {
            state.questionAttempts.push(...rows);
            return { error: null };
          },
        };
      }
      return {
        async insert() {
          return { error: null };
        },
      };
    },
  };
}

test('submit-quiz: same clientAttemptId submitted twice creates one session, one attempt batch, one vanguard increment, and identical results', async () => {
  const state: MockDbState = {
    quizSessions: [],
    trainingSessions: [],
    questionAttempts: [],
    vanguardIncrements: [],
  };

  const mockSupabase = createMockSupabase(state, { 'valid-token': { id: 'user-1' } });
  const handler = createSubmitQuizHandler({ getSupabase: () => mockSupabase });

  const reqBody = {
    clientAttemptId: ATTEMPT,
    isRanked: true,
    questions: [
      { id: Q1, subject_category: 'Polity' },
      { id: Q2, subject_category: 'Economy' },
      { id: CA, subject_category: 'Current Affairs' },
    ],
    answers: { [Q1]: 'A', [Q2]: 'B', [CA]: 'B' },
    timeouts: {},
    timeSpentMap: { [Q1]: 12, [Q2]: 18, [CA]: 15 },
  };

  const res1 = createMockRes();
  await handler({ method: 'POST', headers: { authorization: 'Bearer valid-token' }, body: reqBody }, res1);

  assert.equal(res1.statusCode, 200);
  assert.equal(res1.body.sessionId, ATTEMPT);
  assert.equal(res1.body.stats.correct, 2);
  assert.equal(res1.body.stats.incorrect, 1);
  assert.equal(res1.body.stats.unattempted, 0);
  assert.equal(res1.body.percentile, 82.5);
  assert.equal(state.quizSessions.length, 1);
  assert.equal(state.questionAttempts.length, 3);
  assert.equal(state.vanguardIncrements.length, 1);

  // Retry with the exact same clientAttemptId
  const res2 = createMockRes();
  await handler({ method: 'POST', headers: { authorization: 'Bearer valid-token' }, body: reqBody }, res2);

  assert.equal(res2.statusCode, 200);
  assert.equal(res2.body.alreadySaved, true);
  assert.equal(res2.body.sessionId, res1.body.sessionId);
  assert.deepEqual(res2.body.stats, res1.body.stats);
  assert.equal(res2.body.percentile, res1.body.percentile);

  // Verify zero duplicate writes
  assert.equal(state.quizSessions.length, 1);
  assert.equal(state.questionAttempts.length, 3);
  assert.equal(state.vanguardIncrements.length, 1);
});

test('submit-quiz: a retry fills in answers the first try never saved, and never shows another person\'s session', async () => {
  const state: MockDbState = {
    quizSessions: [{ id: ATTEMPT, user_id: 'user-1', correct_count: 1, incorrect_count: 0, unattempted_count: 0, subject_stats: {}, percentile: 40 }],
    trainingSessions: [],
    questionAttempts: [],
    vanguardIncrements: [],
  };
  const mockSupabase = createMockSupabase(state, { one: { id: 'user-1' }, two: { id: 'user-2' } });
  const handler = createSubmitQuizHandler({ getSupabase: () => mockSupabase });
  const body = { clientAttemptId: ATTEMPT, isRanked: true, questions: [{ id: Q1 }], answers: { [Q1]: 'A' } };

  const own = createMockRes();
  await handler({ method: 'POST', headers: { authorization: 'Bearer one' }, body }, own);
  assert.equal(own.statusCode, 200);
  assert.equal(own.body.alreadySaved, true);
  assert.equal(state.questionAttempts.length, 1);

  const other = createMockRes();
  await handler({ method: 'POST', headers: { authorization: 'Bearer two' }, body }, other);
  assert.equal(other.statusCode, 500);
  assert.equal(other.body.stats, undefined);
  assert.equal(state.questionAttempts.length, 1);
});

test('submit-quiz: guest submission grades accurately without 401, persists nothing, omits answer keys, and enforces per-IP rate limit', async () => {
  const state: MockDbState = {
    quizSessions: [],
    trainingSessions: [],
    questionAttempts: [],
    vanguardIncrements: [],
  };

  const mockSupabase = createMockSupabase(state);
  const limiter = new GuestRateLimiter(60_000, 2);
  const handler = createSubmitQuizHandler({ getSupabase: () => mockSupabase, guestRateLimiter: limiter });

  const reqBody = {
    isRanked: false,
    questions: [
      { id: Q1, subject_category: 'Polity' },
      { id: CA, subject_category: 'Current Affairs' },
      { id: 'static_1', subject_category: 'General Studies' },
    ],
    answers: { [Q1]: 'A', [CA]: 'B' }, // static_1 left blank
    timeouts: {},
    timeSpentMap: { [Q1]: 10, [CA]: 20, static_1: 5 },
  };

  const res1 = createMockRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '203.0.113.10' }, body: reqBody }, res1);

  assert.equal(res1.statusCode, 200);
  assert.equal(res1.body.guest, true);
  assert.equal(res1.body.sessionId, null);
  assert.equal(res1.body.stats.correct, 2);
  assert.equal(res1.body.stats.incorrect, 0);
  assert.equal(res1.body.stats.unattempted, 1);
  assert.equal(res1.body.stats.totalTimeSeconds, 35);
  assert.equal('correct_option' in res1.body, false);
  assert.equal('answers' in res1.body, false);

  // Verify zero DB persistence or vanguard increments
  assert.equal(state.quizSessions.length, 0);
  assert.equal(state.trainingSessions.length, 0);
  assert.equal(state.questionAttempts.length, 0);
  assert.equal(state.vanguardIncrements.length, 0);

  // Second request within limit succeeds
  const res2 = createMockRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '203.0.113.10' }, body: reqBody }, res2);
  assert.equal(res2.statusCode, 200);

  // Third request from same IP hits rate limit (429)
  const res3 = createMockRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '203.0.113.10' }, body: reqBody }, res3);
  assert.equal(res3.statusCode, 429);
  assert.equal(res3.body.error, 'RATE_LIMITED');
  assert.ok(Number(res3.headers['Retry-After']) >= 1);
});

test('submit-quiz: expired or invalid Bearer token still returns 401 so client can refresh token', async () => {
  const state: MockDbState = {
    quizSessions: [],
    trainingSessions: [],
    questionAttempts: [],
    vanguardIncrements: [],
  };
  const mockSupabase = createMockSupabase(state, { 'good-token': { id: 'user-1' } });
  const handler = createSubmitQuizHandler({ getSupabase: () => mockSupabase });

  const res = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer expired-token' },
      body: { questions: [{ id: Q1 }], answers: { [Q1]: 'A' } },
    },
    res
  );

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.error, 'UNAUTHORIZED');
});

test('resolveRoute: marks unrecognized paths as notFound while preserving valid routes', () => {
  assert.equal(resolveRoute('/').notFound, false);
  assert.equal(resolveRoute('/').view, 'landing');
  assert.equal(resolveRoute('/arena').notFound, false);
  assert.equal(resolveRoute('/arena').tab, 'arena');
  assert.equal(resolveRoute('/intelligence/gs-2').notFound, false);
  assert.equal(resolveRoute('/manifesto').notFound, false);
  assert.equal(resolveRoute('/privacy').notFound, false);
  assert.equal(resolveRoute('/arena', '?scorecard=123').notFound, false);

  const unknown1 = resolveRoute('/does-not-exist');
  assert.equal(unknown1.notFound, true);
  assert.equal(unknown1.meta?.title, 'Page Not Found | Tark');

  const unknown2 = resolveRoute('/arenas');
  assert.equal(unknown2.notFound, true);
});
