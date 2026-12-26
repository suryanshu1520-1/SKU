import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  buildSessionReviewResponse,
  hydrateArenaQuestions,
  normalizeOptionsMatrix,
  sessionReviewHandler,
  type SessionAttemptRow,
  type SessionSummaryRow,
} from '../../server-lib/session-review.js';
import { loadCorpus } from '../../server-lib/analytics/pyq_explorer.js';
import { ReviewBooklet } from '../../src/components/exam/scorecard/ReviewBooklet.js';
import { TestList } from '../../src/components/profile/TestList.js';
import type { TestRecord } from '../../src/lib/progress.js';

function createMockRes() {
  const res: any = {
    statusCode: 200,
    body: null,
    ended: false,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
    end() {
      this.ended = true;
      return this;
    },
  };
  return res;
}

test('normalizeOptionsMatrix normalizes object maps, lowercase keys, arrays, and missing keys', () => {
  assert.deepEqual(
    normalizeOptionsMatrix({ A: 'Alpha', B: 'Beta', C: 'Gamma', D: 'Delta' }),
    ['Alpha', 'Beta', 'Gamma', 'Delta']
  );
  assert.deepEqual(
    normalizeOptionsMatrix({ a: 'One', c: 'Three' }),
    ['One', '', 'Three', '']
  );
  assert.deepEqual(
    normalizeOptionsMatrix(['First', 'Second']),
    ['First', 'Second', '', '']
  );
  assert.deepEqual(normalizeOptionsMatrix(null), ['', '', '', '']);
});

test('hydrateArenaQuestions and buildSessionReviewResponse cover all four arena question sources', async () => {
  const corpus = loadCorpus();
  const samplePyq = corpus.find((p) => Array.isArray(p.options) && p.options.length === 4 && p.stem);
  assert.ok(samplePyq, 'expected at least one PYQ in corpus');

  // Mock Supabase client for static_questions and current_affairs_mcqs
  const mockSupabase = {
    from(table: string) {
      return {
        select() {
          return {
            async in(_col: string, ids: string[]) {
              if (table === 'static_questions') {
                return {
                  data: ids.includes('sq-101')
                    ? [
                        {
                          id: 'sq-101',
                          exam_origin_tag: 'UPSC Prelims 2021',
                          subject_category: 'Indian Polity & Governance',
                          question_text: 'Which Article deals with Money Bills?',
                          options_matrix: { A: 'Article 108', B: 'Article 110', C: 'Article 112' },
                          correct_option: 'B',
                          conceptual_explanation: 'Article 110 defines Money Bills in the Constitution of India.',
                          ai_insights: null,
                        },
                      ]
                    : [],
                  error: null,
                };
              }
              if (table === 'current_affairs_mcqs') {
                return {
                  data: ids.includes('42')
                    ? [
                        {
                          id: '42',
                          headline: 'RBI Liquidity Framework',
                          question: 'What does SDF stand for in RBI monetary policy?',
                          options: [
                            'Statutory Deposit Fund',
                            'Standing Deposit Facility',
                            'Special Discount Facility',
                            'Sovereign Debt Framework',
                          ],
                          correct_index: 1,
                          explanation: 'SDF is the Standing Deposit Facility introduced in April 2022.',
                          subject: 'Current Affairs',
                          edition_date: '2026-04-12',
                        },
                      ]
                    : [],
                  error: null,
                };
              }
              return { data: [], error: null };
            },
          };
        },
      };
    },
  };

  const pyqQid = `pyq_${samplePyq.id}`;
  const attempts: SessionAttemptRow[] = [
    {
      question_id: 'sq-101',
      selected_option: 'A',
      is_correct: false,
      time_spent_seconds: 34,
      subject_category: 'Indian Polity & Governance',
    },
    {
      question_id: 'ca_42',
      selected_option: 'B',
      is_correct: true,
      time_spent_seconds: 18,
      subject_category: 'Current Affairs',
    },
    {
      question_id: pyqQid,
      selected_option: null,
      is_correct: null,
      time_spent_seconds: 12,
      subject_category: samplePyq.subject,
    },
    {
      question_id: 'static_1',
      selected_option: 'B',
      is_correct: true,
      time_spent_seconds: 25,
      subject_category: 'Ancient and Medieval Indian History',
    },
  ];

  const hydrated = await hydrateArenaQuestions(
    mockSupabase,
    attempts.map((a) => a.question_id)
  );

  const session: SessionSummaryRow = {
    id: '11111111-1111-4111-8111-111111111111',
    correct_count: 2,
    incorrect_count: 1,
    unattempted_count: 1,
    total_time_seconds: 89,
    created_at: '2026-12-26T10:00:00.000Z',
  };

  const review = buildSessionReviewResponse(session, attempts, hydrated);

  assert.equal(review.paper.length, 4);
  assert.equal(review.result.items.length, 4);
  assert.equal(review.result.correct, 2);
  assert.equal(review.result.wrong, 1);
  assert.equal(review.result.blank, 1);
  assert.equal(review.result.invalid, 0);
  assert.equal(review.result.netHundredths, 2 * 200 - 66);
  assert.equal(review.result.timeUsedSeconds, 89);

  // 1. static_questions with missing D option normalized to ''
  assert.equal(review.paper[0].qid, 'sq-101');
  assert.deepEqual(review.paper[0].options, ['Article 108', 'Article 110', 'Article 112', '']);
  assert.equal(review.result.items[0].verdict, 'wrong');
  assert.deepEqual(review.result.items[0].bubbled, ['A']);
  assert.equal(review.result.items[0].key, 'B');
  assert.equal(review.result.items[0].dwellSeconds, 34);
  assert.equal(review.result.items[0].subject, 'Indian Polity & Governance');
  assert.equal(review.result.items[0].circled, null);
  assert.deepEqual(review.result.items[0].struck, []);
  assert.equal(review.result.items[0].confidence, null);
  assert.equal(review.result.items[0].flagged, false);
  assert.ok(review.explanations['sq-101'].includes('Article 110'));

  // 2. current_affairs_mcqs
  assert.equal(review.paper[1].qid, 'ca_42');
  assert.equal(review.result.items[1].verdict, 'correct');
  assert.equal(review.result.items[1].subject, 'Current Affairs');
  assert.equal(review.result.items[1].dwellSeconds, 18);
  assert.ok(review.explanations['ca_42'].includes('Standing Deposit Facility'));

  // 3. PYQ via getPYQById
  assert.equal(review.paper[2].qid, pyqQid);
  assert.equal(review.paper[2].stem, samplePyq.stem);
  assert.equal(review.result.items[2].verdict, 'blank');
  assert.deepEqual(review.result.items[2].bubbled, []);
  assert.equal(review.result.items[2].dwellSeconds, 12);

  // 4. static fallback (static_1)
  assert.equal(review.paper[3].qid, 'static_1');
  assert.ok(review.paper[3].stem.includes('Thermoluminescence'));
  assert.equal(review.result.items[3].verdict, 'correct');
  assert.equal(review.result.items[3].key, 'B');
  assert.ok(review.explanations['static_1'].includes('Thermoluminescence'));
});

test('sessionReviewHandler enforces auth (401) and method check (405)', async () => {
  const resNoAuth = createMockRes();
  await sessionReviewHandler({ method: 'GET', headers: {}, query: { sessionId: '11111111-1111-4111-8111-111111111111' } }, resNoAuth);
  assert.equal(resNoAuth.statusCode, 401);

  const resWrongMethod = createMockRes();
  await sessionReviewHandler({ method: 'POST', headers: {}, query: {} }, resWrongMethod);
  assert.equal(resWrongMethod.statusCode, 405);
});

test('ReviewBooklet variant="drill" hides OMR filters and renders arena subjects cleanly while variant="exam" keeps all six filters', () => {
  const session: SessionSummaryRow = {
    id: '22222222-2222-4222-8222-222222222222',
    correct_count: 1,
    incorrect_count: 1,
    unattempted_count: 0,
    total_time_seconds: 50,
    created_at: '2026-12-26T10:00:00.000Z',
  };
  const hydrated = new Map([
    [
      'q1',
      {
        id: 'q1',
        stem: 'Which body recommends the Repo Rate in India?',
        options: ['NITI Aayog', 'Monetary Policy Committee', 'Finance Commission', 'SEBI'] as [string, string, string, string],
        key: 'B' as const,
        subject: 'Indian Economy & Banking',
        explanation: 'The Monetary Policy Committee (MPC) sets the policy repo rate.',
        year: 0,
      },
    ],
    [
      'q2',
      {
        id: 'q2',
        stem: 'Consider the Ramsar Convention on Wetlands.',
        options: ['Option A', 'Option B', 'Option C', 'Option D'] as [string, string, string, string],
        key: 'C' as const,
        subject: 'Environment',
        explanation: 'Ramsar Convention was signed in 1971 in Iran.',
        year: 2023,
      },
    ],
  ]);

  const response = buildSessionReviewResponse(
    session,
    [
      { question_id: 'q1', selected_option: 'A', is_correct: false, time_spent_seconds: 30, subject_category: 'Indian Economy & Banking' },
      { question_id: 'q2', selected_option: 'C', is_correct: true, time_spent_seconds: 20, subject_category: 'Environment' },
    ],
    hydrated
  );

  const drillHtml = renderToStaticMarkup(React.createElement(ReviewBooklet, { response, variant: 'drill' }));
  assert.ok(drillHtml.includes('All (2)'));
  assert.ok(drillHtml.includes('Wrong (1)'));
  assert.ok(drillHtml.includes('Blank (0)'));
  assert.ok(!drillHtml.includes('Invalid ('));
  assert.ok(!drillHtml.includes('Circled, not bubbled'));
  assert.ok(!drillHtml.includes('Revisit ('));
  assert.ok(drillHtml.includes('Indian Economy &amp; Banking'));
  assert.ok(!drillHtml.includes('UPSC 0'));
  assert.ok(drillHtml.includes('Monetary Policy Committee'));

  const examHtml = renderToStaticMarkup(React.createElement(ReviewBooklet, { response }));
  assert.ok(examHtml.includes('Invalid (0)'));
  assert.ok(examHtml.includes('Circled, not bubbled (0)'));
  assert.ok(examHtml.includes('Revisit (0)'));
});

test('TestList renders all three test kinds (exam, drill, practice)', () => {
  const tests: TestRecord[] = [
    {
      id: 'exam-1',
      kind: 'exam',
      title: 'Full paper',
      at: '2026-12-26T10:00:00.000Z',
      correct: 50,
      wrong: 10,
      blank: 40,
      seconds: null,
      marks: 93.4,
      subjects: {},
    },
    {
      id: 'drill-1',
      kind: 'drill',
      title: 'Timed drill',
      at: '2026-12-25T10:00:00.000Z',
      correct: 15,
      wrong: 5,
      blank: 5,
      seconds: 900,
      marks: 26.7,
      subjects: {},
    },
    {
      id: 'practice-1',
      kind: 'practice',
      title: 'Polity',
      at: '2026-12-24T10:00:00.000Z',
      correct: 8,
      wrong: 2,
      blank: 0,
      seconds: 300,
      marks: 14.68,
      subjects: {},
    },
  ];

  const html = renderToStaticMarkup(
    React.createElement(TestList, {
      tests,
      onOpenScorecard: () => {},
    })
  );

  assert.ok(html.includes('Full paper'));
  assert.ok(html.includes('Timed drill'));
  assert.ok(html.includes('Polity'));
});
