import { useState } from 'react';
import { Download, History } from 'lucide-react';
import { accuracyIn, bySubject, questionsIn, type TestKind, type TestRecord } from '../../lib/progress';
import { AccuracyBar, EmptyState } from '../shared';
import { Button, Panel, SectionHeading, Segmented } from '../ui';
import { TestList } from './TestList';

type Filter = 'all' | TestKind;
const PAGE = 12;

interface ResultsProps {
  tests: TestRecord[];
  onOpenArena: () => void;
  onOpenScorecard: (id: string, kind: TestKind) => void;
  onExport: () => void;
}

export function Results({ tests, onOpenArena, onOpenScorecard, onExport }: ResultsProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const [shown, setShown] = useState(PAGE);
  if (tests.length === 0) return <EmptyState icon={History} title="No tests yet" description="Every drill, practice set and exam paper you finish is kept here." actionText="Go to the Test Arena" onAction={onOpenArena} />;

  const listed = filter === 'all' ? tests : tests.filter((test) => test.kind === filter);
  const subjects = bySubject(listed).reverse();
  const questions = listed.reduce((sum, test) => sum + questionsIn(test), 0);
  const timed = listed.filter((test) => test.seconds);
  const pace = timed.reduce((sum, test) => sum + (test.seconds ?? 0), 0) / (timed.reduce((sum, test) => sum + questionsIn(test), 0) || 1);
  const lost = listed.reduce((sum, test) => sum + test.wrong * 0.66, 0);
  const figures: Array<[string, string]> = [
    ['Tests', String(listed.length)],
    ['Average accuracy', listed.length ? `${Math.round(listed.reduce((sum, test) => sum + accuracyIn(test), 0) / listed.length)}%` : '–'],
    ['Time per question', timed.length ? `${Math.round(pace)}s` : '–'],
    ['Marks lost to wrong answers', lost.toFixed(1)],
  ];

  return (
    <div className="space-y-10">
      <div>
        <Segmented<Filter>
          label="Kind of test"
          className="w-full sm:w-auto"
          value={filter}
          onChange={(next) => {
            setFilter(next);
            setShown(PAGE);
          }}
          items={[{ id: 'all', label: 'All' }, { id: 'drill', label: 'Drills' }, { id: 'exam', label: 'Exam hall' }, { id: 'practice', label: 'Practice' }]}
        />
        <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-4">
          {figures.map(([label, value]) => (
            <div key={label} className="flex flex-col justify-between gap-1.5 bg-panel px-4 py-4 md:px-5">
              <dt className="text-ui text-ink-2">{label}</dt>
              <dd className="text-2xl font-semibold leading-none tabular-nums text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {subjects.length > 0 && (
        <section>
          <SectionHeading title="By subject" description={`${questions} questions in all`} />
          <Panel className="grid gap-x-10 gap-y-5 p-5 sm:grid-cols-2 md:p-6">
            {subjects.map((subject) => <AccuracyBar key={subject.name} label={subject.name} accuracy={subject.accuracy} correctCount={subject.correct} totalCount={subject.total} />)}
          </Panel>
        </section>
      )}

      <section>
        <SectionHeading title="Every test" actions={listed.length > 0 && <Button size="sm" variant="quiet" icon={Download} onClick={onExport}>Export</Button>} />
        {listed.length ? <TestList tests={listed.slice(0, shown)} onOpenScorecard={onOpenScorecard} /> : <EmptyState icon={History} title={filter === 'exam' ? 'No exam papers yet' : filter === 'drill' ? 'No timed drills yet' : 'No practice yet'} actionText="Go to the Test Arena" onAction={onOpenArena} />}
        {listed.length > shown && <Button className="mt-5 w-full sm:w-auto" onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, listed.length - shown)} more</Button>}
      </section>
    </div>
  );
}
