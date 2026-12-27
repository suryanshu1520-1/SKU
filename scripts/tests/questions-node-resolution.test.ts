import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createQuestionsHandler,
  resolveQuestionsTarget,
} from '../../server-lib/questions.js';

interface MockTableData {
  current_affairs_mcqs: Array<Record<string, any>>;
  static_questions: Array<Record<string, any>>;
}

function createMockSupabase(tables: MockTableData) {
  return {
    from(table: keyof MockTableData) {
      const rows = [...(tables[table] || [])];
      const filters: Array<(row: Record<string, any>) => boolean> = [];
      let limitCount: number | null = null;

      const apply = () => {
        let out = rows.filter((r) => filters.every((fn) => fn(r)));
        if (limitCount !== null) out = out.slice(0, limitCount);
        return out;
      };

      const chain: any = {
        select() {
          return chain;
        },
        in(col: string, vals: any[]) {
          const set = new Set(vals);
          filters.push((r) => set.has(r[col]));
          return chain;
        },
        ilike(col: string, pattern: string) {
          const inner = pattern.replace(/^%|%$/g, '').toLowerCase();
          const startsWith = !pattern.startsWith('%') && pattern.endsWith('%');
          filters.push((r) => {
            const val = String(r[col] ?? '').toLowerCase();
            return startsWith ? val.startsWith(inner) : val.includes(inner);
          });
          return chain;
        },
        not(col: string, _op: string, pattern: string) {
          const prefix = pattern.replace(/%$/, '').toLowerCase();
          filters.push((r) => !String(r[col] ?? '').toLowerCase().startsWith(prefix));
          return chain;
        },
        or() {
          return chain;
        },
        order() {
          return chain;
        },
        limit(n: number) {
          limitCount = n;
          return chain;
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
    setHeader() {
      return this;
    },
    getStatus: () => statusCode,
    getBody: () => body,
  };
}

const SAMPLE_TABLES: MockTableData = {
  current_affairs_mcqs: [
    {
      id: 'ca1',
      headline: 'RBI liquidity framework update',
      question: 'Consider the following statements regarding liquidity operations:',
      options: ['1 only', '2 only', 'Both 1 and 2', 'Neither 1 nor 2'],
      subject: 'Indian Economy',
      edition_date: '2026-04-15',
      created_at: '2026-04-15T06:00:00Z',
    },
  ],
  static_questions: [
    {
      id: 'eco_1',
      exam_origin_tag: 'UPSC CSE 2022 Prelims',
      subject_category: 'Indian Economy',
      difficulty_level: 'intermediate',
      question_text: 'Impact of raising repo rate?',
      options_matrix: { A: 'A', B: 'B', C: 'C', D: 'D' },
      is_generated: false,
    },
    {
      id: 'env_1',
      exam_origin_tag: 'UPSC CSE 2023 Prelims',
      subject_category: 'Environment & Ecology',
      difficulty_level: 'intermediate',
      question_text: 'Which is a Ramsar wetland?',
      options_matrix: { A: 'A', B: 'B', C: 'C', D: 'D' },
      is_generated: false,
    },
    {
      id: 'ir_1',
      exam_origin_tag: 'UPSC CSE 2021 Prelims',
      subject_category: 'World Affairs (International Relations)',
      difficulty_level: 'intermediate',
      question_text: 'Which countries are members of BIMSTEC?',
      options_matrix: { A: 'A', B: 'B', C: 'C', D: 'D' },
      is_generated: false,
    },
    {
      id: 'pol_1',
      exam_origin_tag: 'UPSC CSE 2020 Prelims',
      subject_category: 'Indian Polity',
      difficulty_level: 'intermediate',
      question_text: 'Which article guarantees constitutional remedies?',
      options_matrix: { A: 'A', B: 'B', C: 'C', D: 'D' },
      is_generated: false,
    },
  ],
};

test('resolveQuestionsTarget maps dotted syllabus sub-nodes before broad paper pools', () => {
  const eco = resolveQuestionsTarget('GS3.ECO.BANKING', 'Banking & regulation drill');
  assert.equal(eco.isCurrentAffairs, false);
  assert.equal(eco.mappedPyqSubject, 'Economy');
  assert.deepEqual(eco.staticSubjects, ['Indian Economy', 'Economics']);
  assert.equal(eco.pyqQuery, undefined);

  const env = resolveQuestionsTarget('GS3.ENV.ENERGY_TRANS', 'Energy transition drill');
  assert.equal(env.mappedPyqSubject, 'Environment');
  assert.deepEqual(env.staticSubjects, ['Environment', 'Environment & Ecology']);

  const sci = resolveQuestionsTarget('GS3.SCI.SPACE', 'Space & technology drill');
  assert.equal(sci.mappedPyqSubject, 'Science');
  assert.deepEqual(sci.staticSubjects, ['Science and Technology', 'Science & Technology']);

  const pol = resolveQuestionsTarget('GS2.POL', 'Polity & constitution drill');
  assert.equal(pol.mappedPyqSubject, 'Polity');
  assert.deepEqual(pol.staticSubjects, ['Indian Polity', 'Indian Polity & Governance', 'Polity']);

  const ir = resolveQuestionsTarget('GS2.IR', 'International relations drill');
  assert.equal(ir.mappedPyqSubject, 'International Relations');
  assert.deepEqual(ir.staticSubjects, ['World Affairs (International Relations)']);

  const cul = resolveQuestionsTarget('GS1.CUL');
  assert.equal(cul.mappedPyqSubject, 'Art and Culture');
  assert.deepEqual(cul.staticSubjects, ['Art and Culture', 'Ancient and Medieval Indian History']);

  const broadGs3 = resolveQuestionsTarget('GS3.UNKNOWN');
  assert.equal(broadGs3.mappedPyqSubject, 'Economy');
  assert.ok(broadGs3.staticSubjects?.includes('Indian Economy'));
  assert.ok(broadGs3.staticSubjects?.includes('Environment'));
  assert.ok(broadGs3.staticSubjects?.includes('Science & Technology'));

  const ethics = resolveQuestionsTarget('GS4.ETH', 'Ethics & integrity');
  assert.equal(ethics.isCurrentAffairs, true);
});

test('GET /api/questions resolves dotted nodeIds to matching subject pool without passing nodeId as PYQ query', async () => {
  const pyqCalls: Array<Record<string, any>> = [];
  const handler = createQuestionsHandler({
    getSupabase: () => createMockSupabase(SAMPLE_TABLES),
    queryPyqs: (params) => {
      pyqCalls.push(params as Record<string, any>);
      return { data: [], total: 0 } as any;
    },
  });

  const ecoRes = createMockRes();
  await handler(
    { method: 'GET', query: { pillar: 'GS3.ECO.BANKING', subject: 'Banking & regulation drill', count: '5' } },
    ecoRes,
  );
  assert.equal(ecoRes.getStatus(), 200);
  assert.equal(ecoRes.getBody().questions.length, 1);
  assert.equal(ecoRes.getBody().questions[0].id, 'eco_1');
  assert.equal(pyqCalls[0]?.subject, 'Economy');
  assert.equal(pyqCalls[0]?.q, undefined);

  const irRes = createMockRes();
  await handler(
    { method: 'GET', query: { pillar: 'GS2.IR', subject: 'International relations drill', count: '5' } },
    irRes,
  );
  assert.equal(irRes.getStatus(), 200);
  assert.equal(irRes.getBody().questions.length, 1);
  assert.equal(irRes.getBody().questions[0].id, 'ir_1');
});

test('GET /api/questions routes GS4.ETH to current_affairs_mcqs fallback', async () => {
  const handler = createQuestionsHandler({
    getSupabase: () => createMockSupabase(SAMPLE_TABLES),
    queryPyqs: () => ({ data: [], total: 0 } as any),
  });

  const res = createMockRes();
  await handler({ method: 'GET', query: { pillar: 'GS4.ETH', count: '5' } }, res);
  assert.equal(res.getStatus(), 200);
  assert.equal(res.getBody().questions.length, 1);
  assert.equal(res.getBody().questions[0].id, 'ca_ca1');
});

test('GET /api/questions preserves fallback to general static_questions when a topic pool has zero rows', async () => {
  const handler = createQuestionsHandler({
    getSupabase: () => createMockSupabase(SAMPLE_TABLES),
    queryPyqs: () => ({ data: [], total: 0 } as any),
  });

  // GS1.CUL has no matching rows in SAMPLE_TABLES.static_questions and no PYQs -> should fall back to general static_questions
  const res = createMockRes();
  await handler({ method: 'GET', query: { pillar: 'GS1.CUL', count: '2' } }, res);
  assert.equal(res.getStatus(), 200);
  assert.equal(res.getBody().questions.length, 2);
});
