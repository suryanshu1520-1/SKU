import { useEffect, useMemo, useState } from 'react';
import { HIGH_YIELD_TOPICS } from '../../data/observatory';
import type { TopicRow } from '../../lib/examiner-psyche-view';
import {
  OBSERVATORY_SUBJECTS,
  normalizeObservatorySubject,
  observatorySubjectToPaper,
} from '../../lib/observatory-routing';
import { Button, Panel, SectionHeading, Segmented, fieldClass } from '../ui';
import {
  PsycheEmpty,
  PsycheFailed,
  PsycheLoading,
  TopicArchiveRow,
  type PractiseHandler,
  type PsycheOverviewState,
} from './psyche';

type TopicGroup = 'core' | 'dormant' | 'recurring';

export default function TopicList({
  subject = 'All',
  onSubjectChange,
  psyche,
  onPractice,
}: {
  subject?: string;
  onSubjectChange?: (subject: string) => void;
  psyche: PsycheOverviewState;
  onPractice?: (subject: string) => void;
}) {
  const [localSubject, setLocalSubject] = useState(subject);
  const activeSubject = onSubjectChange ? subject : localSubject;
  const setSubject = (next: string) => {
    if (onSubjectChange) onSubjectChange(next);
    else setLocalSubject(next);
  };

  const [group, setGroup] = useState<TopicGroup>('core');
  const [paper, setPaper] = useState<string>(() => observatorySubjectToPaper(activeSubject));
  const [query, setQuery] = useState('');

  useEffect(() => {
    setPaper(observatorySubjectToPaper(activeSubject));
  }, [activeSubject]);

  const highYield = useMemo(
    () =>
      HIGH_YIELD_TOPICS.filter(
        (topic) => activeSubject === 'All' || normalizeObservatorySubject(topic.subject) === activeSubject
      ),
    [activeSubject]
  );

  const { request, retry } = psyche;
  const { papers, archiveTopics } = useMemo(() => {
    if (request.status !== 'ready') return { papers: [] as string[], archiveTopics: [] as TopicRow[] };
    const { coreTopics, dormantTopics, recurringTopics } = request.data;
    const recurringAsRows: TopicRow[] = recurringTopics.map((topic) => ({
      ...topic,
      prelims: null,
      mains: null,
      lastYear: null,
    }));
    const allPapers = [...new Set([...coreTopics, ...dormantTopics, ...recurringAsRows].map((topic) => topic.paper).filter(Boolean))].sort();
    const list = group === 'core' ? coreTopics : group === 'dormant' ? dormantTopics : recurringAsRows;
    const needle = query.trim().toLowerCase();
    const filtered = list.filter(
      (topic) => (!paper || topic.paper === paper) && (!needle || topic.title.toLowerCase().includes(needle))
    );
    return { papers: allPapers, archiveTopics: filtered };
  }, [request, group, paper, query]);

  const onPractisePaper: PractiseHandler | undefined = onPractice ? (target) => onPractice(target) : undefined;

  return (
    <div className="space-y-10">
      <section>
        <SectionHeading
          title="Topics that keep coming back"
          description="The ten asked about most in Prelims since 2000, with the mistake each one invites."
          actions={
            <select
              aria-label="Subject"
              value={activeSubject}
              onChange={(event) => setSubject(event.target.value)}
              className={`${fieldClass} !w-48`}
            >
              {OBSERVATORY_SUBJECTS.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          }
        />
        <Panel>
          {highYield.length > 0 ? (
            <ol className="divide-y divide-line">
              {highYield.map((topic) => (
                <li key={topic.id} className="grid gap-x-8 gap-y-4 p-5 md:grid-cols-[2.5rem_1fr_auto] md:p-6">
                  <span className="hidden font-serif text-2xl tabular-nums leading-tight text-ink-3 md:block">{topic.rank}</span>
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold leading-snug text-ink">{topic.topic}</h3>
                    <p className="mt-0.5 text-ui tabular-nums text-ink-3">
                      {topic.subject}, {topic.syllabusPaper}. Asked {topic.appearances} times, last in {topic.lastTested}.
                    </p>
                    <p className="mt-3 max-w-[68ch] text-sm leading-relaxed text-ink-2">
                      <strong className="font-semibold text-ink">Watch for:</strong> {topic.commonTrap}
                    </p>
                    <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-ink-2">
                      <strong className="font-semibold text-ink">Revise:</strong> {topic.keyConcepts.join('; ')}.
                    </p>
                  </div>
                  {onPractice && (
                    <Button size="sm" className="justify-self-start md:justify-self-end" onClick={() => onPractice(topic.arenaCategory)}>
                      Practise
                    </Button>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <div className="px-5 py-8 text-center">
              <p role="status" className="text-sm text-ink-2">None of the top ten Prelims highlights are tagged under {activeSubject}.</p>
              <Button size="sm" variant="quiet" className="mt-3" onClick={() => setSubject('All')}>Show all subjects</Button>
            </div>
          )}
        </Panel>
      </section>

      <section>
        <SectionHeading
          title="Topics in past papers"
          description="Open one to read its past questions. A gap in our records does not predict the next paper."
        />
        {request.status === 'loading' ? <PsycheLoading rows={4} />
          : request.status === 'error' ? <PsycheFailed retry={retry} />
          : (
            <>
              <div className="mb-3 grid gap-3 sm:grid-cols-[auto_1fr_9rem]">
                <Segmented<TopicGroup>
                  label="Which topics"
                  value={group}
                  onChange={setGroup}
                  items={[
                    { id: 'core', label: 'Asked often' },
                    { id: 'dormant', label: 'Not lately' },
                    { id: 'recurring', label: 'Worth revisiting' },
                  ]}
                />
                <input
                  type="search"
                  aria-label="Find a topic"
                  placeholder="Find a topic"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className={fieldClass}
                />
                <select
                  aria-label="Paper"
                  value={paper}
                  onChange={(event) => setPaper(event.target.value)}
                  className={fieldClass}
                >
                  <option value="">Any paper</option>
                  {papers.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </div>
              <Panel>
                {archiveTopics.length > 0 ? (
                  <div className="divide-y divide-line">
                    {archiveTopics.map((topic) => (
                      <TopicArchiveRow key={`${group}-${topic.id}`} topic={topic} onPractise={onPractisePaper} />
                    ))}
                  </div>
                ) : (
                  <PsycheEmpty>
                    {query || paper ? 'No topic matches.' : 'Nothing came back.'}
                  </PsycheEmpty>
                )}
              </Panel>
            </>
          )}
      </section>
    </div>
  );
}
