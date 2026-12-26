import test from 'node:test';
import assert from 'node:assert/strict';
import { bySubject, fromAttempt, fromSession, recentDays, type TestRecord } from './progress.js';

const session = (at: string, stats: Record<string, { correct: number; total: number }>, correct = 3, wrong = 1, blank = 1) =>
  fromSession({ id: at, user_id: 'u', correct_count: correct, incorrect_count: wrong, unattempted_count: blank, total_time_seconds: 0, subject_stats: stats, percentile: 0, created_at: at }, 'practice');

test('a session keeps its marks and drops a time that was never recorded', () => {
  const record = session('2027-01-02T10:00:00', { Polity: { correct: 3, total: 5 } });
  assert.equal(record.marks, 5.34);
  assert.equal(record.seconds, null);
  assert.equal(record.title, 'Polity');
});

test('an exam paper uses the marks from the exam hall', () => {
  const record = fromAttempt({ attemptId: 'a', paperCode: 'GS1_SECTION', subject: 'Economy', submittedAt: '2027-01-02T10:00:00Z', submitMode: 'manual', questionCount: 25, correct: 10, wrong: 5, blank: 10, netHundredths: 1670, maxHundredths: 5000 } as Parameters<typeof fromAttempt>[0]);
  assert.equal(record.marks, 16.7);
  assert.equal(record.title, 'Section paper, Economy');
});

test('days count answered questions only, and today comes last', () => {
  const now = new Date('2027-01-03T09:00:00');
  const days = recentDays([session('2027-01-03T00:05:00', {}), session('2027-01-02T23:55:00', {}), session('2026-12-20T10:00:00', {})], 7, now);
  assert.deepEqual(days.map((day) => day.answered), [0, 0, 0, 0, 0, 4, 4]);
});

test('subjects add up across tests, weakest first, without mixed bags', () => {
  const tests: TestRecord[] = [
    session('2027-01-02T10:00:00', { Polity: { correct: 4, total: 5 }, Economy: { correct: 1, total: 5 }, CORE: { correct: 0, total: 5 } }),
    session('2027-01-01T10:00:00', { Economy: { correct: 2, total: 5 } }),
  ];
  assert.deepEqual(bySubject(tests).map(({ name, correct, total }) => [name, correct, total]), [['Economy', 3, 10], ['Polity', 4, 5]]);
});
