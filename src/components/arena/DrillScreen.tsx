import React, { useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import { ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, CircleAlert, Flag, LayoutGrid, Loader2, LogIn, RotateCcw, WifiOff } from 'lucide-react';
import { Badge, Button, Dialog, IconButton, Notice, Skeleton } from '../ui';
import { ConceptInsightRenderer } from '../shared/ConceptInsightRenderer';
import { QuestionReportControl } from '../QuestionReportControl';
import { AnswerOption } from './AnswerOption';
import { QuestionNavigator } from './QuestionNavigator';
import type { useArenaSession, PacingMode } from './useArenaSession';
import { EXAMINER_OPERATORS } from '../../types';

function clockText(seconds: number) {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function DrillClock({
  pacingMode,
  locked,
  timedOut,
  paused,
  timeLeft,
  timeSpent,
  total,
  paperTimeLeft,
  paperTotalSeconds,
}: {
  pacingMode: PacingMode;
  locked: boolean;
  timedOut: boolean;
  paused: boolean;
  timeLeft: number;
  timeSpent: number;
  total: number;
  paperTimeLeft?: number | null;
  paperTotalSeconds?: number | null;
}) {
  if (paperTimeLeft !== null && paperTimeLeft !== undefined) {
    const paperTotal = paperTotalSeconds || Math.max(paperTimeLeft, 1);
    const urgent = !paused && paperTimeLeft <= 300;
    const low = !paused && paperTimeLeft <= paperTotal * 0.2;
    return (
      <span className="flex items-center gap-3">
        {paused && <span className="hidden sm:block"><Badge tone="warn">Paused</Badge></span>}
        <span className="hidden h-1 w-24 overflow-hidden rounded-full bg-raised sm:block">
          <span
            className={`block h-full origin-left rounded-full transition-transform duration-1000 ease-linear motion-reduce:transition-none ${urgent ? 'bg-bad' : low ? 'bg-warn' : 'bg-gold'}`}
            style={{ transform: `scaleX(${Math.max(0, Math.min(1, paperTimeLeft / paperTotal))})` }}
          />
        </span>
        <span className={`text-lg font-semibold leading-none tabular-nums ${paused ? 'text-warn' : urgent ? 'text-bad' : low ? 'text-warn' : 'text-ink'}`} role="timer" aria-label={paused ? `Paused at ${clockText(paperTimeLeft)}` : undefined}>
          {clockText(paperTimeLeft)}
        </span>
      </span>
    );
  }
  if (pacingMode === 'untimed' || locked) {
    return (
      <span className="text-sm text-ink-3">
        {timedOut ? 'Out of time' : <><span className="tabular-nums text-ink-2">{clockText(timeSpent)}</span> spent</>}
      </span>
    );
  }
  const urgent = !paused && timeLeft <= 5;
  const low = !paused && timeLeft <= total * 0.2;
  return (
    <span className="flex items-center gap-3">
      {paused && <span className="hidden sm:block"><Badge tone="warn">Paused</Badge></span>}
      <span className="hidden h-1 w-24 overflow-hidden rounded-full bg-raised sm:block">
        <span
          className={`block h-full origin-left rounded-full transition-transform duration-1000 ease-linear motion-reduce:transition-none ${urgent ? 'bg-bad' : low ? 'bg-warn' : 'bg-gold'}`}
          style={{ transform: `scaleX(${Math.max(0, Math.min(1, timeLeft / total))})` }}
        />
      </span>
      <span className={`text-lg font-semibold leading-none tabular-nums ${paused ? 'text-warn' : urgent ? 'text-bad' : low ? 'text-warn' : 'text-ink'}`} role="timer" aria-label={paused ? `Paused at ${clockText(timeLeft)}` : undefined}>
        {clockText(timeLeft)}
      </span>
      <span className="sr-only" aria-live="polite">{urgent && timeLeft === 5 ? '5 seconds left' : ''}</span>
    </span>
  );
}

function Shortcut({ keys, children }: { keys: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-ink-3">{children}</dt>
      <dd className="whitespace-nowrap text-ink-2">{keys}</dd>
    </div>
  );
}

export function DrillScreen({
  session,
  title,
  onRequestLogin,
}: {
  session: ReturnType<typeof useArenaSession>;
  title: string;
  onRequestLogin?: () => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);

  const question = session.currentQuestion!;
  const id = session.currentQuestionId!;
  const index = session.currentQuestionIndex;
  const total = session.questions.length;
  const isLast = index === total - 1;

  const options: Record<string, string> = (() => {
    try {
      return typeof question.options_matrix === 'string' ? JSON.parse(question.options_matrix) : question.options_matrix || {};
    } catch {
      return {};
    }
  })();

  const correct = session.revealedAnswers[id]?.trim();
  const chosen = session.pendingAnswersMap[id] ?? session.userAnswers[id];
  const timedOut = !!session.timeouts[id];
  const locked = !!session.lockedMap[id] || timedOut || session.quizSubmitted;
  const struck = session.eliminatedOptionsMap[id] || [];
  const marked = !!session.markedForReviewMap[id];

  const explanation = session.explanationCache[id] || question.ai_insights;
  const explanationError = session.explanationErrorMap[id];
  const loadingExplanation = !!session.loadingExplanationMap[id] && !explanation;
  const authRequiredForGrading = !!session.explanationAuthRequiredMap[id] && !correct;
  const saved = session.savedInsightIds.has(String(id));
  const saving = !!session.bookmarkToggling[String(id)];
  const operator = question.primary_operator ? EXAMINER_OPERATORS[question.primary_operator] : null;

  const done = session.questions.filter((q) => session.userAnswers[q.id] !== undefined || session.timeouts[q.id]).length;
  const left = total - done;
  const requestFinish = () => (left > 0 ? setConfirmFinish(true) : session.finishTest());

  // On a phone the explanation opens under the button bar, so slide it into view next to the answers.
  const explanationRef = useRef<HTMLElement>(null);
  const seen = useRef({ id, locked });
  useEffect(() => {
    const justLocked = locked && seen.current.id === id && !seen.current.locked;
    seen.current = { id, locked };
    if (!justLocked || !window.matchMedia('(width < 48rem)').matches) return;
    const below = (explanationRef.current?.getBoundingClientRect().top ?? 0) - window.innerHeight * 0.55;
    if (below > 0) window.scrollBy({ top: below, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }, [id, locked]);

  const navigator = (onPick?: () => void) => (
    <QuestionNavigator
      questions={session.questions}
      currentQuestionIndex={index}
      userAnswers={session.userAnswers}
      lockedMap={session.lockedMap}
      timeouts={session.timeouts}
      revealedAnswers={session.revealedAnswers}
      markedForReviewMap={session.markedForReviewMap}
      onSelectIndex={(next) => {
        session.setCurrentQuestionIndex(next);
        onPick?.();
      }}
    />
  );

  return (
    <div className="mx-auto w-full max-w-6xl pb-20 md:pb-0">
      <div className="sticky top-14 z-20 -mx-4 bg-canvas px-4 md:top-0 md:-mx-8 md:-mt-4 md:px-8 md:pt-4">
        <div className="flex h-14 items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-ink md:text-base">{title}</h1>
            <p className="text-ui text-ink-3 lg:hidden">Question {index + 1} of {total}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2 md:gap-4">
            <DrillClock
              pacingMode={session.pacingMode}
              locked={locked}
              timedOut={timedOut}
              paused={session.timerPaused}
              timeLeft={session.timeLeftMap[id] ?? session.defaultTimeForQuestion}
              timeSpent={session.timeSpentMap[id] || 0}
              total={session.defaultTimeForQuestion}
              paperTimeLeft={session.paperTimeLeft}
              paperTotalSeconds={session.paperTotalSeconds}
            />
            <IconButton label="All questions" icon={LayoutGrid} onClick={() => setShowAll(true)} className="lg:hidden" />
            <Button size="sm" variant="quiet" onClick={() => session.setShowAbandonModal(true)}>Leave</Button>
          </div>
        </div>
        <div className="h-0.5 overflow-hidden rounded-full bg-raised" role="progressbar" aria-label="Questions done" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <div className="h-full origin-left bg-gold transition-transform duration-200 ease-out-quint" style={{ transform: `scaleX(${done / total})` }} />
        </div>
      </div>

      {session.submitError ? (
        <Notice tone="bad" icon={CircleAlert} role="alert" className="mt-4">
          <p className="font-medium text-ink">Your test hasn&apos;t been sent yet</p>
          <p className="mt-0.5">
            {session.submitError.message}
            {session.answersKeptOnDevice ? ' Your answers are saved on this device.' : ' Stay on this page to keep your answers.'}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {session.submitError.kind === 'auth' && session.answersKeptOnDevice && onRequestLogin && (
              <Button size="sm" variant="primary" icon={LogIn} onClick={onRequestLogin}>Sign in</Button>
            )}
            <Button size="sm" variant={session.submitError.kind === 'auth' ? 'secondary' : 'primary'} icon={RotateCcw} onClick={session.finishTest}>Send again</Button>
            {session.canPreviewLocally && <Button size="sm" onClick={session.viewLocalPreview}>View local preview</Button>}
            <Button size="sm" variant="quiet" onClick={session.dismissSubmitError}>Back to the questions</Button>
          </div>
        </Notice>
      ) : session.pendingSubmitReady ? (
        <Notice tone="gold" role="status" className="mt-4">
          <p className="font-medium text-ink">Your answers are still here</p>
          <p className="mt-0.5">This test was finished but never sent. Send it now to get your marks.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" variant="primary" onClick={session.finishTest}>Send my answers</Button>
            <Button size="sm" variant="quiet" onClick={session.dismissSubmitError}>Back to the questions</Button>
          </div>
        </Notice>
      ) : session.isOffline ? (
        <Notice tone="warn" icon={WifiOff} role="status" className="mt-4">
          You are offline, so the clock has stopped. It starts again when you are back online.
        </Notice>
      ) : null}

      <div className="grid items-start gap-12 pt-6 md:pt-8 lg:grid-cols-[minmax(0,1fr)_15.5rem]">
        <div className="min-w-0 max-w-3xl">
          <article key={id} className="page-enter">
            <div className="flex flex-wrap items-center justify-between gap-2 text-ui text-ink-3">
              <div className="flex flex-wrap items-center gap-2">
                <p>
                  <span className="hidden font-medium text-ink-2 lg:inline">Question {index + 1} of {total}. </span>
                  {[question.subject_category, question.exam_origin_tag].filter(Boolean).join(', ')}
                </p>
                {question.source_kind === 'article_mcq' && (
                  <Badge tone="gold" data-testid="article-mcq-badge">From this brief</Badge>
                )}
              </div>
              <QuestionReportControl
                questionId={id}
                subjectCategory={question.subject_category}
                examOriginTag={question.exam_origin_tag}
              />
            </div>
            <div className="prose prose-invert mt-3 max-w-none font-serif text-xl leading-relaxed text-ink prose-p:my-3 prose-p:text-ink prose-li:text-ink">
              <Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]}>{question.question_text}</Markdown>
            </div>
            <div role="radiogroup" aria-label="Answers" className="mt-6 space-y-2.5">
              {Object.entries(options).map(([key, value]) => (
                <AnswerOption
                  key={key}
                  optionKey={key}
                  optionVal={value}
                  isSelected={chosen === key}
                  isQuestionLocked={locked}
                  isOptionCorrect={correct ? key === correct : undefined}
                  isStruck={struck.includes(key)}
                  onSelect={session.handleSelect}
                  onToggleStrike={session.handleToggleStrike}
                />
              ))}
            </div>
          </article>

          <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-line bg-well px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:static md:mt-6 md:border-0 md:bg-transparent md:p-0">
            <IconButton label="Previous question" icon={ArrowLeft} disabled={index === 0} onClick={session.handlePrevious} className="size-11 border md:size-10 border-line-strong" />
            <Button
              variant="secondary"
              icon={Flag}
              aria-pressed={marked}
              aria-label={marked ? 'Marked for review' : 'Mark for review'}
              onClick={() => session.toggleMarkForReview(id)}
              className={marked ? 'border-warn/50 text-warn' : ''}
            >
              <span className="hidden sm:inline">{marked ? 'Marked for review' : 'Mark for review'}</span>
            </Button>
            <span className="flex-1" />
            {!locked && !isLast && <Button variant="quiet" onClick={session.handleSkip}>Skip</Button>}
            {!locked ? (
              <Button variant="primary" disabled={!chosen} onClick={session.handleLock}>Check answer</Button>
            ) : isLast ? (
              <Button variant="primary" onClick={requestFinish}>See results</Button>
            ) : (
              <Button variant="primary" iconRight={ArrowRight} onClick={session.handleNext}>Next question</Button>
            )}
          </div>

          {locked && (
            <section ref={explanationRef} aria-label="Explanation" className="page-enter mt-8 border-t border-line pt-6">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-ink">
                  {timedOut && !session.userAnswers[id] ? 'Time ran out' : !correct ? 'Explanation' : chosen === correct ? 'Right' : 'Not this time'}
                  {correct && chosen !== correct && <span className="font-normal text-ink-2">. The answer is {correct}.</span>}
                </h2>
                <Button size="sm" variant="quiet" icon={saved ? BookmarkCheck : Bookmark} loading={saving} disabled={loadingExplanation} aria-pressed={saved} onClick={session.toggleBookmark}>
                  {saved ? 'Saved' : 'Save'}
                </Button>
              </div>
              {operator && (
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <Badge tone="info">Trap: {operator.shortLabel}</Badge>
                  {question.statutory_anchor && <Badge>{question.statutory_anchor}</Badge>}
                </div>
              )}
              {authRequiredForGrading ? (
                <div className="space-y-4">
                  <Notice role="status">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p>Sign in to see the answer and its explanation as you go.</p>
                      {onRequestLogin && <Button size="sm" variant="primary" onClick={onRequestLogin}>Sign in</Button>}
                    </div>
                  </Notice>
                  {question.conceptual_explanation && <ConceptInsightRenderer content={undefined} fallbackText={question.conceptual_explanation} showBadges />}
                </div>
              ) : explanationError && !explanation ? (
                <div className="space-y-4">
                  {question.conceptual_explanation && <ConceptInsightRenderer content={undefined} fallbackText={question.conceptual_explanation} showBadges />}
                  <Notice tone="bad" icon={CircleAlert} role="alert">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-medium text-ink">Couldn&apos;t load the explanation</p>
                        <p className="mt-0.5 text-ui text-ink-3">{explanationError}</p>
                      </div>
                      <Button size="sm" icon={RotateCcw} onClick={() => session.retryExplanation(id)}>Retry</Button>
                    </div>
                  </Notice>
                </div>
              ) : loadingExplanation && !question.conceptual_explanation ? (
                <div className="space-y-2.5" role="status">
                  <span className="sr-only">Loading the explanation</span>
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-11/12" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
              ) : (
                <ConceptInsightRenderer content={explanation} fallbackText={question.conceptual_explanation} showBadges />
              )}
            </section>
          )}
        </div>

        <aside className="sticky top-24 hidden space-y-6 lg:block">
          <section>
            <h2 className="mb-3 text-sm font-semibold text-ink">All questions</h2>
            {navigator()}
            <Button size="sm" className="mt-4 w-full" onClick={requestFinish}>Finish now</Button>
          </section>
          <dl className="space-y-1.5 border-t border-line pt-5 text-ui">
            <Shortcut keys="A to D">Choose</Shortcut>
            <Shortcut keys="Shift + A to D">Rule out</Shortcut>
            <Shortcut keys="Enter">Check, then next</Shortcut>
            <Shortcut keys="← →">Move around</Shortcut>
            <Shortcut keys="M">Save the note</Shortcut>
          </dl>
        </aside>
      </div>

      <Dialog isOpen={showAll} onClose={() => setShowAll(false)} title="All questions" footer={<Button onClick={() => { setShowAll(false); requestFinish(); }}>Finish now</Button>}>
        {navigator(() => setShowAll(false))}
      </Dialog>

      <Dialog
        isOpen={confirmFinish}
        onClose={() => setConfirmFinish(false)}
        title="Finish now?"
        description={`${left} ${left === 1 ? 'question is' : 'questions are'} still unanswered and will count as blank.`}
        footer={
          <>
            <Button onClick={() => setConfirmFinish(false)}>Keep going</Button>
            <Button variant="primary" onClick={() => { setConfirmFinish(false); session.finishTest(); }}>Finish and see results</Button>
          </>
        }
      />

      <Dialog
        isOpen={session.showAbandonModal}
        onClose={() => session.setShowAbandonModal(false)}
        title="Leave this test?"
        description={session.isRanked ? 'Your answers will be lost and this test will not count towards the leaderboard.' : 'Your answers in this set will be lost.'}
        footer={
          <>
            <Button onClick={() => session.setShowAbandonModal(false)}>Keep going</Button>
            <Button variant="danger" onClick={session.handleConfirmAbandon}>Leave the test</Button>
          </>
        }
      />

      {session.toastMsg && (
        <div role="status" className="page-enter fixed bottom-24 left-1/2 z-[500] w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-md border border-line-strong bg-raised px-4 py-2.5 text-sm text-ink shadow-pop md:bottom-8">
          {session.toastMsg}
        </div>
      )}
    </div>
  );
}

export function DrillLoading({ marking }: { marking: boolean }) {
  return (
    <div className="grid min-h-[50vh] place-items-center" role="status">
      <p className="flex items-center gap-2.5 text-sm text-ink-2">
        <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
        {marking ? 'Marking your test' : 'Picking your questions'}
      </p>
    </div>
  );
}
