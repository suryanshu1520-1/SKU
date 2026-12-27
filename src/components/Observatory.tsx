import { useUrlTab } from '../lib/useUrlTab';
import GuessCalculator from './observatory/GuessCalculator';
import PastQuestions, { type ObservatoryPracticeFilter } from './observatory/PastQuestions';
import TimeAndMains from './observatory/TimeAndMains';
import TopicList from './observatory/TopicList';
import TrapGuide from './observatory/TrapGuide';
import { Button, PageHeader, Tabs, type TabItem } from './ui';

interface ObservatoryProps {
  onNavigateArena?: () => void;
  onLaunchPractice?: (subjectOrFilter: string | ObservatoryPracticeFilter) => void;
}

// The ids are in shared links, so they stay as they were first published.
const TAB_IDS = ['vault', 'matrix', 'traps', 'calculator', 'pacing'] as const;
type ObservatoryTab = (typeof TAB_IDS)[number];

const TABS: Array<TabItem<ObservatoryTab>> = [
  { id: 'vault', label: 'Past questions' },
  { id: 'matrix', label: 'Common topics' },
  { id: 'traps', label: 'Traps' },
  { id: 'calculator', label: 'When to guess' },
  { id: 'pacing', label: 'Time and Mains' },
];

export default function Observatory({ onNavigateArena, onLaunchPractice }: ObservatoryProps) {
  const [tab, changeTab] = useUrlTab<ObservatoryTab>({
    tabs: TAB_IDS,
    defaultTab: 'vault',
    param: 'tab',
    matchPath: (pathname) => pathname.startsWith('/observatory'),
  });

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
      </div>
    </div>
  );
}
