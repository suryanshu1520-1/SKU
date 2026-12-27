import test from "node:test";
import assert from "node:assert/strict";
import { loadSittingItems } from "../../server-lib/analytics/pyq_explorer.js";
import { createSubmitQuizHandler } from "../../server-lib/submit-quiz.js";
import { createSessionReviewHandler } from "../../server-lib/session-review.js";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const STATIC_Q_ID = "33333333-3333-4333-8333-333333333333";
const STATIC_Q_NO_AI_ID = "44444444-4444-4444-8444-444444444444";
const CA_Q_UUID = "55555555-5555-4555-8555-555555555555";
const DRILL_SESSION_ID = "66666666-6666-4666-8666-666666666666";
const PRACTICE_SESSION_ID = "77777777-7777-4777-8777-777777777777";
const OTHER_USER_SESSION_ID = "88888888-8888-4888-8888-888888888888";
const RETIRED_Q_ID = "99999999-9999-4999-8999-999999999999";

interface MockDbState {
  tokens: Record<string, { id: string }>;
  static_questions: any[];
  current_affairs_mcqs: any[];
  quiz_sessions: any[];
  training_sessions: any[];
  question_attempts: any[];
}

function createMockSupabase(state: MockDbState) {
  return {
    auth: {
      async getUser(token: string) {
        const user = state.tokens[token];
        if (!user) return { data: { user: null }, error: { message: "Invalid token" } };
        return { data: { user }, error: null };
      },
    },
    async rpc(name: string) {
      if (name === "get_user_percentile") return { data: 82.5, error: null };
      if (name === "increment_vanguard_count") return { data: 1, error: null };
      return { data: null, error: null };
    },
    from(table: keyof Omit<MockDbState, "tokens">) {
      const rows = (state[table] as any[]) ?? [];
      const filters: Array<(row: any) => boolean> = [];
      let pendingInsert: any[] | null = null;
      let wantSingle = false;

      const builder: any = {
        select() {
          return builder;
        },
        eq(col: string, val: any) {
          filters.push((r) => r[col] === val);
          return builder;
        },
        in(col: string, vals: any[]) {
          const set = new Set(vals);
          filters.push((r) => set.has(r[col]));
          return builder;
        },
        order() {
          return builder;
        },
        insert(payload: any) {
          const list = Array.isArray(payload) ? payload : [payload];
          pendingInsert = list.map((item, idx) => ({
            id:
              table === "quiz_sessions"
                ? DRILL_SESSION_ID
                : table === "training_sessions"
                  ? PRACTICE_SESSION_ID
                  : `row-${idx}`,
            created_at: new Date().toISOString(),
            ...item,
          }));
          rows.push(...pendingInsert);
          return builder;
        },
        single() {
          wantSingle = true;
          return builder;
        },
        maybeSingle() {
          wantSingle = true;
          return builder;
        },
        then(resolve: any, reject: any) {
          try {
            if (pendingInsert) {
              const data = wantSingle ? pendingInsert[0] ?? null : pendingInsert;
              return Promise.resolve({ data, error: null }).then(resolve, reject);
            }
            const matched = rows.filter((r) => filters.every((fn) => fn(r)));
            const data = wantSingle ? matched[0] ?? null : matched;
            return Promise.resolve({ data, error: null }).then(resolve, reject);
          } catch (err) {
            return Promise.reject(err).then(resolve, reject);
          }
        },
      };
      return builder;
    },
  };
}

function createMockRes() {
  const res: any = {
    statusCode: 200,
    body: undefined,
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(payload: any) {
      res.body = payload;
      return res;
    },
    end() {
      return res;
    },
  };
  return res;
}

function createBaseState(): MockDbState {
  return {
    tokens: {
      "token-user-a": { id: USER_A },
      "token-user-b": { id: USER_B },
    },
    static_questions: [
      {
        id: STATIC_Q_ID,
        question_text: "Which Article establishes the Finance Commission of India?",
        options_matrix: JSON.stringify({
          A: "Article 275",
          B: "Article 280",
          C: "Article 282",
          D: "Article 300",
        }),
        correct_option: "B",
        subject_category: "Indian Polity",
        ai_insights: "- Article 280 provides for a quasi-judicial Finance Commission every five years.",
        conceptual_explanation: "Fallback conceptual explanation.",
      },
      {
        id: STATIC_Q_NO_AI_ID,
        question_text: "What is the primary objective of the Repo Rate?",
        options_matrix: {
          A: "Short-term liquidity injection by RBI",
          B: "Long-term fiscal borrowing",
          C: "Foreign exchange hedging",
          D: "Direct agricultural subsidy",
        },
        correct_option: "A",
        subject_category: "Indian Economy",
        ai_insights: null,
        conceptual_explanation: "Repo rate is the rate at which RBI lends short-term funds to commercial banks.",
      },
    ],
    current_affairs_mcqs: [
      {
        id: CA_Q_UUID,
        question: "Which body released the latest Sovereign Green Bond framework?",
        options: ["Ministry of Finance", "SEBI", "NITI Aayog", "NABARD"],
        correct_index: 0,
        explanation: "The Ministry of Finance issued India's Sovereign Green Bonds framework.",
        subject: "Current Affairs",
      },
    ],
    quiz_sessions: [],
    training_sessions: [],
    question_attempts: [],
  };
}

test("POST /api/submit-quiz returns hydrated reviewItems across all 4 question sources and handles retired IDs", async () => {
  const corpus = loadSittingItems();
  const samplePyq = corpus[0];
  assert.ok(samplePyq, "expected at least one PYQ in master corpus");

  const state = createBaseState();
  const supabase = createMockSupabase(state);
  const submitHandler = createSubmitQuizHandler({ getSupabase: () => supabase });

  const pyqCorrect = samplePyq.correctKey!.trim().toUpperCase();
  const pyqWrong = pyqCorrect === "A" ? "B" : "A";

  const req = {
    method: "POST",
    headers: { authorization: "Bearer token-user-a" },
    body: {
      userId: "spoofed-id",
      isRanked: true,
      questions: [
        { id: STATIC_Q_ID, subject_category: "Indian Polity" },
        { id: STATIC_Q_NO_AI_ID, subject_category: "Indian Economy" },
        { id: `ca_${CA_Q_UUID}`, subject_category: "Current Affairs" },
        { id: `pyq_${samplePyq.id}`, subject_category: samplePyq.subject },
        { id: "static_1", subject_category: "Ancient and Medieval Indian History" },
        { id: RETIRED_Q_ID, subject_category: "Geography" },
      ],
      answers: {
        [STATIC_Q_ID]: "B", // correct
        [STATIC_Q_NO_AI_ID]: "C", // wrong
        [`ca_${CA_Q_UUID}`]: "A", // correct
        [`pyq_${samplePyq.id}`]: pyqWrong, // wrong
        static_1: "B", // correct
        // RETIRED_Q_ID left blank
      },
      timeouts: {},
      timeSpentMap: {
        [STATIC_Q_ID]: 18,
        [STATIC_Q_NO_AI_ID]: 25,
        [`ca_${CA_Q_UUID}`]: 12,
        [`pyq_${samplePyq.id}`]: 30,
        static_1: 15,
        [RETIRED_Q_ID]: 10,
      },
      subjectStats: {},
      totalTimeSeconds: 110,
    },
  };

  const res = createMockRes();
  await submitHandler(req, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.sessionId, DRILL_SESSION_ID);
  assert.equal(res.body.kind, "drill");
  assert.equal(res.body.percentile, 82.5);
  assert.equal(res.body.stats.correct, 3);
  assert.equal(res.body.stats.incorrect, 2);
  assert.equal(res.body.stats.unattempted, 1);

  const items = res.body.reviewItems;
  assert.equal(items.length, 6);

  // 1. static_questions with ai_insights
  assert.equal(items[0].questionId, STATIC_Q_ID);
  assert.equal(items[0].verdict, "correct");
  assert.equal(items[0].correctOption, "B");
  assert.equal(items[0].selectedOption, "B");
  assert.equal(items[0].options.B, "Article 280");
  assert.match(items[0].explanation, /Article 280/);

  // 2. static_questions falling back to conceptual_explanation
  assert.equal(items[1].questionId, STATIC_Q_NO_AI_ID);
  assert.equal(items[1].verdict, "wrong");
  assert.equal(items[1].correctOption, "A");
  assert.equal(items[1].selectedOption, "C");
  assert.match(items[1].explanation, /short-term funds/);

  // 3. current_affairs_mcqs
  assert.equal(items[2].questionId, `ca_${CA_Q_UUID}`);
  assert.equal(items[2].verdict, "correct");
  assert.equal(items[2].correctOption, "A");
  assert.equal(items[2].options.A, "Ministry of Finance");
  assert.match(items[2].explanation, /Sovereign Green Bonds/);

  // 4. Master PYQ
  assert.equal(items[3].questionId, `pyq_${samplePyq.id}`);
  assert.equal(items[3].verdict, "wrong");
  assert.equal(items[3].correctOption, pyqCorrect);
  assert.equal(items[3].questionText, samplePyq.stem.trim());

  // 5. Static fallback static_1
  assert.equal(items[4].questionId, "static_1");
  assert.equal(items[4].verdict, "correct");
  assert.equal(items[4].correctOption, "B");
  assert.match(items[4].questionText, /Thermoluminescence/);
  assert.match(items[4].explanation, /Dendrochronology/);

  // 6. Retired / missing question ID handled gracefully
  assert.equal(items[5].questionId, RETIRED_Q_ID);
  assert.equal(items[5].unavailable, true);
  assert.equal(items[5].verdict, "blank");
  assert.equal(items[5].questionText, null);
});

test("GET /api/session-review enforces authentication, input validation, and strict user ownership", async () => {
  const state = createBaseState();
  state.quiz_sessions.push({
    id: OTHER_USER_SESSION_ID,
    user_id: USER_B,
    correct_count: 1,
    incorrect_count: 0,
    unattempted_count: 0,
    total_time_seconds: 20,
    subject_stats: {},
    percentile: 50,
    created_at: new Date().toISOString(),
  });

  const supabase = createMockSupabase(state);
  const reviewHandler = createSessionReviewHandler({ getSupabase: () => supabase });

  // Missing token -> 401
  const resNoAuth = createMockRes();
  await reviewHandler(
    { method: "GET", headers: {}, query: { sessionId: OTHER_USER_SESSION_ID, kind: "drill" } },
    resNoAuth
  );
  assert.equal(resNoAuth.statusCode, 401);

  // Invalid token -> 401
  const resBadAuth = createMockRes();
  await reviewHandler(
    {
      method: "GET",
      headers: { authorization: "Bearer expired-token" },
      query: { sessionId: OTHER_USER_SESSION_ID, kind: "drill" },
    },
    resBadAuth
  );
  assert.equal(resBadAuth.statusCode, 401);

  // Invalid kind -> 400
  const resBadKind = createMockRes();
  await reviewHandler(
    {
      method: "GET",
      headers: { authorization: "Bearer token-user-a" },
      query: { sessionId: OTHER_USER_SESSION_ID, kind: "exam" },
    },
    resBadKind
  );
  assert.equal(resBadKind.statusCode, 400);

  // Another user's session -> 404
  const resOtherUser = createMockRes();
  await reviewHandler(
    {
      method: "GET",
      headers: { authorization: "Bearer token-user-a" },
      query: { sessionId: OTHER_USER_SESSION_ID, kind: "drill" },
    },
    resOtherUser
  );
  assert.equal(resOtherUser.statusCode, 404);

  // Non-UUID sessionId -> 404
  const resMalformedId = createMockRes();
  await reviewHandler(
    {
      method: "GET",
      headers: { authorization: "Bearer token-user-a" },
      query: { sessionId: "not-a-uuid", kind: "drill" },
    },
    resMalformedId
  );
  assert.equal(resMalformedId.statusCode, 404);
});

test("GET /api/session-review hydrates drill and practice sessions with retired question fallback", async () => {
  const state = createBaseState();
  const supabase = createMockSupabase(state);
  const submitHandler = createSubmitQuizHandler({ getSupabase: () => supabase });
  const reviewHandler = createSessionReviewHandler({ getSupabase: () => supabase });

  // Submit a practice session (isRanked: false -> training_sessions)
  const submitRes = createMockRes();
  await submitHandler(
    {
      method: "POST",
      headers: { authorization: "Bearer token-user-a" },
      body: {
        userId: USER_A,
        isRanked: false,
        questions: [
          { id: STATIC_Q_ID, subject_category: "Indian Polity" },
          { id: "static_7", subject_category: "Indian Polity" },
          { id: RETIRED_Q_ID, subject_category: "Geography" },
        ],
        answers: {
          [STATIC_Q_ID]: "B",
          static_7: "A",
        },
        timeouts: {},
        timeSpentMap: {
          [STATIC_Q_ID]: 14,
          static_7: 22,
          [RETIRED_Q_ID]: 5,
        },
        subjectStats: {},
        totalTimeSeconds: 41,
      },
    },
    submitRes
  );
  assert.equal(submitRes.statusCode, 200);
  assert.equal(submitRes.body.kind, "practice");

  // Fetch back via GET /api/session-review
  const reviewRes = createMockRes();
  await reviewHandler(
    {
      method: "GET",
      headers: { authorization: "Bearer token-user-a" },
      query: { sessionId: submitRes.body.sessionId, kind: "practice" },
    },
    reviewRes
  );

  assert.equal(reviewRes.statusCode, 200);
  assert.equal(reviewRes.body.sessionId, PRACTICE_SESSION_ID);
  assert.equal(reviewRes.body.kind, "practice");
  assert.equal(reviewRes.body.reviewItems.length, 3);

  assert.equal(reviewRes.body.reviewItems[0].verdict, "correct");
  assert.equal(reviewRes.body.reviewItems[0].options.B, "Article 280");
  assert.equal(reviewRes.body.reviewItems[1].questionId, "static_7");
  assert.equal(reviewRes.body.reviewItems[1].verdict, "wrong");
  assert.equal(reviewRes.body.reviewItems[1].correctOption, "B");
  assert.match(reviewRes.body.reviewItems[1].explanation, /Minerva Mills/);
  assert.equal(reviewRes.body.reviewItems[2].questionId, RETIRED_Q_ID);
  assert.equal(reviewRes.body.reviewItems[2].unavailable, true);
  assert.equal(reviewRes.body.reviewItems[2].verdict, "blank");
});
