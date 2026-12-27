import test from "node:test";
import assert from "node:assert/strict";
import {
  composeArticleFirstQuestions,
  createCurrentAffairsQuizHandler,
  formatCurrentAffairsMcqRow,
  resolveSyllabusNodeTarget,
  sanitizeQuizQuestion,
} from "../../server-lib/current-affairs-quiz.js";
import {
  getArticleQuizCompletion,
  getEditionQuizCompletion,
  recordArticleQuizCompletion,
  recordEditionQuizCompletion,
} from "../../src/lib/quiz-progress.js";

interface MockTableData {
  current_affairs_mcqs: Array<Record<string, any>>;
  static_questions: Array<Record<string, any>>;
}

function createMockSupabase(tables: MockTableData) {
  return {
    from(table: keyof MockTableData) {
      let rows = [...(tables[table] || [])];
      const filters: Array<(row: Record<string, any>) => boolean> = [];
      let orderField: string | null = null;
      let orderAsc = true;
      let limitCount: number | null = null;

      const apply = () => {
        let out = rows.filter((r) => filters.every((fn) => fn(r)));
        if (orderField) {
          out.sort((a, b) => {
            const av = String(a[orderField!] ?? "");
            const bv = String(b[orderField!] ?? "");
            return orderAsc ? av.localeCompare(bv) : bv.localeCompare(av);
          });
        }
        if (limitCount !== null) {
          out = out.slice(0, limitCount);
        }
        return out;
      };

      const chain: any = {
        select(_cols?: string) {
          return chain;
        },
        eq(col: string, val: any) {
          filters.push((r) => r[col] === val);
          return chain;
        },
        in(col: string, vals: any[]) {
          const set = new Set(vals);
          filters.push((r) => set.has(r[col]));
          return chain;
        },
        ilike(col: string, pattern: string) {
          const prefix = pattern.replace(/%$/, "").toLowerCase();
          filters.push((r) => String(r[col] ?? "").toLowerCase().startsWith(prefix));
          return chain;
        },
        not(col: string, _op: string, pattern: string) {
          const prefix = pattern.replace(/%$/, "").toLowerCase();
          filters.push((r) => !String(r[col] ?? "").toLowerCase().startsWith(prefix));
          return chain;
        },
        order(col: string, opts?: { ascending?: boolean }) {
          orderField = col;
          orderAsc = opts?.ascending !== false;
          return chain;
        },
        limit(n: number) {
          limitCount = n;
          return chain;
        },
        async maybeSingle() {
          const out = apply();
          return { data: out[0] ?? null, error: null };
        },
        then(resolve: any, reject: any) {
          return Promise.resolve({ data: apply(), error: null }).then(resolve, reject);
        },
      };
      return chain;
    },
  };
}

function createMockRes() {
  let statusCode = 200;
  let body: any = null;
  return {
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
    getStatus: () => statusCode,
    getBody: () => body,
  };
}

const SAMPLE_TABLES: MockTableData = {
  current_affairs_mcqs: [
    {
      id: "101",
      affair_url: "https://pib.gov.in/release/rbi-sdf",
      headline: "RBI revises Standing Deposit Facility liquidity norms",
      question: "Consider the following statements regarding the Standing Deposit Facility (SDF):",
      options: ["1 only", "2 only", "Both 1 and 2", "Neither 1 nor 2"],
      correct_index: 2,
      explanation: "SDF is an uncollateralized liquidity absorption window under RBI Act.",
      subject: "Indian Economy",
      edition_date: "2026-04-10",
      created_at: "2026-04-10T06:00:00Z",
    },
    {
      id: "102",
      affair_url: "https://pib.gov.in/release/ramsar-wetland",
      headline: "Two new wetlands added to Ramsar list",
      question: "Which of the following wetlands was recently added to the Ramsar list?",
      options: ["Wetland A", "Wetland B", "Wetland C", "Wetland D"],
      correct_index: 1,
      explanation: "Ramsar convention protects wetlands of international importance.",
      subject: "Environment",
      edition_date: "2026-04-11",
      created_at: "2026-04-11T06:00:00Z",
    },
  ],
  static_questions: [
    {
      id: "st_1",
      exam_origin_tag: "UPSC CSE 2022 Prelims",
      subject_category: "Indian Economy",
      difficulty_level: "intermediate",
      question_text: "With reference to the Indian economy, what is the impact of raising repo rate?",
      options_matrix: { A: "Increases liquidity", B: "Absorbs liquidity", C: "No change", D: "Reduces CRR" },
      correct_option: "B",
      conceptual_explanation: "Raising repo rate makes borrowing costlier.",
      is_generated: false,
      created_at: "2025-01-01T00:00:00Z",
    },
    {
      id: "st_2",
      exam_origin_tag: "UPSC CSE 2021 Prelims",
      subject_category: "Indian Economy",
      difficulty_level: "intermediate",
      question_text: "Which body sets the inflation target in India?",
      options_matrix: { A: "RBI alone", B: "Government in consultation with RBI", C: "SEBI", D: "NITI Aayog" },
      correct_option: "B",
      conceptual_explanation: "Section 45ZA of RBI Act.",
      is_generated: false,
      created_at: "2025-01-02T00:00:00Z",
    },
    {
      id: "st_3",
      exam_origin_tag: "UPSC CSE 2023 Prelims",
      subject_category: "Environment",
      difficulty_level: "intermediate",
      question_text: "Which of the following is a Ramsar site in India?",
      options_matrix: { A: "Chilika Lake", B: "None", C: "Desert Park", D: "None of the above" },
      correct_option: "A",
      conceptual_explanation: "Chilika Lake was India's first Ramsar site.",
      is_generated: false,
      created_at: "2025-01-03T00:00:00Z",
    },
  ],
};

test("sanitizeQuizQuestion and formatCurrentAffairsMcqRow never expose correct_index or correct_option", () => {
  const formatted = formatCurrentAffairsMcqRow(SAMPLE_TABLES.current_affairs_mcqs[0], "article_mcq");
  assert.equal(formatted.id, "ca_101");
  assert.equal("correct_index" in formatted, false);
  assert.equal("correct_option" in formatted, false);
  assert.equal("ai_insights" in formatted, false);
  assert.deepEqual(Object.keys(formatted.options_matrix), ["A", "B", "C", "D"]);

  const stripped = sanitizeQuizQuestion({
    id: "x",
    correct_index: 3,
    correct_option: "D",
    correctKey: "D",
    official_key: "d",
    question_text: "Test",
  });
  assert.equal("correct_index" in stripped, false);
  assert.equal("correct_option" in stripped, false);
  assert.equal("correctKey" in stripped, false);
  assert.equal("official_key" in stripped, false);
});

test("GET /api/current-affairs-quiz with affair_url returns article MCQ as Question 1 followed by nodeId topic questions", async () => {
  const handler = createCurrentAffairsQuizHandler({
    getSupabase: () => createMockSupabase(SAMPLE_TABLES),
    queryPyqs: () => ({ data: [], total: 0 } as any),
  });

  const res = createMockRes();
  await handler(
    {
      method: "GET",
      query: {
        affair_url: "https://pib.gov.in/release/rbi-sdf",
        nodeId: "GS3.ECO.BANKING",
        mode: "article_first",
        count: "3",
      },
    },
    res,
  );

  assert.equal(res.getStatus(), 200);
  const body = res.getBody();
  assert.equal(body.meta.hasArticleMcq, true);
  assert.equal(body.meta.articleMcqId, "ca_101");
  assert.equal(body.questions.length, 3);
  assert.equal(body.questions[0].id, "ca_101");
  assert.equal(body.questions[0].source_kind, "article_mcq");
  for (const q of body.questions) {
    assert.equal("correct_index" in q, false);
    assert.equal("correct_option" in q, false);
  }
  assert.ok(body.questions.slice(1).every((q: any) => q.subject_category === "Indian Economy"));
});

test("GET /api/current-affairs-quiz falls back to exact headline match and never attaches an unrelated MCQ", async () => {
  const handler = createCurrentAffairsQuizHandler({
    getSupabase: () => createMockSupabase(SAMPLE_TABLES),
    queryPyqs: () => ({ data: [], total: 0 } as any),
  });

  // Exact headline fallback works
  const resHeadline = createMockRes();
  await handler(
    {
      method: "GET",
      query: {
        affair_url: "https://pib.gov.in/different-url",
        headline: "RBI revises Standing Deposit Facility liquidity norms",
        mode: "article",
      },
    },
    resHeadline,
  );
  assert.equal(resHeadline.getStatus(), 200);
  assert.equal(resHeadline.getBody().meta.hasArticleMcq, true);
  assert.equal(resHeadline.getBody().questions[0].id, "ca_101");

  // Unmatched article returns NO unrelated MCQ
  const resMissing = createMockRes();
  await handler(
    {
      method: "GET",
      query: {
        affair_url: "https://pib.gov.in/no-mcq-here",
        headline: "Unrelated article without generated MCQ",
        mode: "article",
      },
    },
    resMissing,
  );
  assert.equal(resMissing.getStatus(), 200);
  assert.equal(resMissing.getBody().meta.hasArticleMcq, false);
  assert.equal(resMissing.getBody().questions.length, 0);
});

test("GET /api/current-affairs-quiz with edition_date returns only MCQs for that exact date", async () => {
  const handler = createCurrentAffairsQuizHandler({
    getSupabase: () => createMockSupabase(SAMPLE_TABLES),
    queryPyqs: () => ({ data: [], total: 0 } as any),
  });

  const resDay1 = createMockRes();
  await handler({ method: "GET", query: { edition_date: "2026-04-10" } }, resDay1);
  assert.equal(resDay1.getStatus(), 200);
  assert.equal(resDay1.getBody().questions.length, 1);
  assert.equal(resDay1.getBody().questions[0].id, "ca_101");
  assert.equal(resDay1.getBody().questions[0].edition_date, "2026-04-10");

  const resDay2 = createMockRes();
  await handler({ method: "GET", query: { edition_date: "2026-04-11" } }, resDay2);
  assert.equal(resDay2.getStatus(), 200);
  assert.equal(resDay2.getBody().questions.length, 1);
  assert.equal(resDay2.getBody().questions[0].id, "ca_102");
  assert.equal(resDay2.getBody().questions[0].edition_date, "2026-04-11");

  const resEmptyDay = createMockRes();
  await handler({ method: "GET", query: { edition_date: "2026-04-12" } }, resEmptyDay);
  assert.equal(resEmptyDay.getStatus(), 200);
  assert.equal(resEmptyDay.getBody().questions.length, 0);
});

test("resolveSyllabusNodeTarget maps syllabus nodeIds accurately and composeArticleFirstQuestions deduplicates", () => {
  assert.equal(resolveSyllabusNodeTarget("GS3.ECO.BANKING").pyqSubject, "Economy");
  assert.equal(resolveSyllabusNodeTarget("GS2.POL").pyqSubject, "Polity");
  assert.equal(resolveSyllabusNodeTarget("GS3.ENV.ENERGY_TRANS").pyqSubject, "Environment");
  assert.equal(resolveSyllabusNodeTarget("CURRENT_AFFAIRS").isCurrentAffairs, true);

  const q1 = formatCurrentAffairsMcqRow(SAMPLE_TABLES.current_affairs_mcqs[0], "article_mcq");
  const composed = composeArticleFirstQuestions(q1, [q1, { ...q1, id: "st_1" }], 5);
  assert.equal(composed.length, 2);
  assert.equal(composed[0].id, "ca_101");
  assert.equal(composed[1].id, "st_1");
});

test("quiz-progress records and retrieves per-article and per-date completions cleanly", () => {
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };

  recordArticleQuizCompletion(
    {
      affairUrl: "https://pib.gov.in/release/rbi-sdf/",
      questionId: "ca_101",
      correct: 8,
      total: 10,
      articleCorrect: true,
    },
    mockStorage,
  );
  recordEditionQuizCompletion(
    {
      editionDate: "2026-04-10",
      correct: 4,
      total: 5,
    },
    mockStorage,
  );

  const art = getArticleQuizCompletion("https://pib.gov.in/release/rbi-sdf", mockStorage);
  assert.ok(art);
  assert.equal(art.correct, 8);
  assert.equal(art.total, 10);
  assert.equal(art.articleCorrect, true);

  const ed = getEditionQuizCompletion("2026-04-10", mockStorage);
  assert.ok(ed);
  assert.equal(ed.correct, 4);
  assert.equal(ed.total, 5);
  assert.equal(getEditionQuizCompletion("2026-04-11", mockStorage), null);
});
