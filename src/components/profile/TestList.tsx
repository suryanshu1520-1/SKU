import { useState } from 'react';
import { ArrowRight, BookOpen, ChevronDown } from 'lucide-react';
import { accuracyIn, questionsIn, type TestRecord } from '../../lib/progress';
import { SessionReviewDialog } from '../review/SessionReviewDialog';
import { AccuracyBar, OutcomeBar } from '../shared';
import { Button } from '../ui';
import { longDate, marksText } from './format';

const KIND = { drill: 'Timed drill', exam: 'Exam hall', practice: 'Practice' };
const MISSED_SHOWN = 5;

function Details({
  test,
  onOpenScorecard,
  onReviewSolutions,
}: {
  test: TestRecord;
  onOpenScorecard: (attemptId: string) => void;
  onReviewSolutions: (test: TestRecord) => void;
}) {
  const [all, setAll] = useState(false);
  const subjects = Object.entries(test.subjects).filter(([, score]) => score.total > 0);
  const missed = subjects.flatMap(([subject, score]) => score.missed.map((question) => ({ subject, question })));
  return (
    <div className="page-enter space-y-6 pb-6 pt-1">
      <p className="text-sm tabular-nums text-ink-2">
        {marksText(test.marks)} marks. {test.correct} right, {test.wrong} wrong, {test.blank} blank.
        {test.seconds && ` About ${Math.round(test.seconds / questionsIn(test))} seconds a question.`}
      </p>
      {test.kind === 'exam' && <Button iconRight={ArrowRight} onClick={() => onOpenScorecard(test.id)}>Open the scorecard</Button>}
      {(test.kind === 'drill' || test.kind === 'practice') && (
        <Button icon={BookOpen} iconRight={ArrowRight} onClick={() => onReviewSolutions(test)}>
          Review solutions
        </Button>
      )}
      {subjects.length > 1 && (
        <div className="grid gap-x-10 gap-y-4 sm:grid-cols-2">
          {subjects.map(([name, score]) => <AccuracyBar key={name} label={name} accuracy={(score.correct / score.total) * 100} correctCount={score.correct} totalCount={score.total} />)}
        </div>
      )}
      {missed.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-ink">Questions you missed</h4>
          <ul className="mt-2 max-w-3xl divide-y divide-line">
            {(all ? missed : missed.slice(0, MISSED_SHOWN)).map(({ subject, question }, index) => (
              <li key={index} className="py-3">
                <p className="whitespace-pre-line font-serif text-base leading-relaxed text-ink">{question}</p>
                <p className="mt-1 text-ui text-ink-3">{subject}</p>
              </li>
            ))}
          </ul>
          {missed.length > MISSED_SHOWN && !all && <Button size="sm" variant="quiet" onClick={() => setAll(true)}>Show all {missed.length}</Button>}
        </div>
      )}
    </div>
  );
}

export function TestList({ tests, onOpenScorecard }: { tests: TestRecord[]; onOpenScorecard: (attemptId: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [reviewingTest, setReviewingTest] = useState<TestRecord | null>(null);
  return (
    <>
      <ul className="divide-y divide-line border-y border-line">
        {tests.map((test) => {
          const expanded = open === test.id;
          return (
            <li key={test.id}>
              <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : test.id)} className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto_1rem] items-center gap-x-4 gap-y-2.5 py-3.5 text-left transition-colors duration-150 hover:bg-raised/30 md:grid-cols-[14rem_minmax(0,1fr)_6rem_3.5rem_1rem] md:gap-x-6">
                <span className="min-w-0 md:col-start-1 md:row-start-1">
                  <span className="block truncate text-base font-medium text-ink">{test.title}</span>
                  <span className="block text-ui text-ink-3">{test.title === KIND[test.kind] ? '' : `${KIND[test.kind]}, `}{longDate(test.at)}</span>
                </span>
                <OutcomeBar compact className="col-span-3 row-start-2 md:col-span-1 md:col-start-2 md:row-start-1" correct={test.correct} incorrect={test.wrong} unattempted={test.blank} />
                <span className="hidden text-right text-sm tabular-nums text-ink-2 md:block">{test.correct} of {questionsIn(test)}</span>
                <span className="text-right text-base font-semibold tabular-nums text-ink">{Math.round(accuracyIn(test))}%</span>
                <ChevronDown aria-hidden="true" className={`size-4 text-ink-3 transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`} />
              </button>
              {expanded && <Details test={test} onOpenScorecard={onOpenScorecard} onReviewSolutions={setReviewingTest} />}
            </li>
          );
        })}
      </ul>
      <SessionReviewDialog test={reviewingTest} onClose={() => setReviewingTest(null)} />
    </>
  );
}
