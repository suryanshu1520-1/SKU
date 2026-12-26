import type { AttemptSummary } from '../../server-lib/exam/types';
import type { QuizSession } from '../types';

export type TestKind = 'drill' | 'exam' | 'practice';

export interface SubjectScore {
  correct: number;
  total: number;
  missed: string[];
}

/** One sitting of any kind, in the same shape wherever it came from. */
export interface TestRecord {
  id: string;
  kind: TestKind;
  title: string;
  at: string;
  correct: number;
  wrong: number;
  blank: number;
  /** Null when the time was not kept. */
  seconds: number | null;
  marks: number;
  subjects: Record<string, SubjectScore>;
}

const PAPER_TITLE: Record<string, string> = { GS1_FULL: 'Full paper', GS1_HALF: 'Half paper', GS1_SECTION: 'Section paper', GS1_YEAR_PAPER: 'Year paper' };
/** Labels that mark a mixed bag, not a subject anyone could practise. */
const NOT_A_SUBJECT = new Set(['CORE', 'General Studies', 'General', 'Mixed']);

export const questionsIn = (test: TestRecord) => test.correct + test.wrong + test.blank;
export const accuracyIn = (test: TestRecord) => (questionsIn(test) > 0 ? (test.correct / questionsIn(test)) * 100 : 0);

export function fromSession(session: QuizSession, kind: 'drill' | 'practice'): TestRecord {
  const subjects = Object.fromEntries(
    Object.entries(session.subject_stats ?? {}).map(([name, stats]) => [name, { correct: stats.correct || 0, total: stats.total || 0, missed: stats.missedQuestions ?? [] }])
  );
  const names = Object.keys(subjects);
  return {
    id: session.id,
    kind,
    title: names.length === 1 && !NOT_A_SUBJECT.has(names[0]) ? names[0] : kind === 'drill' ? 'Timed drill' : 'Practice',
    at: session.created_at,
    correct: session.correct_count,
    wrong: session.incorrect_count,
    blank: session.unattempted_count,
    seconds: session.total_time_seconds || null,
    marks: (session.correct_count * 200 - session.incorrect_count * 66) / 100,
    subjects,
  };
}

export function fromAttempt(attempt: AttemptSummary): TestRecord {
  const detail = attempt.paperCode === 'GS1_YEAR_PAPER' && attempt.year ? `${attempt.year} Prelims` : attempt.subject;
  return {
    id: attempt.attemptId,
    kind: 'exam',
    title: [PAPER_TITLE[attempt.paperCode] ?? 'Paper', detail].filter(Boolean).join(', '),
    at: attempt.submittedAt,
    correct: attempt.correct,
    wrong: attempt.wrong,
    blank: attempt.blank,
    seconds: null,
    marks: attempt.netHundredths / 100,
    subjects: attempt.subject ? { [attempt.subject]: { correct: attempt.correct, total: attempt.questionCount, missed: [] } } : {},
  };
}

const dayOf = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** Questions answered on each of the last `count` days, oldest first. Blanks are not counted. */
export function recentDays(tests: TestRecord[], count: number, now = new Date()): Array<{ date: Date; answered: number }> {
  return Array.from({ length: count }, (_, index) => {
    const date = dayOf(now);
    date.setDate(date.getDate() - (count - 1 - index));
    const answered = tests.filter((test) => dayOf(new Date(test.at)).getTime() === date.getTime()).reduce((sum, test) => sum + test.correct + test.wrong, 0);
    return { date, answered };
  });
}

/** Results by subject, weakest first. */
export function bySubject(tests: TestRecord[]): Array<{ name: string; correct: number; total: number; accuracy: number }> {
  const totals = new Map<string, { correct: number; total: number }>();
  for (const test of tests) {
    for (const [name, { correct, total }] of Object.entries(test.subjects)) {
      if (NOT_A_SUBJECT.has(name) || total === 0) continue;
      const sum = totals.get(name) ?? { correct: 0, total: 0 };
      totals.set(name, { correct: sum.correct + correct, total: sum.total + total });
    }
  }
  return [...totals].map(([name, sum]) => ({ name, ...sum, accuracy: (sum.correct / sum.total) * 100 })).sort((a, b) => a.accuracy - b.accuracy);
}

/** A handful of questions says little about a subject, so it takes this many before we suggest one. */
export const ENOUGH_QUESTIONS = 5;
