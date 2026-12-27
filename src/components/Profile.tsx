import { useCallback, useEffect, useState } from 'react';
import { CircleAlert } from 'lucide-react';
import { calculateExamCountdown } from '../lib/candidatePreferences';
import { accuracyIn, questionsIn, type TestRecord } from '../lib/progress';
import type { CandidatePreferences } from '../types';
import CandidateDossierModal from './CandidateDossierModal';
import { Overview } from './profile/Overview';
import { Mistakes } from './profile/Mistakes';
import { Results } from './profile/Results';
import { Saved } from './profile/Saved';
import { Settings } from './profile/Settings';
import { useProfileData } from './profile/useProfileData';
import { Button, Notice, PageHeader, Skeleton, Tabs } from './ui';

interface ProfileProps {
  userEmail: string;
  userId: string;
  userName: string;
  candidatePreferences: CandidatePreferences;
  onRename: (name: string) => void;
  onChangePlan: () => void;
  onLogout: () => void;
  onPractise: (subject: string) => void;
  onRepracticeMistakes: (questionIds: string[], subject?: string) => void;
  onOpenArena: () => void;
  onRequestLogin?: () => void;
  onOpenScorecard: (attemptId: string) => void;
  onOpenArticle: (articleId: string) => void;
  onOpenPassage: (thinkerId: string, position: number) => void;
  onSupport: () => void;
}

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'mistakes', label: 'Mistakes' },
  { id: 'results', label: 'Results' },
  { id: 'saved', label: 'Saved' },
  { id: 'settings', label: 'Settings' },
] as const;
type TabId = (typeof TABS)[number]['id'];

const tabFromUrl = (): TabId => TABS.find((tab) => tab.id === new URLSearchParams(window.location.search).get('tab'))?.id ?? 'overview';

function downloadCsv(tests: TestRecord[]) {
  const rows = [
    ['Test ID', 'Kind', 'Date', 'Correct', 'Incorrect', 'Unattempted', 'Total', 'Accuracy %', 'Marks'],
    ...tests.map((test) => [test.id, test.kind, new Date(test.at).toISOString(), test.correct, test.wrong, test.blank, questionsIn(test), accuracyIn(test).toFixed(1), test.marks.toFixed(2)]),
  ];
  const url = URL.createObjectURL(new Blob([rows.map((row) => row.join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: `tark-results-${new Date().toISOString().slice(0, 10)}.csv` });
  link.click();
  URL.revokeObjectURL(url);
}

export default function Profile(props: ProfileProps) {
  const { userId, userEmail, userName, candidatePreferences: preferences } = props;
  const { tests, notes, articles, mistakes, account, reload, removeNote, removeArticle, setPublic } = useProfileData(userId);
  const mistakeCount = mistakes && mistakes !== 'failed' ? mistakes.totalCount : null;
  const [tab, setTab] = useState<TabId>(tabFromUrl);
  const [showCard, setShowCard] = useState(false);
  const [message, setMessage] = useState('');
  const countdown = calculateExamCountdown(preferences.targetYear);

  const openTab = useCallback((next: TabId) => {
    window.history.pushState(null, '', next === 'overview' ? '/profile' : `/profile?tab=${next}`);
    setTab(next);
  }, []);
  useEffect(() => {
    const onBack = () => window.location.pathname === '/profile' && setTab(tabFromUrl());
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 3500);
    return () => clearTimeout(timer);
  }, [message]);

  const exportResults = () => {
    if (Array.isArray(tests)) downloadCsv(tests);
    setMessage('Your results have been downloaded.');
  };

  const loadingOr = (render: (loaded: TestRecord[]) => React.ReactNode) =>
    tests === null ? (
      <div className="space-y-8" role="status">
        <span className="sr-only">Loading your results</span>
        <Skeleton className="h-64" />
        <div className="grid gap-8 lg:grid-cols-2"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>
      </div>
    ) : tests === 'failed' ? (
      <Notice tone="bad" icon={CircleAlert} role="alert">
        <span className="flex flex-wrap items-center justify-between gap-3">Your tests did not load. <Button size="sm" onClick={reload}>Try again</Button></span>
      </Notice>
    ) : render(tests);

  return (
    <div>
      <PageHeader title={userName || 'Your profile'} description={<><span className="tabular-nums">{countdown.daysRemaining}</span> days to {countdown.label}.</>} />
      <Tabs<TabId> label="Your profile" value={tab} onChange={openTab} items={[...TABS]} className="mb-8" />

      <div key={tab} className="page-enter">
        {tab === 'overview' && loadingOr((loaded) => (
          <Overview
            tests={loaded}
            target={preferences.dailyMcqTarget}
            mistakeCount={mistakeCount}
            onOpenMistakes={() => openTab('mistakes')}
            onPractise={props.onPractise}
            onOpenArena={props.onOpenArena}
            onOpenScorecard={props.onOpenScorecard}
            onSeeAll={() => openTab('results')}
          />
        ))}
        {tab === 'mistakes' && (
          <Mistakes
            userId={userId}
            mistakes={mistakes}
            onRetry={reload}
            onRepractice={props.onRepracticeMistakes}
            onOpenArena={props.onOpenArena}
            onRequestLogin={props.onRequestLogin}
          />
        )}
        {tab === 'results' && loadingOr((loaded) => (
          <Results tests={loaded} onOpenArena={props.onOpenArena} onOpenScorecard={props.onOpenScorecard} onExport={exportResults} />
        ))}
        {tab === 'saved' && (
          <Saved notes={notes} articles={articles} onRemoveNote={removeNote} onRemoveArticle={removeArticle} onOpenArticle={props.onOpenArticle} onOpenPassage={props.onOpenPassage} />
        )}
        {tab === 'settings' && (
          <Settings
            name={userName}
            email={userEmail}
            preferences={preferences}
            account={account}
            onRename={props.onRename}
            onChangePlan={props.onChangePlan}
            onSetPublic={setPublic}
            onSeeCard={() => setShowCard(true)}
            onSupport={props.onSupport}
            onSignOut={props.onLogout}
          />
        )}
      </div>

      {message && (
        <div role="status" className="page-enter fixed bottom-24 left-1/2 z-[300] w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-md border border-line-strong bg-raised px-4 py-2.5 text-sm text-ink shadow-pop md:bottom-8">{message}</div>
      )}
      {showCard && <CandidateDossierModal analystId={userId} currentUserId={userId} onClose={() => setShowCard(false)} onViewScorecard={props.onOpenScorecard} />}
    </div>
  );
}
