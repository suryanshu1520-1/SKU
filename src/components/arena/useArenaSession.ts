import { useState, useEffect, useRef } from 'react';
import { fetchWithAuth } from '../../lib/api';
import { supabase } from '../../lib/supabase';
import staticQuestionsData from '../../data/static-subject-questions.json';
import { formatInsightToText } from '../shared';
import { recordArticleQuizCompletion, recordEditionQuizCompletion } from '../../lib/quiz-progress';
import {
  ACTIVE_SESSION_KEY,
  ExplanationRequestError,
  RESULTS_STORAGE_KEY,
  SESSION_STORAGE_KEY,
  clearSessionCache,
  computeLocalArenaStats,
  createAttemptId,
  describeSubmitFailure,
  isSignedInId,
  loadActiveSessionMeta,
  loadCachedResults,
  loadSessionFromCache,
  requestQuestionExplanation,
  saveActiveSessionMeta,
  saveSessionToCache,
  shouldFetchExplanation,
  submitArenaQuiz,
  type CachedResults,
  type CachedSession,
  type PacingMode,
  type SessionSource,
  type SubmissionError,
} from './arenaRecovery';
import type { Question, CandidatePreferences, ArenaLaunchConfig, ArenaReviewMeta, PracticeDifficulty, PracticePool, PracticeSource } from '../../types';

export {
  ACTIVE_SESSION_KEY,
  RESULTS_STORAGE_KEY,
  SESSION_STORAGE_KEY,
  clearSessionCache,
  loadActiveSessionMeta,
  loadCachedResults,
  loadSessionFromCache,
  saveActiveSessionMeta,
  saveSessionToCache,
} from './arenaRecovery';
export type { ActiveSessionMeta, CachedResults, CachedSession, PacingMode } from './arenaRecovery';

export interface PyqSessionRequest {
  mode: 'drill' | 'paper';
  subject?: string;
  year?: number | string;
  era?: string;
  cognitiveType?: string;
  q?: string;
  count?: number;
  pacingMode?: PacingMode;
  title?: string;
}

interface UseArenaSessionProps {
  onComplete: (
    stats: {
      correct: number;
      incorrect: number;
      unattempted: number;
      totalTimeSeconds: number;
      subjectStats: Record<string, { correct: number; total: number; missedQuestions?: string[] }>;
      isRanked?: boolean;
      contextTag?: string;
      isUnsaved?: boolean;
      uncheckedCount?: number;
    },
    percentile: number,
    reviewMeta?: ArenaReviewMeta
  ) => void;
  userId: string;
  targetPillar?: { id: string; title: string } | null;
  arenaConfig?: ArenaLaunchConfig | null;
  candidatePreferences?: CandidatePreferences;
  onClearTargetPillar?: () => void;
  onReturnToDashboard?: (originTab?: string) => void;
  onTestStatusChange?: (isActive: boolean) => void;
}

export function useArenaSession({
  onComplete,
  userId,
  targetPillar,
  arenaConfig,
  candidatePreferences,
  onClearTargetPillar,
  onReturnToDashboard,
  onTestStatusChange,
}: UseArenaSessionProps) {
  const [arenaPhase, setArenaPhase] = useState<'intro' | 'quiz'>('intro');
  const [cachedSessionAvailable, setCachedSessionAvailable] = useState<CachedSession | null>(null);
  const [examTrack, setExamTrack] = useState<'upsc' | 'ssc'>('upsc');
  const [pacingMode, setPacingMode] = useState<PacingMode>(() => {
    if (arenaConfig?.timePerQuestionSeconds === 20) return 'blitz';
    if (arenaConfig?.timePerQuestionSeconds === 0) return 'untimed';
    return 'standard';
  });
  const [showAbandonModal, setShowAbandonModal] = useState(false);
  const [userLimits, setUserLimits] = useState<{ vanguardUsed: number; insightsUsed: number; tier: string } | null>(null);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Per-Question Answers & Timing State
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [timeouts, setTimeouts] = useState<Record<string, boolean>>({});
  const [timeLeftMap, setTimeLeftMap] = useState<Record<string, number>>({});
  const [timeSpentMap, setTimeSpentMap] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  // Submitting: one attempt id per test, one request in flight, and answers kept until the server has them.
  const [clientAttemptId, setClientAttemptId] = useState(createAttemptId);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<SubmissionError | null>(null);
  const [pendingSubmit, setPendingSubmit] = useState(false);
  const [pendingSubmitReady, setPendingSubmitReady] = useState(false);
  const [isOffline, setIsOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);
  const submitInFlightRef = useRef(false);
  const submitWhenOnlineRef = useRef(false);
  const explanationInFlightRef = useRef(new Set<string>());

  // Two-Step Lock State
  const [pendingAnswersMap, setPendingAnswersMap] = useState<Record<string, string>>({});
  const [lockedMap, setLockedMap] = useState<Record<string, boolean>>({});
  const [markedForReviewMap, setMarkedForReviewMap] = useState<Record<string, boolean>>({});
  const [eliminatedOptionsMap, setEliminatedOptionsMap] = useState<Record<string, string[]>>({});

  // Explanation cache states
  const [explanationCache, setExplanationCache] = useState<Record<string, any>>({});
  const [revealedAnswers, setRevealedAnswers] = useState<Record<string, string>>({});
  const [loadingExplanationMap, setLoadingExplanationMap] = useState<Record<string, boolean>>({});
  const [explanationErrorMap, setExplanationErrorMap] = useState<Record<string, string>>({});
  const [explanationAuthRequiredMap, setExplanationAuthRequiredMap] = useState<Record<string, boolean>>({});

  // Brief/edition drills stay isolated from cached ranked `vanguard` drills in localStorage
  const isBriefDrill = Boolean(arenaConfig?.articleRef || arenaConfig?.editionDate);
  const autoStartedLaunchRef = useRef<string | null>(null);

  // Bookmark states
  const [savedInsightIds, setSavedInsightIds] = useState<Set<string>>(new Set());
  const [bookmarkToggling, setBookmarkToggling] = useState<Record<string, boolean>>({});
  const [toastMsg, setToastMsg] = useState('');

  // Mode and Training Ground states
  const [isRanked, setIsRanked] = useState(true);
  const [allSubjects, setAllSubjects] = useState<string[]>([]);
  const [selectedSubjects, setSelectedSubjects] = useState<Set<string>>(new Set());
  const [trainingLength, setTrainingLength] = useState<number>(() => candidatePreferences?.dailyMcqTarget || 25);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [practiceSource, setPracticeSource] = useState<PracticeSource>('all');
  const [practicePool, setPracticePool] = useState<PracticePool>('unseen');
  const [yearFrom, setYearFrom] = useState<number | null>(null);
  const [yearTo, setYearTo] = useState<number | null>(null);
  const [difficulty, setDifficulty] = useState<PracticeDifficulty>('all');

  // Past papers and drills. A timed paper has one clock instead of one for each question.
  const [paperTimeLeft, setPaperTimeLeft] = useState<number | null>(null);
  const [paperTotalSeconds, setPaperTotalSeconds] = useState<number | null>(null);
  const [sessionTitle, setSessionTitle] = useState<string | null>(null);
  const [sessionSource, setSessionSource] = useState<SessionSource>('default');

  // The countdown stops while the browser is offline and carries on when it is back.
  useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  /** Clears everything about the last submission and gives the next test its own attempt id. */
  const beginAttempt = () => {
    setClientAttemptId(createAttemptId());
    setSubmitError(null);
    setPendingSubmit(false);
    setPendingSubmitReady(false);
    submitWhenOnlineRef.current = false;
    setExplanationErrorMap({});
    setExplanationAuthRequiredMap({});
    setPaperTimeLeft(null);
    setPaperTotalSeconds(null);
    setSessionTitle(null);
    setSessionSource('default');
  };

  // Fetch user limits on mount if in intro
  useEffect(() => {
    if (arenaPhase === 'intro' && userId) {
      fetchWithAuth(`/api/user-limits?userId=${encodeURIComponent(userId)}`)
        .then((res) => res.json())
        .then((data) => {
          if (!data.error) {
            setUserLimits(data);
          }
        })
        .catch((err) => console.warn('Failed to fetch user limits:', err));
    }
  }, [arenaPhase, userId]);

  const restoreSession = (cached: CachedSession) => {
    setQuestions(cached.questions);
    setCurrentQuestionIndex(cached.currentQuestionIndex);
    setUserAnswers(cached.userAnswers);
    setTimeouts(cached.timeouts);
    setTimeLeftMap(cached.timeLeftMap);
    setTimeSpentMap(cached.timeSpentMap);
    setQuizSubmitted(cached.quizSubmitted);
    setExplanationCache(cached.explanationCache || {});
    if (cached.revealedAnswers) setRevealedAnswers(cached.revealedAnswers);
    setLoadingExplanationMap({});
    setExplanationErrorMap({});
    setExplanationAuthRequiredMap({});
    setClientAttemptId(cached.clientAttemptId || createAttemptId());
    setSubmitError(null);
    setPendingSubmit(Boolean(cached.pendingSubmit));
    setPendingSubmitReady(Boolean(cached.pendingSubmit));
    setSavedInsightIds(new Set(cached.savedInsightIds || []));
    setIsRanked(cached.isRanked);
    if (cached.pendingAnswersMap) setPendingAnswersMap(cached.pendingAnswersMap);
    if (cached.lockedMap) setLockedMap(cached.lockedMap);
    if (cached.markedForReviewMap) setMarkedForReviewMap(cached.markedForReviewMap);
    if (cached.eliminatedOptionsMap) setEliminatedOptionsMap(cached.eliminatedOptionsMap);
    if (cached.pacingMode) setPacingMode(cached.pacingMode);
    setPaperTimeLeft(cached.paperTimeLeft ?? null);
    setPaperTotalSeconds(cached.paperTotalSeconds ?? null);
    setSessionTitle(cached.sessionTitle ?? null);
    setSessionSource(cached.sessionSource ?? 'default');
    setErrorMsg('');
    setIsLoading(false);
    setArenaPhase('quiz');
    setCachedSessionAvailable(null);
  };

  // Check for cached results or active session on mount
  useEffect(() => {
    const cached = loadCachedResults();
    if (cached) {
      onComplete(
        {
          correct: cached.resultsData.correct,
          incorrect: cached.resultsData.incorrect,
          unattempted: cached.resultsData.unattempted,
          totalTimeSeconds: cached.resultsData.totalTimeSeconds,
          subjectStats: cached.resultsData.subjectStats,
          isRanked: cached.resultsData.isRanked,
          contextTag: cached.resultsData.contextTag,
          isUnsaved: cached.resultsData.isUnsaved,
          uncheckedCount: cached.resultsData.uncheckedCount,
        },
        cached.percentile,
        { sessionId: cached.sessionId, sessionKind: cached.sessionKind, reviewItems: cached.reviewItems }
      );
      return;
    }

    const activeMeta = loadActiveSessionMeta();
    if (activeMeta) {
      const fullCached = loadSessionFromCache();
      // Answers given before signing in belong to whoever signs in on this device next.
      const theirs = fullCached && (fullCached.userId === userId || !isSignedInId(fullCached.userId));
      if (fullCached && theirs && fullCached.questions.length > 0 && !fullCached.quizSubmitted) {
        if (isBriefDrill) {
          // Never clobber an in-progress ranked vanguard drill when launching a brief/edition drill
          setCachedSessionAvailable(null);
        } else if (arenaConfig?.autoStart || (targetPillar && targetPillar.id)) {
          if (activeMeta.mode !== 'vanguard' && !fullCached.isRanked) {
            clearSessionCache();
          }
          setCachedSessionAvailable(null);
        } else if (fullCached.pendingSubmit && isSignedInId(userId)) {
          restoreSession(fullCached);
        } else {
          setCachedSessionAvailable(fullCached);
        }
        return;
      }
    }
  }, [userId, onComplete, arenaConfig?.autoStart, targetPillar, isBriefDrill]);

  const handleResumeSavedSession = () => {
    if (cachedSessionAvailable) restoreSession(cachedSessionAvailable);
  };

  const handleDiscardSavedSession = () => {
    clearSessionCache();
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(ACTIVE_SESSION_KEY);
      localStorage.removeItem(RESULTS_STORAGE_KEY);
    } catch {}
    setCachedSessionAvailable(null);
  };

  /** 25 mixed questions that count towards the leaderboard. */
  const startTimedDrill = () => {
    clearSessionCache();
    beginAttempt();
    setCachedSessionAvailable(null);
    setErrorMsg('');
    setIsRanked(true);
    setIsLoading(true);
    setArenaPhase('quiz');
  };

  /** Past UPSC questions: a filtered drill, or one year's paper from start to finish. */
  const startPyqSession = async (request: PyqSessionRequest) => {
    clearSessionCache();
    beginAttempt();
    setCachedSessionAvailable(null);
    setErrorMsg('');
    setIsRanked(false);
    const pace = request.pacingMode ?? pacingMode;
    setPacingMode(pace);
    setArenaPhase('quiz');
    setIsLoading(true);

    try {
      const response = await fetchWithAuth('/api/pyq-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: request.mode,
          subject: request.subject || 'All',
          year: request.year,
          era: request.era,
          cognitiveType: request.cognitiveType || 'All',
          q: request.q,
          count: request.count,
        }),
      });
      if (!response.ok) throw new Error(`Server returned status code ${response.status}`);
      const data = await response.json();
      if (data.error) throw new Error(data.error);

      const questionsList: Question[] = data.questions || [];
      if (questionsList.length === 0) {
        setErrorMsg('No past questions match these choices. Try a wider range of years or another question type.');
        setArenaPhase('intro');
        return;
      }

      const isPaper = request.mode === 'paper';
      const clock = isPaper && pace !== 'untimed' && typeof data.timeLimitSeconds === 'number' ? data.timeLimitSeconds : null;
      setQuestions(questionsList);
      setCurrentQuestionIndex(0);
      setSessionTitle(request.title || (isPaper ? `Prelims ${request.year} paper` : 'Past questions'));
      setSessionSource(isPaper ? 'pyq_paper' : 'pyq_drill');
      setPaperTimeLeft(clock);
      setPaperTotalSeconds(clock);
      saveActiveSessionMeta({ currentQuestionIndex: 0, isRanked: false, mode: 'training' });
    } catch (error: any) {
      setErrorMsg(`We couldn't load these past questions. ${error instanceof TypeError || !error.message ? 'Check your connection and try again.' : error.message}`);
      setArenaPhase('intro');
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartTargetedDrill = async () => {
    if (arenaConfig?.pyqFilters) {
      const { sessionType, ...filters } = arenaConfig.pyqFilters;
      await startPyqSession({ ...filters, mode: sessionType ?? 'drill', count: arenaConfig.questionCount, title: arenaConfig.title });
      return;
    }

    if (arenaConfig?.mode === 'mistake_drill') {
      clearSessionCache();
      beginAttempt();
      setCachedSessionAvailable(null);
      setIsRanked(false);
      setArenaPhase('quiz');
      setIsLoading(true);
      setErrorMsg('');

      try {
        const requestedIds = arenaConfig.questionIds ?? [];
        const targetCount = requestedIds.length > 0 ? requestedIds.length : arenaConfig.questionCount || 10;
        const response = await fetchWithAuth('/api/training-questions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pool: 'mistakes',
            questionIds: requestedIds.length > 0 ? requestedIds : undefined,
            subjects: arenaConfig.subjects ?? [],
            count: targetCount,
            userId,
            examTrack,
          }),
        });
        if (!response.ok) throw new Error(`Server returned status code ${response.status}`);
        const data = await response.json();
        if (data.error) throw new Error(data.error);

        const questionsList: Question[] = data.questions || [];
        if (questionsList.length === 0) {
          setErrorMsg(data.shortPoolMessage || 'No unresolved mistakes are available for this drill.');
          setArenaPhase('intro');
          return;
        }

        if (data.shortPool && requestedIds.length > 0 && questionsList.length < requestedIds.length) {
          setToastMsg(`Loaded ${questionsList.length} of ${requestedIds.length} missed questions.`);
        }

        setQuestions(questionsList);
        setCurrentQuestionIndex(0);
        setSessionTitle(arenaConfig.title || 'Mistake re-practice');
        saveActiveSessionMeta({
          currentQuestionIndex: 0,
          isRanked: false,
          mode: 'training',
        });
      } catch (error: any) {
        setErrorMsg(`We couldn't load your missed questions. ${error.message || 'Check your connection and try again.'}`);
        setArenaPhase('intro');
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (!isBriefDrill) {
      clearSessionCache();
    }
    beginAttempt();
    setCachedSessionAvailable(null);
    const drillIsRanked = arenaConfig?.isRanked ?? false;
    setIsRanked(drillIsRanked);
    setArenaPhase('quiz');
    setIsLoading(true);
    setErrorMsg('');

    try {
      const targetId = arenaConfig?.targetId || targetPillar?.id || '';
      const targetTitle = arenaConfig?.title || targetPillar?.title || targetId;
      const targetCount = arenaConfig?.questionCount || 10;

      let url = '';
      if (arenaConfig?.articleRef || arenaConfig?.editionDate) {
        const queryParams = new URLSearchParams();
        queryParams.append('examTrack', examTrack);
        queryParams.append('count', targetCount.toString());

        if (arenaConfig.editionDate) {
          queryParams.append('edition_date', arenaConfig.editionDate);
          queryParams.append('mode', 'edition');
        } else if (arenaConfig.articleRef) {
          const ref = arenaConfig.articleRef;
          const resolvedNodeId = ref.nodeId || targetId || 'CURRENT_AFFAIRS';
          queryParams.append('nodeId', resolvedNodeId);
          if (ref.topicLabel || targetTitle) {
            queryParams.append('subject', ref.topicLabel || targetTitle);
          }
          if (ref.hasQuiz) {
            queryParams.append('mode', 'article_first');
            if (ref.affairUrl) queryParams.append('affair_url', ref.affairUrl);
            if (ref.headline) queryParams.append('headline', ref.headline);
          } else {
            queryParams.append('mode', 'topic');
          }
        }
        url = `/api/current-affairs-quiz?${queryParams.toString()}`;
      } else {
        const queryParams = new URLSearchParams();
        if (userId) queryParams.append('userId', userId);
        queryParams.append('examTrack', examTrack);
        if (targetId) queryParams.append('pillar', targetId);
        if (targetTitle) queryParams.append('subject', targetTitle);
        queryParams.append('count', targetCount.toString());
        url = `/api/questions?${queryParams.toString()}`;
      }

      const response = await fetchWithAuth(url);
      if (!response.ok) throw new Error(`Server returned status code ${response.status}`);
      const data = await response.json();

      if (data.error) throw new Error(data.error);

      let questionsList = data.questions || [];
      if (questionsList.length === 0) {
        throw new Error('No questions found for this targeted drill.');
      }

      setQuestions(questionsList);
      setCurrentQuestionIndex(0);
      if (!isBriefDrill) {
        saveActiveSessionMeta({
          currentQuestionIndex: 0,
          isRanked: drillIsRanked,
          mode: drillIsRanked ? 'vanguard' : 'training',
        });
      }
    } catch (error: any) {
      setErrorMsg(`We couldn't load this drill. ${error.message || 'Check your connection and try again.'}`);
      setArenaPhase('intro');
    } finally {
      setIsLoading(false);
    }
  };

  // Drills opened from a brief, the Observatory, Profile Mistakes, or post-test Re-attempt go straight to question 1
  useEffect(() => {
    if (!arenaConfig?.autoStart || !(arenaConfig.articleRef || arenaConfig.pyqFilters || arenaConfig.mode === 'mistake_drill')) return;
    if (arenaPhase !== 'intro') return;
    const launchKey = arenaConfig.mode === 'mistake_drill'
      ? `mistake|${arenaConfig.title}|${(arenaConfig.questionIds || []).join(',')}`
      : arenaConfig.pyqFilters
        ? JSON.stringify(arenaConfig.pyqFilters)
        : `${arenaConfig.articleRef?.affairUrl || ''}|${arenaConfig.articleRef?.headline || ''}|${arenaConfig.articleRef?.nodeId || ''}|${arenaConfig.articleRef?.hasQuiz ? '1' : '0'}`;
    if (autoStartedLaunchRef.current === launchKey) return;
    autoStartedLaunchRef.current = launchKey;
    void handleStartTargetedDrill();
  }, [arenaConfig, arenaPhase]);

  /** Fills the subject list and picks the candidate's focus areas, once. */
  const loadSubjects = async () => {
    if (allSubjects.length > 0 || loadingSubjects) return;
    setLoadingSubjects(true);
    try {
      const { data } = await supabase
        .from('static_questions')
        .select('subject_category')
        .not('subject_category', 'is', null);

      if (data) {
        let unique = [...new Set(data.map((q: any) => q.subject_category).filter(Boolean))].sort() as string[];
        if (!unique.includes('Current Affairs')) {
          unique.push('Current Affairs');
        }
        setAllSubjects(unique);

        const activeTarget = arenaConfig?.targetId || targetPillar?.id || targetPillar?.title || '';
        let matched = false;

        if (activeTarget) {
          const directMatch = unique.filter((s) =>
            s.toLowerCase().includes(activeTarget.toLowerCase()) || activeTarget.toLowerCase().includes(s.toLowerCase())
          );
          if (directMatch.length > 0) {
            setSelectedSubjects(new Set(directMatch));
            matched = true;
          } else if (activeTarget.toUpperCase() === 'CURRENT_AFFAIRS') {
            setSelectedSubjects(new Set(['Current Affairs']));
            matched = true;
          }
        }

        if (!matched && candidatePreferences?.focusPillars && candidatePreferences.focusPillars.length > 0) {
          const pillars = candidatePreferences.focusPillars;
          const preselected = unique.filter((subj) => {
            const s = subj.toLowerCase();
            if (pillars.includes('gs2') && (s.includes('polity') || s.includes('governance') || s.includes('constitution') || s.includes('international') || s.includes('law'))) return true;
            if (pillars.includes('gs3') && (s.includes('economy') || s.includes('environment') || s.includes('science') || s.includes('tech') || s.includes('agriculture'))) return true;
            if (pillars.includes('gs1') && (s.includes('history') || s.includes('geography') || s.includes('culture') || s.includes('society'))) return true;
            if (pillars.includes('gs4') && (s.includes('ethics') || s.includes('integrity') || s.includes('aptitude'))) return true;
            if (pillars.includes('csat') && (s.includes('csat') || s.includes('reasoning') || s.includes('comprehension'))) return true;
            return false;
          });
          if (preselected.length > 0) {
            setSelectedSubjects(new Set(preselected));
          }
        }
      }
    } catch (err) {
      console.warn('Failed to fetch subjects:', err);
    } finally {
      setLoadingSubjects(false);
    }
  };

  const toggleSubject = (subject: string) => {
    setSelectedSubjects((prev) => {
      const next = new Set(prev);
      if (next.has(subject)) next.delete(subject);
      else next.add(subject);
      return next;
    });
  };

  const startTraining = async () => {
    if (practicePool === 'unseen' && selectedSubjects.size === 0) return;

    clearSessionCache();
    beginAttempt();
    setCachedSessionAvailable(null);
    setErrorMsg('');
    setIsRanked(false);
    setArenaPhase('quiz');
    setIsLoading(true);

    try {
      const response = await fetchWithAuth('/api/training-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjects: Array.from(selectedSubjects),
          count: trainingLength,
          userId,
          examTrack,
          source: practiceSource,
          pool: practicePool,
          yearFrom,
          yearTo,
          difficulty,
        }),
      });

      if (!response.ok) throw new Error(`Server returned ${response.status}`);

      const data = await response.json();
      const questionsList = data.questions || [];

      if (data.shortPool && questionsList.length > 0) {
        setToastMsg(
          practicePool === 'mistakes'
            ? `Only ${questionsList.length} unresolved ${questionsList.length === 1 ? 'mistake matches' : 'mistakes match'} these choices.`
            : `Only ${questionsList.length} new ${questionsList.length === 1 ? 'question fits' : 'questions fit'} these choices.`
        );
      } else if (data.isBackfilled) {
        if (!localStorage.getItem('tark_backfill_seen')) {
          localStorage.setItem('tark_backfill_seen', 'true');
          setToastMsg('Your subjects ran short, so we added a few from nearby topics.');
        }
      }

      if (questionsList.length === 0) {
        setErrorMsg(
          practicePool === 'mistakes'
            ? data.shortPoolMessage || 'No unresolved mistakes match these choices. Try more subjects or switch to New questions.'
            : practiceSource !== 'all' || yearFrom !== null || yearTo !== null || difficulty !== 'all'
              ? 'No new questions fit these choices. Try more years, another difficulty or more subjects.'
              : 'No questions found for the selected subjects.'
        );
        setIsLoading(false);
        setArenaPhase('intro');
        return;
      }

      setQuestions(questionsList);
      if (practicePool === 'mistakes') {
        setSessionTitle('Mistake re-practice');
      }
      saveActiveSessionMeta({
        currentQuestionIndex: 0,
        isRanked: false,
        mode: 'training',
      });
      setIsLoading(false);
    } catch (err: any) {
      setErrorMsg(`We couldn't load your questions. ${err.message || 'Check your connection and try again.'}`);
      setIsLoading(false);
      setArenaPhase('intro');
    }
  };

  // Fetch questions for ranked Vanguard
  useEffect(() => {
    if (arenaPhase !== 'quiz') return;
    if (!isRanked) return;
    if (questions.length > 0) return;

    const fetchQuestions = async () => {
      setIsLoading(true);
      setErrorMsg('');
      try {
        const queryParams = new URLSearchParams();
        if (userId) queryParams.append('userId', userId);
        queryParams.append('examTrack', examTrack);
        if (targetPillar?.id) {
          queryParams.append('pillar', targetPillar.id);
          queryParams.append('subject', targetPillar.title || targetPillar.id);
        }

        const url = `/api/questions?${queryParams.toString()}`;
        const response = await fetchWithAuth(url);
        if (!response.ok) throw new Error(`Server returned status code ${response.status}`);
        const data = await response.json();

        if (data.error) throw new Error(data.error);

        let questionsList = data.questions || [];
        if (questionsList.length === 0) {
          questionsList = (staticQuestionsData.questions || []).map((q: any, i: number) => ({
            id: q.id || `static_${i + 1}`,
            exam_origin_tag: q.exam_origin_tag || 'UPSC CSE Practice',
            subject_category: q.subject_category || 'General Studies',
            difficulty_level: q.difficulty_level || 'medium',
            question_text: q.question_text,
            options_matrix: q.options_matrix,
            conceptual_explanation: q.conceptual_explanation,
          }));
        }

        if (questionsList.length === 0) {
          setErrorMsg('No questions are available right now. Please try again in a few minutes.');
          setIsLoading(false);
          return;
        }

        const shuffled = [...questionsList].sort(() => 0.5 - Math.random());
        const selected = shuffled.slice(0, 25);
        setQuestions(selected);

        saveActiveSessionMeta({
          currentQuestionIndex: 0,
          isRanked: true,
          mode: 'vanguard',
        });
      } catch (error: any) {
        const fallbackList = (staticQuestionsData.questions || []).map((q: any, i: number) => ({
          id: q.id || `static_${i + 1}`,
          exam_origin_tag: q.exam_origin_tag || 'UPSC CSE Practice',
          subject_category: q.subject_category || 'General Studies',
          difficulty_level: q.difficulty_level || 'medium',
          question_text: q.question_text,
          options_matrix: q.options_matrix,
          conceptual_explanation: q.conceptual_explanation,
        }));

        if (fallbackList.length > 0) {
          const shuffled = [...fallbackList].sort(() => 0.5 - Math.random());
          setQuestions(shuffled.slice(0, 25));
          saveActiveSessionMeta({
            currentQuestionIndex: 0,
            isRanked: true,
            mode: 'vanguard',
          });
        } else {
          setErrorMsg(`We couldn't load the test. ${error.message || 'Check your connection and try again.'}`);
        }
      } finally {
        setIsLoading(false);
      }
    };

    fetchQuestions();
  }, [arenaPhase, userId, isRanked, questions.length]);

  // Persist session to cache (skip for brief/edition drills so ranked vanguard sessions are never overwritten)
  useEffect(() => {
    if (isBriefDrill) return;
    if (arenaPhase !== 'quiz') return;
    if (questions.length === 0) return;
    if (quizSubmitted) return;
    saveSessionToCache({
      questions,
      currentQuestionIndex,
      userAnswers,
      timeouts,
      timeLeftMap,
      timeSpentMap,
      quizSubmitted,
      explanationCache,
      revealedAnswers,
      loadingExplanationMap,
      savedInsightIds: Array.from(savedInsightIds),
      userId,
      isRanked,
      pendingAnswersMap,
      lockedMap,
      markedForReviewMap,
      eliminatedOptionsMap,
      pacingMode,
      clientAttemptId,
      pendingSubmit,
      paperTimeLeft,
      paperTotalSeconds,
      sessionTitle,
      sessionSource,
    });
    saveActiveSessionMeta({
      currentQuestionIndex,
      isRanked,
      mode: isRanked ? 'vanguard' : 'training',
    });
  }, [
    arenaPhase,
    questions,
    currentQuestionIndex,
    userAnswers,
    timeouts,
    timeLeftMap,
    timeSpentMap,
    quizSubmitted,
    explanationCache,
    revealedAnswers,
    loadingExplanationMap,
    savedInsightIds,
    userId,
    isRanked,
    pendingAnswersMap,
    lockedMap,
    markedForReviewMap,
    eliminatedOptionsMap,
    pacingMode,
    clientAttemptId,
    pendingSubmit,
    paperTimeLeft,
    paperTotalSeconds,
    sessionTitle,
    sessionSource,
  ]);

  useEffect(() => {
    const isQuizActive = arenaPhase === 'quiz' && questions.length > 0 && !quizSubmitted;
    onTestStatusChange?.(isQuizActive);
    return () => {
      onTestStatusChange?.(false);
    };
  }, [arenaPhase, questions.length, quizSubmitted, onTestStatusChange]);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(''), 3500);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  const currentQuestion = questions[currentQuestionIndex];
  const currentQuestionId = currentQuestion?.id;

  const defaultTimeForQuestion =
    pacingMode === 'blitz' ? 20 : pacingMode === 'standard' ? (arenaConfig?.timePerQuestionSeconds || 60) : 999999;

  // Timer interval loop. It stops while offline, while sending, and while a failed submission is on screen.
  const timerPaused = isOffline || isSubmitting || pendingSubmit;
  useEffect(() => {
    if (arenaPhase !== 'quiz' || isLoading || errorMsg || questions.length === 0 || !currentQuestionId || quizSubmitted || timerPaused) return;

    // One clock for a whole past paper. It keeps running while an answer is being read, as it would in the hall.
    if (paperTimeLeft !== null) {
      if (paperTimeLeft <= 0) {
        void finishArena();
        return;
      }
      const clock = setInterval(() => {
        setPaperTimeLeft((prev) => (prev === null ? null : Math.max(0, prev - 1)));
        setTimeSpentMap((prev) => ({ ...prev, [currentQuestionId]: (prev[currentQuestionId] || 0) + 1 }));
      }, 1000);
      return () => clearInterval(clock);
    }

    const isCurrentlyLocked = !!lockedMap[currentQuestionId];
    if (isCurrentlyLocked) return;

    if (pacingMode === 'untimed') {
      const timer = setInterval(() => {
        setTimeSpentMap((prev) => ({
          ...prev,
          [currentQuestionId]: (prev[currentQuestionId] || 0) + 1,
        }));
      }, 1000);
      return () => clearInterval(timer);
    }

    const currentTimeLeft = timeLeftMap[currentQuestionId] !== undefined ? timeLeftMap[currentQuestionId] : defaultTimeForQuestion;

    if (currentTimeLeft <= 0) {
      setLockedMap((prev) => ({ ...prev, [currentQuestionId]: true }));
      setTimeouts((prev) => ({ ...prev, [currentQuestionId]: true }));
      return;
    }

    const timer = setInterval(() => {
      setTimeLeftMap((prev) => ({
        ...prev,
        [currentQuestionId]: Math.max(0, (prev[currentQuestionId] !== undefined ? prev[currentQuestionId] : defaultTimeForQuestion) - 1),
      }));
      setTimeSpentMap((prev) => ({
        ...prev,
        [currentQuestionId]: (prev[currentQuestionId] || 0) + 1,
      }));
    }, 1000);

    return () => clearInterval(timer);
  }, [arenaPhase, currentQuestionId, timeLeftMap, lockedMap, isLoading, errorMsg, questions, quizSubmitted, timerPaused, paperTimeLeft, pacingMode, defaultTimeForQuestion]);

  const loadExplanation = async (question: Question) => {
    const id = question.id;
    if (explanationInFlightRef.current.has(id)) return;
    explanationInFlightRef.current.add(id);
    setLoadingExplanationMap((prev) => ({ ...prev, [id]: true }));
    setExplanationErrorMap((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });

    try {
      const result = await requestQuestionExplanation(fetchWithAuth, { question: question.question_text, questionId: id, userId });
      if (result.correctOption) setRevealedAnswers((prev) => ({ ...prev, [id]: result.correctOption! }));
      setExplanationCache((prev) => ({ ...prev, [id]: result.explanation }));
      setQuestions((prevQ) => prevQ.map((q) => (q.id === id ? { ...q, ai_insights: result.explanation, is_generated: q.is_generated ?? true } : q)));
    } catch (err) {
      if (err instanceof ExplanationRequestError) {
        if (err.correctOption) setRevealedAnswers((prev) => ({ ...prev, [id]: err.correctOption! }));
        if (err.status === 401) {
          setExplanationAuthRequiredMap((prev) => ({ ...prev, [id]: true }));
          return;
        }
      }
      console.error('Insight fetch failure:', err);
      const message = err instanceof ExplanationRequestError ? err.message : 'Check your connection and try again.';
      setExplanationErrorMap((prev) => ({ ...prev, [id]: message }));
    } finally {
      explanationInFlightRef.current.delete(id);
      setLoadingExplanationMap((prev) => ({ ...prev, [id]: false }));
    }
  };

  const retryExplanation = (questionId?: string) => {
    const target = questions.find((q) => q.id === (questionId || currentQuestionId));
    if (target) void loadExplanation(target);
  };

  // Loads the marked answer and its explanation once a question is locked. A failure waits for Retry.
  useEffect(() => {
    if (arenaPhase !== 'quiz') return;
    if (!currentQuestionId || !currentQuestion || quizSubmitted) return;

    const questionIsLocked = !!lockedMap[currentQuestionId] || !!timeouts[currentQuestionId];
    const revealed = Boolean(revealedAnswers[currentQuestionId]);

    if (questionIsLocked && currentQuestion.ai_insights && revealed) {
      const insights = currentQuestion.ai_insights;
      // Hand back the same object when nothing changed, or this effect sets itself off again forever.
      setExplanationCache((prev) => (prev[currentQuestionId] === insights ? prev : { ...prev, [currentQuestionId]: insights }));
      return;
    }

    if (
      shouldFetchExplanation({
        questionIsLocked,
        hasAiInsights: Boolean(currentQuestion.ai_insights) && revealed,
        hasCachedExplanation: Boolean(explanationCache[currentQuestionId]) && revealed,
        hasError: Boolean(explanationErrorMap[currentQuestionId] || explanationAuthRequiredMap[currentQuestionId]),
      })
    ) {
      void loadExplanation(currentQuestion);
    }
  }, [arenaPhase, currentQuestionId, lockedMap, timeouts, quizSubmitted, currentQuestion, explanationCache, revealedAnswers, explanationErrorMap, explanationAuthRequiredMap, userId]);

  const handleSelect = (key: string) => {
    if (!currentQuestionId) return;
    const alreadyLocked = !!lockedMap[currentQuestionId] || !!timeouts[currentQuestionId] || quizSubmitted;
    if (alreadyLocked) return;
    setPendingAnswersMap((prev) => ({ ...prev, [currentQuestionId]: key }));
  };

  const handleLock = () => {
    if (!currentQuestionId) return;
    const pending = pendingAnswersMap[currentQuestionId];
    if (!pending) return;

    setUserAnswers((prev) => ({ ...prev, [currentQuestionId]: pending }));
    setLockedMap((prev) => ({ ...prev, [currentQuestionId]: true }));
    if (!isBriefDrill) {
      saveActiveSessionMeta({
        currentQuestionIndex,
        isRanked,
        mode: isRanked ? 'vanguard' : 'training',
      });
    }
  };

  const handleToggleStrike = (optionKey: string) => {
    if (!currentQuestionId) return;
    const isCurrentlyLocked = !!lockedMap[currentQuestionId] || !!timeouts[currentQuestionId] || quizSubmitted;
    if (isCurrentlyLocked) return;

    setEliminatedOptionsMap((prev) => {
      const currentList = prev[currentQuestionId] || [];
      const isAlreadyStruck = currentList.includes(optionKey);
      const nextList = isAlreadyStruck
        ? currentList.filter((k) => k !== optionKey)
        : [...currentList, optionKey];
      return {
        ...prev,
        [currentQuestionId]: nextList,
      };
    });
  };

  const handlePrevious = () => {
    if (currentQuestionIndex <= 0) return;
    setCurrentQuestionIndex((prev) => prev - 1);
    if (!isBriefDrill) {
      saveActiveSessionMeta({
        currentQuestionIndex: currentQuestionIndex - 1,
        isRanked,
        mode: isRanked ? 'vanguard' : 'training',
      });
    }
  };

  const handleNext = () => {
    if (!currentQuestionId) return;

    const pending = pendingAnswersMap[currentQuestionId];
    if (pending && !userAnswers[currentQuestionId]) {
      setUserAnswers((prev) => ({ ...prev, [currentQuestionId]: pending }));
    }

    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
      if (!isBriefDrill) {
        saveActiveSessionMeta({
          currentQuestionIndex: currentQuestionIndex + 1,
          isRanked,
          mode: isRanked ? 'vanguard' : 'training',
        });
      }
    } else {
      finishArena();
    }
  };

  const toggleMarkForReview = (questionId?: string) => {
    const id = questionId || currentQuestionId;
    if (!id) return;
    setMarkedForReviewMap((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleSkip = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
      if (!isBriefDrill) {
        saveActiveSessionMeta({
          currentQuestionIndex: currentQuestionIndex + 1,
          isRanked,
          mode: isRanked ? 'vanguard' : 'training',
        });
      }
    }
  };

  const handleConfirmAbandon = () => {
    setShowAbandonModal(false);
    if (!isBriefDrill) {
      clearSessionCache();
      try {
        localStorage.removeItem(SESSION_STORAGE_KEY);
        localStorage.removeItem(ACTIVE_SESSION_KEY);
        localStorage.removeItem(RESULTS_STORAGE_KEY);
      } catch {}
    }
    setCachedSessionAvailable(null);
    setArenaPhase('intro');
    setQuestions([]);
    setCurrentQuestionIndex(0);
    setUserAnswers({});
    setTimeouts({});
    setTimeLeftMap({});
    setTimeSpentMap({});
    setQuizSubmitted(false);
    setExplanationCache({});
    setRevealedAnswers({});
    setLoadingExplanationMap({});
    beginAttempt();
    setSavedInsightIds(new Set());
    setPendingAnswersMap({});
    setLockedMap({});
    setMarkedForReviewMap({});
    onTestStatusChange?.(false);
    const origin = arenaConfig?.originTab || 'arena';
    if (onReturnToDashboard) onReturnToDashboard(origin);
  };

  const toggleBookmark = async () => {
    if (!currentQuestionId || !userId) return;

    const qId = String(currentQuestionId);
    const isSaved = savedInsightIds.has(qId);
    const rawInsight = explanationCache[currentQuestionId] || currentQuestion.ai_insights || currentQuestion.conceptual_explanation || '';
    const insightText = formatInsightToText(rawInsight, currentQuestion.conceptual_explanation);

    if (!insightText) return;

    setBookmarkToggling((prev) => ({ ...prev, [qId]: true }));

    try {
      if (isSaved) {
        const res = await fetchWithAuth('/api/bookmark', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, questionId: currentQuestionId, action: 'delete' }),
        });
        if (!res.ok) throw new Error(`Bookmark delete failed (${res.status})`);
        setSavedInsightIds((prev) => {
          const next = new Set(prev);
          next.delete(qId);
          return next;
        });
        setToastMsg('Removed from your saved notes.');
      } else {
        const res = await fetchWithAuth('/api/bookmark', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId,
            questionId: currentQuestionId,
            questionText: currentQuestion.question_text,
            insightText,
            action: 'save',
          }),
        });
        if (!res.ok) throw new Error(`Bookmark save failed (${res.status})`);
        setSavedInsightIds((prev) => new Set(prev).add(qId));
        setToastMsg('Saved to your profile.');
      }
    } catch (err) {
      console.error('Bookmark toggle fail:', err);
      setToastMsg(isSaved ? 'Could not remove bookmark. Please try again.' : 'Could not save note. Please try again.');
    } finally {
      setBookmarkToggling((prev) => ({ ...prev, [qId]: false }));
    }
  };

  const resolvedContextTag =
    sessionTitle || arenaConfig?.contextTag || arenaConfig?.title || (targetPillar ? `${targetPillar.title} Review` : undefined);

  const localStats = () =>
    computeLocalArenaStats({
      questions,
      currentQuestionId,
      pendingAnswersMap,
      userAnswers,
      timeouts,
      revealedAnswers,
      timeSpentMap,
      eliminatedOptionsMap,
    });

  const finishArena = async () => {
    if (submitInFlightRef.current) return;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      submitWhenOnlineRef.current = true;
      setPendingSubmit(true);
      setSubmitError({ kind: 'network', message: 'You are offline. Your test will be sent as soon as you are back online.' });
      return;
    }

    const { answers, totalTime, finalSubjectStats, fiftyFiftyCalls } = localStats();

    await submitArenaQuiz({
      submitInFlightRef,
      fetcher: fetchWithAuth,
      payload: {
        userId,
        clientAttemptId,
        answers,
        timeouts,
        timeSpentMap,
        questions: questions.map((q) => ({ id: q.id, subject_category: q.subject_category })),
        subjectStats: finalSubjectStats,
        totalTimeSeconds: totalTime,
        isRanked,
        eliminatedOptions: eliminatedOptionsMap,
        fiftyFiftyCalls,
      },
      onStart: () => {
        submitWhenOnlineRef.current = false;
        setSubmitError(null);
        setIsSubmitting(true);
        setIsLoading(true);
      },
      onSuccess: (result) => {
        setIsSubmitting(false);
        setPendingSubmit(false);
        setPendingSubmitReady(false);
        setQuizSubmitted(true);
        if (!isBriefDrill) clearSessionCache();

        if (arenaConfig?.articleRef?.affairUrl) {
          const articleQ = questions.find((q) => q.source_kind === 'article_mcq');
          const articleSelected = articleQ ? answers[articleQ.id] : undefined;
          const articleRevealed = articleQ ? revealedAnswers[articleQ.id]?.trim() : undefined;
          recordArticleQuizCompletion({
            affairUrl: arenaConfig.articleRef.affairUrl,
            questionId: articleQ?.id,
            correct: result.stats.correct,
            total: questions.length,
            articleCorrect: articleSelected && articleRevealed ? articleSelected === articleRevealed : undefined,
          });
        }
        if (arenaConfig?.editionDate) {
          recordEditionQuizCompletion({
            editionDate: arenaConfig.editionDate,
            correct: result.stats.correct,
            total: questions.length,
          });
        }

        const resultsData: CachedResults['resultsData'] = {
          correct: result.stats.correct,
          incorrect: result.stats.incorrect,
          unattempted: result.stats.unattempted,
          totalTimeSeconds: result.stats.totalTimeSeconds,
          subjectStats: result.stats.subjectStats,
          isRanked,
          contextTag: resolvedContextTag,
          // A guest's test is marked but not kept.
          isUnsaved: result.guest === true || undefined,
        };

        const reviewMeta: ArenaReviewMeta = {
          sessionId: result.sessionId || undefined,
          sessionKind: isRanked ? 'drill' : 'practice',
          reviewItems: Array.isArray(result.reviewItems) ? result.reviewItems : undefined,
        };

        const toCache: CachedResults = { status: 'reviewing', resultsData, percentile: result.percentile, ...reviewMeta };
        try {
          localStorage.setItem(RESULTS_STORAGE_KEY, JSON.stringify(toCache));
        } catch {
          // Too big for this browser: keep the session id and load the solutions from the server instead.
          try {
            localStorage.setItem(RESULTS_STORAGE_KEY, JSON.stringify({ ...toCache, reviewItems: undefined }));
          } catch {}
        }

        onComplete(resultsData, result.percentile, reviewMeta);
      },
      onFailure: (_message, err) => {
        console.error('Test submission failed; the answers are kept:', err);
        const failure = describeSubmitFailure(err);
        submitWhenOnlineRef.current = failure.kind === 'network';
        setIsSubmitting(false);
        setIsLoading(false);
        setPendingSubmit(true);
        setPendingSubmitReady(false);
        setSubmitError(failure);
      },
    });
  };

  // A test that failed because the connection dropped goes out once when it is back. The attempt id makes that safe.
  useEffect(() => {
    if (!isOffline && submitWhenOnlineRef.current && arenaPhase === 'quiz' && questions.length > 0) {
      submitWhenOnlineRef.current = false;
      void finishArena();
    }
  }, [isOffline]);

  /** Goes back to the questions with every answer kept, and lets the countdown run again. */
  const dismissSubmitError = () => {
    submitWhenOnlineRef.current = false;
    setSubmitError(null);
    setPendingSubmit(false);
    setPendingSubmitReady(false);
  };

  /** Results from the answers this device could check. Nothing is saved and the test can still be sent later. */
  const viewLocalPreview = () => {
    const stats = localStats();
    setSubmitError(null);
    onComplete(
      {
        correct: stats.correctCount,
        incorrect: stats.incorrectCount,
        unattempted: stats.unattemptedCount,
        totalTimeSeconds: stats.totalTime,
        subjectStats: stats.finalSubjectStats,
        isRanked,
        contextTag: resolvedContextTag,
        isUnsaved: true,
        uncheckedCount: stats.uncheckedCount,
      },
      0
    );
  };
  const canPreviewLocally = questions.some((q) => revealedAnswers[q.id]);

  // Keyboard Shortcuts during Arena Quiz
  useEffect(() => {
    if (arenaPhase !== 'quiz') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (document.querySelector('[role="dialog"]')) return;
      // Enter and Space belong to whichever button has focus. The answer rows are the exception:
      // there, Enter moves the test along.
      const control = target?.closest('button, a, [role="button"]');
      if ((e.key === 'Enter' || e.key === ' ') && control && !(e.key === 'Enter' && control.getAttribute('role') === 'radio')) return;

      const key = e.key.toUpperCase();
      const code = e.code;

      if (e.shiftKey) {
        if (code === 'KeyA' || key === 'A') {
          e.preventDefault();
          handleToggleStrike('A');
          return;
        } else if (code === 'KeyB' || key === 'B') {
          e.preventDefault();
          handleToggleStrike('B');
          return;
        } else if (code === 'KeyC' || key === 'C') {
          e.preventDefault();
          handleToggleStrike('C');
          return;
        } else if (code === 'KeyD' || key === 'D') {
          e.preventDefault();
          handleToggleStrike('D');
          return;
        }
      }

      if (key === 'A' || code === 'KeyA' || key === '1' || code === 'Digit1' || code === 'Numpad1') {
        e.preventDefault();
        handleSelect('A');
      } else if (key === 'B' || code === 'KeyB' || key === '2' || code === 'Digit2' || code === 'Numpad2') {
        e.preventDefault();
        handleSelect('B');
      } else if (key === 'C' || code === 'KeyC' || key === '3' || code === 'Digit3' || code === 'Numpad3') {
        e.preventDefault();
        handleSelect('C');
      } else if (key === 'D' || code === 'KeyD' || key === '4' || code === 'Digit4' || code === 'Numpad4') {
        e.preventDefault();
        handleSelect('D');
      } else if (key === 'L' || code === 'KeyL') {
        e.preventDefault();
        handleLock();
      } else if (key === 'ARROWLEFT' || code === 'ArrowLeft' || key === 'P' || code === 'KeyP') {
        e.preventDefault();
        handlePrevious();
      } else if (key === 'ARROWRIGHT' || code === 'ArrowRight' || key === 'N' || code === 'KeyN') {
        e.preventDefault();
        handleNext();
      } else if (key === 'ENTER' || code === 'Enter' || key === ' ' || code === 'Space') {
        e.preventDefault();
        if (currentQuestionId) {
          const pending = pendingAnswersMap[currentQuestionId];
          const locked = lockedMap[currentQuestionId];
          if (pending && !locked) {
            handleLock();
          } else {
            handleNext();
          }
        }
      } else if (key === 'M' || code === 'KeyM') {
        e.preventDefault();
        toggleBookmark();
      } else if (key === 'ESCAPE' || code === 'Escape') {
        e.preventDefault();
        setShowAbandonModal(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [arenaPhase, currentQuestionId, pendingAnswersMap, lockedMap, currentQuestionIndex, questions.length]);

  return {
    arenaPhase,
    setArenaPhase,
    cachedSessionAvailable,
    examTrack,
    setExamTrack,
    pacingMode,
    setPacingMode,
    showAbandonModal,
    setShowAbandonModal,
    userLimits,
    questions,
    currentQuestionIndex,
    setCurrentQuestionIndex,
    isLoading,
    errorMsg,
    setErrorMsg,
    userAnswers,
    timeouts,
    timeLeftMap,
    timeSpentMap,
    quizSubmitted,
    pendingAnswersMap,
    lockedMap,
    explanationCache,
    revealedAnswers,
    loadingExplanationMap,
    explanationAuthRequiredMap,
    explanationErrorMap,
    retryExplanation,
    isOffline,
    isSubmitting,
    timerPaused,
    submitError,
    pendingSubmitReady,
    dismissSubmitError,
    viewLocalPreview,
    canPreviewLocally,
    answersKeptOnDevice: !isBriefDrill,
    savedInsightIds,
    bookmarkToggling,
    toastMsg,
    isRanked,
    allSubjects,
    selectedSubjects,
    setSelectedSubjects,
    trainingLength,
    setTrainingLength,
    practiceSource,
    setPracticeSource,
    practicePool,
    setPracticePool,
    yearFrom,
    setYearFrom,
    yearTo,
    setYearTo,
    difficulty,
    setDifficulty,
    loadingSubjects,
    currentQuestion,
    currentQuestionId,
    defaultTimeForQuestion,
    handleResumeSavedSession,
    handleDiscardSavedSession,
    handleStartTargetedDrill,
    toggleSubject,
    startTraining,
    startTimedDrill,
    startPyqSession,
    paperTimeLeft,
    paperTotalSeconds,
    sessionTitle,
    loadSubjects,
    finishTest: finishArena,
    handleSelect,
    handleLock,
    handlePrevious,
    handleNext,
    handleSkip,
    markedForReviewMap,
    toggleMarkForReview,
    handleConfirmAbandon,
    toggleBookmark,
    eliminatedOptionsMap,
    handleToggleStrike,
  };
}
