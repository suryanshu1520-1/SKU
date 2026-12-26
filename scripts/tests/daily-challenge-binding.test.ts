import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  assembleCurrentAffairsSet,
  evaluateCurrentAffairsAnswer,
  formatCurrentAffairsQuestion,
  resolveBriefMcq,
  type CurrentAffairsMcqRow,
} from '../../server-lib/questions.js';

const UUID_1 = '11111111-1111-4111-8111-111111111111';
const UUID_2 = '22222222-2222-4222-8222-222222222222';
const UUID_3 = '33333333-3333-4333-8333-333333333333';
const ARTICLE_UUID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function makeRow(id: string, overrides: Partial<CurrentAffairsMcqRow> = {}): CurrentAffairsMcqRow {
  return {
    id,
    affair_url: `https://pib.gov.in/release/${id}`,
    headline: `Policy story ${id}`,
    question: `With reference to policy ${id}, consider the following statements:\n1. Statement one.\n2. Statement two.\nWhich of the statements given above is/are correct?`,
    options: ['1 only', '2 only', 'Both 1 and 2', 'Neither 1 nor 2'],
    explanation: `Detailed rationale for ${id}.`,
    subject: 'Polity & Governance',
    edition_date: '2026-12-26',
    created_at: '2026-12-26T06:00:00Z',
    ...overrides,
  };
}

test('formatCurrentAffairsQuestion formats options matrix and never exposes answer keys', () => {
  const row = {
    ...makeRow(UUID_1),
    correct_index: 2,
    correct_option: 'C',
  } as CurrentAffairsMcqRow & { correct_index: number; correct_option: string };

  const formatted = formatCurrentAffairsQuestion(row, true) as unknown as Record<string, unknown>;
  assert.equal(formatted.id, `ca_${UUID_1}`);
  assert.equal(formatted.matches_brief, true);
  assert.deepEqual(formatted.options_matrix, {
    A: '1 only',
    B: '2 only',
    C: 'Both 1 and 2',
    D: 'Neither 1 nor 2',
  });
  assert.equal('correct_index' in formatted, false);
  assert.equal('correct_option' in formatted, false);
  assert.equal('correct' in formatted, false);
});

test('assembleCurrentAffairsSet prioritizes brief-matched MCQ as item 1 and deduplicates daily edition', () => {
  const briefRow = makeRow(UUID_2, { headline: 'Active brief headline' });
  const recentRows = [
    makeRow(UUID_1, { headline: 'Daily story 1' }),
    briefRow,
    makeRow(UUID_3, { headline: 'Daily story 3' }),
  ];

  const result = assembleCurrentAffairsSet({
    matchedRow: briefRow,
    recentRows,
    count: 8,
    requestedBrief: true,
  });

  assert.equal(result.questions.length, 3);
  assert.equal(result.questions[0].id, `ca_${UUID_2}`);
  assert.equal(result.questions[0].matches_brief, true);
  assert.equal(result.questions[1].id, `ca_${UUID_1}`);
  assert.equal(result.questions[1].matches_brief, false);
  assert.equal(result.questions[2].id, `ca_${UUID_3}`);
  assert.equal(result.meta.requestedBrief, true);
  assert.equal(result.meta.matchedBrief, true);
  assert.equal(result.meta.matchedQuestionId, `ca_${UUID_2}`);
  assert.equal(result.meta.fallbackToDailyEdition, false);
});

test('assembleCurrentAffairsSet sets fallbackToDailyEdition when brief has no linked MCQ', () => {
  const recentRows = [makeRow(UUID_1), makeRow(UUID_3)];

  const result = assembleCurrentAffairsSet({
    matchedRow: null,
    recentRows,
    count: 8,
    requestedBrief: true,
  });

  assert.equal(result.questions.length, 2);
  assert.equal(result.questions[0].matches_brief, false);
  assert.equal(result.meta.requestedBrief, true);
  assert.equal(result.meta.matchedBrief, false);
  assert.equal(result.meta.matchedQuestionId, null);
  assert.equal(result.meta.fallbackToDailyEdition, true);
  assert.equal(result.meta.editionDate, '2026-12-26');
});

test('resolveBriefMcq resolves articleId -> current_affairs.url -> current_affairs_mcqs.affair_url', async () => {
  const targetRow = makeRow(UUID_1, {
    affair_url: 'https://pib.gov.in/release/target',
    headline: 'Target Policy Brief',
  });

  const mockSupabase = {
    from(table: string) {
      return {
        select() {
          return this;
        },
        eq(col: string, val: string) {
          (this as any)._filter = { table, col, val };
          return this;
        },
        ilike(col: string, val: string) {
          (this as any)._filter = { table, col, val };
          return this;
        },
        limit() {
          return this;
        },
        async maybeSingle() {
          const f = (this as any)._filter;
          if (f?.table === 'current_affairs' && f.col === 'id' && f.val === ARTICLE_UUID) {
            return { data: { id: ARTICLE_UUID, url: targetRow.affair_url, headline: targetRow.headline }, error: null };
          }
          if (f?.table === 'current_affairs_mcqs' && f.col === 'affair_url' && f.val === targetRow.affair_url) {
            return { data: targetRow, error: null };
          }
          return { data: null, error: null };
        },
      };
    },
  };

  const found = await resolveBriefMcq(mockSupabase, { articleId: ARTICLE_UUID });
  assert.equal(found?.id, UUID_1);
  assert.equal(found?.headline, 'Target Policy Brief');
});

test('resolveBriefMcq falls back to headline match when URL lookup misses', async () => {
  const targetRow = makeRow(UUID_2, {
    affair_url: 'https://pib.gov.in/release/other',
    headline: 'Digital Public Infrastructure Compact',
  });

  const mockSupabase = {
    from(table: string) {
      return {
        select() {
          return this;
        },
        eq(col: string, val: string) {
          (this as any)._filter = { table, col, val };
          return this;
        },
        ilike(col: string, val: string) {
          (this as any)._filter = { table, col, val };
          return this;
        },
        limit() {
          return this;
        },
        async maybeSingle() {
          const f = (this as any)._filter;
          if (f?.table === 'current_affairs_mcqs' && f.col === 'headline' && f.val === targetRow.headline) {
            return { data: targetRow, error: null };
          }
          return { data: null, error: null };
        },
      };
    },
  };

  const found = await resolveBriefMcq(mockSupabase, {
    articleUrl: 'https://pib.gov.in/release/unlinked',
    headline: 'Digital Public Infrastructure Compact',
  });
  assert.equal(found?.id, UUID_2);
});

test('evaluateCurrentAffairsAnswer evaluates server-side with +2 / -0.66 / 0 marks', async () => {
  const mockSupabase = {
    from() {
      return {
        select() {
          return this;
        },
        eq(_col: string, val: string) {
          (this as any)._id = val;
          return this;
        },
        async maybeSingle() {
          if ((this as any)._id === UUID_1) {
            return {
              data: { id: UUID_1, correct_index: 1, explanation: 'Option B is correct.' },
              error: null,
            };
          }
          return { data: null, error: null };
        },
      };
    },
  };

  const right = await evaluateCurrentAffairsAnswer(mockSupabase, {
    questionId: `ca_${UUID_1}`,
    selectedOption: 'B',
  });
  assert.equal(right.status, 200);
  if (right.status === 200) {
    assert.equal(right.body.correctOption, 'B');
    assert.equal(right.body.isCorrect, true);
    assert.equal(right.body.marksDelta, 2);
  }

  const wrong = await evaluateCurrentAffairsAnswer(mockSupabase, {
    questionId: `ca_${UUID_1}`,
    selectedOption: 'A',
  });
  assert.equal(wrong.status, 200);
  if (wrong.status === 200) {
    assert.equal(wrong.body.isCorrect, false);
    assert.equal(wrong.body.marksDelta, -0.66);
  }

  const timeout = await evaluateCurrentAffairsAnswer(mockSupabase, {
    questionId: `ca_${UUID_1}`,
    selectedOption: null,
  });
  assert.equal(timeout.status, 200);
  if (timeout.status === 200) {
    assert.equal(timeout.body.isCorrect, null);
    assert.equal(timeout.body.marksDelta, 0);
  }

  const invalid = await evaluateCurrentAffairsAnswer(mockSupabase, {
    questionId: 'not_a_ca_id',
    selectedOption: 'A',
  });
  assert.equal(invalid.status, 400);
});

test('DailyChallenge contains no hardcoded 2023 ITEMS', () => {
  const filePath = path.resolve(import.meta.dirname, '../../src/components/conveyor/DailyChallenge.tsx');
  const source = fs.readFileSync(filePath, 'utf8');
  assert.equal(source.includes('const ITEMS:'), false);
  assert.equal(source.includes('National Green Hydrogen Mission, 2023'), false);
  assert.equal(source.includes('Offshore Areas Mineral (Development and Regulation) Amendment Act, 2023'), false);
  assert.equal(source.includes('Delimitation Commission orders published under Article 82'), false);
});
