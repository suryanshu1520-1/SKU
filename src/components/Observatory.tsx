import { useEffect, useState } from 'react';
import GuessCalculator from './observatory/GuessCalculator';
import PastQuestions from './observatory/PastQuestions';
import PolicyRippleRadar from './observatory/PolicyRippleRadar';
import TimeAndMains from './observatory/TimeAndMains';
import TopicList from './observatory/TopicList';
import TrapGuide from './observatory/TrapGuide';
import { Button, PageHeader, Tabs, type TabItem } from './ui';

interface ObservatoryProps {
  onNavigateArena?: () => void;
  onLaunchPractice?: (subjectCategory: string) => void;
}

// The ids are in shared links, so they stay as they were first published.
type ObservatoryTab = 'vault' | 'calculator' | 'matrix' | 'traps' | 'pacing' | 'ripple';

const TABS: Array<TabItem<ObservatoryTab>> = [
  { id: 'vault', label: 'Past questions' },
  { id: 'matrix', label: 'Common topics' },
  { id: 'traps', label: 'Traps' },
  { id: 'calculator', label: 'When to guess' },
  { id: 'pacing', label: 'Time and Mains' },
  { id: 'ripple', label: 'Policy Radar' },
];

function tabFromUrl(): ObservatoryTab {
  const tab = new URLSearchParams(window.location.search).get('tab');
  return TABS.find((item) => item.id === tab)?.id ?? 'vault';
}

export default function Observatory({ onNavigateArena, onLaunchPractice }: ObservatoryProps) {
  const [tab, setTab] = useState<ObservatoryTab>(tabFromUrl);

  useEffect(() => {
    const sync = () => {
      if (window.location.pathname.startsWith('/observatory')) setTab(tabFromUrl());
    };
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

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
      <Tabs label="Observatory sections" value={tab} onChange={changeTab} items={TABS} />
      <div key={tab} className="page-enter pt-6">
        {tab === 'vault' && <PastQuestions onPractice={onLaunchPractice} />}
        {tab === 'matrix' && <TopicList onPractice={onLaunchPractice} />}
        {tab === 'traps' && <TrapGuide />}
        {tab === 'calculator' && <GuessCalculator />}
        {tab === 'pacing' && <TimeAndMains />}
        {tab === 'ripple' && <PolicyRippleRadar />}
      </div>
    </div>
  );
}
