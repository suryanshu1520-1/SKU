import { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, RotateCcw, X } from 'lucide-react';
import { fetchWithAuth } from '../../lib/api';
import { getStoredVulnerabilityIndex, hasPersonalMinistrySwapRisk } from '../../lib/vulnerabilityIndex';
import { AnswerOption } from '../arena/AnswerOption';
import { Button, IconButton, Notice, Panel, Skeleton, useOverlay } from '../ui';

export interface DailyChallengeBriefContext {
  articleId?: string;
  url?: string;
  headline: string;
  source?: string;
  ministry?: string;
  agency?: string;
  law?: string;
  story?: string;
  bullets?: string[];
  editionDate?: string;
  historicalTwin?: {
    year: number;
    text: string;
  };
}

interface LiveChallengeQuestion {
  id: string;
  exam_origin_tag: string;
  subject_category: string;
  question_text: string;
  options_matrix: Record<string, string>;
  headline?: string | null;
  affair_url?: string | null;
  edition_date?: string | null;
  matches_brief?: boolean;
}

interface QuestionsMeta {
  requestedBrief: boolean;
  matchedBrief: boolean;
  matchedQuestionId: string | null;
  editionDate: string | null;
  fallbackToDailyEdition: boolean;
}

interface AnswerCheckResult {
  questionId: string;
  correctOption: string;
  isCorrect: boolean | null;
  marksDelta: number;
  explanation: string;
}

interface PersistedStats {
  correct: number;
  incorrect: number;
  unattempted: number;
  marks: number;
}

interface DailyChallengeProps {
  brief?: DailyChallengeBriefContext | null;
  signedIn?: boolean;
  userId?: string | null;
  onRequestLogin?: () => void;
  onExit: () => void;
}

const QUESTION_COUNT = 8;
const SECONDS = 60;
const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const;

const marks = (value: number) => `${value < 0 ? '−' : value > 0 ? '+' : ''}${Math.abs(value).toFixed(2)}`;

function formatEditionDate(dateStr?: string | null): string {
  if (!dateStr) return 'Today’s live edition';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (!Number.isFinite(parsed.getTime())) return `Edition ${dateStr}`;
  return parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function DailyChallenge({
  brief = null,
  signedIn = false,
  userId = null,
  onRequestLogin,
  onExit,
}: DailyChallengeProps) {
  const ref = useOverlay(true, onExit);
  const [questions, setQuestions] = useState<LiveChallengeQuestion[]>([]);
  const [meta, setMeta] = useState<QuestionsMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [struck, setStruck] = useState<string[]>([]);
  const [locked, setLocked] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<AnswerCheckResult | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [left, setLeft] = useState(SECONDS);

  const [right, setRight] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [unattempted, setUnattempted] = useState(0);
  const [finished, setFinished] = useState(false);

  const [answersMap, setAnswersMap] = useState<Record<string, string>>({});
  const [timeoutsMap, setTimeoutsMap] = useState<Record<string, boolean>>({});
  const [timeSpentMap, setTimeSpentMap] = useState<Record<string, number>>({});
  const [eliminatedMap, setEliminatedMap] = useState<Record<string, string[]>>({});

  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [persistedStats, setPersistedStats] = useState<PersistedStats | null>(null);

  const [agencyRisk] = useState(() => hasPersonalMinistrySwapRisk(getStoredVulnerabilityIndex()));

  const answerRef = useRef<HTMLDivElement>(null);
  const lockGuardRef = useRef(false);
  const submittedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function loadQuestions() {
      setLoading(true);
      setLoadError(null);
      setQuestions([]);
      setMeta(null);
      setIndex(0);
      setSelected(null);
      setStruck([]);
      setLocked(false);
      setChecking(false);
      setCheckResult(null);
      setCheckError(null);
      setLeft(SECONDS);
      setRight(0);
      setWrong(0);
      setUnattempted(0);
      setFinished(false);
      setAnswersMap({});
      setTimeoutsMap({});
      setTimeSpentMap({});
      setEliminatedMap({});
      setSaveState('idle');
      setSaveError(null);
      setPersistedStats(null);
      lockGuardRef.current = false;
      submittedRef.current = false;

      const params = new URLSearchParams({
        pillar: 'CURRENT_AFFAIRS',
        count: String(QUESTION_COUNT),
      });
      if (brief?.articleId) params.set('articleId', brief.articleId);
      if (brief?.url) params.set('articleUrl', brief.url);
      if (brief?.headline) params.set('headline', brief.headline);

      try {
        const res = await fetchWithAuth(`/api/questions?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(errBody.error || `Could not load live questions (${res.status}).`);
        }
        const payload = await res.json();
        if (cancelled) return;

        const fetched: LiveChallengeQuestion[] = Array.isArray(payload.questions)
          ? payload.questions.filter(
              (q: any) => q && typeof q.id === 'string' && typeof q.question_text === 'string' && q.options_matrix
            )
          : [];

        if (fetched.length === 0) {
          setLoadError('Today’s live current affairs questions are not published yet.');
          setQuestions([]);
          setMeta(payload.meta || null);
        } else {
          setQuestions(fetched);
          setMeta(payload.meta || null);
        }
      } catch (err: any) {
        if (cancelled || err?.name === 'AbortError') return;
        setLoadError(err?.message || 'Unable to load today’s live current affairs trap drill.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadQuestions();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [brief?.articleId, brief?.url, brief?.headline, reloadToken]);

  const currentQuestion = questions[index];
  const isBriefMatchedItem = Boolean(brief && currentQuestion?.matches_brief);
  const net = persistedStats
    ? persistedStats.marks
    : Number((right * 2 - wrong * 0.66).toFixed(2));
  const finalRight = persistedStats ? persistedStats.correct : right;
  const finalWrong = persistedStats ? persistedStats.incorrect : wrong;
  const finalUnattempted = persistedStats ? persistedStats.unattempted : unattempted;

  const lock = useCallback(
    async (timedOut = false) => {
      if (lockGuardRef.current || locked || checking || !currentQuestion) return;
      lockGuardRef.current = true;

      const choice = selected;
      const elapsed = Math.min(SECONDS, Math.max(0, SECONDS - left));
      const qId = currentQuestion.id;

      setChecking(true);
      setCheckError(null);

      if (choice) {
        setAnswersMap((prev) => ({ ...prev, [qId]: choice }));
      }
      if (timedOut && !choice) {
        setTimeoutsMap((prev) => ({ ...prev, [qId]: true }));
      }
      setTimeSpentMap((prev) => ({ ...prev, [qId]: elapsed }));
      if (struck.length > 0) {
        setEliminatedMap((prev) => ({ ...prev, [qId]: [...struck] }));
      }

      try {
        const res = await fetchWithAuth('/api/questions/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            questionId: qId,
            selectedOption: choice,
          }),
        });

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(errBody.error || 'Could not evaluate this answer right now.');
        }

        const evaluated: AnswerCheckResult = await res.json();
        setCheckResult(evaluated);
        setLocked(true);

        if (evaluated.isCorrect === true) {
          setRight((n) => n + 1);
        } else if (evaluated.isCorrect === false) {
          setWrong((n) => n + 1);
        } else {
          setUnattempted((n) => n + 1);
        }
      } catch (err: any) {
        setCheckError(err?.message || 'We could not evaluate this answer right now. You can continue to the next question.');
        setLocked(true);
        if (!choice) {
          setUnattempted((n) => n + 1);
        }
      } finally {
        setChecking(false);
      }
    },
    [checking, currentQuestion, left, locked, selected, struck]
  );

  const persistSession = useCallback(async () => {
    if (!signedIn || !userId || questions.length === 0) return;
    setSaveState('saving');
    setSaveError(null);

    const subjectStats: Record<string, { correct: number; total: number }> = {};
    let totalTimeSeconds = 0;
    const fiftyFiftyCalls: Record<string, boolean> = {};

    for (const q of questions) {
      const subject = q.subject_category || 'Current Affairs';
      if (!subjectStats[subject]) {
        subjectStats[subject] = { correct: 0, total: 0 };
      }
      subjectStats[subject].total += 1;
      totalTimeSeconds += timeSpentMap[q.id] || 0;
      if ((eliminatedMap[q.id]?.length || 0) === 2) {
        fiftyFiftyCalls[q.id] = true;
      }
    }

    try {
      const res = await fetchWithAuth('/api/submit-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          answers: answersMap,
          timeouts: timeoutsMap,
          timeSpentMap,
          questions: questions.map((q) => ({
            id: q.id,
            subject_category: q.subject_category,
          })),
          subjectStats,
          totalTimeSeconds,
          isRanked: false,
          eliminatedOptions: eliminatedMap,
          fiftyFiftyCalls,
        }),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `Could not save session (${res.status}).`);
      }

      const data = await res.json();
      if (data?.stats) {
        const c = Number(data.stats.correct) || 0;
        const w = Number(data.stats.incorrect) || 0;
        const u = Number(data.stats.unattempted) || 0;
        const computedMarks =
          typeof data.stats.marks === 'number'
            ? data.stats.marks
            : Number((c * 2 - w * 0.66).toFixed(2));
        setPersistedStats({ correct: c, incorrect: w, unattempted: u, marks: computedMarks });
      }
      setSaveState('saved');
    } catch (err: any) {
      setSaveState('error');
      setSaveError(err?.message || 'Completed locally — could not sync to your profile right now.');
    }
  }, [answersMap, eliminatedMap, questions, signedIn, timeSpentMap, timeoutsMap, userId]);

  useEffect(() => {
    if (!finished || !signedIn || !userId || submittedRef.current) return;
    submittedRef.current = true;
    void persistSession();
  }, [finished, persistSession, signedIn, userId]);

  const next = () => {
    if (index + 1 >= questions.length) {
      setFinished(true);
    } else {
      lockGuardRef.current = false;
      setIndex((i) => i + 1);
      setSelected(null);
      setStruck([]);
      setLocked(false);
      setChecking(false);
      setCheckResult(null);
      setCheckError(null);
      setLeft(SECONDS);
    }
    ref.current?.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (loading || loadError || !currentQuestion || locked || checking || finished) return;
    if (left === 0) {
      void lock(true);
      return;
    }
    const timer = window.setTimeout(() => setLeft((t) => Math.max(0, t - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [left, loading, loadError, currentQuestion, locked, checking, finished, lock]);

  useEffect(() => {
    if (locked) {
      answerRef.current?.scrollIntoView({
        block: 'end',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    }
  }, [locked]);

  const headerTitle = brief
    ? meta?.matchedBrief
      ? 'Brief trap drill'
      : 'Today’s trap drill'
    : '8-minute challenge';

  const action = locked ? (
    <Button variant="primary" size="lg" className="w-full sm:w-auto" onClick={next}>
      {index + 1 < questions.length ? 'Next question' : 'See your score'}
    </Button>
  ) : (
    <Button
      variant="primary"
      size="lg"
      className="w-full sm:w-auto"
      disabled={selected === null || checking}
      onClick={() => void lock(false)}
    >
      {checking ? 'Checking answer…' : 'Check answer'}
    </Button>
  );

  const briefStoryText =
    brief?.story ||
    (brief?.bullets && brief.bullets.length > 0 ? brief.bullets.slice(0, 2).join(' ') : '');

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={headerTitle}
      tabIndex={-1}
      className="fixed inset-0 z-[600] overflow-y-auto bg-canvas font-sans text-ink outline-none"
    >
      <header className="sticky top-0 z-10 border-b border-line bg-canvas">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-4 px-4 md:px-8">
          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
            <span className={finished || loading || loadError ? '' : 'max-sm:sr-only'}>{headerTitle}</span>
            {!finished && !loading && !loadError && questions.length > 0 && (
              <span className="tabular-nums text-ink sm:ml-2 sm:font-normal sm:text-ink-3">
                {index + 1} of {questions.length}
              </span>
            )}
          </p>
          {!finished && !loading && !loadError && questions.length > 0 && (
            <>
              <span className="text-sm tabular-nums text-ink-2">{marks(net)} marks</span>
              <span
                role="timer"
                aria-label={`${left} seconds left`}
                className={`inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums ${left <= 15 && !locked ? 'text-bad' : 'text-ink'}`}
              >
                <Clock className="size-4" /> {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
              </span>
            </>
          )}
          <IconButton label="Leave the challenge" icon={X} onClick={onExit} className="-mr-2" />
        </div>
      </header>

      {loading ? (
        <div className="mx-auto grid w-full max-w-5xl gap-6 px-4 pb-16 pt-6 md:px-8 md:pt-10 lg:grid-cols-[2fr_3fr] lg:gap-10" aria-busy="true">
          <div className="space-y-3">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
          <Panel className="space-y-3 p-5 md:p-7">
            <Skeleton className="h-6 w-4/5" />
            <Skeleton className="h-20 w-full" />
            {[0, 1, 2, 3].map((slot) => (
              <Skeleton key={slot} className="h-12 w-full" />
            ))}
          </Panel>
        </div>
      ) : loadError || !currentQuestion ? (
        <div className="page-enter mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-md flex-col justify-center px-5 pb-10 text-center">
          <h2 className="font-serif text-2xl font-medium tracking-tight text-ink">Live drill unavailable</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-2">
            {loadError || 'No live current affairs trap questions are available right now.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="primary" size="lg" onClick={() => setReloadToken((n) => n + 1)}>
              <RotateCcw className="size-4" aria-hidden="true" />
              Try again
            </Button>
            <Button variant="quiet" size="lg" onClick={onExit}>
              Back to Tark
            </Button>
          </div>
        </div>
      ) : finished ? (
        <div className="page-enter mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-md flex-col justify-center px-5 pb-10 text-center">
          <h2 className="font-serif text-3xl font-medium tracking-tight">
            {brief ? 'Trap drill complete' : 'Done for today'}
          </h2>
          <p className="mt-6 font-serif text-6xl font-medium tabular-nums text-gold">{marks(net)}</p>
          <p className="mt-2 text-sm tabular-nums text-ink-2">
            out of {questions.length * 2} marks. {finalRight} right, {finalWrong} wrong
            {finalUnattempted > 0 ? `, ${finalUnattempted} skipped` : ''}.
          </p>

          {signedIn ? (
            <div className="mt-5 text-sm text-ink-2" role="status">
              {saveState === 'saving' && <p>Saving score and trap metrics to your profile…</p>}
              {saveState === 'saved' && <p className="text-good">Saved to your practice history.</p>}
              {saveState === 'error' && (
                <div className="space-y-3">
                  <p className="text-bad">{saveError}</p>
                  <Button variant="quiet" size="sm" onClick={() => void persistSession()}>
                    Retry save
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <Notice className="mt-6 text-left">
              Completed as a guest. Your answers were evaluated live on the server, and signing in saves future scores and trap vulnerability metrics to your profile.
            </Notice>
          )}

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {!signedIn && onRequestLogin && (
              <Button variant="quiet" size="lg" onClick={onRequestLogin}>
                Sign in to save progress
              </Button>
            )}
            <Button variant="primary" size="lg" onClick={onExit}>
              Back to Tark
            </Button>
          </div>
        </div>
      ) : (
        <div key={currentQuestion.id} className="page-enter mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:pb-12 md:px-8 md:pt-8">
          {brief && meta?.fallbackToDailyEdition && (
            <Notice className="mb-6">
              No brief-specific trap question is linked to “{brief.headline}” yet. Today’s live current affairs edition ({formatEditionDate(meta.editionDate)}) is loaded instead.
            </Notice>
          )}

          <div className="grid gap-6 lg:grid-cols-[2fr_3fr] lg:gap-10">
            <section className="self-start lg:sticky lg:top-24">
              {isBriefMatchedItem && brief ? (
                <>
                  <p className="text-ui font-medium text-gold">From the brief you just read</p>
                  <p className="mt-1 text-ui text-ink-3">
                    {[brief.source, currentQuestion.subject_category].filter(Boolean).join(' · ')}
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-medium leading-snug tracking-tight text-ink">
                    {brief.headline}
                  </h2>
                  {briefStoryText && (
                    <p className="mt-3 text-base leading-relaxed text-ink-2">{briefStoryText}</p>
                  )}
                  {brief.law && (
                    <p className="mt-3 text-ui text-ink-3">Legal anchor: {brief.law}</p>
                  )}
                  {brief.agency && (
                    <p className="mt-1 text-ui text-ink-3">Nodal authority: {brief.agency}</p>
                  )}
                  {agencyRisk && brief.agency && (
                    <Notice tone="warn" className="mt-4">
                      You have lost marks on swapped ministries before. Check the nodal authority carefully: {brief.agency}.
                    </Notice>
                  )}
                </>
              ) : (
                <>
                  <p className="text-ui text-ink-3">
                    {currentQuestion.subject_category} · {formatEditionDate(currentQuestion.edition_date)}
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-medium leading-snug tracking-tight text-ink">
                    {currentQuestion.headline || currentQuestion.exam_origin_tag}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-ink-2">
                    {brief && meta?.matchedBrief
                      ? 'Continuing today’s live current affairs edition after your brief question.'
                      : 'Live UPSC Prelims trap question from today’s current affairs edition. Marked +2 for correct and −0.66 for incorrect.'}
                  </p>
                </>
              )}
            </section>

            <Panel className="p-5 md:p-7">
              <div className="font-serif text-lg leading-relaxed text-ink">
                <p id="challenge-question" className="whitespace-pre-line">
                  {currentQuestion.question_text}
                </p>
              </div>
              <div role="radiogroup" aria-labelledby="challenge-question" className="mt-5 grid gap-2">
                {OPTION_KEYS.filter((letter) => currentQuestion.options_matrix[letter] !== undefined).map((letter) => (
                  <AnswerOption
                    key={letter}
                    optionKey={letter}
                    optionVal={currentQuestion.options_matrix[letter]}
                    isSelected={selected === letter}
                    isQuestionLocked={locked || checking}
                    isOptionCorrect={checkResult ? letter === checkResult.correctOption : undefined}
                    isStruck={struck.includes(letter)}
                    onSelect={setSelected}
                    onToggleStrike={(key) =>
                      setStruck((previous) =>
                        previous.includes(key)
                          ? previous.filter((entry) => entry !== key)
                          : [...previous, key]
                      )
                    }
                  />
                ))}
              </div>
              <div ref={answerRef} role="status" className="scroll-mb-24">
                {locked && (
                  <div className="page-enter mt-6 border-t border-line pt-5">
                    {checkResult ? (
                      <>
                        <p
                          className={`text-base font-semibold ${
                            checkResult.isCorrect === true
                              ? 'text-good'
                              : checkResult.isCorrect === false
                                ? 'text-bad'
                                : 'text-ink-2'
                          }`}
                        >
                          {checkResult.isCorrect === true
                            ? 'Right, +2 marks.'
                            : checkResult.isCorrect === false
                              ? `Not this one, −0.66. The answer is ${checkResult.correctOption}.`
                              : `Time ran out, 0 marks. The answer is ${checkResult.correctOption}.`}
                        </p>
                        <p className="mt-2 max-w-[62ch] text-base leading-relaxed text-ink-2">
                          {checkResult.explanation}
                        </p>
                        {isBriefMatchedItem && brief?.historicalTwin && (
                          <p className="mt-3 max-w-[62ch] text-sm leading-relaxed text-ink-3">
                            Prelims {brief.historicalTwin.year} asked about the same point: “{brief.historicalTwin.text}”
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-sm text-ink-2">{checkError}</p>
                    )}
                  </div>
                )}
              </div>
              {/* On a phone the button stays under the thumb. */}
              <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-canvas px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:static sm:mt-6 sm:border-0 sm:bg-transparent sm:p-0">
                {action}
              </div>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
