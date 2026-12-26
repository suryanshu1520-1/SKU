import test from 'node:test';
import assert from 'node:assert/strict';
import { createSubmitQuizHandler, GuestRateLimiter } from '../../server-lib/submit-quiz.js';
import { createQuizCheckpointHandler } from '../../server-lib/quiz-checkpoint.js';
import { resolveRoute } from '../../src/lib/routes.js';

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
  checkpoints: Map<string, any>;
  vanguardIncrements: string[];
  simulateDuplicateOnInsert?: boolean;
}

function createMockSupabase(state: MockDbState, validTokens: Record<string, { id: string }> = {}) {
  const staticQuestions = [
    { id: 'q-1', correct_option: 'A', subject_category: 'Polity', primary_operator: null },
    { id: 'q-2', correct_option: 'C', subject_category: 'Economy', primary_operator: null },
  ];
  const caMcqs = [
    { id: '101', correct_index: 1, subject: 'Current Affairs' }, // B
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
                    (!filters.client_attempt_id || r.client_attempt_id === filters.client_attempt_id)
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
                      row.client_attempt_id &&
                      (state.simulateDuplicateOnInsert || rows.some((r) => r.client_attempt_id === row.client_attempt_id))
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
          async insert(rows: any[]) {
            state.questionAttempts.push(...rows);
            return { error: null };
          },
        };
      }
      if (table === 'quiz_checkpoints') {
        return {
          select() {
            return {
              eq(_col: string, userId: string) {
                return {
                  async maybeSingle() {
                    return { data: state.checkpoints.get(userId) || null, error: null };
                  },
                };
              },
            };
          },
          async upsert(row: any) {
            state.checkpoints.set(row.user_id, row);
            return { error: null };
          },
          delete() {
            return {
              async eq(_col: string, userId: string) {
                state.checkpoints.delete(userId);
                return { error: null };
              },
            };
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
    checkpoints: new Map([['user-1', { user_id: 'user-1', client_attempt_id: 'attempt-uuid-1' }]]),
    vanguardIncrements: [],
  };

  const mockSupabase = createMockSupabase(state, { 'valid-token': { id: 'user-1' } });
  const handler = createSubmitQuizHandler({ getSupabase: () => mockSupabase });

  const reqBody = {
    clientAttemptId: 'attempt-uuid-1',
    isRanked: true,
    questions: [
      { id: 'q-1', subject_category: 'Polity' },
      { id: 'q-2', subject_category: 'Economy' },
      { id: 'ca_101', subject_category: 'Current Affairs' },
    ],
    answers: { 'q-1': 'A', 'q-2': 'B', ca_101: 'B' },
    timeouts: {},
    timeSpentMap: { 'q-1': 12, 'q-2': 18, ca_101: 15 },
  };

  const res1 = createMockRes();
  await handler({ method: 'POST', headers: { authorization: 'Bearer valid-token' }, body: reqBody }, res1);

  assert.equal(res1.statusCode, 200);
  assert.equal(res1.body.sessionId, 'quiz_sessions-1');
  assert.equal(res1.body.stats.correct, 2);
  assert.equal(res1.body.stats.incorrect, 1);
  assert.equal(res1.body.stats.unattempted, 0);
  assert.equal(res1.body.percentile, 82.5);
  assert.equal(state.quizSessions.length, 1);
  assert.equal(state.questionAttempts.length, 3);
  assert.equal(state.vanguardIncrements.length, 1);
  assert.equal(state.checkpoints.has('user-1'), false, 'checkpoint should be cleared on submit');

  // Retry with the exact same clientAttemptId
  const res2 = createMockRes();
  await handler({ method: 'POST', headers: { authorization: 'Bearer valid-token' }, body: reqBody }, res2);

  assert.equal(res2.statusCode, 200);
  assert.equal(res2.body.idempotentReplay, true);
  assert.equal(res2.body.sessionId, res1.body.sessionId);
  assert.deepEqual(res2.body.stats, res1.body.stats);
  assert.equal(res2.body.percentile, res1.body.percentile);

  // Verify zero duplicate writes
  assert.equal(state.quizSessions.length, 1);
  assert.equal(state.questionAttempts.length, 3);
  assert.equal(state.vanguardIncrements.length, 1);
});

test('submit-quiz: guest submission grades accurately without 401, persists nothing, omits answer keys, and enforces per-IP rate limit', async () => {
  const state: MockDbState = {
    quizSessions: [],
    trainingSessions: [],
    questionAttempts: [],
    checkpoints: new Map(),
    vanguardIncrements: [],
  };

  const mockSupabase = createMockSupabase(state);
  const limiter = new GuestRateLimiter(60_000, 2);
  const handler = createSubmitQuizHandler({ getSupabase: () => mockSupabase, guestRateLimiter: limiter });

  const reqBody = {
    isRanked: false,
    questions: [
      { id: 'q-1', subject_category: 'Polity' },
      { id: 'ca_101', subject_category: 'Current Affairs' },
      { id: 'static_1', subject_category: 'General Studies' },
    ],
    answers: { 'q-1': 'A', ca_101: 'B' }, // static_1 left blank
    timeouts: {},
    timeSpentMap: { 'q-1': 10, ca_101: 20, static_1: 5 },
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
    checkpoints: new Map(),
    vanguardIncrements: [],
  };
  const mockSupabase = createMockSupabase(state, { 'good-token': { id: 'user-1' } });
  const handler = createSubmitQuizHandler({ getSupabase: () => mockSupabase });

  const res = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer expired-token' },
      body: { questions: [{ id: 'q-1' }], answers: { 'q-1': 'A' } },
    },
    res
  );

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.error, 'UNAUTHORIZED');
});

test('quiz-checkpoint: enforces auth and supports save, load, and delete round-trip', async () => {
  const state: MockDbState = {
    quizSessions: [],
    trainingSessions: [],
    questionAttempts: [],
    checkpoints: new Map(),
    vanguardIncrements: [],
  };
  const mockSupabase = createMockSupabase(state, { 'valid-token': { id: 'user-42' } });
  const handler = createQuizCheckpointHandler({ getSupabase: () => mockSupabase });

  // Unauthenticated request rejected with 401
  const unauthRes = createMockRes();
  await handler({ method: 'GET', headers: {} }, unauthRes);
  assert.equal(unauthRes.statusCode, 401);

  // Save checkpoint
  const saveRes = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer valid-token' },
      body: {
        clientAttemptId: 'attempt-42',
        isRanked: true,
        pacingMode: 'standard',
        currentQuestionIndex: 1,
        questions: [{ id: 'q-1' }, { id: 'q-2' }],
        userAnswers: { 'q-1': 'A' },
        timeLeftMap: { 'q-2': 44 },
        timeSpentMap: { 'q-1': 15, 'q-2': 16 },
      },
    },
    saveRes
  );
  assert.equal(saveRes.statusCode, 200);
  assert.equal(saveRes.body.saved, true);

  // Load checkpoint on another device
  const getRes = createMockRes();
  await handler({ method: 'GET', headers: { authorization: 'Bearer valid-token' } }, getRes);
  assert.equal(getRes.statusCode, 200);
  assert.equal(getRes.body.checkpoint.clientAttemptId, 'attempt-42');
  assert.equal(getRes.body.checkpoint.currentQuestionIndex, 1);
  assert.deepEqual(getRes.body.checkpoint.userAnswers, { 'q-1': 'A' });
  assert.deepEqual(getRes.body.checkpoint.timeLeftMap, { 'q-2': 44 });

  // Delete checkpoint
  const delRes = createMockRes();
  await handler({ method: 'DELETE', headers: { authorization: 'Bearer valid-token' } }, delRes);
  assert.equal(delRes.statusCode, 200);
  assert.equal(delRes.body.cleared, true);

  const afterDelRes = createMockRes();
  await handler({ method: 'GET', headers: { authorization: 'Bearer valid-token' } }, afterDelRes);
  assert.equal(afterDelRes.statusCode, 200);
  assert.equal(afterDelRes.body.checkpoint, null);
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
