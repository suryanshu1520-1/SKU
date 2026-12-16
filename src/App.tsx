import { useState, useEffect, lazy, Suspense } from 'react';
import { motion, AnimatePresence, LayoutGroup } from 'motion/react';
import Landing from './components/Landing';
import type { LegalDocumentType } from './components/LegalModal';
import VerticalNavRail, { ContextActionItem } from './components/VerticalNavRail';
import BrandLogo from './components/BrandLogo';
import { Modal } from './components/shared';
import { supabase } from './lib/supabase';

// Code-split heavy views to slash initial bundle size from 818KB to <80KB
const Arena = lazy(() => import('./components/Arena'));
const Autopsy = lazy(() => import('./components/Autopsy'));
const CurrentAffairs = lazy(() => import('./components/CurrentAffairs'));
const SubjectPillars = lazy(() => import('./components/SubjectPillars'));
const HumanitiesReader = lazy(() => import('./components/HumanitiesReader'));
const Observatory = lazy(() => import('./components/Observatory'));
const EarthSystemsGlobe = lazy(() => import('./components/EarthSystemsGlobe'));
const Profile = lazy(() => import('./components/Profile'));
const Leaderboard = lazy(() => import('./components/Leaderboard'));
const PublicProfile = lazy(() => import('./components/PublicProfile'));
const Login = lazy(() => import('./components/Login'));
const Manifesto = lazy(() => import('./components/Manifesto'));
const PasswordReset = lazy(() => import('./components/PasswordReset'));
const LegalModal = lazy(() => import('./components/LegalModal'));
const WebsiteTour = lazy(() => import('./components/WebsiteTour').then(m => ({ default: m.WebsiteTour })));
const Onboarding = lazy(() => import('./components/Onboarding'));
const AdversarialConveyorBelt = lazy(() => import('./components/conveyor/AdversarialConveyorBelt').then(m => ({ default: m.AdversarialConveyorBelt })));

const ChamberSuspenseFallback = () => (
  <div className="flex items-center justify-center min-h-[45vh] text-[#8fa2bd] font-mono text-xs">
    <div className="flex items-center gap-2.5 px-4 py-2 rounded border border-[rgba(224,208,171,0.15)] bg-[#071630]/60">
      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#e0d0ab]" />
      <span>Loading chamber…</span>
    </div>
  </div>
);
import { Loader2, Trophy, Swords, Globe, User, House, LogIn, Layers, BookOpen, PanelLeftOpen, LayoutTemplate, Radio, Clock, Compass } from 'lucide-react';
import { NAV_ITEMS, PROFILE_NAV_ITEM, NavTab } from './lib/navItems';
import AnimatedNavIcon from './components/AnimatedNavIcon';
import type { CandidatePreferences, CandidateProfile, ArenaLaunchConfig } from './types';
import type { ExamLaunch } from './components/exam/types';
import {
  loadStoredPreferences,
  DEFAULT_PREFERENCES,
  calculateExamCountdown,
  formatTrackBadge
} from './lib/candidatePreferences';
import { updateDocumentMeta, ROUTE_META_DEFAULTS } from './lib/seo';

export default function App() {
  const [userEmail, setUserEmail] = useState<string>('');
  const [userName, setUserName] = useState<string>('');
  const [userId, setUserId] = useState<string>('');
  const [preferences, setPreferences] = useState<CandidatePreferences>(DEFAULT_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [gameState, setGameState] = useState<'login' | 'landing' | 'arena' | 'autopsy'>('landing');

  const [activeTab, setActiveTab] = useState<NavTab>('arena');
  const [hoveredNavId, setHoveredNavId] = useState<string | null>(null);
  const [examLaunchRequest, setExamLaunchRequest] = useState<ExamLaunch | null>(null);

  // Active Arena Test Guard
  const [isArenaQuizActive, setIsArenaQuizActive] = useState(false);
  const [activeTestKind, setActiveTestKind] = useState<'drill' | 'exam' | null>(null);
  const [pendingNavAction, setPendingNavAction] = useState<(() => void) | null>(null);
  const [showNavAbandonModal, setShowNavAbandonModal] = useState(false);

  const [viewingAnalystId, setViewingAnalystId] = useState<string | null>(null);
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  // Website Tour State & First-Time Visitor Auto-Launch
  const [isTourOpen, setIsTourOpen] = useState(false);
  // Adversarial Conveyor Belt state
  const [isConveyorActive, setIsConveyorActive] = useState(false);


  // Deep-link & SEO URL Inspector: Initial route detection & history synchronization
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const pathname = window.location.pathname.toLowerCase();
      const params = new URLSearchParams(window.location.search);
      const scorecardId = params.get('scorecard') || params.get('attemptId');

      if (scorecardId) {
        localStorage.removeItem('tark_arena_results');
        setExamLaunchRequest({ kind: 'result', attemptId: scorecardId });
        setGameState('arena');
        setActiveTab('arena');
        updateDocumentMeta(ROUTE_META_DEFAULTS.arena);
      } else if (
        pathname.startsWith('/intelligence') ||
        pathname.startsWith('/news') ||
        pathname.startsWith('/tracker') ||
        pathname.startsWith('/brief') ||
        pathname.startsWith('/daily-edition') ||
        pathname.startsWith('/prs')
      ) {
        setGameState('arena');
        setActiveTab('tracker');
        const isDeepLink = pathname.includes('/daily-edition/') ||
                           pathname.includes('/prs/') ||
                           (pathname.startsWith('/intelligence/') && !pathname.startsWith('/intelligence/gs-') && !pathname.startsWith('/intelligence/ministry/') && !pathname.startsWith('/intelligence/international')) ||
                           (pathname.startsWith('/news/') && !pathname.startsWith('/news/gs-') && !pathname.startsWith('/news/ministry/') && !pathname.startsWith('/news/international')) ||
                           params.has('id');
        if (!isDeepLink) {
          if (pathname.startsWith('/daily-edition')) {
            updateDocumentMeta(ROUTE_META_DEFAULTS.edition);
          } else if (pathname.startsWith('/prs')) {
            updateDocumentMeta(ROUTE_META_DEFAULTS.prs);
          } else if (pathname.startsWith('/intelligence/international') || pathname.startsWith('/news/international')) {
            updateDocumentMeta(ROUTE_META_DEFAULTS.international || ROUTE_META_DEFAULTS.tracker);
          } else if (pathname.startsWith('/intelligence/gs-1')) {
            updateDocumentMeta(ROUTE_META_DEFAULTS.gs1);
          } else if (pathname.startsWith('/intelligence/gs-2')) {
            updateDocumentMeta(ROUTE_META_DEFAULTS.gs2);
          } else if (pathname.startsWith('/intelligence/gs-3')) {
            updateDocumentMeta(ROUTE_META_DEFAULTS.gs3);
          } else if (pathname.startsWith('/intelligence/gs-4')) {
            updateDocumentMeta(ROUTE_META_DEFAULTS.gs4);
          } else {
            updateDocumentMeta(ROUTE_META_DEFAULTS.tracker);
          }
        }
      } else if (pathname.startsWith('/arena')) {
        setGameState('arena');
        setActiveTab('arena');
        updateDocumentMeta(ROUTE_META_DEFAULTS.arena);
      } else if (pathname.startsWith('/observatory')) {
        setGameState('arena');
        setActiveTab('observatory');
        updateDocumentMeta(ROUTE_META_DEFAULTS.observatory);
      } else if (pathname.startsWith('/globe') || pathname.startsWith('/earth-systems')) {
        setGameState('arena');
        setActiveTab('globe');
        updateDocumentMeta(ROUTE_META_DEFAULTS.globe);
      } else if (pathname.startsWith('/humanities') || pathname.startsWith('/thinkers')) {
        setGameState('arena');
        setActiveTab('humanities');
        updateDocumentMeta(ROUTE_META_DEFAULTS.humanities);
      } else if (pathname.startsWith('/library') || pathname.startsWith('/pillars')) {
        setGameState('arena');
        setActiveTab('library');
        updateDocumentMeta(ROUTE_META_DEFAULTS.library);
      } else if (pathname.startsWith('/leaderboard')) {
        setGameState('arena');
        setActiveTab('leaderboard');
        updateDocumentMeta(ROUTE_META_DEFAULTS.leaderboard);
      } else if (pathname.startsWith('/manifesto')) {
        setShowManifesto(true);
        updateDocumentMeta(ROUTE_META_DEFAULTS.manifesto);
      } else if (pathname.startsWith('/privacy')) {
        setLegalDocumentType('privacy');
        updateDocumentMeta(ROUTE_META_DEFAULTS.privacy);
      } else if (pathname.startsWith('/terms')) {
        setLegalDocumentType('terms');
        updateDocumentMeta(ROUTE_META_DEFAULTS.terms);
      } else if (pathname.startsWith('/refund')) {
        setLegalDocumentType('refund');
        updateDocumentMeta(ROUTE_META_DEFAULTS.refund);
      } else if (pathname === '/' || pathname === '') {
        updateDocumentMeta(ROUTE_META_DEFAULTS.home);
      }
    } catch {
      // ignore
    }

    const handlePopState = () => {
      const currentPath = window.location.pathname.toLowerCase();
      if (currentPath === '/' || currentPath === '') {
        setTargetPillar(null);
        setArenaConfig(null);
        setGameState('landing');
        setActiveTab('arena');
        setShowManifesto(false);
        setLegalDocumentType(null);
        updateDocumentMeta(ROUTE_META_DEFAULTS.home);
      } else if (
        currentPath.startsWith('/intelligence') ||
        currentPath.startsWith('/news') ||
        currentPath.startsWith('/tracker') ||
        currentPath.startsWith('/brief') ||
        currentPath.startsWith('/daily-edition') ||
        currentPath.startsWith('/prs')
      ) {
        setTargetPillar(null);
        setArenaConfig(null);
        setGameState('arena');
        setActiveTab('tracker');
        const isDeepLink = currentPath.includes('/daily-edition/') ||
                           currentPath.includes('/prs/') ||
                           (currentPath.startsWith('/intelligence/') && !currentPath.startsWith('/intelligence/gs-') && !currentPath.startsWith('/intelligence/ministry/')) ||
                           (currentPath.startsWith('/news/') && !currentPath.startsWith('/news/gs-') && !currentPath.startsWith('/news/ministry/')) ||
                           window.location.search.includes('id=');
        if (!isDeepLink) {
          if (currentPath.startsWith('/daily-edition')) {
            updateDocumentMeta(ROUTE_META_DEFAULTS.edition);
          } else if (currentPath.startsWith('/prs')) {
            updateDocumentMeta(ROUTE_META_DEFAULTS.prs);
          } else if (currentPath.startsWith('/intelligence/gs-1')) {
            updateDocumentMeta(ROUTE_META_DEFAULTS.gs1);
          } else if (currentPath.startsWith('/intelligence/gs-2')) {
            updateDocumentMeta(ROUTE_META_DEFAULTS.gs2);
          } else if (currentPath.startsWith('/intelligence/gs-3')) {
            updateDocumentMeta(ROUTE_META_DEFAULTS.gs3);
          } else if (currentPath.startsWith('/intelligence/gs-4')) {
            updateDocumentMeta(ROUTE_META_DEFAULTS.gs4);
          } else {
            updateDocumentMeta(ROUTE_META_DEFAULTS.tracker);
          }
        }
      } else if (currentPath.startsWith('/arena')) {
        setTargetPillar(null);
        setArenaConfig(null);
        setGameState('arena');
        setActiveTab('arena');
        updateDocumentMeta(ROUTE_META_DEFAULTS.arena);
      } else if (currentPath.startsWith('/observatory')) {
        setTargetPillar(null);
        setArenaConfig(null);
        setGameState('arena');
        setActiveTab('observatory');
        updateDocumentMeta(ROUTE_META_DEFAULTS.observatory);
      } else if (currentPath.startsWith('/globe') || currentPath.startsWith('/earth-systems')) {
        setTargetPillar(null);
        setArenaConfig(null);
        setGameState('arena');
        setActiveTab('globe');
        updateDocumentMeta(ROUTE_META_DEFAULTS.globe);
      } else if (currentPath.startsWith('/humanities') || currentPath.startsWith('/thinkers')) {
        setTargetPillar(null);
        setArenaConfig(null);
        setGameState('arena');
        setActiveTab('humanities');
        updateDocumentMeta(ROUTE_META_DEFAULTS.humanities);
      } else if (currentPath.startsWith('/library') || currentPath.startsWith('/pillars')) {
        setTargetPillar(null);
        setArenaConfig(null);
        setGameState('arena');
        setActiveTab('library');
        updateDocumentMeta(ROUTE_META_DEFAULTS.library);
      } else if (currentPath.startsWith('/leaderboard')) {
        setTargetPillar(null);
        setArenaConfig(null);
        setGameState('arena');
        setActiveTab('leaderboard');
        updateDocumentMeta(ROUTE_META_DEFAULTS.leaderboard);
      } else if (currentPath.startsWith('/profile')) {
        setGameState('arena');
        setActiveTab('profile');
        updateDocumentMeta(ROUTE_META_DEFAULTS.profile);
      } else if (currentPath.startsWith('/manifesto')) {
        setShowManifesto(true);
        updateDocumentMeta(ROUTE_META_DEFAULTS.manifesto);
      } else if (currentPath.startsWith('/privacy')) {
        setLegalDocumentType('privacy');
        setShowManifesto(false);
        updateDocumentMeta(ROUTE_META_DEFAULTS.privacy);
      } else if (currentPath.startsWith('/terms')) {
        setLegalDocumentType('terms');
        setShowManifesto(false);
        updateDocumentMeta(ROUTE_META_DEFAULTS.terms);
      } else if (currentPath.startsWith('/refund')) {
        setLegalDocumentType('refund');
        setShowManifesto(false);
        updateDocumentMeta(ROUTE_META_DEFAULTS.refund);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Manifesto modal overlay state
  const [showManifesto, setShowManifesto] = useState(false);
  const [legalDocumentType, setLegalDocumentType] = useState<LegalDocumentType | null>(null);
  const [targetPillar, setTargetPillar] = useState<{ id: string; title: string } | null>(null);
  const [arenaConfig, setArenaConfig] = useState<ArenaLaunchConfig | null>(null);

  const [arenaStats, setArenaStats] = useState<{
    correct: number;
    incorrect: number;
    unattempted: number;
    totalTimeSeconds: number;
    subjectStats: Record<string, { correct: number; total: number }>;
    isRanked?: boolean;
    contextTag?: string;
  }>({
    correct: 0,
    incorrect: 0,
    unattempted: 0,
    totalTimeSeconds: 0,
    subjectStats: {},
    isRanked: true,
    contextTag: undefined,
  });
  const [percentile, setPercentile] = useState(0);

  // Layout Orientation: 'horizontal' (Top Bar) vs 'vertical' (Left Command Rail)
  type NavOrientation = 'horizontal' | 'vertical';
  const [navOrientation, setNavOrientation] = useState<NavOrientation>(() => {
    try {
      return (localStorage.getItem('tark_nav_orientation') as NavOrientation) || 'vertical';
    } catch {
      return 'vertical';
    }
  });

  const [isRailExpanded, setIsRailExpanded] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tark_rail_expanded') === 'true';
    } catch {
      return false;
    }
  });

  const railExpanded = isRailExpanded && !isArenaQuizActive;

  const handleToggleNavOrientation = () => {
    const next = navOrientation === 'horizontal' ? 'vertical' : 'horizontal';
    setNavOrientation(next);
    try {
      localStorage.setItem('tark_nav_orientation', next);
    } catch {
      /* ignore */
    }
  };

  const handleToggleRailExpand = () => {
    const next = !isRailExpanded;
    setIsRailExpanded(next);
    try {
      localStorage.setItem('tark_rail_expanded', String(next));
    } catch {
      /* ignore */
    }
  };

  const handleNavigateManifesto = () => {
    setShowManifesto(true);
  };

  const handleNavigateLegal = (type: LegalDocumentType) => {
    setLegalDocumentType(type);
    if (typeof window !== 'undefined') {
      const meta = ROUTE_META_DEFAULTS[type];
      if (meta) updateDocumentMeta(meta);
      window.history.pushState(null, '', `/${type}`);
    }
  };

  const handleCloseLegalModal = () => {
    setLegalDocumentType(null);
    if (typeof window !== 'undefined') {
      const currentPath = window.location.pathname.toLowerCase();
      if (currentPath.startsWith('/privacy') || currentPath.startsWith('/terms') || currentPath.startsWith('/refund')) {
        window.history.pushState(null, '', '/');
        updateDocumentMeta(ROUTE_META_DEFAULTS.home);
      }
    }
  };

  const executeTabNavigation = (
    tab: NavTab,
    pushToHistory = true
  ) => {
    if (tab !== 'arena') {
      setTargetPillar(null);
      setArenaConfig(null);
    }
    setActiveTab(tab);
    if (gameState === 'landing' || gameState === 'login') {
      if (tab === 'arena' && localStorage.getItem('tark_arena_results')) {
        setGameState('autopsy');
      } else {
        setGameState('arena');
      }
    } else if (tab === 'arena' && localStorage.getItem('tark_arena_results')) {
      setGameState('autopsy');
    } else if (tab === 'arena') {
      setGameState('arena');
    }

    const meta = ROUTE_META_DEFAULTS[tab] || ROUTE_META_DEFAULTS.tracker;
    updateDocumentMeta(meta);

    if (pushToHistory && typeof window !== 'undefined') {
      const targetPath = meta.canonicalPath || '/';
      if (window.location.pathname !== targetPath && !window.location.search.includes('id=')) {
        window.history.pushState(null, '', targetPath);
      }
    }
  };

  const navigateToTab = (tab: NavTab) => {
    if (tab === 'profile' && !userEmail) {
      setGameState('login');
      return;
    }
    // Guard: if user is taking an active test in the Arena and attempts to navigate to another tab
    if (activeTab === 'arena' && isArenaQuizActive && tab !== 'arena') {
      setPendingNavAction(() => () => executeTabNavigation(tab));
      setShowNavAbandonModal(true);
      return;
    }
    executeTabNavigation(tab);
  };

  const executeNavigateHome = (pushToHistory = true) => {
    setTargetPillar(null);
    setArenaConfig(null);
    setGameState('landing');
    setActiveTab('arena');
    setShowManifesto(false);
    updateDocumentMeta(ROUTE_META_DEFAULTS.home);

    if (pushToHistory && typeof window !== 'undefined') {
      if (window.location.pathname !== '/') {
        window.history.pushState(null, '', '/');
      }
    }
  };

  const handleNavigateHome = () => {
    if (activeTab === 'arena' && isArenaQuizActive) {
      setPendingNavAction(() => () => executeNavigateHome());
      setShowNavAbandonModal(true);
      return;
    }
    executeNavigateHome();
  };

  const handleConfirmAbandonNavigation = () => {
    if (activeTestKind !== 'exam') {
      try {
        localStorage.removeItem('tark_arena_session');
        localStorage.removeItem('tark_active_session');
        localStorage.removeItem('tark_arena_results');
      } catch {}
    }
    setIsArenaQuizActive(false);
    setActiveTestKind(null);
    setTargetPillar(null);
    setArenaConfig(null);
    setShowNavAbandonModal(false);
    if (pendingNavAction) {
      pendingNavAction();
      setPendingNavAction(null);
    }
  };

  const handleCancelAbandonNavigation = () => {
    setShowNavAbandonModal(false);
    setPendingNavAction(null);
  };

  // Keyboard Shortcuts: Alt+[ or Alt+V to toggle orientation, Alt+1..7 to switch tabs
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.altKey) {
        const key = e.key.toLowerCase();
        const code = e.code;

        if (
          key === '[' ||
          code === 'BracketLeft' ||
          key === 'v' ||
          code === 'KeyV' ||
          key === '\\' ||
          code === 'Backslash'
        ) {
          e.preventDefault();
          handleToggleNavOrientation();
        } else if (key === '1' || code === 'Digit1' || code === 'Numpad1') {
          e.preventDefault();
          handleNavigateHome();
        } else if (key === '2' || code === 'Digit2' || code === 'Numpad2') {
          e.preventDefault();
          navigateToTab('tracker');
        } else if (key === '3' || code === 'Digit3' || code === 'Numpad3') {
          e.preventDefault();
          navigateToTab('arena');
        } else if (key === '4' || code === 'Digit4' || code === 'Numpad4') {
          e.preventDefault();
          navigateToTab('library');
        } else if (key === '5' || code === 'Digit5' || code === 'Numpad5') {
          e.preventDefault();
          navigateToTab('humanities');
        } else if (key === '6' || code === 'Digit6' || code === 'Numpad6' || key === 'o' || code === 'KeyO') {
          e.preventDefault();
          navigateToTab('observatory');
        } else if (key === '7' || code === 'Digit7' || code === 'Numpad7') {
          e.preventDefault();
          navigateToTab('leaderboard');
        } else if (key === '8' || code === 'Digit8' || code === 'Numpad8' || key === 'p' || code === 'KeyP') {
          e.preventDefault();
          navigateToTab('profile');
        } else if (key === '9' || code === 'Digit9' || code === 'Numpad9' || key === 'g' || code === 'KeyG') {
          e.preventDefault();
          navigateToTab('globe');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navOrientation, isRailExpanded, userEmail, gameState]);

  // Restore authenticated states on start
  useEffect(() => {
    async function restoreSession() {
      const isRecovery = window.location.hash.includes('type=recovery') || window.location.search.includes('type=recovery');
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) {
          console.warn("Supabase auth session restoration warning:", error.message);
          if (
            error.message?.toLowerCase().includes("refresh token") ||
            error.message?.toLowerCase().includes("invalid") ||
            error.status === 400 ||
            error.status === 401
          ) {
            try {
              await supabase.auth.signOut();
            } catch (signOutErr) {
              console.warn("Error cleaning up invalid token:", signOutErr);
            }
          }
        }
        if (session?.user) {
          if (isRecovery) {
            setShowPasswordReset(true);
            setUserEmail(session.user.email || '');
            setUserId(session.user.id);
            setGameState('login');
            setLoading(false);
            return;
          }
          setUserEmail(session.user.email || '');
          const metaName = session.user.user_metadata?.name || session.user.email?.split('@')[0] || 'Candidate';
          setUserName(metaName);
          setUserId(session.user.id);

          const cachedResultsRaw = localStorage.getItem('tark_arena_results');
          const isDeepPath = typeof window !== 'undefined' && window.location.pathname !== '/' && window.location.pathname !== '';
          if (cachedResultsRaw) {
            try {
              const parsed = JSON.parse(cachedResultsRaw);
              setArenaStats(parsed.resultsData);
              setPercentile(parsed.percentile);
              setGameState('autopsy');
              setActiveTab('arena');
            } catch {
              if (!isDeepPath) {
                setGameState('landing');
                setActiveTab('arena');
              }
            }
          } else if (!isDeepPath) {
            setGameState('landing');
            setActiveTab('arena');
          }
        } else {
          const cachedEmail = localStorage.getItem('tark_session_email');
          const cachedName = localStorage.getItem('tark_session_name');
          const cachedUserId = localStorage.getItem('tark_session_user_id');
          const isDeepPath = typeof window !== 'undefined' && window.location.pathname !== '/' && window.location.pathname !== '';
          if (cachedEmail && cachedName) {
            setUserEmail(cachedEmail);
            const isCachedUuid = Boolean(cachedUserId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cachedUserId));
            setUserId(isCachedUuid ? cachedUserId! : '');

            const effectiveUid = cachedUserId || cachedEmail;
            loadStoredPreferences(effectiveUid).then((loadedPrefs) => {
              setPreferences(loadedPrefs);
            });

            const cachedResultsRaw = localStorage.getItem('tark_arena_results');
            if (cachedResultsRaw) {
              try {
                const parsed = JSON.parse(cachedResultsRaw);
                setArenaStats(parsed.resultsData);
                setPercentile(parsed.percentile);
                setGameState('autopsy');
                setActiveTab('arena');
              } catch {
                if (!isDeepPath) {
                  setGameState('landing');
                  setActiveTab('arena');
                }
              }
            } else if (!isDeepPath) {
              setGameState('landing');
              setActiveTab('arena');
            }
          } else {
            // Cold visitor defaults to landing unless on a deep route
            loadStoredPreferences().then((loadedPrefs) => setPreferences(loadedPrefs));
            if (!isDeepPath) {
              setGameState('landing');
            }
          }
        }
      } catch (err) {
        console.warn("Failed to check active session:", err);
      } finally {
        try {
          const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
          const scorecardId = params?.get('scorecard') || params?.get('attemptId');
          if (scorecardId) {
            localStorage.removeItem('tark_arena_results');
            setExamLaunchRequest({ kind: 'result', attemptId: scorecardId });
            setGameState('arena');
            setActiveTab('arena');
          }
        } catch {
          // ignore
        }
        setLoading(false);
      }
    }

    restoreSession();
  }, []);

  // Listen for password recovery events from Supabase
  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        const matchedEmail = session.user.email || '';
        const matchedName = session.user.user_metadata?.name || matchedEmail.split('@')[0] || 'Candidate';
        const matchedUserId = session.user.id;

        setUserEmail(matchedEmail);
        setUserName(matchedName);
        setUserId(matchedUserId);

        localStorage.setItem('tark_session_email', matchedEmail);
        localStorage.setItem('tark_session_name', matchedName);
        localStorage.setItem('tark_session_user_id', matchedUserId);

        loadStoredPreferences(matchedUserId).then((loadedPrefs) => {
          setPreferences(loadedPrefs);
        });
      }

      if (event === 'PASSWORD_RECOVERY' ||
        (event === 'SIGNED_IN' && (window.location.hash.includes('type=recovery') || window.location.search.includes('type=recovery')))) {
        setShowPasswordReset(true);
      }
    });

    return () => {
      authListener?.subscription.unsubscribe();
    };
  }, []);

  const handleAuthenticated = (email: string, name: string, uid?: string) => {
    setUserEmail(email);
    setUserName(name);
    const resolvedUserId = uid || email;
    setUserId(resolvedUserId);
    localStorage.setItem('tark_session_email', email);
    localStorage.setItem('tark_session_name', name);
    localStorage.setItem('tark_session_user_id', resolvedUserId);

    loadStoredPreferences(resolvedUserId).then((loadedPrefs) => {
      setPreferences(loadedPrefs);
      if (!loadedPrefs.onboardingCompleted && localStorage.getItem('tark_onboarding_completed') !== 'true') {
        setShowOnboarding(true);
      }
    });

    setGameState('landing');
    setActiveTab('arena');
  };

  const handleLogout = async () => {
    setLoading(true);
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn("Supabase forced sign out exception:", err);
    }
    localStorage.removeItem('tark_session_email');
    localStorage.removeItem('tark_session_name');
    localStorage.removeItem('tark_session_user_id');
    setUserEmail('');
    setUserName('');
    setUserId('');
    setGameState('landing');
    setLoading(false);
  };

  const handleArenaComplete = (stats: { correct: number; incorrect: number; unattempted: number; totalTimeSeconds: number; subjectStats: Record<string, { correct: number; total: number }>; isRanked?: boolean; contextTag?: string }, perc: number) => {
    setArenaStats(stats);
    setPercentile(perc);
    setGameState('autopsy');
    setActiveTab('arena');
  };


  if (loading) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-muted animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen relative font-sans text-primary selection:bg-[#e0d0ab] selection:text-[#072e63]">
      {/* Skip to Main Content Link (A11y) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[9999] focus:px-4 focus:py-2 focus:bg-[#e0d0ab] focus:text-[#072e63] focus:font-bold focus:rounded-sm focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#072e63]"
      >
        Skip to main content
      </a>

      {/* ── Mode 1: Left Vertical Command Rail (Desktop) ── */}
      {gameState !== 'login' && !legalDocumentType && navOrientation === 'vertical' && (
        <div className="hidden md:block">
          <VerticalNavRail
            activeTab={activeTab}
            isLanding={gameState === 'landing'}
            userEmail={userEmail}
            isExpanded={railExpanded}
            candidatePreferences={preferences}
            onToggleExpand={handleToggleRailExpand}
            onNavigateTab={navigateToTab}
            onNavigateHome={handleNavigateHome}
            onOpenLogin={() => setGameState('login')}
            onSwitchToHorizontal={() => setNavOrientation('horizontal')}
            onRecalibrateTrack={() => setShowOnboarding(true)}
            onStartTour={() => setIsTourOpen(true)}
          />
        </div>
      )}

      {/* ── Mode 2: Top Horizontal Header (Mobile or when Horizontal is chosen) ── */}
      {gameState !== 'login' && !legalDocumentType && (
        <header
          className={`fixed top-0 left-0 w-full z-40 bg-[rgba(4,25,54,0.75)] backdrop-blur-md border-b border-[rgba(19,108,153,0.5)] ${
            navOrientation === 'vertical' ? 'md:hidden' : ''
          }`}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between px-4 py-3 md:px-8 gap-3 md:gap-0">
            {/* Brand Logo & Mobile Action */}
            <div className="flex items-center justify-between w-full md:w-auto">
              <BrandLogo
                size="md"
                showSubtitle={false}
                onClick={handleNavigateHome}
              />

              {!userEmail && (
                <button
                  onClick={() => setGameState('login')}
                  className="md:hidden flex items-center gap-1 px-3 py-1 bg-surface-elevated border border-border text-[#e0d0ab] rounded-sm text-xs font-sans font-medium"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign In
                </button>
              )}
            </div>

            {/* Navigation Tabs - Animated Pill */}
            <nav
              className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0 scroll-smooth"
              style={{
                scrollbarWidth: 'none',
                msOverflowStyle: 'none',
              }}
            >
              <LayoutGroup id="app-nav-pills">
                {NAV_ITEMS.map((item) => {
                  const isActive = item.id === 'home' ? gameState === 'landing' : gameState !== 'landing' && activeTab === item.id;
                  const isItemHovered = hoveredNavId === item.id;
                  const handleClick = () => {
                    if (item.id === 'home') {
                      handleNavigateHome();
                    } else {
                      navigateToTab(item.id as NavTab);
                    }
                  };

                  return (
                    <motion.button
                      key={item.id}
                      data-tour={`nav-${item.id}`}
                      onClick={handleClick}
                      onMouseEnter={() => setHoveredNavId(item.id)}
                      onMouseLeave={() => setHoveredNavId(null)}
                      whileTap={{ scale: 0.98 }}
                      aria-current={isActive ? 'page' : undefined}
                      aria-label={item.label}
                      className="relative px-2.5 sm:px-3 py-1.5 flex items-center justify-center shrink-0 rounded-md outline-none group cursor-pointer focus-visible:ring-2 focus-visible:ring-[#e0d0ab]/80"
                      title={`${item.label} (Alt+${item.hotkey})`}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="active-nav-pill"
                          className="absolute inset-0 bg-[#e0d0ab] rounded-md z-0 shadow-xs"
                          transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }}
                        />
                      )}
                      <span className={`relative z-10 flex items-center gap-1.5 font-sans text-xs transition-all duration-150 ease-out ${isActive ? 'text-[#072e63] font-semibold' : 'text-[#8fa2bd] group-hover:text-[#e0d0ab]'}`}>
                        <AnimatedNavIcon
                          id={item.id}
                          isActive={isActive}
                          isHovered={isItemHovered}
                          size={16}
                          className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0 transition-transform duration-150 ease-out"
                        />
                        <span className="hidden sm:inline">{item.label}</span>
                        <span className="sm:hidden">{item.shortLabel}</span>
                      </span>
                    </motion.button>
                  );
                })}

                {/* Profile tab only exists when signed in */}
                {userEmail && (
                  <motion.button
                    onClick={() => navigateToTab('profile')}
                    onMouseEnter={() => setHoveredNavId('profile')}
                    onMouseLeave={() => setHoveredNavId(null)}
                    whileTap={{ scale: 0.98 }}
                    aria-current={gameState !== 'landing' && activeTab === 'profile' ? 'page' : undefined}
                    aria-label={PROFILE_NAV_ITEM.label}
                    className="relative px-2.5 sm:px-3 py-1.5 flex items-center justify-center shrink-0 rounded-md outline-none group cursor-pointer focus-visible:ring-2 focus-visible:ring-[#e0d0ab]/80"
                    title={`${PROFILE_NAV_ITEM.label} (Alt+${PROFILE_NAV_ITEM.hotkey})`}
                  >
                    {gameState !== 'landing' && activeTab === 'profile' && (
                      <motion.div
                        layoutId="active-nav-pill"
                        className="absolute inset-0 bg-[#e0d0ab] rounded-md z-0 shadow-xs"
                        transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }}
                      />
                    )}
                    <span className={`relative z-10 flex items-center gap-1.5 font-sans text-xs transition-all duration-150 ease-out ${gameState !== 'landing' && activeTab === 'profile' ? 'text-[#072e63] font-semibold' : 'text-[#8fa2bd] group-hover:text-[#e0d0ab]'}`}>
                      <AnimatedNavIcon
                        id="profile"
                        isActive={gameState !== 'landing' && activeTab === 'profile'}
                        isHovered={hoveredNavId === 'profile'}
                        size={16}
                        className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0 transition-transform duration-150 ease-out"
                      />
                      <span className="hidden sm:inline">{PROFILE_NAV_ITEM.label}</span>
                      <span className="sm:hidden">{PROFILE_NAV_ITEM.shortLabel}</span>
                    </span>
                  </motion.button>
                )}
              </LayoutGroup>

              {/* Exam Countdown Pill */}
              {preferences && (
                <button
                  data-tour="candidate-track"
                  type="button"
                  onClick={() => setShowOnboarding(true)}
                  title={`UPSC Prep Clock: ${calculateExamCountdown(preferences.targetYear).daysRemaining} days remaining (${calculateExamCountdown(preferences.targetYear).label}). Click to recalibrate dossier.`}
                  className="hidden sm:inline-flex items-center gap-1.5 ml-2 px-3 py-1.5 bg-[rgba(11,61,120,0.3)] hover:bg-[rgba(11,61,120,0.5)] border border-[rgba(19,108,153,0.35)] hover:border-[#e0d0ab]/50 text-[#e0d0ab] rounded-md text-xs font-sans transition-all duration-150 cursor-pointer shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0d0ab]/80"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#34d399] animate-pulse shrink-0" />
                  <span className="font-mono tabular-nums font-bold">{calculateExamCountdown(preferences.targetYear).daysRemaining}d</span>
                  <span className="text-[#8fa2bd] hidden lg:inline">to {calculateExamCountdown(preferences.targetYear).label}</span>
                </button>
              )}

              {/* Product Tour Trigger (Horizontal mode) */}
              <button
                type="button"
                onClick={() => setIsTourOpen(true)}
                title="Start Interactive Product Tour"
                className="hidden sm:inline-flex items-center gap-1.5 ml-1.5 px-3 py-1.5 bg-slate-900/60 hover:bg-slate-850 border border-slate-750 hover:border-[#e0d0ab]/40 text-[#8fa2bd] hover:text-[#e0d0ab] rounded-md text-xs font-sans transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0d0ab]/80"
              >
                <Compass className="w-3.5 h-3.5 text-[#e0d0ab]" />
                <span className="hidden lg:inline">Tour</span>
              </button>

              {/* Layout Switcher Button (Switch to Left Vertical Rail) */}
              <button
                type="button"
                onClick={() => setNavOrientation('vertical')}
                title="Switch to Left Vertical Command Rail (Alt+[)"
                className="hidden md:inline-flex items-center gap-1.5 ml-1.5 px-3 py-1.5 bg-slate-900/60 hover:bg-slate-850 border border-slate-750 hover:border-[#e0d0ab]/40 text-[#8fa2bd] hover:text-[#e0d0ab] rounded-md text-xs font-sans transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0d0ab]/80"
              >
                <PanelLeftOpen className="w-3.5 h-3.5 text-[#0194a8]" />
                <span className="hidden lg:inline">Vertical Rail</span>
              </button>

              {!userEmail && (
                <button
                  type="button"
                  onClick={() => setGameState('login')}
                  className="hidden md:inline-flex items-center gap-1.5 ml-2 px-3.5 py-1.5 bg-[#e0d0ab] hover:bg-white text-[#072e63] font-sans font-semibold rounded-md text-xs shadow-xs transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0d0ab]"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign In
                </button>
              )}
            </nav>
          </div>
        </header>
      )}

      {/* Screen Routing */}
      {legalDocumentType ? (
        <main
          id="main-content"
          tabIndex={-1}
          className="min-h-screen bg-[#050b1a] text-[#f4ecd8] pt-6 pb-16 px-4 sm:px-6 md:px-8 outline-none"
        >
          <div className="max-w-4xl mx-auto mb-6 flex items-center justify-between border-b border-[rgba(224,208,171,0.15)] pb-4">
            <button
              onClick={handleCloseLegalModal}
              className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#e0d0ab] hover:text-white transition-colors cursor-pointer bg-[#071630] border border-[rgba(224,208,171,0.2)] px-3.5 py-1.5 rounded-sm shadow-xs"
            >
              ← Return to Tark War Room
            </button>
            <div className="text-[11px] font-mono text-[#7d8ca4]">
              TARK STATUTORY COMPLIANCE SUITE
            </div>
          </div>
          <Suspense fallback={<ChamberSuspenseFallback />}>
            <LegalModal
              documentType={legalDocumentType}
              onClose={handleCloseLegalModal}
              onSelectType={(type) => {
                setLegalDocumentType(type);
                updateDocumentMeta(ROUTE_META_DEFAULTS[type]);
                if (typeof window !== 'undefined') {
                  window.history.replaceState(null, '', `/${type}`);
                }
              }}
            />
          </Suspense>
        </main>
      ) : (
        <>
          {gameState === 'login' && (
            <Suspense fallback={<ChamberSuspenseFallback />}>
              <Login
                onAuthenticated={handleAuthenticated}
                onNavigateManifesto={handleNavigateManifesto}
                onNavigateLegal={handleNavigateLegal}
              />
            </Suspense>
          )}

      {gameState === 'landing' && (
        <main
          id="main-content"
          tabIndex={-1}
          className={`transition-all duration-300 outline-none pt-[108px] md:pt-0 ${
            navOrientation === 'vertical'
              ? isRailExpanded
                ? 'md:pl-56'
                : 'md:pl-16'
              : 'md:pt-24'
          }`}
          style={{ transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)' }}
        >
          <Landing
            onNavigateArena={() => navigateToTab('arena')}
            onNavigateTracker={() => navigateToTab('tracker')}
            onNavigateProfile={() => {
              if (userEmail) {
                navigateToTab('profile');
              } else {
                setGameState('login');
              }
            }}
            onNavigateLibrary={() => navigateToTab('library')}
            onNavigateHumanities={() => navigateToTab('humanities')}
            onNavigateObservatory={() => navigateToTab('observatory')}
            onNavigateLeaderboard={() => navigateToTab('leaderboard')}
            onNavigateManifesto={handleNavigateManifesto}
            onNavigateLegal={handleNavigateLegal}
            onLaunchConveyor={() => setIsConveyorActive(true)}
            candidatePreferences={preferences}
          />
        </main>
      )}

      {gameState !== 'login' && gameState !== 'landing' && (
        <main
          id="main-content"
          tabIndex={-1}
          className={`w-full transition-all duration-300 outline-none pt-[108px] ${
            activeTab === 'globe'
              ? navOrientation === 'vertical'
                ? railExpanded
                  ? 'md:pl-56 md:pt-0 pb-0'
                  : 'md:pl-16 md:pt-0 pb-0'
                : 'md:pt-24 pb-0'
              : navOrientation === 'vertical'
              ? railExpanded
                ? 'md:pl-56 md:pt-6 pb-12'
                : 'md:pl-16 md:pt-6 pb-12'
              : 'md:pt-24 pb-12'
          } ${activeTab === 'humanities' || activeTab === 'observatory' || activeTab === 'globe' ? 'max-w-none px-0' : 'max-w-7xl mx-auto px-4 md:px-8'}`}
          style={{ transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)' }}
        >
          <Suspense fallback={<ChamberSuspenseFallback />}>
            {activeTab === 'profile' && userEmail ? (
            <Profile
              userEmail={userEmail}
              userId={userId}
              userName={userName}
              candidatePreferences={preferences}
              onRecalibrateTrack={() => setShowOnboarding(true)}
              onLogout={handleLogout}
            />
          ) : activeTab === 'leaderboard' ? (
            <Leaderboard onAnalystClick={setViewingAnalystId} />
          ) : activeTab === 'tracker' ? (
            <CurrentAffairs
              userId={userId || 'guest'}
              candidatePreferences={preferences}
              onLaunchPractice={(categoryOrId) => {
                localStorage.removeItem('tark_arena_results');
                setTargetPillar({ id: 'CURRENT_AFFAIRS', title: 'Daily Current Affairs' });
                setArenaConfig({
                  mode: 'daily_brief',
                  title: 'Daily Current Affairs Drill',
                  subtitle: '10 Questions · Grounded PIB & Cabinet Policy Dispatches',
                  targetId: 'CURRENT_AFFAIRS',
                  questionCount: 10,
                  isRanked: false,
                  timePerQuestionSeconds: 60,
                  autoStart: true,
                  contextTag: 'Daily Current Affairs',
                  originTab: 'tracker',
                });
                setGameState('arena');
                setActiveTab('arena');
              }}
              onLaunchConveyor={() => setIsConveyorActive(true)}
            />
          ) : activeTab === 'observatory' ? (
            <Observatory
              onNavigateArena={() => {
                localStorage.removeItem('tark_arena_results');
                setTargetPillar(null);
                setArenaConfig({
                  mode: 'full_mock',
                  title: 'UPSC CSE Mock Arena',
                  subtitle: 'Timed recall under authentic Prelims conditions',
                  questionCount: 25,
                  isRanked: true,
                  timePerQuestionSeconds: 60,
                  autoStart: false,
                  originTab: 'observatory',
                });
                setGameState('arena');
                setActiveTab('arena');
              }}
              onLaunchPractice={(categoryOrId) => {
                localStorage.removeItem('tark_arena_results');
                setTargetPillar({ id: categoryOrId, title: categoryOrId });
                setArenaConfig({
                  mode: 'topic_drill',
                  title: `${categoryOrId} Practice Drill`,
                  subtitle: 'Targeted High-Yield Matrix & 25-Year PYQ Bank',
                  targetId: categoryOrId,
                  questionCount: 10,
                  isRanked: false,
                  timePerQuestionSeconds: 60,
                  autoStart: true,
                  contextTag: `${categoryOrId} Practice`,
                  originTab: 'observatory',
                });
                setGameState('arena');
                setActiveTab('arena');
              }}
            />
          ) : activeTab === 'library' ? (
            <SubjectPillars
              candidatePreferences={preferences}
              onNavigateArena={() => {
                localStorage.removeItem('tark_arena_results');
                setTargetPillar(null);
                setArenaConfig(null);
                setGameState('arena');
                setActiveTab('arena');
              }}
              onLaunchPractice={(categoryOrId) => {
                localStorage.removeItem('tark_arena_results');
                setTargetPillar({ id: categoryOrId, title: categoryOrId });
                setArenaConfig({
                  mode: 'subject_drill',
                  title: `${categoryOrId} Syllabus Drill`,
                  subtitle: 'Core General Studies Syllabus & Past Trends',
                  targetId: categoryOrId,
                  questionCount: 15,
                  isRanked: false,
                  timePerQuestionSeconds: 60,
                  autoStart: true,
                  contextTag: `${categoryOrId} Syllabus`,
                  originTab: 'library',
                });
                setGameState('arena');
                setActiveTab('arena');
              }}
            />
          ) : activeTab === 'humanities' ? (
            <HumanitiesReader />
          ) : activeTab === 'globe' ? (
            <EarthSystemsGlobe navOrientation={navOrientation} />
          ) : gameState === 'arena' ? (
            <Arena
              onComplete={handleArenaComplete}
              userId={userId || 'guest'}
              candidateName={userEmail ? userEmail.split('@')[0] : null}
              onRequestLogin={() => setGameState('login')}
              targetPillar={targetPillar}
              arenaConfig={arenaConfig}
              candidatePreferences={preferences}
              initialExamLaunch={examLaunchRequest}
              onClearExamLaunch={() => setExamLaunchRequest(null)}
              onClearTargetPillar={() => {
                setTargetPillar(null);
                setArenaConfig(null);
              }}
              onReturnToDashboard={(originTab) => {
                setTargetPillar(null);
                setArenaConfig(null);
                setIsArenaQuizActive(false);
                setActiveTestKind(null);
                setGameState('arena');
                setActiveTab((originTab as any) || 'arena');
              }}
              onNavigateManifesto={handleNavigateManifesto}
              onTestStatusChange={(active, kind) => {
                setIsArenaQuizActive(active);
                setActiveTestKind(active ? (kind ?? 'drill') : null);
              }}
            />
          ) : (
            <Autopsy
              stats={arenaStats}
              percentile={percentile}
              onNavigateManifesto={handleNavigateManifesto}
              onReturnToDashboard={() => {
                localStorage.removeItem('tark_arena_results');
                setGameState('arena');
                setActiveTab(userEmail ? 'profile' : 'tracker');
              }}
              onDeployNext={() => {
                localStorage.removeItem('tark_arena_results');
                setGameState('arena');
                setActiveTab('arena');
              }}
            />
          )}
          </Suspense>
        </main>
      )}
        </>
      )}

      {/* Analyst Dossier Overlay */}
      <AnimatePresence>
        {viewingAnalystId && (
          <Suspense fallback={null}>
            <PublicProfile
              analystId={viewingAnalystId}
              currentUserId={userId}
              onClose={() => setViewingAnalystId(null)}
              onNavigateProfile={() => {
                setViewingAnalystId(null);
                navigateToTab('profile');
              }}
              onViewScorecard={(attemptId) => {
                setViewingAnalystId(null);
                setExamLaunchRequest({ kind: 'result', attemptId });
                setGameState('arena');
                setActiveTab('arena');
              }}
            />
          </Suspense>
        )}
      </AnimatePresence>

      {/* Password Reset Overlay */}
      <AnimatePresence>
        {showPasswordReset && (
          <Suspense fallback={null}>
            <PasswordReset onClose={() => {
              setShowPasswordReset(false);
              if (userEmail) {
                setGameState('landing');
                setActiveTab('arena');
              }
            }} />
          </Suspense>
        )}
      </AnimatePresence>

      {/* Manifesto Modal Overlay */}
      <AnimatePresence>
        {showManifesto && (
          <Suspense fallback={null}>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-50 overflow-y-auto bg-surface/90 backdrop-blur-sm flex justify-center items-start pt-12"
            >
              <Manifesto
                onNavigateArena={() => { setGameState('arena'); setActiveTab('arena'); setShowManifesto(false); }}
                onNavigateSignup={() => { setShowManifesto(false); setGameState('login'); }}
                onClose={() => setShowManifesto(false)}
                userId={userId}
              />
            </motion.div>
          </Suspense>
        )}
      </AnimatePresence>

      {/* Adversarial Conveyor Belt Overlay */}
      {isConveyorActive && (
        <Suspense fallback={null}>
          <AdversarialConveyorBelt
            onExit={() => setIsConveyorActive(false)}
            onComplete={() => {
              // refresh any state if needed
            }}
          />
        </Suspense>
      )}

      {/* Onboarding Crucible Modal */}
      {showOnboarding && (
        <Suspense fallback={null}>
          <Onboarding
            userName={userName}
            userEmail={userEmail}
            userId={userId}
            initialPreferences={preferences}
            onComplete={(profile) => {
              if (profile.name) setUserName(profile.name);
              if (profile.preferences) setPreferences(profile.preferences);
              try { localStorage.setItem('tark_onboarding_completed', 'true'); } catch {}
              setShowOnboarding(false);
            }}
            onSkip={() => {
              try { localStorage.setItem('tark_onboarding_completed', 'true'); } catch {}
              setShowOnboarding(false);
            }}
          />
        </Suspense>
      )}

      {/* ── First-Time Visitor Guided Website Tour ── */}
      {isTourOpen && (
        <Suspense fallback={null}>
          <WebsiteTour
            isOpen={isTourOpen}
            onClose={() => setIsTourOpen(false)}
            onNavigateTab={navigateToTab}
          />
        </Suspense>
      )}

      {/* ── Abandon Active Assessment Navigation Modal ── */}
      <Modal
        isOpen={showNavAbandonModal}
        onClose={handleCancelAbandonNavigation}
        title={activeTestKind === 'exam' ? 'Leave the exam hall?' : 'Abandon Active Crucible?'}
        subtitle={activeTestKind === 'exam' ? 'Your paper keeps running' : 'Unsaved assessment progress will be discarded'}
      >
        <div className="space-y-4 font-sans text-left">
          <p className="text-xs text-primary leading-relaxed">
            {activeTestKind === 'exam'
              ? "The clock doesn't stop when you leave. Your answers are saved; come back to Arena to continue before time runs out."
              : 'You are currently engaged in an active test session. Navigating away to another feature will permanently discard your progress in this crucible.'}
          </p>
          <div className="flex gap-3 pt-2">
            <button
              onClick={handleCancelAbandonNavigation}
              className="flex-1 py-2.5 bg-surface-elevated hover:bg-surface-elevated border border-border text-primary font-sans text-xs font-medium uppercase rounded-sm transition-all cursor-pointer"
            >
              {activeTestKind === 'exam' ? 'Stay in the hall' : 'Resume Test'}
            </button>
            <button
              onClick={handleConfirmAbandonNavigation}
              className="flex-1 py-2.5 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 font-sans text-xs font-medium uppercase rounded-sm transition-all cursor-pointer"
            >
              {activeTestKind === 'exam' ? 'Leave' : 'Abandon & Leave'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
