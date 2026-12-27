import { useEffect, useState } from 'react';
import { parseOverview, type PsycheOverview } from '../lib/examiner-psyche-view';
import { CoverageBadges } from './observatory/CoverageBadges';
import GuessCalculator from './observatory/GuessCalculator';
import PastQuestions, { type ObservatoryPracticeFilter } from './observatory/PastQuestions';
import TimeAndMains from './observatory/TimeAndMains';
import TopicList from './observatory/TopicList';
import TrapGuide from './observatory/TrapGuide';
import { Button, PageHeader, Tabs, type TabItem } from './ui';

export type OverviewRequest =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: PsycheOverview };

interface ObservatoryProps {
  onNavigateArena?: () => void;
  onLaunchPractice?: (subjectOrFilter: string | ObservatoryPracticeFilter) => void;
}

// The ids are in shared links, so they stay as they were first published.
type ObservatoryTab = 'vault' | 'calculator' | 'matrix' | 'traps' | 'pacing';

const TABS: Array<TabItem<ObservatoryTab>> = [
  { id: 'vault', label: 'Past questions' },
  { id: 'matrix', label: 'Common topics' },
  { id: 'traps', label: 'Traps' },
  { id: 'calculator', label: 'When to guess' },
  { id: 'pacing', label: 'Time and Mains' },
];

function tabFromUrl(): ObservatoryTab {
  const tab = new URLSearchParams(window.location.search).get('tab');
  return TABS.find((item) => item.id === tab)?.id ?? 'vault';
}

export default function Observatory({ onNavigateArena, onLaunchPractice }: ObservatoryProps) {
  const [tab, setTab] = useState<ObservatoryTab>(tabFromUrl);
  const [overview, setOverview] = useState<OverviewRequest>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const sync = () => {
      if (window.location.pathname.startsWith('/observatory')) setTab(tabFromUrl());
    };
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setOverview({ status: 'loading' });
    fetch('/api/analytics/examiner-psyche/overview', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((payload) => {
        if (!controller.signal.aborted) {
          setOverview({ status: 'ready', data: parseOverview(payload) });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setOverview({ status: 'error' });
        }
      });
    return () => controller.abort();
  }, [attempt]);

  const retryOverview = () => setAttempt((n) => n + 1);

  const changeTab = (next: ObservatoryTab) => {
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', next);
    window.history.replaceState({}, '', url.toString());
  };

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader
        className="mb-4 md:mb-5"
        title="Observatory"
        description="What UPSC has asked since 2000, and how it tries to catch you out."
        actions={onNavigateArena && <Button variant="primary" onClick={onNavigateArena}>Take a test</Button>}
      />
      {overview.status === 'ready' && (
        <CoverageBadges audit={overview.data.integrityAudit} className="mb-4" />
      )}
      <Tabs label="Observatory sections" value={tab} onChange={changeTab} items={TABS} />
      <div key={tab} className="page-enter pt-6">
        {tab === 'vault' && <PastQuestions onPractice={onLaunchPractice} />}
        {tab === 'matrix' && <TopicList overview={overview} onRetry={retryOverview} onPractice={onLaunchPractice} />}
        {tab === 'traps' && <TrapGuide overview={overview} onRetry={retryOverview} />}
        {tab === 'calculator' && <GuessCalculator />}
        {tab === 'pacing' && <TimeAndMains />}
      </div>
    </div>
  );
}
