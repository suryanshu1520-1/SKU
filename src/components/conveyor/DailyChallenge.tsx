import { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, RotateCcw, X } from 'lucide-react';
import { fetchWithAuth } from '../../lib/api';
import {
  dailyChallengeUrl,
  getDailyCompletion,
  parseQuestionStem,
  saveDailyCompletion,
  type DailyChallengeBrief,
  type DailyChallengeQuestion,
  type DailyCheckResponse,
  type DailyCompletionRecord,
  type DailyEditionResponse,
} from '../../lib/dailyChallenge';
import {
  getStoredVulnerabilityIndex,
  hasPersonalMinistrySwapRisk,
  recordDailyChallengeVulnerability,
} from '../../lib/vulnerabilityIndex';
import { AnswerOption } from '../arena/AnswerOption';
import { Badge, Button, IconButton, Notice, Panel, Skeleton, useOverlay } from '../ui';

const DEFAULT_SECONDS = 60;
const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const;

const marks = (value: number) => `${value < 0 ? '−' : value > 0 ? '+' : ''}${Math.abs(value).toFixed(2)}`;

interface RecordedAttempt {
  question: DailyChallengeQuestion;
  selectedOption: string | null;
  struck: string[];
  timedOut: boolean;
  timeSpentSeconds: number;
  evaluation: DailyCheckResponse;
  hasStatements: boolean;
}

interface DailyChallengeProps {
  onExit: () => void;
  userId?: string;
  onSignIn?: () => void;
  /** Opens the live arena once the drill is done. */
  onStartArena?: () => void;
  /** The brief this was opened from. Its own question comes first, and the day's set stays unfinished. */
  brief?: DailyChallengeBrief | null;
}

export default function DailyChallenge({ onExit, userId, onSignIn, onStartArena, brief }: DailyChallengeProps) {
  const ref = useOverlay(true, onExit);
  const userScope = userId || 'guest';

  const [edition, setEdition] = useState<DailyEditionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [struck, setStruck] = useState<string[]>([]);
  const [locked, setLocked] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<DailyCheckResponse | null>(null);
  const [pendingTimedOut, setPendingTimedOut] = useState(false);
  const [left, setLeft] = useState(DEFAULT_SECONDS);

  const [attempts, setAttempts] = useState<RecordedAttempt[]>([]);
  const [right, setRight] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [unattempted, setUnattempted] = useState(0);

  const [finished, setFinished] = useState(false);
  const [completedRecord, setCompletedRecord] = useState<DailyCompletionRecord | null>(null);
  const [savingScore, setSavingScore] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [agencyRisk, setAgencyRisk] = useState(() => hasPersonalMinistrySwapRisk(getStoredVulnerabilityIndex()));

  const answerRef = useRef<HTMLDivElement>(null);
  const checkInFlightRef = useRef(false);

  const loadEdition = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await fetch(dailyChallengeUrl(brief), {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal,
        });
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(errBody?.error || `Could not load today's challenge (${res.status}).`);
        }
        const data = (await res.json()) as DailyEditionResponse;
        if (!data || !Array.isArray(data.questions) || data.questions.length === 0) {
          throw new Error("Today's daily challenge is empty right now. Try again in a while.");
        }
        if (signal?.aborted) return;

        setEdition(data);
        setLeft(data.secondsPerQuestion || DEFAULT_SECONDS);

        const existing = brief ? null : getDailyCompletion(userScope, data.editionDate);
        if (existing) {
          setCompletedRecord(existing);
          setFinished(true);
        } else {
          setCompletedRecord(null);
          setFinished(false);
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        setLoadError(err?.message || "Could not reach Tark's servers to load today's daily challenge.");
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [userScope, brief],
  );

  useEffect(() => {
    const controller = new AbortController();
    loadEdition(controller.signal);
    return () => controller.abort();
  }, [loadEdition]);

  const questions = edition?.questions ?? [];
  const item = questions[index];
  const secondsPerQuestion = edition?.secondsPerQuestion || DEFAULT_SECONDS;
  const net = Number((right * 2 - wrong * 0.66).toFixed(2));
  const parsedStem = item ? parseQuestionStem(item.questionText) : null;

  const lock = useCallback(
    async (timedOut = false) => {
      if (!item || locked || checkInFlightRef.current) return;
      checkInFlightRef.current = true;
      setChecking(true);
      setCheckError(null);
      setPendingTimedOut(timedOut);

      const chosen = selected;
      const spent = Math.min(secondsPerQuestion, Math.max(0, secondsPerQuestion - left));

      try {
        const res = await fetch('/api/daily-challenge/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            questionId: item.id,
            selectedOption: chosen,
            timedOut,
          }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(body?.error || `Answer verification failed (${res.status}).`);
        }

        const checked = body as DailyCheckResponse;
        setEvaluation(checked);
        setLocked(true);

        if (checked.verdict === 'correct') setRight((n) => n + 1);
        else if (checked.verdict === 'wrong') setWrong((n) => n + 1);
        else setUnattempted((n) => n + 1);

        const stemInfo = parseQuestionStem(item.questionText);
        setAttempts((prev) => [
          ...prev,
          {
            question: item,
            selectedOption: chosen,
            struck: [...struck],
            timedOut,
            timeSpentSeconds: spent,
            evaluation: checked,
            hasStatements: stemInfo.statements.length > 0,
          },
        ]);
      } catch (err: any) {
        setCheckError(err?.message || 'Could not verify your answer right now. Please try again.');
      } finally {
        checkInFlightRef.current = false;
        setChecking(false);
      }
    },
    [item, locked, selected, secondsPerQuestion, left, struck],
  );

  const persistSignedInSession = useCallback(
    async (finalAttempts: RecordedAttempt[], baseRecord: DailyCompletionRecord) => {
      if (!userId || !edition) return;
      setSavingScore(true);
      setSaveError(null);

      const answers: Record<string, string> = {};
      const timeouts: Record<string, boolean> = {};
      const timeSpentMap: Record<string, number> = {};
      const eliminatedOptions: Record<string, string[]> = {};
      const fiftyFiftyCalls: Record<string, boolean> = {};
      const subjectStats: Record<string, { correct: number; total: number }> = {};

      for (const entry of finalAttempts) {
        const qId = entry.question.id;
        if (entry.selectedOption) answers[qId] = entry.selectedOption;
        if (entry.timedOut) timeouts[qId] = true;
        timeSpentMap[qId] = entry.timeSpentSeconds;
        if (entry.struck.length > 0) {
          eliminatedOptions[qId] = entry.struck;
          if (entry.struck.length === 2) fiftyFiftyCalls[qId] = true;
        }
        const subject = entry.question.syllabus.subject || 'Current Affairs';
        if (!subjectStats[subject]) subjectStats[subject] = { correct: 0, total: 0 };
        subjectStats[subject].total += 1;
        if (entry.evaluation.verdict === 'correct') {
          subjectStats[subject].correct += 1;
        }
      }

      try {
        const res = await fetchWithAuth('/api/submit-quiz', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId,
            answers,
            timeouts,
            timeSpentMap,
            questions: finalAttempts.map((entry) => ({
              id: entry.question.id,
              subject_category: entry.question.syllabus.subject,
            })),
            subjectStats,
            totalTimeSeconds: baseRecord.totalTimeSeconds,
            isRanked: false,
            eliminatedOptions,
            fiftyFiftyCalls,
          }),
        });

        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(body?.message || body?.error || `Could not save score (${res.status}).`);
        }

        const serverCorrect = typeof body?.stats?.correct === 'number' ? body.stats.correct : baseRecord.right;
        const serverIncorrect = typeof body?.stats?.incorrect === 'number' ? body.stats.incorrect : baseRecord.wrong;
        const serverUnattempted = typeof body?.stats?.unattempted === 'number' ? body.stats.unattempted : baseRecord.unattempted;
        const serverNet = Number((serverCorrect * 2 - serverIncorrect * 0.66).toFixed(2));

        const updatedRecord: DailyCompletionRecord = {
          ...baseRecord,
          right: serverCorrect,
          wrong: serverIncorrect,
          unattempted: serverUnattempted,
          netMarks: serverNet,
          savedToServer: true,
          sessionId: body?.sessionId ?? null,
          percentile: typeof body?.percentile === 'number' ? body.percentile : null,
        };
        if (!brief) saveDailyCompletion(userScope, updatedRecord);
        setCompletedRecord(updatedRecord);
      } catch (err: any) {
        setSaveError(err?.message || 'Could not save your score to your account.');
      } finally {
        setSavingScore(false);
      }
    },
    [userId, edition, userScope, brief],
  );

  const finishDrill = useCallback(async () => {
    if (!edition) return;

    const finalRight = attempts.filter((a) => a.evaluation.verdict === 'correct').length;
    const finalWrong = attempts.filter((a) => a.evaluation.verdict === 'wrong').length;
    const finalUnattempted = attempts.filter((a) => a.evaluation.verdict === 'unattempted').length;
    const finalNet = Number((finalRight * 2 - finalWrong * 0.66).toFixed(2));
    const totalTimeSeconds = attempts.reduce((sum, a) => sum + a.timeSpentSeconds, 0);

    const record: DailyCompletionRecord = {
      editionDate: edition.editionDate,
      editionLabel: edition.editionLabel,
      completedAt: new Date().toISOString(),
      totalQuestions: questions.length,
      right: finalRight,
      wrong: finalWrong,
      unattempted: finalUnattempted,
      netMarks: finalNet,
      maxMarks: questions.length * 2,
      totalTimeSeconds,
      savedToServer: false,
      sessionId: null,
      percentile: null,
    };

    // Update local vulnerability metrics with post-submission question evidence
    recordDailyChallengeVulnerability({
      attemptId: `daily_${edition.editionDate}_${userScope}${brief ? `_${attempts[0]?.question.id}` : ''}`,
      items: attempts.map((a) => ({
        qid: a.question.id,
        verdict: a.evaluation.verdict === 'unattempted' ? 'blank' : a.evaluation.verdict,
        struck: a.struck,
        stem: a.question.questionText,
        options: OPTION_KEYS.map((k) => a.question.options[k]),
        primaryOperator: a.evaluation.primaryOperator,
        hasStatements: a.hasStatements,
      })),
    });
    setAgencyRisk(hasPersonalMinistrySwapRisk(getStoredVulnerabilityIndex()));

    if (!brief) saveDailyCompletion(userScope, record);
    setCompletedRecord(record);
    setFinished(true);

    if (userId) {
      await persistSignedInSession(attempts, record);
    }
  }, [edition, attempts, questions.length, userScope, userId, persistSignedInSession, brief]);

  const next = () => {
    if (index + 1 >= questions.length) {
      void finishDrill();
    } else {
      setIndex(index + 1);
      setSelected(null);
      setStruck([]);
      setLocked(false);
      setChecking(false);
      setCheckError(null);
      setEvaluation(null);
      setPendingTimedOut(false);
      setLeft(secondsPerQuestion);
    }
    ref.current?.scrollTo({ top: 0 });
  };

  const restartToday = () => {
    setIndex(0);
    setSelected(null);
    setStruck([]);
    setLocked(false);
    setChecking(false);
    setCheckError(null);
    setEvaluation(null);
    setPendingTimedOut(false);
    setLeft(secondsPerQuestion);
    setAttempts([]);
    setRight(0);
    setWrong(0);
    setUnattempted(0);
    setSaveError(null);
    setFinished(false);
    ref.current?.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (loading || loadError || !item || locked || checking || finished) return;
    if (left === 0) {
      void lock(true);
      return;
    }
    const timer = window.setTimeout(() => setLeft((prev) => Math.max(0, prev - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [left, loading, loadError, item, locked, checking, finished, lock]);

  // The reasoning can open below the fold, so bring it up.
  useEffect(() => {
    if (locked) {
      answerRef.current?.scrollIntoView({
        block: 'end',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    }
  }, [locked]);

  const action = locked ? (
    <Button variant="primary" size="lg" className="w-full sm:w-auto" onClick={next}>
      {index + 1 < questions.length ? 'Next question' : 'See your score'}
    </Button>
  ) : (
    <Button
      variant="primary"
      size="lg"
      className="w-full sm:w-auto"
      disabled={checking || (selected === null && !checkError)}
      onClick={() => void lock(pendingTimedOut)}
    >
      {checking ? 'Checking answer…' : checkError ? 'Retry check' : 'Check answer'}
    </Button>
  );

  const summary = completedRecord ?? {
    editionDate: edition?.editionDate ?? '',
    editionLabel: edition?.editionLabel ?? '',
    completedAt: '',
    totalQuestions: questions.length,
    right,
    wrong,
    unattempted,
    netMarks: net,
    maxMarks: questions.length * 2,
    totalTimeSeconds: 0,
    savedToServer: false,
  };

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label="8-minute challenge"
      tabIndex={-1}
      className="fixed inset-0 z-[400] overflow-y-auto bg-canvas font-sans text-ink outline-none"
    >
      <header className="sticky top-0 z-10 border-b border-line bg-canvas">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-4 px-4 md:px-8">
          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
            <span className={!loading && !loadError && !finished ? 'max-sm:sr-only' : ''}>
              8-minute challenge{edition?.editionLabel ? ` · ${edition.editionLabel}` : ''}
            </span>
            {!loading && !loadError && !finished && questions.length > 0 && (
              <span className="tabular-nums text-ink sm:ml-2 sm:font-normal sm:text-ink-3">
                {index + 1} of {questions.length}
              </span>
            )}
          </p>
          {!loading && !loadError && !finished && item && (
            <>
              <span className="text-sm tabular-nums text-ink-2">{marks(net)} marks</span>
              <span
                role="timer"
                aria-label={`${left} seconds left`}
                className={`inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums ${
                  left <= 15 && !locked ? 'text-bad' : 'text-ink'
                }`}
              >
                <Clock className="size-4" aria-hidden="true" /> {Math.floor(left / 60)}:
                {String(left % 60).padStart(2, '0')}
              </span>
            </>
          )}
          <IconButton label="Leave the challenge" icon={X} onClick={onExit} className="-mr-2" />
        </div>
      </header>

      {loading ? (
        <div
          aria-busy="true"
          aria-label="Loading today's 8-minute challenge"
          className="mx-auto grid w-full max-w-5xl gap-6 px-4 pb-12 pt-8 md:px-8 md:pt-10 lg:grid-cols-[2fr_3fr] lg:gap-10"
        >
          <div className="space-y-3">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-4 w-32" />
          </div>
          <Panel className="space-y-4 p-5 md:p-7">
            <Skeleton className="h-6 w-11/12" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </Panel>
        </div>
      ) : loadError ? (
        <div className="page-enter mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-md flex-col justify-center px-5 pb-10 text-center">
          <h2 className="font-serif text-2xl font-medium tracking-tight text-ink">
            Could not load today’s challenge
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-2">{loadError}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button variant="primary" size="lg" icon={RotateCcw} onClick={() => void loadEdition()}>
              Retry
            </Button>
            <Button variant="secondary" size="lg" onClick={onExit}>
              Back to Tark
            </Button>
          </div>
        </div>
      ) : finished ? (
        <div className="page-enter mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-md flex-col justify-center px-5 pb-10 text-center">
          <p className="text-ui text-ink-3">
            {summary.editionLabel ? `Daily edition · ${summary.editionLabel}` : 'Daily edition'}
          </p>
          <h2 className="mt-1 font-serif text-3xl font-medium tracking-tight">{brief ? 'Drill done' : 'Done for today'}</h2>
          <p className="mt-6 font-serif text-6xl font-medium tabular-nums text-gold">{marks(summary.netMarks)}</p>
          <p className="mt-2 text-sm tabular-nums text-ink-2">
            out of {summary.maxMarks} marks. {summary.right} right, {summary.wrong} wrong
            {summary.unattempted > 0 ? `, ${summary.unattempted} unattempted` : ''}.
          </p>

          {userId ? (
            <div className="mt-5 text-sm text-ink-2">
              {savingScore ? (
                <p role="status">Saving your score…</p>
              ) : summary.savedToServer ? (
                <Notice tone="good" className="text-left">
                  Your score is saved to your account.
                </Notice>
              ) : saveError ? (
                <Notice tone="warn" className="text-left">
                  <p>{saveError}</p>
                  {attempts.length > 0 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="mt-2"
                      onClick={() => void persistSignedInSession(attempts, summary)}
                    >
                      Retry saving score
                    </Button>
                  )}
                </Notice>
              ) : null}
            </div>
          ) : (
            <Notice tone="neutral" className="mt-5 text-left">
              <p>You did this as a guest. Sign in to keep your scores and see which traps catch you.</p>
              {onSignIn && (
                <Button variant="secondary" size="sm" className="mt-3" onClick={onSignIn}>
                  Sign in
                </Button>
              )}
            </Notice>
          )}

          <div className="mt-8 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            {onStartArena && (
              <Button variant="primary" size="lg" onClick={onStartArena}>
                Start a drill in the arena
              </Button>
            )}
            <Button variant={onStartArena ? 'secondary' : 'primary'} size="lg" onClick={onExit}>
              Back to Tark
            </Button>
          </div>
          <div className="mt-2.5">
            <Button variant="quiet" size="lg" onClick={restartToday}>
              {brief ? 'Do this set again' : 'Practise today’s set again'}
            </Button>
          </div>
        </div>
      ) : item && parsedStem ? (
        <div
          key={item.id}
          className="page-enter mx-auto grid w-full max-w-5xl gap-6 px-4 pb-28 pt-6 sm:pb-12 md:px-8 md:pt-10 lg:grid-cols-[2fr_3fr] lg:gap-10"
        >
          <section className="self-start lg:sticky lg:top-24">
            {brief && index === 0 && (
              edition?.brief?.matched
                ? <Badge tone="gold" className="mb-3">From the brief you were reading</Badge>
                : <Notice tone="neutral" className="mb-4">This brief has no question of its own yet, so here is today’s set.</Notice>
            )}
            <p className="text-ui text-ink-3">
              {item.sourceType === 'current_affairs'
                ? `Current affairs · ${item.sourceLabel}`
                : `Past question · ${item.sourceLabel}`}
            </p>
            <h2 className="mt-1 font-serif text-2xl font-medium leading-snug tracking-tight text-ink">
              {item.headline}
            </h2>
            {item.briefContext && <p className="mt-3 text-base leading-relaxed text-ink-2">{item.briefContext}</p>}
            {item.sourceType === 'current_affairs' && (
              <p className="mt-3 text-ui text-ink-3">
                {[item.syllabus.paper, item.syllabus.subject].filter(Boolean).join(' · ')}
              </p>
            )}
            {agencyRisk && item.agency && (
              <Notice tone="warn" className="mt-4">
                You have lost marks on swapped ministries before. Verify the agency here: {item.agency}.
              </Notice>
            )}
          </section>

          <Panel className="p-5 md:p-7">
            <div className="font-serif text-lg leading-relaxed text-ink">
              <p id="challenge-question">{parsedStem.lead}</p>
              {parsedStem.statements.length > 0 && (
                <ol className="my-3 list-decimal space-y-2 pl-6 marker:text-ink-3">
                  {parsedStem.statements.map((statement, idx) => (
                    <li key={`${idx}-${statement.slice(0, 24)}`}>{statement}</li>
                  ))}
                </ol>
              )}
              {parsedStem.tail && <p>{parsedStem.tail}</p>}
            </div>

            <div role="radiogroup" aria-labelledby="challenge-question" className="mt-5 grid gap-2">
              {OPTION_KEYS.map((letter) => (
                <AnswerOption
                  key={letter}
                  optionKey={letter}
                  optionVal={item.options[letter]}
                  isSelected={selected === letter}
                  isQuestionLocked={locked || checking}
                  isOptionCorrect={locked && evaluation ? letter === evaluation.correctOption : undefined}
                  isStruck={struck.includes(letter)}
                  onSelect={setSelected}
                  onToggleStrike={(key) =>
                    setStruck((previous) =>
                      previous.includes(key) ? previous.filter((entry) => entry !== key) : [...previous, key],
                    )
                  }
                />
              ))}
            </div>

            {checkError && !locked && (
              <Notice tone="bad" role="alert" className="mt-4">
                {checkError}
              </Notice>
            )}

            <div ref={answerRef} role="status" className="scroll-mb-24">
              {locked && evaluation && (
                <div className="page-enter mt-6 border-t border-line pt-5">
                  <p
                    className={`text-base font-semibold ${
                      evaluation.verdict === 'correct'
                        ? 'text-good'
                        : evaluation.verdict === 'unattempted'
                          ? 'text-ink-2'
                          : 'text-bad'
                    }`}
                  >
                    {evaluation.verdict === 'correct'
                      ? 'Right, +2.00 marks.'
                      : evaluation.verdict === 'unattempted'
                        ? `Time ran out, 0.00 marks. The answer is ${evaluation.correctOption}.`
                        : `Not this one, −0.66. The answer is ${evaluation.correctOption}.`}
                  </p>
                  <p className="mt-2 max-w-[62ch] text-base leading-relaxed text-ink-2">
                    {evaluation.explanation}
                  </p>
                </div>
              )}
            </div>

            {/* On a phone the button stays under the thumb. */}
            <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-canvas px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:static sm:mt-6 sm:border-0 sm:bg-transparent sm:p-0">
              {action}
            </div>
          </Panel>
        </div>
      ) : null}
    </div>
  );
}
