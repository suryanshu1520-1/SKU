import { ArrowRight, ChartNoAxesColumn } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ENOUGH_QUESTIONS, accuracyIn, bySubject, recentDays, type TestRecord } from '../../lib/progress';
import { AccuracyBar, EmptyState } from '../shared';
import { Button, Panel, SectionHeading } from '../ui';
import { shortDate } from './format';
import { TestList } from './TestList';

interface OverviewProps {
  tests: TestRecord[];
  target: number;
  mistakeCount?: number | null;
  onOpenMistakes?: () => void;
  onPractise: (subject: string) => void;
  onOpenArena: () => void;
  onOpenScorecard: (attemptId: string) => void;
  onSeeAll: () => void;
}

function Today({ tests, target, weakest, onPractise, onOpenArena }: Pick<OverviewProps, 'tests' | 'target' | 'onPractise' | 'onOpenArena'> & { weakest?: string }) {
  const days = recentDays(tests, 7);
  const today = days[days.length - 1].answered;
  const left = Math.max(0, target - today);
  const tallest = Math.max(target, ...days.map((day) => day.answered));
  const onTarget = days.filter((day) => day.answered >= target).length;

  return (
    <Panel className="grid gap-6 p-5 md:grid-cols-2 md:gap-10 md:p-7">
      <div className="flex flex-col">
        <h2 className="text-lg font-semibold text-ink">Today</h2>
        <p className="mt-3 flex items-baseline gap-2">
          <span className="font-serif text-5xl font-medium leading-none tabular-nums text-ink">{today}</span>
          <span className="text-base text-ink-2">of {target} questions</span>
        </p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-raised" role="progressbar" aria-label="Questions answered today" aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(today, target)}>
          <div className="h-full rounded-full bg-gold transition-[width] duration-300 ease-out-quint" style={{ width: `${Math.min(100, (today / target) * 100)}%` }} />
        </div>
        <p className="mt-3 text-sm text-ink-2">{left === 0 ? 'You have done what you planned for today.' : `${left} more to reach the number you set.`}</p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row md:mt-auto md:pt-5">
          {weakest ? (
            <>
              <Button variant="primary" onClick={() => onPractise(weakest)}>Practise {weakest}</Button>
              <Button variant="quiet" onClick={onOpenArena}>Choose something else</Button>
            </>
          ) : (
            <Button variant="primary" onClick={onOpenArena}>Go to the Test Arena</Button>
          )}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-medium text-ink-2">Last seven days</h3>
        <ol className="relative mt-4 flex h-32 gap-2 md:gap-3">
          <li aria-hidden="true" className="pointer-events-none absolute inset-x-0 border-t border-dashed border-ink-3/50" style={{ bottom: `${(target / tallest) * 100}%` }} />
          {days.map(({ date, answered }) => (
            <li key={date.getTime()} className="flex h-full flex-1 items-end">
              <span className="sr-only">{date.toLocaleDateString('en-IN', { weekday: 'long' })}: {answered} questions</span>
              <span aria-hidden="true" title={`${answered} questions`} className={`block w-full rounded-t-sm ${answered >= target ? 'bg-gold' : answered > 0 ? 'bg-gold/45' : 'bg-raised'}`} style={{ height: `max(3px, ${(answered / tallest) * 100}%)` }} />
            </li>
          ))}
        </ol>
        <div className="mt-2 flex gap-2 text-center text-xs text-ink-3 md:gap-3" aria-hidden="true">
          {days.map(({ date }, index) => <span key={date.getTime()} className={`flex-1 ${index === days.length - 1 ? 'font-semibold text-ink' : ''}`}>{date.toLocaleDateString('en-IN', { weekday: 'short' })}</span>)}
        </div>
        <p className="mt-3 text-ui text-ink-3">{onTarget === 0 ? `The line marks your ${target} a day.` : `You reached ${target} on ${onTarget} of these days.`}</p>
      </div>
    </Panel>
  );
}

function AccuracyChart({ tests }: { tests: TestRecord[] }) {
  const timed = tests.filter((test) => test.kind !== 'practice');
  const data = timed.slice(0, 12).reverse().map((test, key) => ({ key, accuracy: Math.round(accuracyIn(test)), date: shortDate(test.at) }));
  const average = timed.reduce((sum, test) => sum + accuracyIn(test), 0) / (timed.length || 1);
  const best = timed.reduce<TestRecord | null>((top, test) => (!top || accuracyIn(test) > accuracyIn(top) ? test : top), null);
  const change = timed.length > 3 ? Math.round(timed.slice(0, 3).reduce((sum, test) => sum + accuracyIn(test), 0) / 3 - average) : null;

  return (
    <section className="min-w-0">
      <SectionHeading title="How accurate you are" description="Timed drills and exam papers" />
      <Panel className="p-4 md:p-5">
        {data.length > 1 ? (
          <>
            <p className="text-sm text-ink-2">
              {Math.round(average)}% on average.
              {best && ` Your best is ${Math.round(accuracyIn(best))}%, on ${shortDate(best.at)}.`}
              {change !== null && (change === 0 ? ' Your last three match your average.' : ` Your last three are ${Math.abs(change)} ${Math.abs(change) === 1 ? 'point' : 'points'} ${change > 0 ? 'above' : 'below'} it.`)}
            </p>
            <div className="mt-4 h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--color-line)" />
                  <XAxis dataKey="key" tickFormatter={(index: number) => data[index]?.date ?? ''} tickLine={false} axisLine={false} minTickGap={28} tick={{ fill: 'var(--color-ink-3)', fontSize: 12 }} />
                  <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(value: number) => `${value}%`} tickLine={false} axisLine={false} tick={{ fill: 'var(--color-ink-3)', fontSize: 12 }} />
                  <ReferenceLine y={average} stroke="var(--color-ink-3)" strokeDasharray="3 4" strokeOpacity={0.7} />
                  <Tooltip
                    cursor={{ stroke: 'var(--color-line-strong)' }}
                    contentStyle={{ background: 'var(--color-raised)', border: '1px solid var(--color-line-strong)', borderRadius: 6, fontSize: 13, color: 'var(--color-ink)' }}
                    itemStyle={{ color: 'var(--color-ink)' }}
                    labelStyle={{ color: 'var(--color-ink-2)' }}
                    labelFormatter={(index) => data[Number(index)]?.date ?? ''}
                    formatter={(value) => [`${value}%`, 'Accuracy']}
                  />
                  <Line type="linear" dataKey="accuracy" stroke="var(--color-gold)" strokeWidth={2} dot={{ r: 3, fill: 'var(--color-gold)', strokeWidth: 0 }} activeDot={{ r: 5 }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        ) : (
          <p className="grid h-40 place-items-center text-center text-sm text-ink-2">Finish two timed drills to see your accuracy move.</p>
        )}
      </Panel>
    </section>
  );
}

export function Overview({ tests, target, mistakeCount, onOpenMistakes, onPractise, onOpenArena, onOpenScorecard, onSeeAll }: OverviewProps) {
  const weak = bySubject(tests).filter((subject) => subject.total >= ENOUGH_QUESTIONS && subject.accuracy < 80).slice(0, 4);

  return (
    <div className="space-y-10">
      <Today tests={tests} target={target} weakest={weak[0]?.name} onPractise={onPractise} onOpenArena={onOpenArena} />

      {tests.length === 0 ? (
        <EmptyState icon={ChartNoAxesColumn} title="Your results start here" description="After your first test, this page shows which subjects to work on and how your accuracy is moving." />
      ) : (
        <>
          <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-8">
            <section className="min-w-0">
              <SectionHeading title="Work on these next" description="Your weakest subjects so far" />
              <Panel className="divide-y divide-line px-5">
                {typeof mistakeCount === 'number' && onOpenMistakes && (
                  <div className="flex items-center justify-between gap-4 py-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink">Mistake notebook</p>
                      <p className="mt-0.5 text-xs text-ink-2">
                        {mistakeCount === 0
                          ? 'No unresolved mistakes right now.'
                          : `${mistakeCount} unresolved ${mistakeCount === 1 ? 'mistake' : 'mistakes'} ready to re-practise.`}
                      </p>
                    </div>
                    <Button size="sm" variant={mistakeCount > 0 ? 'primary' : 'quiet'} iconRight={ArrowRight} onClick={onOpenMistakes}>
                      {mistakeCount > 0 ? `Review ${mistakeCount}` : 'Open'}
                    </Button>
                  </div>
                )}
                {weak.length ? weak.map((subject) => (
                  <div key={subject.name} className="flex items-center gap-5 py-4">
                    <AccuracyBar className="min-w-0 flex-1" label={subject.name} accuracy={subject.accuracy} correctCount={subject.correct} totalCount={subject.total} />
                    <Button size="sm" onClick={() => onPractise(subject.name)} aria-label={`Practise ${subject.name}`}>Practise</Button>
                  </div>
                )) : <p className="py-10 text-center text-sm text-ink-2">{bySubject(tests).some((subject) => subject.total >= ENOUGH_QUESTIONS) ? 'Every subject you have tried is at 80% or better.' : `Answer ${ENOUGH_QUESTIONS} questions in a subject and it can show up here.`}</p>}
              </Panel>
            </section>
            <AccuracyChart tests={tests} />
          </div>

          <section>
            <SectionHeading title="Latest tests" actions={tests.length > 3 && <Button size="sm" variant="quiet" iconRight={ArrowRight} onClick={onSeeAll}>All {tests.length}</Button>} />
            <TestList tests={tests.slice(0, 3)} onOpenScorecard={onOpenScorecard} />
          </section>
        </>
      )}
    </div>
  );
}
