import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPrelimsYearPapers,
  isVerifiedPYQ,
  selectPYQSessionItems,
  type PYQItem,
} from '../../server-lib/analytics/pyq_explorer.js';
import {
  mapPYQItemToArenaQuestion,
  pyqGradeHandler,
  pyqRevealHandler,
  pyqSessionHandler,
  pyqYearsHandler,
} from '../../server-lib/pyq-session.js';

function createMockRes() {
  let statusCode = 200;
  let body: any = null;
  const headers: Record<string, string> = {};
  return {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(data: any) {
      body = data;
      return this;
    },
    end() {
      return this;
    },
    setHeader(name: string, value: string) {
      headers[name] = value;
    },
    get statusCode() {
      return statusCode;
    },
    get body() {
      return body;
    },
    get headers() {
      return headers;
    },
  };
}

test('getPrelimsYearPapers returns all Prelims years from 2011 to 2025 including 2024 and 2025', () => {
  const papers = getPrelimsYearPapers(2011, 2025);
  assert.equal(papers.length, 15, 'Expected 15 years from 2011 to 2025');
  assert.equal(papers[0].year, 2025);
  assert.equal(papers[papers.length - 1].year, 2011);

  const y2025 = papers.find((p) => p.year === 2025);
  const y2024 = papers.find((p) => p.year === 2024);
  assert.ok(y2025 && y2025.verifiedCount >= 90, `Expected 2025 verifiedCount >= 90, got ${y2025?.verifiedCount}`);
  assert.ok(y2024 && y2024.verifiedCount >= 80, `Expected 2024 verifiedCount >= 80, got ${y2024?.verifiedCount}`);

  for (const paper of papers) {
    assert.ok(paper.verifiedCount > 0, `Year ${paper.year} must have verified questions`);
    assert.ok(paper.paperCount > 0 && paper.paperCount <= 100, `Year ${paper.year} paperCount out of bounds`);
  }
});

test('isVerifiedPYQ rejects placeholder options and accepts complete verified items', () => {
  const placeholder: PYQItem = {
    id: 'bad_1',
    year: 2015,
    paper: 'GS-1',
    stage: 'Prelims',
    subject: 'Polity',
    era: '2015-2019',
    stem: 'Sample question',
    options: ['(a) Option A', '(b) Option B', '(c) Option C', '(d) Option D'],
    correctKey: 'A',
    cognitiveType: 'Direct',
    wordCount: 10,
    trapAnalysis: 'Trap',
    qualifiers: { extreme: [], contingent: [] },
  };
  assert.equal(isVerifiedPYQ(placeholder), false);

  const valid: PYQItem = {
    ...placeholder,
    id: 'good_1',
    options: ['(a) Parliament', '(b) Supreme Court', '(c) President', '(d) Finance Commission'],
  };
  assert.equal(isVerifiedPYQ(valid), true);
});

test('selectPYQSessionItems filters strictly by subject, era, and cognitiveType with zero backfill', () => {
  const { items, totalMatching } = selectPYQSessionItems({
    mode: 'drill',
    subject: 'Polity',
    era: '2020-2025',
    cognitiveType: 'Multi-Statement',
    count: 10,
  });

  assert.ok(totalMatching > 0, 'Expected matching 2020-2025 Polity Multi-Statement PYQs');
  assert.ok(items.length > 0 && items.length <= 10);

  for (const item of items) {
    assert.equal(item.stage.toLowerCase(), 'prelims');
    assert.ok(item.year >= 2020 && item.year <= 2025, `Year ${item.year} outside 2020-2025`);
    assert.ok(
      item.subject.toLowerCase().includes('polity') || item.subject.toLowerCase().includes('governance'),
      `Unexpected subject ${item.subject}`
    );
    assert.ok(item.cognitiveType.toLowerCase().includes('multi-statement'), `Unexpected format ${item.cognitiveType}`);
    assert.equal(isVerifiedPYQ(item), true);
  }

  // Pair-Matching alias matches Paired Matching in corpus
  const pairRes = selectPYQSessionItems({
    mode: 'drill',
    era: '2020-2025',
    cognitiveType: 'Pair-Matching',
    count: 10,
  });
  assert.ok(pairRes.items.length > 0, 'Expected Pair-Matching filter to match Paired Matching items');
  for (const item of pairRes.items) {
    assert.ok(item.cognitiveType.toLowerCase().includes('pair'));
  }

  // Impossible query returns 0 items (never backfills unrelated or AI questions)
  const emptyRes = selectPYQSessionItems({
    mode: 'drill',
    subject: 'Polity',
    era: '2025',
    q: 'nonexistent_impossible_token_xyz_99999',
    count: 10,
  });
  assert.equal(emptyRes.items.length, 0);
  assert.equal(emptyRes.totalMatching, 0);
});

test('mapPYQItemToArenaQuestion prefixes pyq_, omits correct_option, and hides explanation in paper mode', () => {
  const { items } = selectPYQSessionItems({ mode: 'paper', year: 2025, count: 5 });
  assert.equal(items.length, 5);

  const paperQ = mapPYQItemToArenaQuestion(items[0], { includeExplanation: false });
  assert.ok(paperQ.id.startsWith('pyq_'), `Expected pyq_ prefix, got ${paperQ.id}`);
  assert.equal(paperQ.exam_origin_tag, 'UPSC CSE 2025 Prelims');
  assert.equal(paperQ.is_generated, false);
  assert.equal(Object.keys(paperQ.options_matrix).length, 4);
  assert.equal('correct_option' in paperQ, false, 'correct_option must never be sent to client');
  assert.equal(paperQ.conceptual_explanation, '');

  const drillQ = mapPYQItemToArenaQuestion(items[0], { includeExplanation: true });
  assert.equal('correct_option' in drillQ, false);
  assert.ok(drillQ.conceptual_explanation.length > 0);
});

test('PYQ session HTTP handlers serve years, papers, reveal, and server-side grading', async () => {
  // 1. GET /api/pyq-session/years
  const yearsRes = createMockRes();
  await pyqYearsHandler({ method: 'GET', query: {} }, yearsRes);
  assert.equal(yearsRes.statusCode, 200);
  assert.equal(yearsRes.body.success, true);
  assert.equal(yearsRes.body.years.length, 15);

  // 2. POST /api/pyq-session (2025 year paper)
  const sessionRes = createMockRes();
  await pyqSessionHandler({ method: 'POST', body: { mode: 'paper', year: 2025, count: 100 } }, sessionRes);
  assert.equal(sessionRes.statusCode, 200);
  assert.equal(sessionRes.body.success, true);
  assert.equal(sessionRes.body.mode, 'paper');
  assert.ok(sessionRes.body.questions.length >= 90);
  assert.ok(sessionRes.body.timeLimitSeconds >= 600 && sessionRes.body.timeLimitSeconds <= 7200);

  const firstQ = sessionRes.body.questions[0];
  assert.equal(firstQ.exam_origin_tag, 'UPSC CSE 2025 Prelims');
  assert.equal('correct_option' in firstQ, false);

  // 3. POST /api/pyq-session/reveal
  const revealRes = createMockRes();
  await pyqRevealHandler({ method: 'POST', body: { questionId: firstQ.id } }, revealRes);
  assert.equal(revealRes.statusCode, 200);
  assert.equal(revealRes.body.success, true);
  assert.match(revealRes.body.correct_option, /^[A-D]$/);
  assert.ok(revealRes.body.explanation.length > 0);

  // 4. POST /api/pyq-session/grade (+2 right, -0.66 wrong, 0 blank)
  const secondQ = sessionRes.body.questions[1];
  const reveal2 = createMockRes();
  await pyqRevealHandler({ method: 'POST', body: { questionId: secondQ.id } }, reveal2);
  const wrongOpt = ['A', 'B', 'C', 'D'].find((k) => k !== reveal2.body.correct_option)!;

  const thirdQ = sessionRes.body.questions[2];
  const gradeRes = createMockRes();
  await pyqGradeHandler(
    {
      method: 'POST',
      body: {
        questions: [
          { id: firstQ.id, subject_category: firstQ.subject_category },
          { id: secondQ.id, subject_category: secondQ.subject_category },
          { id: thirdQ.id, subject_category: thirdQ.subject_category },
        ],
        answers: {
          [firstQ.id]: revealRes.body.correct_option,
          [secondQ.id]: wrongOpt,
        },
        timeSpentMap: { [firstQ.id]: 30, [secondQ.id]: 45, [thirdQ.id]: 15 },
      },
    },
    gradeRes
  );
  assert.equal(gradeRes.statusCode, 200);
  assert.equal(gradeRes.body.success, true);
  assert.equal(gradeRes.body.stats.correct, 1);
  assert.equal(gradeRes.body.stats.incorrect, 1);
  assert.equal(gradeRes.body.stats.unattempted, 1);
  assert.equal(gradeRes.body.stats.netMarks, 1.34);
});
