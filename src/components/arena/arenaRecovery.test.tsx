import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ACTIVE_SESSION_KEY,
  SESSION_STORAGE_KEY,
  SubmitRequestError,
  clearSessionCache,
  computeLocalArenaStats,
  createAttemptId,
  describeSubmitFailure,
  isAbortError,
  loadSessionFromCache,
  requestQuestionExplanation,
  resolveAutopsySummaryCopy,
  saveActiveSessionMeta,
  saveSessionToCache,
  shouldFetchExplanation,
  submitArenaQuiz,
} from './arenaRecovery.js';
import { DrillScreen } from './DrillScreen.js';
import type { Question } from '../../types.js';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
    get length() {
      return store.size;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
  };
}

const SAMPLE_QUESTION: Question = {
  id: 'q-1',
  exam_origin_tag: 'UPSC CSE 2024',
  subject_category: 'Polity',
  difficulty_level: 'medium',
  question_text: 'Which article establishes the Finance Commission?',
  options_matrix: {
    A: 'Article 263',
    B: 'Article 280',
    C: 'Article 315',
    D: 'Article 324',
  },
  conceptual_explanation: 'Article 280 provides for a Finance Commission every five years.',
};

test('explanation failure is single-shot and stops retrying until error is cleared', async () => {
  const explanationErrorMap: Record<string, string> = {};
  const explanationCache: Record<string, unknown> = {};
  let fetchCount = 0;

  const failingFetcher = async () => {
    fetchCount += 1;
    return new Response(JSON.stringify({ error: 'Upstream AI unavailable' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  async function runEffectPass() {
    if (
      !shouldFetchExplanation({
        questionIsLocked: true,
        hasAiInsights: false,
        hasCachedExplanation: Boolean(explanationCache['q-1']),
        hasError: Boolean(explanationErrorMap['q-1']),
      })
    ) {
      return;
    }

    const controller = new AbortController();
    try {
      const result = await requestQuestionExplanation(
        failingFetcher,
        { question: SAMPLE_QUESTION.question_text, questionId: 'q-1', userId: 'u-1' },
        controller.signal
      );
      explanationCache['q-1'] = result.explanation;
    } catch (err) {
      if (!isAbortError(err, controller.signal)) {
        explanationErrorMap['q-1'] = err instanceof Error ? err.message : 'Failed';
      }
    }
  }

  // First locked render fires once and records error.
  await runEffectPass();
  assert.equal(fetchCount, 1);
  assert.equal(explanationErrorMap['q-1'], 'Upstream AI unavailable');

  // Subsequent renders (e.g. after loadingExplanationMap resets) do NOT re-fetch.
  await runEffectPass();
  await runEffectPass();
  assert.equal(fetchCount, 1);

  // Manual retry clears error and allows a fresh attempt.
  delete explanationErrorMap['q-1'];
  await runEffectPass();
  assert.equal(fetchCount, 2);
});

test('explanation response missing explanation field throws error instead of looping', async () => {
  const controller = new AbortController();
  const emptyFetcher = async () =>
    new Response(JSON.stringify({ correct_option: 'B' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });

  await assert.rejects(
    () =>
      requestQuestionExplanation(
        emptyFetcher,
        { question: SAMPLE_QUESTION.question_text, questionId: 'q-1', userId: 'u-1' },
        controller.signal
      ),
    /Explanation is unavailable/
  );
});

test('AbortController cancellation on navigation does not record explanation error', async () => {
  const controller = new AbortController();
  let capturedSignal: AbortSignal | undefined;

  const hangingFetcher = (_url: RequestInfo | URL, options?: RequestInit) => {
    capturedSignal = options?.signal ?? undefined;
    return new Promise<Response>((_resolve, reject) => {
      options?.signal?.addEventListener('abort', () => {
        const abortErr = new Error('The operation was aborted');
        abortErr.name = 'AbortError';
        reject(abortErr);
      });
    });
  };

  const promise = requestQuestionExplanation(
    hangingFetcher,
    { question: SAMPLE_QUESTION.question_text, questionId: 'q-1', userId: 'u-1' },
    controller.signal
  );

  // Simulate navigating away before response arrives.
  controller.abort();
  assert.equal(capturedSignal?.aborted, true);

  let recordedError: string | null = null;
  try {
    await promise;
  } catch (err) {
    if (!isAbortError(err, controller.signal)) {
      recordedError = err instanceof Error ? err.message : 'Unknown error';
    }
  }

  assert.equal(recordedError, null);
});

test('submitArenaQuiz deduplicates concurrent calls via submitInFlightRef', async () => {
  const submitInFlightRef = { current: false };
  let fetchCalls = 0;
  let resolveFetch!: (res: Response) => void;

  const slowFetcher = () => {
    fetchCalls += 1;
    return new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
  };

  let successCount = 0;
  const firstCall = submitArenaQuiz({
    submitInFlightRef,
    fetcher: slowFetcher,
    payload: { userId: 'u-1' },
    onStart: () => {},
    onSuccess: () => {
      successCount += 1;
    },
    onFailure: () => {
      assert.fail('Should not fail');
    },
  });

  // Second call while first is still in flight is ignored.
  const secondCall = submitArenaQuiz({
    submitInFlightRef,
    fetcher: slowFetcher,
    payload: { userId: 'u-1' },
    onStart: () => {
      assert.fail('Duplicate submit should not call onStart');
    },
    onSuccess: () => {
      assert.fail('Duplicate submit should not call onSuccess');
    },
    onFailure: () => {
      assert.fail('Duplicate submit should not call onFailure');
    },
  });

  assert.equal(await secondCall, false);
  assert.equal(fetchCalls, 1);

  resolveFetch(
    new Response(JSON.stringify({ stats: { correct: 1, incorrect: 0, unattempted: 0, totalTimeSeconds: 10, subjectStats: {} }, percentile: 90 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  );

  assert.equal(await firstCall, true);
  assert.equal(successCount, 1);
  assert.equal(submitInFlightRef.current, false);
});

test('failed /api/submit-quiz retains localStorage session cache and releases submitInFlightRef', async () => {
  const prevStorage = (globalThis as any).localStorage;
  const memStorage = createMemoryStorage();
  (globalThis as any).localStorage = memStorage;

  try {
    saveSessionToCache({
      questions: [SAMPLE_QUESTION],
      currentQuestionIndex: 0,
      userAnswers: { 'q-1': 'B' },
      timeouts: {},
      timeLeftMap: { 'q-1': 45 },
      timeSpentMap: { 'q-1': 15 },
      quizSubmitted: false,
      explanationCache: {},
      loadingExplanationMap: {},
      savedInsightIds: [],
      userId: 'u-1',
      isRanked: true,
      pendingAnswersMap: {},
      lockedMap: { 'q-1': true },
    });
    saveActiveSessionMeta({ currentQuestionIndex: 0, isRanked: true, mode: 'vanguard' });

    const submitInFlightRef = { current: false };
    let isLoading = false;
    let quizSubmitted = false;
    let submitError: string | null = null;
    let completed = false;

    const ok = await submitArenaQuiz({
      submitInFlightRef,
      fetcher: async () =>
        new Response(JSON.stringify({ error: 'Database timeout' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }),
      payload: { userId: 'u-1' },
      onStart: () => {
        isLoading = true;
        quizSubmitted = true;
        submitError = null;
      },
      onSuccess: () => {
        clearSessionCache();
        completed = true;
      },
      onFailure: (message) => {
        isLoading = false;
        quizSubmitted = false;
        submitError = message;
      },
    });

    assert.equal(ok, false);
    assert.equal(submitInFlightRef.current, false);
    assert.equal(isLoading, false);
    assert.equal(quizSubmitted, false);
    assert.equal(submitError, 'Database timeout');
    assert.equal(completed, false);

    // Session cache must remain intact for retry or reload resume.
    assert.ok(memStorage.getItem(SESSION_STORAGE_KEY), 'SESSION_STORAGE_KEY should remain intact');
    assert.ok(memStorage.getItem(ACTIVE_SESSION_KEY), 'ACTIVE_SESSION_KEY should remain intact');
    const cached = loadSessionFromCache();
    assert.equal(cached?.userAnswers['q-1'], 'B');
    assert.equal(cached?.quizSubmitted, false);

    // Local preview stats helper works cleanly for opt-in offline preview.
    const localStats = computeLocalArenaStats({
      questions: [SAMPLE_QUESTION],
      currentQuestionId: 'q-1',
      pendingAnswersMap: {},
      userAnswers: { 'q-1': 'B' },
      timeouts: {},
      revealedAnswers: { 'q-1': 'B' },
      timeSpentMap: { 'q-1': 15 },
      eliminatedOptionsMap: {},
    });
    assert.equal(localStats.correctCount, 1);
    assert.equal(localStats.totalTime, 15);
  } finally {
    (globalThis as any).localStorage = prevStorage;
  }
});

test('DrillScreen renders inline alert with Retry button and preserves conceptual_explanation on explanation error', () => {
  const mockSession = {
    currentQuestion: SAMPLE_QUESTION,
    currentQuestionId: 'q-1',
    currentQuestionIndex: 0,
    questions: [SAMPLE_QUESTION],
    revealedAnswers: { 'q-1': 'B' },
    pendingAnswersMap: {},
    userAnswers: { 'q-1': 'B' },
    timeouts: {},
    lockedMap: { 'q-1': true },
    quizSubmitted: false,
    eliminatedOptionsMap: {},
    markedForReviewMap: {},
    explanationCache: {},
    loadingExplanationMap: { 'q-1': false },
    explanationAuthRequiredMap: {},
    explanationErrorMap: { 'q-1': 'Server returned status code 503' },
    retryExplanation: () => {},
    savedInsightIds: new Set<string>(),
    bookmarkToggling: {},
    pacingMode: 'standard' as const,
    timeLeftMap: { 'q-1': 45 },
    timeSpentMap: { 'q-1': 15 },
    defaultTimeForQuestion: 60,
    showAbandonModal: false,
    setShowAbandonModal: () => {},
    setCurrentQuestionIndex: () => {},
    handleSelect: () => {},
    handleToggleStrike: () => {},
    handlePrevious: () => {},
    handleNext: () => {},
    handleSkip: () => {},
    handleLock: () => {},
    toggleMarkForReview: () => {},
    toggleBookmark: () => {},
    finishTest: () => {},
    handleConfirmAbandon: () => {},
    isRanked: true,
    toastMsg: '',
  } as any;

  const html = renderToStaticMarkup(React.createElement(DrillScreen, { session: mockSession, title: 'Timed drill' }));
  assert.match(html, /role="alert"/);
  assert.match(html, /Server returned status code 503/);
  assert.match(html, /Retry/);
  assert.match(html, /Article 280 provides for a Finance Commission every five years\./);
});

test('an answer that could not be checked is left out, never counted as wrong', () => {
  const stats = computeLocalArenaStats({
    questions: [SAMPLE_QUESTION, { ...SAMPLE_QUESTION, id: 'q-2' }],
    currentQuestionId: 'q-2',
    pendingAnswersMap: {},
    userAnswers: { 'q-1': 'B', 'q-2': 'A' },
    timeouts: {},
    revealedAnswers: { 'q-1': 'B' },
    timeSpentMap: {},
    eliminatedOptionsMap: {},
  });
  assert.equal(stats.correctCount, 1);
  assert.equal(stats.incorrectCount, 0);
  assert.equal(stats.uncheckedCount, 1);
  assert.match(resolveAutopsySummaryCopy({ isUnsaved: true, uncheckedCount: 1 }).statusSentence, /1 answer could not be checked/);
});

test('a failed submission says what the person can do about it', () => {
  assert.equal(describeSubmitFailure(new SubmitRequestError('UNAUTHORIZED', 401)).kind, 'auth');
  assert.equal(describeSubmitFailure(new SubmitRequestError('Too many questions', 400)).message, 'Too many questions');
  assert.doesNotMatch(describeSubmitFailure(new SubmitRequestError('Database timeout', 500)).message, /Database/);
  assert.equal(describeSubmitFailure(new TypeError('Failed to fetch')).kind, 'network');
  assert.match(createAttemptId(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

test('Autopsy copy hides leaderboard confirmation and rank points when stats.isUnsaved is true', () => {
  const unsaved = resolveAutopsySummaryCopy({ isRanked: true, isUnsaved: true });
  assert.match(unsaved.statusSentence, /not saved/i);
  assert.doesNotMatch(unsaved.statusSentence, /This one counts towards the leaderboard\./);
  assert.equal(unsaved.showRankPoints, false);
  assert.equal(unsaved.showPercentile, false);

  const savedRanked = resolveAutopsySummaryCopy({ isRanked: true });
  assert.equal(savedRanked.statusSentence, 'This one counts towards the leaderboard.');
  assert.equal(savedRanked.showRankPoints, true);
  assert.equal(savedRanked.showPercentile, true);

  const practice = resolveAutopsySummaryCopy({ isRanked: false });
  assert.equal(practice.statusSentence, 'Practice does not affect your rank.');
  assert.equal(practice.showRankPoints, false);
  assert.equal(practice.showPercentile, false);
});
