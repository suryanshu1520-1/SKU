import React, { useEffect, useState, type MouseEvent } from 'react';
import { ArrowRight, Check, Share2 } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { AccuracyBar, ConceptInsightRenderer, OutcomeBar } from './shared';
import { Button, PageHeader, Panel, SectionHeading, Skeleton } from './ui';
import { SUPPORT_OPEN } from '../lib/support';
import { buildAutopsyShareText } from '../lib/autopsyShare';

interface AutopsyProps {
  stats: {
    correct: number;
    incorrect: number;
    unattempted: number;
    totalTimeSeconds?: number;
    subjectStats?: Record<string, { correct: number; total: number }>;
    isRanked?: boolean;
    contextTag?: string;
  };
  percentile: number;
  onNavigateManifesto?: () => void;
  onReturnToDashboard?: () => void;
  onDeployNext?: () => void;
  onNavigateLibrary?: (subject?: string) => void;
  onNavigateObservatory?: (subject?: string) => void;
}

interface Insights {
  overallInsights?: string;
  subjectInsights?: Record<string, string>;
  /** False when the advice came from simple rules because the AI was unavailable. */
  writtenByAi?: boolean;
}

const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

function localNav(navigate?: () => void) {
  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (!navigate || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate();
  };
}

function duration(seconds: number) {
  const whole = Math.round(seconds);
  const minutes = Math.floor(whole / 60);
  return minutes > 0 ? `${minutes} min ${whole % 60} s` : `${whole} s`;
}

/** The leaderboard rules: 3 for right, 1 off for wrong, 15 extra at 80%, never below zero. */
function rankPoints(correct: number, incorrect: number, total: number) {
  const bonus = total > 0 && correct / total >= 0.8 ? 15 : 0;
  return { gained: correct * 3, lost: incorrect, bonus, total: Math.max(0, correct * 3 - incorrect + bonus) };
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
      <dt className="text-ink-2">{label}</dt>
      <dd className="font-medium tabular-nums text-ink">{children}</dd>
    </div>
  );
}

export default function Autopsy({
  stats,
  percentile,
  onNavigateManifesto,
  onReturnToDashboard,
  onDeployNext,
  onNavigateLibrary,
  onNavigateObservatory,
}: AutopsyProps) {
  const [insights, setInsights] = useState<Insights | null>(null);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [shareState, setShareState] = useState<'idle' | 'copied' | 'shared'>('idle');

  useEffect(() => {
    if (Object.keys(stats.subjectStats || {}).length === 0) return;
    let live = true;
    setLoadingInsights(true);
    fetchWithAuth('/api/insights', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stats }),
    })
      .then((res) => res.json())
      .then((data) => live && data.insights && setInsights(data.insights))
      .catch((err) => console.error('Error fetching insights:', err))
      .finally(() => live && setLoadingInsights(false));
    return () => {
      live = false;
    };
  }, [stats]);

  const { correct, incorrect, unattempted } = stats;
  const total = correct + incorrect + unattempted;
  const seconds = stats.totalTimeSeconds || 0;
  const net = correct * 2 - incorrect * 0.66;
  const ranked = stats.isRanked === true;
  const points = rankPoints(correct, incorrect, total);
  const subjects = Object.entries(stats.subjectStats || {})
    .map(([name, data]) => ({ name, ...data, accuracy: percent(data.correct, data.total) }))
    .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total);

  const withNotes = loadingInsights || Object.keys(insights?.subjectInsights || {}).length > 0;
  const title = stats.contextTag || (ranked ? 'Timed drill results' : 'Practice results');
  const weakestSubject = subjects[0] ?? null;

  const handleShareScorecard = async () => {
    const summary = buildAutopsyShareText({
      title,
      correct,
      incorrect,
      unattempted,
      weakestSubject: weakestSubject ? { name: weakestSubject.name, accuracy: weakestSubject.accuracy } : null,
    });
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summary);
        setShareState('copied');
        window.setTimeout(() => setShareState('idle'), 2200);
        return;
      }
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({ title: 'Tark UPSC Scorecard', text: summary, url: 'https://www.tark.live/arena' });
        setShareState('shared');
        window.setTimeout(() => setShareState('idle'), 2200);
      }
    } catch {
      /* user cancelled share or clipboard denied */
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader
        title={title}
        description={`${total} questions${seconds > 0 ? ` in ${duration(seconds)}` : ''}. ${ranked ? 'This one counts towards the leaderboard.' : 'Practice does not affect your rank.'}`}
        actionsBelow
        actions={
          <>
            <Button onClick={onReturnToDashboard}>Done</Button>
            <Button icon={shareState !== 'idle' ? Check : Share2} onClick={handleShareScorecard}>
              {shareState === 'copied' ? 'Scorecard copied' : shareState === 'shared' ? 'Shared' : 'Share scorecard'}
            </Button>
            <Button variant="primary" iconRight={ArrowRight} onClick={onDeployNext}>Take another test</Button>
          </>
        }
      />

      <Panel className="grid md:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="p-5 md:p-8">
          <p className="text-sm text-ink-2">Net marks</p>
          <p className="mt-1 font-serif text-6xl font-medium leading-none tabular-nums tracking-tight text-ink">
            {net.toFixed(2)}
            <span className="ml-2 font-sans text-lg font-normal tracking-normal text-ink-3">of {total * 2}</span>
          </p>
          <OutcomeBar correct={correct} incorrect={incorrect} unattempted={unattempted} className="mt-7" />
        </div>
        <dl className="divide-y divide-line border-t border-line px-5 py-3 md:border-l md:border-t-0 md:px-6 md:py-5">
          <Row label="Accuracy on answers given">{percent(correct, correct + incorrect)}%</Row>
          <Row label="Lost to wrong answers">{incorrect > 0 ? `−${(incorrect * 0.66).toFixed(2)}` : '0'}</Row>
          <Row label="Time per question">{total > 0 ? duration(seconds / total) : '0 s'}</Row>
          {ranked && percentile > 0 && <Row label="Better than">{Math.round(percentile)}% of tests</Row>}
          {ranked && (
            <div className="py-2.5">
              <div className="flex items-baseline justify-between gap-4 text-sm">
                <dt className="text-ink-2">Rank points</dt>
                <dd className="text-lg font-semibold tabular-nums text-gold">+{points.total}</dd>
              </div>
              <dd className="mt-0.5 text-xs leading-relaxed text-ink-3">
                {points.gained} for right answers, {points.lost} off for wrong ones{points.bonus ? ', 15 extra for 80% or better' : ''}
              </dd>
            </div>
          )}
        </dl>
      </Panel>

      {subjects.length > 0 && (
        <section className="mt-10">
          <SectionHeading title="By subject" description="Weakest first." />
          {/* A note beside each subject when there are notes, otherwise the bars share two columns. */}
          <ul className={withNotes ? 'divide-y divide-line border-y border-line' : 'grid gap-x-12 gap-y-6 md:grid-cols-2'}>
            {subjects.map((subject) => (
              <li key={subject.name} className={withNotes ? 'grid gap-x-8 gap-y-2 py-4 md:grid-cols-[17rem_minmax(0,1fr)]' : undefined}>
                <div>
                  <AccuracyBar label={subject.name} accuracy={subject.accuracy} correctCount={subject.correct} totalCount={subject.total} />
                  {(onNavigateLibrary || onNavigateObservatory) && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-3">
                      {onNavigateLibrary && (
                        <a
                          href="/library"
                          onClick={localNav(() => onNavigateLibrary(subject.name))}
                          className="inline-flex items-center gap-1 text-gold hover:underline"
                        >
                          Revise in Study Library <ArrowRight className="size-3" />
                        </a>
                      )}
                      {onNavigateObservatory && (
                        <a
                          href="/observatory"
                          onClick={localNav(() => onNavigateObservatory(subject.name))}
                          className="inline-flex items-center gap-1 text-ink-2 hover:text-gold hover:underline"
                        >
                          Past PYQs in Observatory <ArrowRight className="size-3" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
                {insights?.subjectInsights?.[subject.name] ? (
                  <p className="max-w-[65ch] text-sm leading-relaxed text-ink-2">{insights.subjectInsights[subject.name]}</p>
                ) : loadingInsights ? (
                  <div className="space-y-2 pt-1"><Skeleton className="h-3.5 w-11/12" /><Skeleton className="h-3.5 w-2/3" /></div>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      )}

      {(loadingInsights || insights?.overallInsights) && (
        <section className="mt-10 max-w-3xl">
          <SectionHeading title="What to work on" description={insights?.writtenByAi === false ? 'Worked out from your answers in this test.' : 'Written by AI from your answers in this test.'} />
          {loadingInsights ? (
            <div className="space-y-2.5" role="status">
              <span className="sr-only">Reading your answers</span>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-11/12" />
              <Skeleton className="h-4 w-4/5" />
            </div>
          ) : (
            <ConceptInsightRenderer content={insights?.overallInsights} showBadges />
          )}
        </section>
      )}

      {onNavigateManifesto && (
        <p className="mt-12 border-t border-line pt-5 text-sm text-ink-3">
          Tark is free for everyone, with as many tests as you like.{' '}
          <button type="button" onClick={onNavigateManifesto} className="text-cyan hover:underline cursor-pointer">{SUPPORT_OPEN ? 'Support Tark' : 'Why Tark is free'}</button>
        </p>
      )}
    </div>
  );
}
