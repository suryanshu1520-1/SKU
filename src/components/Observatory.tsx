import { useCallback, useEffect, useState } from 'react';
import {
  OBSERVATORY_TABS,
  getObservatoryUrl,
  normalizeObservatorySubject,
  resolveObservatorySubject,
  resolveObservatoryTab,
  type ObservatoryTab,
} from '../lib/observatory-routing';
import GuessCalculator from './observatory/GuessCalculator';
import PastQuestions, { type ObservatoryPracticeFilter } from './observatory/PastQuestions';
import {
  PsycheBothSides,
  PsycheBySubject,
  PsycheCsat,
  PsycheFormats,
  usePsycheOverview,
} from './observatory/psyche';
import TimeAndMains from './observatory/TimeAndMains';
import TopicList from './observatory/TopicList';
import TrapGuide from './observatory/TrapGuide';
import { Button, PageHeader, Tabs, type TabItem } from './ui';

interface ObservatoryProps {
  onNavigateArena?: () => void;
  onLaunchPractice?: (subjectOrFilter: string | ObservatoryPracticeFilter) => void;
}

const TABS: Array<TabItem<ObservatoryTab>> = OBSERVATORY_TABS.map((item) => ({
  id: item.id,
  label: item.label,
}));

function stateFromUrl(): { tab: ObservatoryTab; subject: string } {
  const params = new URLSearchParams(window.location.search);
  return {
    tab: resolveObservatoryTab(params),
    subject: resolveObservatorySubject(params),
  };
}

export default function Observatory({ onNavigateArena, onLaunchPractice }: ObservatoryProps) {
  const [{ tab, subject }, setRouteState] = useState(stateFromUrl);
  const psyche = usePsycheOverview();

  useEffect(() => {
    const sync = () => {
      if (window.location.pathname.startsWith('/observatory')) {
        setRouteState(stateFromUrl());
      }
    };
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  const updateRoute = useCallback((nextTab: ObservatoryTab, nextSubject: string) => {
    const normalizedSubject = normalizeObservatorySubject(nextSubject);
    setRouteState({ tab: nextTab, subject: normalizedSubject });
    const nextUrl = getObservatoryUrl({ tab: nextTab, subject: normalizedSubject });
    if (window.location.pathname + window.location.search !== nextUrl) {
      window.history.pushState(null, '', nextUrl);
    }
  }, []);

  const changeTab = (next: ObservatoryTab) => updateRoute(next, subject);
  const changeSubject = (next: string) => updateRoute(tab, next);
  const browseSubjectQuestions = (next: string) => updateRoute('vault', next);
  const practisePaper = onLaunchPractice ? (paper: string) => onLaunchPractice(paper) : undefined;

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
        {tab === 'vault' && <PastQuestions subject={subject} onSubjectChange={changeSubject} onPractice={onLaunchPractice} />}
        {tab === 'matrix' && <TopicList subject={subject} onSubjectChange={changeSubject} psyche={psyche} onPractice={practisePaper} />}
        {tab === 'traps' && <TrapGuide psyche={psyche} />}
        {tab === 'calculator' && <GuessCalculator />}
        {tab === 'pacing' && <TimeAndMains psyche={psyche} />}
        {tab === 'subjects' && (
          <PsycheBySubject
            psyche={psyche}
            activeSubject={subject}
            onSelectSubject={browseSubjectQuestions}
            onPractise={practisePaper}
          />
        )}
        {tab === 'formats' && <PsycheFormats psyche={psyche} />}
        {tab === 'csat' && <PsycheCsat psyche={psyche} onPractise={practisePaper} />}
        {tab === 'perspectives' && <PsycheBothSides psyche={psyche} />}
      </div>
    </div>
  );
}
