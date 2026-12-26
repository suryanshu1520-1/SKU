import { useState, useEffect, useCallback, useRef } from 'react';
import { fetchWithAuth } from '../../lib/api';
import { supabase } from '../../lib/supabase';
import staticQuestionsData from '../../data/static-subject-questions.json';
import { formatInsightToText } from '../shared';
import type { Question, CandidatePreferences, ArenaLaunchConfig } from '../../types';

export const SESSION_STORAGE_KEY = 'tark_arena_session';
export const ACTIVE_SESSION_KEY = 'tark_active_session';
export const RESULTS_STORAGE_KEY = 'tark_arena_results';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isAuthenticatedUserId(userId: string): boolean {
  return Boolean(userId && UUID_PATTERN.test(userId));
}

function generateAttemptId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `attempt_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

export interface CachedSession {
  clientAttemptId?: string;
  updatedAt?: string;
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
}

export type PacingMode = 'standard' | 'blitz' | 'untimed';

export interface ActiveSessionMeta {
  currentQuestionIndex: number;
  isRanked: boolean;
  mode: 'vanguard' | 'training';
}

export interface CachedResults {
  status: 'reviewing';
  resultsData: {
    correct: number;
    incorrect: number;
    unattempted: number;
    totalTimeSeconds: number;
    subjectStats: Record<string, { correct: number; total: number; missedQuestions?: string[] }>;
    isRanked?: boolean;
    contextTag?: string;
  };
  percentile: number;
}

export function saveSessionToCache(data: Partial<CachedSession>) {
  try {
    const existing = loadSessionFromCache() || {};
    const merged = { ...existing, ...data };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(merged));
  } catch (e) {
    console.warn("Failed to save arena session cache:", e);
  }
}

export function loadSessionFromCache(): CachedSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CachedSession;
  } catch (e) {
    console.warn("Failed to load arena session cache:", e);
    return null;
  }
}

export function clearSessionCache() {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem(ACTIVE_SESSION_KEY);
  } catch (e) {
    console.warn("Failed to clear arena session cache:", e);
  }
}

export function saveActiveSessionMeta(meta: ActiveSessionMeta) {
  try {
    localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(meta));
  } catch (e) {
    console.warn("Failed to save active session meta:", e);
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
    },
    percentile: number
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

  // Idempotency, offline pause, and submission retry states
  const [clientAttemptId, setClientAttemptId] = useState<string>(() => generateAttemptId());
  const [isOffline, setIsOffline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? !navigator.onLine : false));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState('');
  const [hasQueuedSubmission, setHasQueuedSubmission] = useState(false);
  const isSubmittingRef = useRef(false);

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

  // Track browser online/offline state for auto-pause and queued submission replay
  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  // Check for cached results or active session (local + server checkpoint) on mount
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
        },
        cached.percentile
      );
      return;
    }

    let localCandidate: CachedSession | null = null;
    const activeMeta = loadActiveSessionMeta();
    if (activeMeta) {
      const fullCached = loadSessionFromCache();
      if (fullCached && fullCached.userId === userId && fullCached.questions.length > 0 && !fullCached.quizSubmitted) {
        if (arenaConfig?.autoStart || (targetPillar && targetPillar.id)) {
          clearSessionCache();
          setCachedSessionAvailable(null);
        } else {
          localCandidate = fullCached;
          setCachedSessionAvailable(fullCached);
        }
      }
    }

    // For authenticated users, also check the server checkpoint so cross-device or cleared-storage resume works
    if (!isAuthenticatedUserId(userId) || arenaConfig?.autoStart || (targetPillar && targetPillar.id)) {
      return;
    }

    let cancelled = false;
    fetchWithAuth('/api/quiz-checkpoint')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.checkpoint) return;
        const cp = data.checkpoint;
        if (!Array.isArray(cp.questions) || cp.questions.length === 0) return;

        const serverUpdatedMs = cp.updatedAt ? Date.parse(cp.updatedAt) : 0;
        const localUpdatedMs = localCandidate?.updatedAt ? Date.parse(localCandidate.updatedAt) : 0;

        if (!localCandidate || serverUpdatedMs > localUpdatedMs) {
          const restored: CachedSession = {
            clientAttemptId: cp.clientAttemptId || generateAttemptId(),
            updatedAt: cp.updatedAt,
            questions: cp.questions,
            currentQuestionIndex: cp.currentQuestionIndex || 0,
            userAnswers: cp.userAnswers || {},
            timeouts: cp.timeouts || {},
            timeLeftMap: cp.timeLeftMap || {},
            timeSpentMap: cp.timeSpentMap || {},
            quizSubmitted: false,
            explanationCache: {},
            revealedAnswers: cp.revealedAnswers || {},
            loadingExplanationMap: {},
            savedInsightIds: [],
            userId,
            isRanked: Boolean(cp.isRanked),
            pendingAnswersMap: cp.pendingAnswersMap || {},
            lockedMap: cp.lockedMap || {},
            markedForReviewMap: cp.markedForReviewMap || {},
            eliminatedOptionsMap: cp.eliminatedOptionsMap || {},
            pacingMode: cp.pacingMode || 'standard',
          };
          setCachedSessionAvailable(restored);
        }
      })
      .catch((err) => console.warn('Failed to fetch server quiz checkpoint:', err));

    return () => {
      cancelled = true;
    };
  }, [userId, onComplete, arenaConfig?.autoStart, targetPillar]);

  const clearServerCheckpoint = useCallback(() => {
    if (!isAuthenticatedUserId(userId)) return;
    void fetchWithAuth('/api/quiz-checkpoint', { method: 'DELETE' }).catch(() => {});
  }, [userId]);

  const handleResumeSavedSession = () => {
    if (!cachedSessionAvailable) return;
    setClientAttemptId(cachedSessionAvailable.clientAttemptId || generateAttemptId());
    setQuestions(cachedSessionAvailable.questions);
    setCurrentQuestionIndex(cachedSessionAvailable.currentQuestionIndex);
    setUserAnswers(cachedSessionAvailable.userAnswers);
    setTimeouts(cachedSessionAvailable.timeouts);
    setTimeLeftMap(cachedSessionAvailable.timeLeftMap);
    setTimeSpentMap(cachedSessionAvailable.timeSpentMap);
    setQuizSubmitted(cachedSessionAvailable.quizSubmitted);
    setExplanationCache(cachedSessionAvailable.explanationCache || {});
    if (cachedSessionAvailable.revealedAnswers) setRevealedAnswers(cachedSessionAvailable.revealedAnswers);
    setLoadingExplanationMap({});
    setExplanationErrorMap({});
    setSavedInsightIds(new Set(cachedSessionAvailable.savedInsightIds || []));
    setIsRanked(cachedSessionAvailable.isRanked);
    if (cachedSessionAvailable.pendingAnswersMap) setPendingAnswersMap(cachedSessionAvailable.pendingAnswersMap);
    if (cachedSessionAvailable.lockedMap) setLockedMap(cachedSessionAvailable.lockedMap);
    if (cachedSessionAvailable.markedForReviewMap) setMarkedForReviewMap(cachedSessionAvailable.markedForReviewMap);
    if (cachedSessionAvailable.eliminatedOptionsMap) setEliminatedOptionsMap(cachedSessionAvailable.eliminatedOptionsMap);
    if (cachedSessionAvailable.pacingMode) setPacingMode(cachedSessionAvailable.pacingMode);
    setErrorMsg('');
    setSubmissionError('');
    setHasQueuedSubmission(false);
    setIsLoading(false);
    setArenaPhase('quiz');
    setCachedSessionAvailable(null);
  };

  const handleDiscardSavedSession = () => {
    clearSessionCache();
    clearServerCheckpoint();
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
    clearServerCheckpoint();
    setClientAttemptId(generateAttemptId());
    setSubmissionError('');
    setHasQueuedSubmission(false);
    setExplanationErrorMap({});
    setCachedSessionAvailable(null);
    setErrorMsg('');
    setIsRanked(true);
    setIsLoading(true);
    setArenaPhase('quiz');
  };

  const handleStartTargetedDrill = async () => {
    clearSessionCache();
    clearServerCheckpoint();
    setClientAttemptId(generateAttemptId());
    setSubmissionError('');
    setHasQueuedSubmission(false);
    setExplanationErrorMap({});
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

      const queryParams = new URLSearchParams();
      if (userId) queryParams.append('userId', userId);
      queryParams.append('examTrack', examTrack);
      if (targetId) queryParams.append('pillar', targetId);
      if (targetTitle) queryParams.append('subject', targetTitle);
      queryParams.append('count', targetCount.toString());

      const url = `/api/questions?${queryParams.toString()}`;
      const response = await fetchWithAuth(url);
      if (!response.ok) throw new Error(`Server returned status code ${response.status}`);
      const data = await response.json();

      if (data.error) throw new Error(data.error);

      let questionsList = data.questions || [];
      if (questionsList.length === 0) {
        throw new Error('No questions found for this targeted drill.');
      }

      setQuestions(questionsList);
      saveActiveSessionMeta({
        currentQuestionIndex: 0,
        isRanked: drillIsRanked,
        mode: drillIsRanked ? 'vanguard' : 'training',
      });
    } catch (error: any) {
      setErrorMsg(`We couldn't load this drill. ${error.message || 'Check your connection and try again.'}`);
      setArenaPhase('intro');
    } finally {
      setIsLoading(false);
    }
  };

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
    if (selectedSubjects.size === 0) return;

    clearSessionCache();
    clearServerCheckpoint();
    setClientAttemptId(generateAttemptId());
    setSubmissionError('');
    setHasQueuedSubmission(false);
    setExplanationErrorMap({});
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
        }),
      });

      if (!response.ok) throw new Error(`Server returned ${response.status}`);

      const data = await response.json();
      const questionsList = data.questions || [];

      if (data.isBackfilled) {
        if (!localStorage.getItem('tark_backfill_seen')) {
          localStorage.setItem('tark_backfill_seen', 'true');
          setToastMsg('Your subjects ran short, so we added a few from nearby topics.');
        }
      }

      if (questionsList.length === 0) {
        setErrorMsg('No questions found for the selected subjects.');
        setIsLoading(false);
        setArenaPhase('intro');
        return;
      }

      setQuestions(questionsList);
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

  // Persist session to localStorage as instant offline buffer
  useEffect(() => {
    if (arenaPhase !== 'quiz') return;
    if (questions.length === 0) return;
    saveSessionToCache({
      clientAttemptId,
      updatedAt: new Date().toISOString(),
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
    });
    saveActiveSessionMeta({
      currentQuestionIndex,
      isRanked,
      mode: isRanked ? 'vanguard' : 'training',
    });
  }, [
    arenaPhase,
    clientAttemptId,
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
  ]);

  // Keep latest checkpoint payload in a ref so debounced + periodic server syncs never block UI
  const checkpointPayloadRef = useRef<Record<string, any> | null>(null);
  checkpointPayloadRef.current =
    arenaPhase === 'quiz' && questions.length > 0 && !quizSubmitted
      ? {
          clientAttemptId,
          isRanked,
          pacingMode,
          currentQuestionIndex,
          questions,
          userAnswers,
          pendingAnswersMap,
          lockedMap,
          timeouts,
          timeLeftMap,
          timeSpentMap,
          markedForReviewMap,
          eliminatedOptionsMap,
          revealedAnswers,
        }
      : null;

  const syncServerCheckpoint = useCallback(() => {
    if (!isAuthenticatedUserId(userId) || isOffline) return;
    const payload = checkpointPayloadRef.current;
    if (!payload) return;

    void fetchWithAuth('/api/quiz-checkpoint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch((err) => console.warn('Non-fatal server checkpoint sync error:', err));
  }, [userId, isOffline]);

  // Debounced server checkpoint write when answers, locks, or question index change
  useEffect(() => {
    if (arenaPhase !== 'quiz' || questions.length === 0 || quizSubmitted || isOffline || !isAuthenticatedUserId(userId)) {
      return;
    }
    const timer = setTimeout(() => {
      syncServerCheckpoint();
    }, 2500);
    return () => clearTimeout(timer);
  }, [
    arenaPhase,
    questions.length,
    quizSubmitted,
    isOffline,
    userId,
    currentQuestionIndex,
    userAnswers,
    pendingAnswersMap,
    lockedMap,
    timeouts,
    markedForReviewMap,
    eliminatedOptionsMap,
    revealedAnswers,
    syncServerCheckpoint,
  ]);

  // Periodic server checkpoint write every 20s to persist remaining time
  useEffect(() => {
    if (arenaPhase !== 'quiz' || questions.length === 0 || quizSubmitted || isOffline || !isAuthenticatedUserId(userId)) {
      return;
    }
    const interval = setInterval(() => {
      syncServerCheckpoint();
    }, 20000);
    return () => clearInterval(interval);
  }, [arenaPhase, questions.length, quizSubmitted, isOffline, userId, syncServerCheckpoint]);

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

  // Timer interval loop (auto-pauses while browser is offline)
  useEffect(() => {
    if (arenaPhase !== 'quiz' || isLoading || errorMsg || questions.length === 0 || !currentQuestionId || quizSubmitted || isOffline) return;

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
  }, [arenaPhase, currentQuestionId, timeLeftMap, lockedMap, isLoading, errorMsg, questions, quizSubmitted, pacingMode, defaultTimeForQuestion, isOffline]);

  const fetchExplanationForQuestion = useCallback(
    (question: Question) => {
      const qId = question.id;
      setExplanationErrorMap((prev) => {
        if (!prev[qId]) return prev;
        const next = { ...prev };
        delete next[qId];
        return next;
      });
      setLoadingExplanationMap((prev) => ({ ...prev, [qId]: true }));

      fetchWithAuth('/api/explanation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: question.question_text,
          questionId: qId,
          userId,
        }),
      })
        .then(async (res) => {
          const data = await res.json().catch(() => null);
          if (!res.ok) {
            const msg = data?.message || data?.error || `Could not load explanation (HTTP ${res.status}).`;
            throw new Error(msg);
          }
          if (!data || data.error) {
            throw new Error(data?.message || data?.error || 'Explanation service returned an empty response.');
          }
          if (data.correct_option) {
            setRevealedAnswers((prev) => ({ ...prev, [qId]: data.correct_option }));
          }
          if (data.explanation) {
            setExplanationCache((prev) => ({ ...prev, [qId]: data.explanation }));
            setQuestions((prevQ) =>
              prevQ.map((q) => (q.id === qId ? { ...q, ai_insights: data.explanation, is_generated: true } : q))
            );
          } else if (!question.conceptual_explanation) {
            throw new Error('Explanation was unavailable for this question.');
          }
        })
        .catch((err: any) => {
          console.error('Insight fetch failure:', err);
          setExplanationErrorMap((prev) => ({
            ...prev,
            [qId]: err?.message || 'Could not load the explanation. Check your connection and try again.',
          }));
        })
        .finally(() => {
          setLoadingExplanationMap((prev) => ({ ...prev, [qId]: false }));
        });
    },
    [userId]
  );

  const retryExplanation = useCallback(
    (questionId?: string) => {
      const targetId = questionId || currentQuestionId;
      if (!targetId) return;
      const targetQuestion = questions.find((q) => String(q.id) === String(targetId));
      if (!targetQuestion) return;
      fetchExplanationForQuestion(targetQuestion);
    },
    [currentQuestionId, questions, fetchExplanationForQuestion]
  );

  // AI Conceptual Insights loop
  useEffect(() => {
    if (arenaPhase !== 'quiz') return;
    if (!currentQuestionId || quizSubmitted) return;

    const questionIsLocked = !!lockedMap[currentQuestionId] || !!timeouts[currentQuestionId];

    if (questionIsLocked && currentQuestion) {
      if (currentQuestion.ai_insights) {
        const insights = currentQuestion.ai_insights;
        // Hand back the same object when nothing changed, or this effect sets itself off again forever.
        setExplanationCache((prev) => (prev[currentQuestionId] === insights ? prev : { ...prev, [currentQuestionId]: insights }));
        return;
      }

      if (explanationCache[currentQuestionId] || loadingExplanationMap[currentQuestionId] || explanationErrorMap[currentQuestionId]) {
        return;
      }

      fetchExplanationForQuestion(currentQuestion);
    }
  }, [
    arenaPhase,
    currentQuestionId,
    lockedMap,
    timeouts,
    quizSubmitted,
    currentQuestion,
    explanationCache,
    loadingExplanationMap,
    explanationErrorMap,
    fetchExplanationForQuestion,
  ]);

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
    saveActiveSessionMeta({
      currentQuestionIndex,
      isRanked,
      mode: isRanked ? 'vanguard' : 'training',
    });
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
    saveActiveSessionMeta({
      currentQuestionIndex: currentQuestionIndex - 1,
      isRanked,
      mode: isRanked ? 'vanguard' : 'training',
    });
  };

  const handleNext = () => {
    if (!currentQuestionId) return;

    const pending = pendingAnswersMap[currentQuestionId];
    if (pending && !userAnswers[currentQuestionId]) {
      setUserAnswers((prev) => ({ ...prev, [currentQuestionId]: pending }));
    }

    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
      saveActiveSessionMeta({
        currentQuestionIndex: currentQuestionIndex + 1,
        isRanked,
        mode: isRanked ? 'vanguard' : 'training',
      });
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
      saveActiveSessionMeta({
        currentQuestionIndex: currentQuestionIndex + 1,
        isRanked,
        mode: isRanked ? 'vanguard' : 'training',
      });
    }
  };

  const handleConfirmAbandon = () => {
    setShowAbandonModal(false);
    clearSessionCache();
    clearServerCheckpoint();
    setCachedSessionAvailable(null);
    setClientAttemptId(generateAttemptId());
    setSubmissionError('');
    setHasQueuedSubmission(false);
    setExplanationErrorMap({});
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(ACTIVE_SESSION_KEY);
      localStorage.removeItem(RESULTS_STORAGE_KEY);
    } catch {}
    setArenaPhase('intro');
    setQuestions([]);
    setCurrentQuestionIndex(0);
    setUserAnswers({});
    setTimeouts({});
    setTimeLeftMap({});
    setTimeSpentMap({});
    setQuizSubmitted(false);
    setExplanationCache({});
    setLoadingExplanationMap({});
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
        await fetchWithAuth('/api/bookmark', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, questionId: currentQuestionId, action: 'delete' }),
        });
        setSavedInsightIds((prev) => {
          const next = new Set(prev);
          next.delete(qId);
          return next;
        });
        setToastMsg('Removed from your saved notes.');
      } else {
        await fetchWithAuth('/api/bookmark', {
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
        setSavedInsightIds((prev) => new Set(prev).add(qId));
        setToastMsg('Saved to your profile.');
      }
    } catch (err) {
      console.error('Bookmark toggle fail:', err);
    } finally {
      setBookmarkToggling((prev) => ({ ...prev, [qId]: false }));
    }
  };

  const finishArena = useCallback(async () => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setSubmissionError('');

    let totalTime = 0;
    const finalSubjectStats: Record<string, { correct: number; total: number; missedQuestions: string[] }> = {};

    // An answer picked on the last question counts even if it was never checked.
    const pendingHere = currentQuestionId ? pendingAnswersMap[currentQuestionId] : undefined;
    const answers = currentQuestionId && pendingHere && !userAnswers[currentQuestionId] && !timeouts[currentQuestionId]
      ? { ...userAnswers, [currentQuestionId]: pendingHere }
      : userAnswers;

    questions.forEach((q) => {
      const subj = q.subject_category || 'CORE';
      if (!finalSubjectStats[subj]) {
        finalSubjectStats[subj] = { correct: 0, total: 0, missedQuestions: [] };
      }
      finalSubjectStats[subj].total += 1;
      totalTime += timeSpentMap[q.id] || 0;
    });

    const fiftyFiftyCalls: Record<string, boolean> = {};
    Object.entries(eliminatedOptionsMap).forEach(([qId, list]) => {
      if (list.length === 2) {
        fiftyFiftyCalls[qId] = true;
      }
    });

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
      setHasQueuedSubmission(true);
      setSubmissionError('You appear to be offline. Your answers are saved locally and will submit automatically when you reconnect.');
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetchWithAuth('/api/submit-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          clientAttemptId,
          answers,
          timeouts,
          timeSpentMap,
          questions: questions.map((q) => ({
            id: q.id,
            subject_category: q.subject_category,
          })),
          subjectStats: finalSubjectStats,
          totalTimeSeconds: totalTime,
          isRanked,
          eliminatedOptions: eliminatedOptionsMap,
          fiftyFiftyCalls,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({ error: 'Server non-JSON response' }));
        throw new Error(errData.message || errData.error || `Server responded with ${response.status}`);
      }

      const result = await response.json();
      setQuizSubmitted(true);
      setHasQueuedSubmission(false);
      setSubmissionError('');
      clearSessionCache();

      const resolvedContextTag = arenaConfig?.contextTag || arenaConfig?.title || (targetPillar ? `${targetPillar.title} Review` : undefined);

      const resultsToCache: CachedResults = {
        status: 'reviewing',
        resultsData: {
          correct: result.stats.correct,
          incorrect: result.stats.incorrect,
          unattempted: result.stats.unattempted,
          totalTimeSeconds: result.stats.totalTimeSeconds,
          subjectStats: result.stats.subjectStats,
          isRanked,
          contextTag: resolvedContextTag,
        },
        percentile: result.percentile,
      };

      try {
        localStorage.setItem(RESULTS_STORAGE_KEY, JSON.stringify(resultsToCache));
      } catch {}

      onComplete(
        {
          correct: result.stats.correct,
          incorrect: result.stats.incorrect,
          unattempted: result.stats.unattempted,
          totalTimeSeconds: result.stats.totalTimeSeconds,
          subjectStats: result.stats.subjectStats,
          isRanked,
          contextTag: resolvedContextTag,
        },
        result.percentile
      );
    } catch (err: any) {
      console.error('Quiz submission failed; preserving local session for retry:', err);
      // Preserve local session state — never wipe answers or mis-score unrevealed questions
      setQuizSubmitted(false);
      setIsLoading(false);
      setHasQueuedSubmission(true);
      setSubmissionError(
        err?.message
          ? `Submission failed (${err.message}). Your answers are preserved — retry now or wait for your connection to return.`
          : 'We could not submit your answers right now. Your progress is saved locally — please retry.'
      );
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }, [
    currentQuestionId,
    pendingAnswersMap,
    userAnswers,
    timeouts,
    questions,
    timeSpentMap,
    eliminatedOptionsMap,
    userId,
    clientAttemptId,
    isRanked,
    arenaConfig,
    targetPillar,
    onComplete,
  ]);

  // Automatically replay queued idempotent submission when the browser reconnects
  useEffect(() => {
    if (!isOffline && hasQueuedSubmission && !isSubmitting && arenaPhase === 'quiz' && questions.length > 0) {
      void finishArena();
    }
  }, [isOffline, hasQueuedSubmission, isSubmitting, arenaPhase, questions.length, finishArena]);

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
    explanationErrorMap,
    retryExplanation,
    clientAttemptId,
    isOffline,
    isSubmitting,
    submissionError,
    hasQueuedSubmission,
    retrySubmission: finishArena,
    savedInsightIds,
    bookmarkToggling,
    toastMsg,
    isRanked,
    allSubjects,
    selectedSubjects,
    setSelectedSubjects,
    trainingLength,
    setTrainingLength,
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
