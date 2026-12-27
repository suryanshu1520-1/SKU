import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, startTransition, lazy, Suspense } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import Landing from './components/Landing';
import Dock from './components/shell/Dock';
import TopBar from './components/shell/TopBar';
import TabBar from './components/shell/TabBar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Button, Dialog, Skeleton } from './components/ui';
import { supabase } from './lib/supabase';
import { NAV_ITEMS, NAV_LETTER_KEYS, runBriefTool, type NavItem, type NavTab } from './lib/navItems';
import { resolveRoute, type LegalRoute } from './lib/routes';
import { updateDocumentMeta, ROUTE_META_DEFAULTS } from './lib/seo';
import { loadStoredPreferences, readLocalPreferences, DEFAULT_PREFERENCES } from './lib/candidatePreferences';
import { buildCurrentAffairsPracticeLaunch, type BriefPracticeRequest } from './lib/practice-launch';
import type { DailyChallengeBrief } from './lib/dailyChallenge';
import type { ArenaLaunchConfig, ArenaReviewMeta, CandidatePreferences, ReviewItem, SessionReviewKind } from './types';
import type { ExamLaunch } from './components/exam/types';

// Each page is its own download. The dock asks for a page as the pointer reaches it, and the
// rest arrive while the browser is idle, so a click has nothing left to wait for.
const PAGES = {
  arena: () => import('./components/Arena'),
  tracker: () => import('./components/CurrentAffairs'),
  library: () => import('./components/SubjectPillars'),
  humanities: () => import('./components/HumanitiesReader'),
  observatory: () => import('./components/Observatory'),
  globe: () => import('./components/EarthSystemsGlobe'),
  leaderboard: () => import('./components/Leaderboard'),
  profile: () => import('./components/Profile'),
};
const IDLE_PAGES: NavTab[] = ['tracker', 'arena', 'library', 'observatory', 'humanities', 'leaderboard', 'profile'];

const Arena = lazy(PAGES.arena);
const CurrentAffairs = lazy(PAGES.tracker);
const SubjectPillars = lazy(PAGES.library);
const HumanitiesReader = lazy(PAGES.humanities);
const Observatory = lazy(PAGES.observatory);
const EarthSystemsGlobe = lazy(PAGES.globe);
const Leaderboard = lazy(PAGES.leaderboard);
const Profile = lazy(PAGES.profile);
const Autopsy = lazy(() => import('./components/Autopsy'));
const PublicProfile = lazy(() => import('./components/PublicProfile'));
const Login = lazy(() => import('./components/Login'));
const Manifesto = lazy(() => import('./components/Manifesto'));
const PasswordReset = lazy(() => import('./components/PasswordReset'));
const LegalPage = lazy(() => import('./components/LegalModal'));
const WebsiteTour = lazy(() => import('./components/WebsiteTour').then((m) => ({ default: m.WebsiteTour })));
const Onboarding = lazy(() => import('./components/Onboarding'));
const DailyChallenge = lazy(() => import('./components/conveyor/DailyChallenge'));

const preloadPage = (tab: NavTab) => void PAGES[tab]().catch(() => {});

type Screen = 'landing' | 'login' | 'app' | 'results';

interface ArenaStats {
  correct: number;
  incorrect: number;
  unattempted: number;
  totalTimeSeconds: number;
  subjectStats: Record<string, { correct: number; total: number }>;
  isRanked?: boolean;
  contextTag?: string;
  isUnsaved?: boolean;
  uncheckedCount?: number;
}

const NO_STATS: ArenaStats = { correct: 0, incorrect: 0, unattempted: 0, totalTimeSeconds: 0, subjectStats: {}, isRanked: true };
const RESULTS_KEY = 'tark_arena_results';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function stored(key: string): string {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function store(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage can be unavailable in private windows */
  }
}

interface StoredArenaResults {
  stats: ArenaStats;
  percentile: number;
  sessionId?: string;
  sessionKind?: SessionReviewKind;
  reviewItems?: ReviewItem[];
  restoredFromStorage?: boolean;
}

function readResults(): StoredArenaResults | null {
  try {
    const parsed = JSON.parse(stored(RESULTS_KEY));
    if (!parsed?.resultsData) return null;
    const sessionKind: SessionReviewKind | undefined =
      parsed.sessionKind === 'drill' || parsed.sessionKind === 'practice'
        ? parsed.sessionKind
        : typeof parsed.resultsData.isRanked === 'boolean'
          ? parsed.resultsData.isRanked
            ? 'drill'
            : 'practice'
          : undefined;
    return {
      stats: parsed.resultsData,
      percentile: parsed.percentile ?? 0,
      sessionId: typeof parsed.sessionId === 'string' && parsed.sessionId ? parsed.sessionId : undefined,
      sessionKind,
      reviewItems: Array.isArray(parsed.reviewItems) ? parsed.reviewItems : undefined,
      restoredFromStorage: true,
    };
  } catch {
    return null;
  }
}

const isRecoveryLink = () => /type=recovery/.test(window.location.hash + window.location.search);

/** Every page shares this column, so headings and edges line up from one page to the next. */
const PAGE_FRAME = 'mx-auto w-full max-w-7xl px-4 pb-16 pt-6 md:px-8 md:pt-10';

/** Holds the page's shape on a first visit, before its code has arrived. */
function PagePlaceholder() {
  return (
    <div aria-busy="true" className="space-y-4 pt-1">
      <Skeleton className="h-9 w-64 max-w-full" />
      <Skeleton className="h-5 w-[28rem] max-w-full" />
      <Skeleton className="mt-8! h-72 w-full" />
    </div>
  );
}

function NotFoundView({ pathname, onGoHome, onGoArena }: { pathname: string; onGoHome: () => void; onGoArena: () => void }) {
  return (
    <section aria-labelledby="not-found-heading" className="mx-auto max-w-lg py-16 md:py-24">
      <h1 id="not-found-heading" className="font-serif text-3xl font-medium tracking-tight text-ink">
        There is no page here
      </h1>
      <p className="mt-3 text-base leading-relaxed text-ink-2">
        Nothing on Tark lives at <span className="break-all text-ink">{pathname}</span>. The link may be old, or a letter may be off.
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-2.5">
        <Button variant="primary" onClick={onGoHome}>Go home</Button>
        <Button onClick={onGoArena}>Go to the arena</Button>
      </div>
    </section>
  );
}

export default function App() {
  // Everything the first paint needs is read here, so the right page shows straight away.
  const [first] = useState(() => {
    const route = resolveRoute(window.location.pathname, window.location.search);
    if (route.scorecardId) store(RESULTS_KEY, null);
    const results = route.view === 'app' && route.tab === 'arena' ? readResults() : null;
    return { route, results };
  });

  const [userEmail, setUserEmail] = useState(() => stored('tark_session_email'));
  const [userName, setUserName] = useState(() => stored('tark_session_name'));
  const [userId, setUserId] = useState(() => {
    const id = stored('tark_session_user_id');
    return UUID.test(id) ? id : '';
  });
  const [preferences, setPreferences] = useState<CandidatePreferences>(() => readLocalPreferences() ?? DEFAULT_PREFERENCES);

  // What is on screen
  const [screen, setScreen] = useState<Screen>(first.results ? 'results' : first.route.view);
  const [tab, setTab] = useState<NavTab>(first.route.tab);
  const [legal, setLegal] = useState<LegalRoute | null>(first.route.legal);
  const [notFound, setNotFound] = useState(first.route.notFound);
  const [showManifesto, setShowManifesto] = useState(first.route.manifesto);
  const [syllabusNodeId, setSyllabusNodeId] = useState<string | null>(first.route.syllabusNodeId);
  const [pyqCanonicalId, setPyqCanonicalId] = useState<string | null>(first.route.pyqCanonicalId);
  /** Highlights the dock the moment it is clicked, while the next page gets ready behind the current one. */
  const [headingTo, setHeadingTo] = useState<NavItem['id'] | null>(null);
  const afterLogin = useRef<{ screen: Screen; tab: NavTab }>({ screen: 'landing', tab: 'arena' });

  // Arena
  const [examLaunch, setExamLaunch] = useState<ExamLaunch | null>(
    first.route.scorecardId ? { kind: 'result', attemptId: first.route.scorecardId } : null
  );
  const [targetPillar, setTargetPillar] = useState<{ id: string; title: string } | null>(null);
  const [arenaConfig, setArenaConfig] = useState<ArenaLaunchConfig | null>(null);
  const [results, setResults] = useState<StoredArenaResults>(first.results ?? { stats: NO_STATS, percentile: 0 });
  const [hallOpen, setHallOpen] = useState(Boolean(first.route.scorecardId));
  const [activeTest, setActiveTest] = useState<'drill' | 'exam' | null>(null);
  const reportTest = useCallback((active: boolean, kind?: 'drill' | 'exam') => setActiveTest(active ? kind ?? 'drill' : null), []);
  // The arena watches these two in effects, so they must stay the same between renders.
  const showResults = useCallback((stats: ArenaStats, percentile: number, reviewMeta?: ArenaReviewMeta) => {
    setResults({
      stats,
      percentile,
      sessionId: reviewMeta?.sessionId,
      sessionKind: reviewMeta?.sessionKind ?? (stats.isRanked === false ? 'practice' : 'drill'),
      reviewItems: reviewMeta?.reviewItems,
      restoredFromStorage: false,
    });
    startTransition(() => setScreen('results'));
  }, []);
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);

  // Overlays
  const [viewingAnalystId, setViewingAnalystId] = useState<string | null>(null);
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const [challenge, setChallenge] = useState<{ brief: DailyChallengeBrief | null } | null>(null);
  const openChallenge = useCallback((brief?: DailyChallengeBrief) => setChallenge({ brief: brief ?? null }), []);

  // Where the navigation sits
  const [navOnTop, setNavOnTop] = useState(() => stored('tark_nav_orientation') === 'horizontal');
  const [dockPinned, setDockPinned] = useState(() => stored('tark_rail_expanded') === 'true');
  const pinned = dockPinned && !activeTest;

  const signedIn = Boolean(userEmail);
  const pageKey = notFound ? 'not-found' : legal ? 'legal' : screen === 'app' || screen === 'results' ? (tab === 'arena' ? `arena-${screen}` : tab) : screen;

  /* ── Moving between pages ── */

  const mainRef = useRef<HTMLElement>(null);
  const scrollMemory = useRef(new Map<string, number>());
  const cameFromHistory = useRef(false);
  const currentPath = useRef(window.location.pathname);

  const pushPath = useCallback((path: string) => {
    scrollMemory.current.set(currentPath.current, window.scrollY);
    if (window.location.pathname + window.location.search !== path) window.history.pushState(null, '', path);
    currentPath.current = path;
  }, []);

  const shownKey = useRef(pageKey);
  useLayoutEffect(() => {
    if (shownKey.current === pageKey) return;
    shownKey.current = pageKey;
    const y = cameFromHistory.current ? scrollMemory.current.get(window.location.pathname) ?? 0 : 0;
    cameFromHistory.current = false;
    window.scrollTo({ top: y, behavior: 'instant' });
    mainRef.current?.focus({ preventScroll: true });
  }, [pageKey]);
  useEffect(() => setHeadingTo(null), [pageKey, tab, screen]);

  const openTab = useCallback(
    (next: NavTab, launch?: { pillar: { id: string; title: string } | null; config: ArenaLaunchConfig | null }, path?: string) => {
      const cached = next === 'arena' && !launch ? readResults() : null;
      if (launch) store(RESULTS_KEY, null);
      setHeadingTo(next);
      const meta = ROUTE_META_DEFAULTS[next] ?? ROUTE_META_DEFAULTS.tracker;
      updateDocumentMeta(meta);
      pushPath(path ?? (meta.canonicalPath || '/'));
      startTransition(() => {
        setTargetPillar(launch?.pillar ?? null);
        setArenaConfig(launch?.config ?? null);
        if (cached) setResults(cached);
        setNotFound(false);
        setLegal(null);
        setSyllabusNodeId(null);
        setPyqCanonicalId(null);
        setTab(next);
        setScreen(cached ? 'results' : 'app');
      });
    },
    [pushPath]
  );

  const openHome = useCallback(() => {
    setHeadingTo('home');
    setShowManifesto(false);
    updateDocumentMeta(ROUTE_META_DEFAULTS.home);
    pushPath('/');
    startTransition(() => {
      setTargetPillar(null);
      setArenaConfig(null);
      setNotFound(false);
      setLegal(null);
      setSyllabusNodeId(null);
      setPyqCanonicalId(null);
      setTab('arena');
      setScreen('landing');
    });
  }, [pushPath]);

  const openLogin = useCallback(
    (then?: NavTab) => {
      afterLogin.current = then ? { screen: 'app', tab: then } : { screen: screen === 'login' ? 'landing' : screen, tab };
      startTransition(() => {
        setNotFound(false);
        setLegal(null);
        setScreen('login');
      });
    },
    [screen, tab]
  );

  const openLegal = useCallback(
    (type: LegalRoute) => {
      updateDocumentMeta(ROUTE_META_DEFAULTS[type]);
      if (legal) window.history.replaceState(null, '', `/${type}`);
      else pushPath(`/${type}`);
      startTransition(() => {
        setNotFound(false);
        setLegal(type);
      });
    },
    [legal, pushPath]
  );

  /** Leaving a running test asks first. */
  const guard = (leave: () => void) => {
    if (activeTest && tab === 'arena') setPendingLeave(() => leave);
    else leave();
  };

  const navigate = (id: NavItem['id']) => {
    if (id === 'home') return guard(openHome);
    if (id === 'profile' && !signedIn) return guard(() => openLogin('profile'));
    if (id === 'arena' && activeTest) return;
    // Choosing the Daily Brief while reading it goes back to the latest stories.
    if (id === 'tracker' && tab === 'tracker' && screen === 'app' && !legal) return runBriefTool('signals');
    guard(() => openTab(id));
  };

  const startDrill = (config: ArenaLaunchConfig, pillar: { id: string; title: string } | null) => openTab('arena', { pillar, config });
  /** Every practice button around the Daily Brief comes through here. */
  const launchPractice = (request: string | BriefPracticeRequest) => {
    const { config, pillar } = buildCurrentAffairsPracticeLaunch(request);
    startDrill(config, pillar);
  };

  const openScorecard = (attemptId: string) => {
    setExamLaunch({ kind: 'result', attemptId });
    openTab('arena', { pillar: null, config: null });
  };

  const leaveTest = () => {
    if (activeTest !== 'exam') {
      store('tark_arena_session', null);
      store('tark_active_session', null);
      store(RESULTS_KEY, null);
    }
    const leave = pendingLeave;
    setActiveTest(null);
    setPendingLeave(null);
    leave?.();
  };

  useEffect(() => {
    if (first.route.meta) updateDocumentMeta(first.route.meta);
    const onPopState = () => {
      const route = resolveRoute(window.location.pathname, window.location.search);
      cameFromHistory.current = true;
      currentPath.current = window.location.pathname;
      if (route.meta) updateDocumentMeta(route.meta);
      const cached = route.view === 'app' && route.tab === 'arena' ? readResults() : null;
      startTransition(() => {
        setTargetPillar(null);
        setArenaConfig(null);
        if (cached) setResults(cached);
        setNotFound(route.notFound);
        setLegal(route.legal);
        setShowManifesto(route.manifesto);
        setSyllabusNodeId(route.syllabusNodeId);
        setPyqCanonicalId(route.pyqCanonicalId);
        setTab(route.tab);
        setScreen(cached ? 'results' : route.view);
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [first]);

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return;
    const run = () => IDLE_PAGES.forEach(preloadPage);
    if ('requestIdleCallback' in window) {
      const handle = window.requestIdleCallback(run, { timeout: 4000 });
      return () => window.cancelIdleCallback(handle);
    }
    const timer = setTimeout(run, 2000);
    return () => clearTimeout(timer);
  }, []);

  const moveNav = useCallback((onTop: boolean) => {
    setNavOnTop(onTop);
    store('tark_nav_orientation', onTop ? 'horizontal' : 'vertical');
  }, []);
  const togglePin = () => {
    store('tark_rail_expanded', String(!dockPinned));
    setDockPinned(!dockPinned);
  };

  // Alt + number opens a page. Alt + [ moves the navigation between the side and the top.
  const shortcuts = useRef({ navigate, moveNav, navOnTop });
  shortcuts.current = { navigate, moveNav, navOnTop };
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (!event.altKey || event.ctrlKey || event.metaKey) return;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target?.isContentEditable) return;
      const { navigate: go, moveNav: move, navOnTop: onTop } = shortcuts.current;
      if (['BracketLeft', 'Backslash', 'KeyV'].includes(event.code)) {
        event.preventDefault();
        move(!onTop);
        return;
      }
      const digit = event.code.match(/^(?:Digit|Numpad)([1-9])$/)?.[1];
      const letter = event.code.match(/^Key([A-Z])$/)?.[1].toLowerCase();
      const id = digit ? NAV_ITEMS.find((item) => item.hotkey === digit)?.id : letter ? NAV_LETTER_KEYS[letter] : undefined;
      if (!id) return;
      event.preventDefault();
      go(id);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  /* ── Account ── */

  const adoptUser = useCallback((email: string, name: string, id: string) => {
    setUserEmail(email);
    setUserName(name);
    setUserId(id);
    store('tark_session_email', email);
    store('tark_session_name', name);
    store('tark_session_user_id', id);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) {
          console.warn('Supabase auth session restoration warning:', error.message);
          if (/refresh token|invalid/i.test(error.message ?? '') || error.status === 400 || error.status === 401) {
            await supabase.auth.signOut().catch((err) => console.warn('Error cleaning up invalid token:', err));
          }
        }
        if (session?.user) {
          const email = session.user.email || '';
          adoptUser(email, session.user.user_metadata?.name || email.split('@')[0] || 'Candidate', session.user.id);
          if (isRecoveryLink()) setShowPasswordReset(true);
          return;
        }
        const cachedId = stored('tark_session_user_id') || stored('tark_session_email');
        setPreferences(await loadStoredPreferences(cachedId || undefined));
      } catch (err) {
        console.warn('Failed to check active session:', err);
      }
    })();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        const email = session.user.email || '';
        adoptUser(email, session.user.user_metadata?.name || email.split('@')[0] || 'Candidate', session.user.id);
        loadStoredPreferences(session.user.id).then(setPreferences);
      }
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && isRecoveryLink())) setShowPasswordReset(true);
    });
    return () => listener?.subscription.unsubscribe();
  }, [adoptUser]);

  const handleAuthenticated = (email: string, name: string, uid?: string) => {
    const id = uid || email;
    adoptUser(email, name, id);
    loadStoredPreferences(id).then((loaded) => {
      setPreferences(loaded);
      if (!loaded.onboardingCompleted && stored('tark_onboarding_completed') !== 'true') setShowOnboarding(true);
    });
    const next = afterLogin.current;
    if (next.screen === 'app' && next.tab === 'profile') return openTab('profile');
    startTransition(() => {
      setTab(next.tab);
      setScreen(next.screen);
    });
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn('Supabase forced sign out exception:', err);
    }
    store('tark_session_email', null);
    store('tark_session_name', null);
    store('tark_session_user_id', null);
    setUserEmail('');
    setUserName('');
    setUserId('');
    openHome();
  };

  const finishOnboarding = () => {
    store('tark_onboarding_completed', 'true');
    setShowOnboarding(false);
  };

  /* ── Layout ── */

  const activeId: NavItem['id'] | null =
    headingTo ?? (notFound || legal || screen === 'login' ? null : screen === 'landing' ? 'home' : tab);
  const inHall = hallOpen && screen === 'app' && tab === 'arena' && !legal && !notFound;
  const fullWidth = !notFound && !legal && (screen === 'landing' || (screen === 'app' && tab === 'globe'));
  const dockSpace = pinned ? 'md:pl-56' : 'md:pl-16';

  const mainClass = inHall
    ? // The hall was laid out for exactly this frame. Leave it alone.
      `w-full outline-none pt-[108px] ${navOnTop ? 'md:pt-24' : `${dockSpace} md:pt-6`} pb-12 max-w-7xl mx-auto px-4 md:px-8`
    : `w-full outline-none pt-14 pb-[calc(3.75rem+env(safe-area-inset-bottom))] md:pb-0 ${
        navOnTop ? 'md:pt-16' : `${dockSpace} md:pt-0 transition-[padding] duration-200 ease-out-quint motion-reduce:transition-none`
      }`;

  const page = useMemo(() => {
    if (notFound) {
      return (
        <NotFoundView
          pathname={window.location.pathname}
          onGoHome={openHome}
          onGoArena={() => openTab('arena', { pillar: null, config: null })}
        />
      );
    }
    if (legal) {
      return <LegalPage documentType={legal} onClose={openHome} onSelectType={openLegal} />;
    }
    if (screen === 'login' || (screen !== 'landing' && tab === 'profile' && !signedIn)) {
      return <Login onAuthenticated={handleAuthenticated} onNavigateManifesto={() => setShowManifesto(true)} onNavigateLegal={openLegal} />;
    }
    if (screen === 'landing') {
      return (
        <Landing
          onNavigateArena={() => navigate('arena')}
          onNavigateTracker={() => navigate('tracker')}
          onNavigateLibrary={() => navigate('library')}
          onNavigateHumanities={() => navigate('humanities')}
          onNavigateObservatory={() => navigate('observatory')}
          onNavigateGlobe={() => navigate('globe')}
          onNavigateLeaderboard={() => navigate('leaderboard')}
          onNavigateManifesto={() => setShowManifesto(true)}
          onNavigateLegal={openLegal}
          onLaunchConveyor={() => openChallenge()}
          candidatePreferences={preferences}
        />
      );
    }
    switch (tab) {
      case 'profile':
        return (
          <Profile
            userEmail={userEmail}
            userId={userId}
            userName={userName}
            candidatePreferences={preferences}
            onRename={(name) => {
              setUserName(name);
              store('tark_session_name', name);
            }}
            onChangePlan={() => setShowOnboarding(true)}
            onLogout={handleLogout}
            onPractise={(subject) =>
              startDrill(
                {
                  mode: 'topic_drill',
                  title: `${subject} drill`,
                  subtitle: '10 questions from past papers',
                  targetId: subject,
                  questionCount: 10,
                  isRanked: false,
                  timePerQuestionSeconds: 60,
                  autoStart: true,
                  contextTag: `${subject} Practice`,
                  originTab: 'profile',
                },
                { id: subject, title: subject }
              )
            }
            onOpenArena={() => openTab('arena', { pillar: null, config: null })}
            onOpenScorecard={openScorecard}
            onOpenArticle={(id) => openTab('tracker', undefined, `/intelligence?id=${encodeURIComponent(id)}`)}
            onOpenPassage={(thinker, position) =>
              openTab('humanities', undefined, `/humanities/${encodeURIComponent(thinker)}${position > 1 ? `?passage=${position}` : ''}`)
            }
            onSupport={() => setShowManifesto(true)}
          />
        );
      case 'leaderboard':
        return <Leaderboard onAnalystClick={setViewingAnalystId} currentUserId={userId} onTakeTest={() => openTab('arena', { pillar: null, config: null })} />;
      case 'tracker':
        return (
          <CurrentAffairs
            userId={userId || 'guest'}
            candidatePreferences={preferences}
            onLaunchPractice={launchPractice}
            onRequestLogin={() => openLogin('tracker')}
            onLaunchConveyor={openChallenge}
          />
        );
      case 'observatory':
        return (
          <Observatory
            syllabusNodeId={syllabusNodeId}
            pyqCanonicalId={pyqCanonicalId}
            onOpenSyllabusNode={(nodeId) => {
              pushPath(`/syllabus/${encodeURIComponent(nodeId)}`);
              startTransition(() => {
                setPyqCanonicalId(null);
                setSyllabusNodeId(nodeId);
                setTab('observatory');
                setScreen('app');
              });
            }}
            onOpenPyq={(canonicalId) => {
              pushPath(`/observatory/pyq/${encodeURIComponent(canonicalId)}`);
              startTransition(() => {
                setSyllabusNodeId(null);
                setPyqCanonicalId(canonicalId);
                setTab('observatory');
                setScreen('app');
              });
            }}
            onBackToObservatory={(obsTab) => {
              const targetPath = obsTab ? `/observatory?tab=${obsTab}` : '/observatory';
              updateDocumentMeta(ROUTE_META_DEFAULTS.observatory);
              pushPath(targetPath);
              startTransition(() => {
                setSyllabusNodeId(null);
                setPyqCanonicalId(null);
                setTab('observatory');
                setScreen('app');
              });
            }}
            onNavigateArena={() =>
              startDrill(
                {
                  mode: 'full_mock',
                  title: 'Timed drill',
                  subtitle: '25 questions at Prelims pace',
                  questionCount: 25,
                  isRanked: true,
                  timePerQuestionSeconds: 60,
                  autoStart: false,
                  originTab: 'observatory',
                },
                null
              )
            }
            onLaunchPractice={(subjectOrFilter) => {
              if (typeof subjectOrFilter === 'string') {
                startDrill(
                  {
                    mode: 'topic_drill',
                    title: `${subjectOrFilter} drill`,
                    subtitle: '10 questions from past papers',
                    targetId: subjectOrFilter,
                    questionCount: 10,
                    isRanked: false,
                    timePerQuestionSeconds: 60,
                    autoStart: true,
                    contextTag: `${subjectOrFilter} Practice`,
                    originTab: 'observatory',
                  },
                  { id: subjectOrFilter, title: subjectOrFilter }
                );
                return;
              }

              const subject = subjectOrFilter.subject || 'All';
              const range = subjectOrFilter.range || '2011-2023';
              const format = subjectOrFilter.format || 'All';
              const count = subjectOrFilter.count || 10;
              const isSingleYear = /^\d{4}$/.test(range);
              const titleParts = [
                subject !== 'All' ? subject : 'Prelims',
                isSingleYear ? range : null,
                'past questions',
              ].filter(Boolean);

              startDrill(
                {
                  mode: 'pyq_drill',
                  title: titleParts.join(' '),
                  subtitle: 'Asked in real Prelims papers',
                  targetId: subject !== 'All' ? subject : undefined,
                  questionCount: count,
                  isRanked: false,
                  timePerQuestionSeconds: 60,
                  autoStart: true,
                  contextTag: titleParts.join(' '),
                  originTab: 'observatory',
                  pyqFilters: {
                    subject,
                    era: range,
                    year: isSingleYear ? Number(range) : undefined,
                    cognitiveType: format,
                    q: subjectOrFilter.search,
                    sessionType: 'drill',
                  },
                },
                subject !== 'All' ? { id: subject, title: subject } : null
              );
            }}
          />
        );
      case 'library':
        return (
          <SubjectPillars
            candidatePreferences={preferences}
            onNavigateArena={() => openTab('arena', { pillar: null, config: null })}
            onLaunchPractice={(subject) =>
              startDrill(
                {
                  mode: 'subject_drill',
                  title: `${subject} drill`,
                  subtitle: '15 questions across the syllabus',
                  targetId: subject,
                  questionCount: 15,
                  isRanked: false,
                  timePerQuestionSeconds: 60,
                  autoStart: true,
                  contextTag: `${subject} Syllabus`,
                  originTab: 'library',
                },
                { id: subject, title: subject }
              )
            }
          />
        );
      case 'humanities':
        return <HumanitiesReader />;
      case 'globe':
        return <EarthSystemsGlobe navOrientation={navOnTop ? 'horizontal' : 'vertical'} />;
      default:
        return screen === 'results' ? (
          <Autopsy
            stats={results.stats}
            percentile={results.percentile}
            sessionId={results.sessionId}
            sessionKind={results.sessionKind}
            initialReviewItems={results.reviewItems}
            shouldRefreshReview={results.restoredFromStorage}
            onNavigateManifesto={() => setShowManifesto(true)}
            onReturnToDashboard={() => {
              store(RESULTS_KEY, null);
              openTab(signedIn ? 'profile' : 'tracker');
            }}
            onDeployNext={() => openTab('arena', { pillar: null, config: null })}
          />
        ) : (
          <Arena
            onComplete={showResults}
            userId={userId || 'guest'}
            candidateName={userEmail ? userEmail.split('@')[0] : null}
            onRequestLogin={() => openLogin()}
            targetPillar={targetPillar}
            arenaConfig={arenaConfig}
            candidatePreferences={preferences}
            initialExamLaunch={examLaunch}
            onClearExamLaunch={() => setExamLaunch(null)}
            onHallChange={setHallOpen}
            onClearTargetPillar={() => {
              setTargetPillar(null);
              setArenaConfig(null);
            }}
            onReturnToDashboard={(originTab) => {
              setActiveTest(null);
              const back = originTab as NavTab | undefined;
              if (back && back !== 'arena') openTab(back);
              else {
                setTargetPillar(null);
                setArenaConfig(null);
              }
            }}
            onTestStatusChange={reportTest}
          />
        );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notFound, legal, screen, tab, signedIn, userEmail, userId, userName, preferences, results, targetPillar, arenaConfig, examLaunch, navOnTop, activeTest, syllabusNodeId, pyqCanonicalId]);

  return (
    <div className="relative min-h-dvh font-sans text-ink selection:bg-gold selection:text-[#072e63]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[9999] focus:rounded-md focus:bg-gold focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-gold"
      >
        Skip to content
      </a>

      {!navOnTop && (
        <Dock
          activeId={activeId}
          signedIn={signedIn}
          pinned={pinned}
          quiet={activeTest !== null}
          preferences={preferences}
          onTogglePin={togglePin}
          onNavigate={navigate}
          onIntent={preloadPage}
          onSignIn={() => guard(() => openLogin())}
          onUseTopBar={() => moveNav(true)}
          onEditTrack={() => setShowOnboarding(true)}
          onStartTour={() => setShowTour(true)}
        />
      )}
      <TopBar
        activeId={activeId}
        signedIn={signedIn}
        preferences={preferences}
        desktop={navOnTop}
        withLinksOnMobile={inHall}
        onNavigate={navigate}
        onIntent={preloadPage}
        onSignIn={() => guard(() => openLogin())}
        onUseDock={() => moveNav(false)}
        onEditTrack={() => setShowOnboarding(true)}
        onStartTour={() => setShowTour(true)}
      />
      {/* A drill puts its own controls at the bottom of a phone screen. */}
      {!inHall && activeTest === null && (
        <TabBar
          activeId={activeId}
          signedIn={signedIn}
          onNavigate={navigate}
          onSignIn={() => guard(() => openLogin())}
          onStartTour={() => setShowTour(true)}
        />
      )}

      <main ref={mainRef} id="main-content" tabIndex={-1} className={mainClass}>
        {/* The boundary sits outside the keyed page, so the current page stays up until the next one is ready. */}
        <ErrorBoundary
          scope="route"
          resetKey={pageKey}
          onNavigateArena={() => openTab('arena', { pillar: null, config: null })}
          onNavigateHome={openHome}
        >
          <Suspense fallback={fullWidth ? <div className="min-h-dvh" /> : <div className={PAGE_FRAME}><PagePlaceholder /></div>}>
            <div key={pageKey} className={inHall ? undefined : `page-enter ${fullWidth ? '' : PAGE_FRAME}`}>
              {page}
            </div>
          </Suspense>
        </ErrorBoundary>
      </main>

      <AnimatePresence>
        {viewingAnalystId && (
          <Suspense fallback={null}>
            <PublicProfile
              analystId={viewingAnalystId}
              currentUserId={userId}
              onClose={() => setViewingAnalystId(null)}
              onNavigateProfile={() => {
                setViewingAnalystId(null);
                navigate('profile');
              }}
              onViewScorecard={(attemptId) => {
                setViewingAnalystId(null);
                openScorecard(attemptId);
              }}
            />
          </Suspense>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showPasswordReset && (
          <Suspense fallback={null}>
            <PasswordReset
              onClose={() => {
                setShowPasswordReset(false);
                if (signedIn) openHome();
              }}
            />
          </Suspense>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showManifesto && (
          <Suspense fallback={null}>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 z-50 overflow-y-auto bg-canvas"
            >
              <Manifesto
                onClose={() => setShowManifesto(false)}
              />
            </motion.div>
          </Suspense>
        )}
      </AnimatePresence>

      {challenge && (
        <Suspense fallback={null}>
          <DailyChallenge
            brief={challenge.brief}
            userId={userId || undefined}
            onSignIn={() => {
              setChallenge(null);
              openLogin();
            }}
            onStartArena={() => {
              setChallenge(null);
              launchPractice('CURRENT_AFFAIRS');
            }}
            onExit={() => setChallenge(null)}
          />
        </Suspense>
      )}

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
              finishOnboarding();
            }}
            onSkip={finishOnboarding}
          />
        </Suspense>
      )}

      {showTour && (
        <Suspense fallback={null}>
          <WebsiteTour isOpen onClose={() => setShowTour(false)} onNavigateTab={navigate} />
        </Suspense>
      )}

      <Dialog
        isOpen={pendingLeave !== null}
        onClose={() => setPendingLeave(null)}
        title={activeTest === 'exam' ? 'Leave the exam hall?' : 'Leave this test?'}
        description={
          activeTest === 'exam'
            ? "The clock doesn't stop when you leave. Your answers are saved, so come back to the Arena before time runs out."
            : 'Your answers so far will be lost, and this test will not count.'
        }
        footer={
          <>
            <Button variant="danger" onClick={leaveTest}>{activeTest === 'exam' ? 'Leave the hall' : 'Leave test'}</Button>
            <Button variant="primary" data-autofocus onClick={() => setPendingLeave(null)}>
              {activeTest === 'exam' ? 'Stay in the hall' : 'Keep going'}
            </Button>
          </>
        }
      />
    </div>
  );
}
