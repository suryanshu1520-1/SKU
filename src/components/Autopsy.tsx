import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, CircleAlert } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { AccuracyBar, ConceptInsightRenderer, OutcomeBar } from './shared';
import { Button, Notice, PageHeader, Panel, SectionHeading, Skeleton } from './ui';
import { SUPPORT_OPEN } from '../lib/support';
import './exam/exam.css';
import { ReviewBooklet } from './exam/scorecard/ReviewBooklet';
import type { SubmitResponse } from './exam/types';

export interface AutopsyProps {
  stats: {
    correct: number;
    incorrect: number;
    unattempted: number;
    totalTimeSeconds?: number;
    subjectStats?: Record<string, { correct: number; total: number }>;
    isRanked?: boolean;
    contextTag?: string;
    sessionId?: string;
    sessionKind?: 'drill' | 'practice';
  };
  percentile: number;
  onNavigateManifesto?: () => void;
  onReturnToDashboard?: () => void;
  onDeployNext?: () => void;
}

interface Insights {
  overallInsights?: string;
  subjectInsights?: Record<string, string>;
  /** False when the advice came from simple rules because the AI was unavailable. */
  writtenByAi?: boolean;
}

const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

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

export default function Autopsy({ stats, percentile, onNavigateManifesto, onReturnToDashboard, onDeployNext }: AutopsyProps) {
  const [insights, setInsights] = useState<Insights | null>(null);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [reviewResponse, setReviewResponse] = useState<SubmitResponse | null>(null);
  const [loadingReview, setLoadingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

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

  const loadReview = useCallback(() => {
    if (!stats.sessionId) {
      setReviewResponse(null);
      setReviewError(null);
      setLoadingReview(false);
      return () => {};
    }

    let live = true;
    setLoadingReview(true);
    setReviewError(null);

    const kind = stats.sessionKind ?? (stats.isRanked ? 'drill' : 'practice');
    const url = `/api/session-review?sessionId=${encodeURIComponent(stats.sessionId)}&kind=${encodeURIComponent(kind)}`;

    fetchWithAuth(url)
      .then(async (res) => {
        if (!res.ok) {
          const errBody = await res.json().catch(() => null);
          throw new Error(errBody?.message || 'Could not load the question review.');
        }
        return (await res.json()) as SubmitResponse;
      })
      .then((data) => {
        if (live) setReviewResponse(data);
      })
      .catch((err: any) => {
        if (live) {
          console.error('Error loading session review:', err);
          setReviewError(err?.message || 'Could not load the question review.');
        }
      })
      .finally(() => {
        if (live) setLoadingReview(false);
      });

    return () => {
      live = false;
    };
  }, [stats.sessionId, stats.sessionKind, stats.isRanked]);

  useEffect(() => {
    return loadReview();
  }, [loadReview]);

  const hasInitialTotals = stats.correct + stats.incorrect + stats.unattempted > 0;
  const derivedSubjectStats: Record<string, { correct: number; total: number }> | undefined =
    !hasInitialTotals && reviewResponse
      ? Object.fromEntries(
          Object.entries(reviewResponse.result.bySubject || {}).map(([name, row]) => [
            name,
            { correct: row.correct, total: row.total },
          ])
        )
      : stats.subjectStats;

  const correct = hasInitialTotals ? stats.correct : (reviewResponse?.result.correct ?? 0);
  const incorrect = hasInitialTotals ? stats.incorrect : (reviewResponse?.result.wrong ?? 0);
  const unattempted = hasInitialTotals ? stats.unattempted : (reviewResponse?.result.blank ?? 0);
  const total = correct + incorrect + unattempted;
  const seconds = hasInitialTotals
    ? (stats.totalTimeSeconds || 0)
    : (reviewResponse?.result.timeUsedSeconds || 0);
  const net = correct * 2 - incorrect * 0.66;
  const ranked = stats.sessionKind ? stats.sessionKind === 'drill' : stats.isRanked === true;
  const points = rankPoints(correct, incorrect, total);
  const subjects = Object.entries(derivedSubjectStats || {})
    .map(([name, data]) => ({ name, ...data, accuracy: percent(data.correct, data.total) }))
    .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total);

  const withNotes = loadingInsights || Object.keys(insights?.subjectInsights || {}).length > 0;
  const waitingForInitialSummary = !hasInitialTotals && loadingReview;

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader
        title={stats.contextTag || (ranked ? 'Timed drill results' : 'Practice results')}
        description={
          waitingForInitialSummary
            ? 'Loading your session summary and question booklet…'
            : `${total} questions${seconds > 0 ? ` in ${duration(seconds)}` : ''}. ${ranked ? 'This one counts towards the leaderboard.' : 'Practice does not affect your rank.'}`
        }
        actionsBelow
        actions={
          <>
            <Button onClick={onReturnToDashboard}>Done</Button>
            <Button variant="primary" iconRight={ArrowRight} onClick={onDeployNext}>Take another test</Button>
          </>
        }
      />

      {waitingForInitialSummary ? (
        <Panel className="p-5 md:p-8 space-y-4">
          <Skeleton className="h-12 w-48" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </Panel>
      ) : (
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
      )}

      {subjects.length > 0 && (
        <section className="mt-10">
          <SectionHeading title="By subject" description="Weakest first." />
          {/* A note beside each subject when there are notes, otherwise the bars share two columns. */}
          <ul className={withNotes ? 'divide-y divide-line border-y border-line' : 'grid gap-x-12 gap-y-6 md:grid-cols-2'}>
            {subjects.map((subject) => (
              <li key={subject.name} className={withNotes ? 'grid gap-x-8 gap-y-2 py-4 md:grid-cols-[17rem_minmax(0,1fr)]' : undefined}>
                <AccuracyBar label={subject.name} accuracy={subject.accuracy} correctCount={subject.correct} totalCount={subject.total} />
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

      {stats.sessionId && (
        <section className="mt-10" aria-label="Review paper">
          {loadingReview ? (
            <div className="space-y-4 border-t border-line pt-6" role="status">
              <span className="sr-only">Loading question review</span>
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-10 w-80 max-w-full" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : reviewError ? (
            <Notice tone="bad" icon={CircleAlert} role="alert">
              <span className="flex flex-wrap items-center justify-between gap-3">
                {reviewError}
                <Button size="sm" onClick={loadReview}>Try again</Button>
              </span>
            </Notice>
          ) : reviewResponse && reviewResponse.paper.length > 0 ? (
            <ReviewBooklet key={reviewResponse.result.attemptId} response={reviewResponse} variant="drill" />
          ) : null}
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
