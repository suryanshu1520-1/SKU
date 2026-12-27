import type { Question, ReviewItem, SessionReviewKind } from '../../types';

export const SESSION_STORAGE_KEY = 'tark_arena_session';
export const ACTIVE_SESSION_KEY = 'tark_active_session';
export const RESULTS_STORAGE_KEY = 'tark_arena_results';

export type PacingMode = 'standard' | 'blitz' | 'untimed';

export type SessionSource = 'default' | 'pyq_drill' | 'pyq_paper';

export interface CachedSession {
  questions: Question[];
  currentQuestionIndex: number;
  userAnswers: Record<string, string>;
  timeouts: Record<string, boolean>;
  timeLeftMap: Record<string, number>;
  timeSpentMap: Record<string, number>;
  quizSubmitted: boolean;
  explanationCache: Record<string, string>;
  revealedAnswers?: Record<string, string>;
  loadingExplanationMap: Record<string, boolean>;
  savedInsightIds: string[];
  userId: string;
  isRanked: boolean;
  pendingAnswersMap: Record<string, string>;
  lockedMap: Record<string, boolean>;
  markedForReviewMap?: Record<string, boolean>;
  eliminatedOptionsMap?: Record<string, string[]>;
  pacingMode?: PacingMode;
  /** One id per attempt, so sending the same test twice can never record it twice. */
  clientAttemptId?: string;
  /** Past papers run on one clock for the whole paper. */
  paperTimeLeft?: number | null;
  paperTotalSeconds?: number | null;
  sessionTitle?: string | null;
  sessionSource?: SessionSource;
  /** The last submission failed and these answers still need sending. */
  pendingSubmit?: boolean;
}

export interface ActiveSessionMeta {
  currentQuestionIndex: number;
  isRanked: boolean;
  mode: 'vanguard' | 'training';
}

export interface CachedResults {
  status: 'reviewing';
  sessionId?: string;
  sessionKind?: SessionReviewKind;
  reviewItems?: ReviewItem[];
  resultsData: {
    correct: number;
    incorrect: number;
    unattempted: number;
    totalTimeSeconds: number;
    subjectStats: Record<string, { correct: number; total: number; missedQuestions?: string[] }>;
    isRanked?: boolean;
    contextTag?: string;
    isUnsaved?: boolean;
    uncheckedCount?: number;
  };
  percentile: number;
}

export function saveSessionToCache(data: Partial<CachedSession>) {
  try {
    const existing = loadSessionFromCache() || {};
    const merged = { ...existing, ...data };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(merged));
  } catch (e) {
    console.warn('Failed to save arena session cache:', e);
  }
}

export function loadSessionFromCache(): CachedSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CachedSession;
  } catch (e) {
    console.warn('Failed to load arena session cache:', e);
    return null;
  }
}

export function clearSessionCache() {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem(ACTIVE_SESSION_KEY);
  } catch (e) {
    console.warn('Failed to clear arena session cache:', e);
  }
}

export function saveActiveSessionMeta(meta: ActiveSessionMeta) {
  try {
    localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(meta));
  } catch (e) {
    console.warn('Failed to save active session meta:', e);
  }
}

export function loadActiveSessionMeta(): ActiveSessionMeta | null {
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveSessionMeta;
  } catch {
    return null;
  }
}

export function loadCachedResults(): CachedResults | null {
  try {
    const raw = localStorage.getItem(RESULTS_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CachedResults;
  } catch {
    return null;
  }
}

export function resolveAutopsySummaryCopy(params: {
  isRanked?: boolean;
  isUnsaved?: boolean;
  uncheckedCount?: number;
}): {
  statusSentence: string;
  showRankPoints: boolean;
  showPercentile: boolean;
} {
  const ranked = params.isRanked === true;
  const unsaved = params.isUnsaved === true;

  if (unsaved) {
    const unchecked = params.uncheckedCount || 0;
    return {
      statusSentence: `This attempt was not saved to your account and does not count towards the leaderboard.${
        unchecked > 0
          ? ` ${unchecked} ${unchecked === 1 ? 'answer' : 'answers'} could not be checked yet and ${unchecked === 1 ? 'is' : 'are'} left out.`
          : ''
      }`,
      showRankPoints: false,
      showPercentile: false,
    };
  }

  if (ranked) {
    return {
      statusSentence: 'This one counts towards the leaderboard.',
      showRankPoints: true,
      showPercentile: true,
    };
  }

  return {
    statusSentence: 'Practice does not affect your rank.',
    showRankPoints: false,
    showPercentile: false,
  };
}

export interface LocalArenaStats {
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  /** Answered, but the right answer never reached this device, so it is neither right nor wrong. */
  uncheckedCount: number;
  totalTime: number;
  finalSubjectStats: Record<string, { correct: number; total: number; missedQuestions: string[] }>;
  answers: Record<string, string>;
  fiftyFiftyCalls: Record<string, boolean>;
}

export interface ComputeLocalArenaStatsInput {
  questions: Question[];
  currentQuestionId?: string;
  pendingAnswersMap: Record<string, string>;
  userAnswers: Record<string, string>;
  timeouts: Record<string, boolean>;
  revealedAnswers: Record<string, string>;
  timeSpentMap: Record<string, number>;
  eliminatedOptionsMap: Record<string, string[]>;
}

export function createAttemptId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
}

export function isSignedInId(userId?: string | null): boolean {
  return Boolean(userId && userId !== 'guest' && userId !== 'anonymous');
}

export function isAbortError(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  return Boolean(
    err &&
      typeof err === 'object' &&
      'name' in err &&
      (err as { name?: string }).name === 'AbortError'
  );
}

export function shouldFetchExplanation(params: {
  questionIsLocked: boolean;
  hasAiInsights: boolean;
  hasCachedExplanation: boolean;
  hasError: boolean;
}): boolean {
  if (!params.questionIsLocked) return false;
  if (params.hasAiInsights) return false;
  if (params.hasCachedExplanation) return false;
  if (params.hasError) return false;
  return true;
}

export interface ExplanationFetchResult {
  explanation: any;
  correctOption?: string;
}

export class ExplanationRequestError extends Error {
  constructor(message: string, readonly status: number, readonly correctOption?: string) {
    super(message);
    this.name = 'ExplanationRequestError';
  }
}

export async function requestQuestionExplanation(
  fetcher: (url: RequestInfo | URL, options?: RequestInit) => Promise<Response>,
  payload: { question: string; questionId: string; userId: string },
  signal?: AbortSignal
): Promise<ExplanationFetchResult> {
  // Past questions carry their own answer and note, so they need neither a sign in nor the AI.
  const url = payload.questionId.startsWith('pyq_') ? '/api/pyq-session/reveal' : '/api/explanation';
  const res = await fetcher(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || data?.error) {
    throw new ExplanationRequestError(
      data?.message || data?.error || `Server returned status code ${res.status}`,
      res.status,
      data?.correct_option
    );
  }
  if (!data?.explanation) {
    throw new ExplanationRequestError('Explanation is unavailable right now.', res.status, data?.correct_option);
  }

  return {
    explanation: data.explanation,
    correctOption: data.correct_option,
  };
}

export function computeLocalArenaStats({
  questions,
  currentQuestionId,
  pendingAnswersMap,
  userAnswers,
  timeouts,
  revealedAnswers,
  timeSpentMap,
  eliminatedOptionsMap,
}: ComputeLocalArenaStatsInput): LocalArenaStats {
  let correctCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;
  let uncheckedCount = 0;
  let totalTime = 0;
  const finalSubjectStats: Record<string, { correct: number; total: number; missedQuestions: string[] }> = {};

  // An answer picked on the last question counts even if it was never checked.
  const pendingHere = currentQuestionId ? pendingAnswersMap[currentQuestionId] : undefined;
  const answers =
    currentQuestionId && pendingHere && !userAnswers[currentQuestionId] && !timeouts[currentQuestionId]
      ? { ...userAnswers, [currentQuestionId]: pendingHere }
      : userAnswers;

  questions.forEach((q) => {
    const selected = answers[q.id];
    const revealedKey = revealedAnswers[q.id]?.trim();
    const subj = q.subject_category || 'CORE';

    totalTime += timeSpentMap[q.id] || 0;
    if (selected && !revealedKey) {
      uncheckedCount += 1;
      return;
    }

    if (!finalSubjectStats[subj]) {
      finalSubjectStats[subj] = { correct: 0, total: 0, missedQuestions: [] };
    }
    finalSubjectStats[subj].total += 1;

    if (!selected) {
      unattemptedCount += 1;
      if (q.question_text) finalSubjectStats[subj].missedQuestions.push(q.question_text);
    } else if (selected === revealedKey) {
      correctCount += 1;
      finalSubjectStats[subj].correct += 1;
    } else {
      incorrectCount += 1;
      if (q.question_text) finalSubjectStats[subj].missedQuestions.push(q.question_text);
    }
  });

  const fiftyFiftyCalls: Record<string, boolean> = {};
  Object.entries(eliminatedOptionsMap).forEach(([qId, list]) => {
    if (list.length === 2) {
      fiftyFiftyCalls[qId] = true;
    }
  });

  return {
    correctCount,
    incorrectCount,
    unattemptedCount,
    uncheckedCount,
    totalTime,
    finalSubjectStats,
    answers,
    fiftyFiftyCalls,
  };
}

export type SubmissionErrorKind = 'auth' | 'network' | 'server';

export interface SubmissionError {
  kind: SubmissionErrorKind;
  message: string;
}

export class SubmitRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'SubmitRequestError';
  }
}

/** Sorts a failed submission into what the person can do about it. */
export function describeSubmitFailure(err: unknown): SubmissionError {
  if (err instanceof SubmitRequestError) {
    if (err.status === 401) return { kind: 'auth', message: 'Your sign in has expired. Sign in again to send your answers.' };
    // Below 500 the server's words are for the person. Above it they are about the server.
    return { kind: 'server', message: err.status < 500 ? err.message : 'Tark could not mark your test just now. Try again in a minute.' };
  }
  return { kind: 'network', message: 'We could not reach Tark. Check your connection and try again.' };
}

export interface SubmitArenaQuizArgs {
  submitInFlightRef: { current: boolean };
  fetcher: (url: RequestInfo | URL, options?: RequestInit) => Promise<Response>;
  payload: Record<string, unknown>;
  onStart: () => void;
  onSuccess: (result: any) => void;
  onFailure: (message: string, err: unknown) => void;
}

export async function submitArenaQuiz({
  submitInFlightRef,
  fetcher,
  payload,
  onStart,
  onSuccess,
  onFailure,
}: SubmitArenaQuizArgs): Promise<boolean> {
  if (submitInFlightRef.current) return false;
  submitInFlightRef.current = true;
  onStart();

  try {
    const response = await fetcher('/api/submit-quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({ error: 'Server non-JSON response' }));
      throw new SubmitRequestError(errData.message || errData.error || `Server responded with ${response.status}`, response.status);
    }

    const result = await response.json();
    submitInFlightRef.current = false;
    onSuccess(result);
    return true;
  } catch (err: unknown) {
    submitInFlightRef.current = false;
    const message =
      err instanceof Error && err.message
        ? err.message
        : 'Check your connection and try submitting again.';
    onFailure(message, err);
    return false;
  }
}
