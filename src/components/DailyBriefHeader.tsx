import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Landmark, Search, SlidersHorizontal, X } from 'lucide-react';
import { PolicyStoryIndex } from './policy-story/PolicyStory';
import { hasPersonalMinistrySwapRisk, type TrapVulnerabilityMetrics } from '../lib/vulnerabilityIndex';
import { Button, Field, IconButton, PageHeader, Panel, Tabs, fieldClass } from './ui';

export type BriefView = 'latest' | 'track' | 'edition' | 'international' | 'prs' | 'saved';

const VIEW_NOTE: Record<BriefView, string> = {
  latest: 'Government decisions and policy news, cut down to what UPSC and State PSC papers ask about.',
  track: 'Stories that touch your optional subject and the papers you chose to focus on.',
  edition: 'Ten stories picked for the day. Read them, tick them off, and you are done.',
  international: 'Treaties, summits and foreign policy, with India’s part in each.',
  prs: 'Bills, Acts and committee reports from PRS Legislative Research, explained in depth.',
  saved: 'Briefs you kept to read again.',
};

interface DailyBriefHeaderProps {
  view: BriefView;
  showTrack: boolean;
  metrics: TrapVulnerabilityMetrics;
  onView: (view: BriefView) => void;
  onInspectGrounding: () => void;
  onOpenPib: () => void;
  onLaunchPractice?: () => void;
  onLaunchConveyor?: () => void;
}

export default function DailyBriefHeader({ view, showTrack, metrics, onView, onInspectGrounding, onOpenPib, onLaunchPractice, onLaunchConveyor }: DailyBriefHeaderProps) {
  const [toolsOpen, setToolsOpen] = useState(false);
  const hasAgencyHistory = !metrics.isColdStart && (metrics.ministryEvidenceCount || 0) >= 3;
  const stats = [
    {
      label: 'A 50:50 guess is worth',
      value: `${metrics.fiftyFiftyEV >= 0 ? '+' : ''}${metrics.fiftyFiftyEV} marks`,
      note: 'On average, each time you guess between two options',
    },
    {
      label: 'Caught by words like “only” and “all”',
      value: `${metrics.qualifierVulnerabilityRate}%`,
      note: 'Of questions that turn on one of these words',
    },
    {
      label: 'Mixing up ministries and agencies',
      value: !hasAgencyHistory ? 'Too early to say' : hasPersonalMinistrySwapRisk(metrics) ? 'Worth revising' : 'Looking fine',
      note: hasAgencyHistory ? `From ${metrics.ministryEvidenceCount} of your answers` : 'Needs a few more answers from you',
    },
  ];

  return (
    <>
      <PageHeader
        className="mb-4 md:mb-5"
        actionsBelow
        title="Daily Brief"
        description={VIEW_NOTE[view]}
        meta={(
          <>
            From PIB, The Hindu, RBI and PRS.{' '}
            <button type="button" onClick={onInspectGrounding} data-tour="grounding-info" className="tap text-cyan hover:underline cursor-pointer">How we check the facts</button>
          </>
        )}
        actions={(
          <>
            <PolicyStoryIndex />
            <Button icon={Landmark} className="max-md:px-2 max-md:text-ui max-md:[&>svg]:hidden" onClick={onOpenPib}>PIB digest</Button>
            <Button className="max-md:px-2 max-md:text-ui" aria-expanded={toolsOpen} aria-controls="daily-brief-tools" onClick={() => setToolsOpen(!toolsOpen)}>
              Practice
              <ChevronDown className={`size-4 transition-transform duration-150 ${toolsOpen ? 'rotate-180' : ''}`} />
            </Button>
          </>
        )}
      />

      {toolsOpen && (
        <Panel id="daily-brief-tools" className="mb-6 p-5 md:p-6">
          <h2 className="text-base font-semibold text-ink">Where current affairs questions cost marks</h2>
          <p className="mt-0.5 text-sm text-ink-3">
            {metrics.isColdStart ? 'Averages from past UPSC papers. They become yours once you have answered some questions.' : 'Worked out from your own answers.'}
          </p>
          <dl className="mt-5 grid gap-5 md:grid-cols-3 md:gap-8">
            {stats.map((stat) => (
              <div key={stat.label}>
                <dt className="text-ui text-ink-2">{stat.label}</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums text-ink">{stat.value}</dd>
                <dd className="mt-0.5 text-xs text-ink-3">{stat.note}</dd>
              </div>
            ))}
          </dl>
          {(onLaunchPractice || onLaunchConveyor) && (
            <div className="mt-6 flex flex-wrap gap-2">
              {onLaunchPractice && <Button variant="primary" onClick={onLaunchPractice}>Practise current affairs</Button>}
              {onLaunchConveyor && <Button onClick={onLaunchConveyor}>Today’s 8-minute drill</Button>}
            </div>
          )}
        </Panel>
      )}

      <Tabs<BriefView>
        label="Daily Brief views"
        className="mb-6"
        value={view}
        onChange={onView}
        items={[
          { id: 'latest', label: 'Latest' },
          ...(showTrack ? [{ id: 'track' as const, label: 'For you' }] : []),
          { id: 'edition', label: "Today's edition" },
          { id: 'international', label: 'International' },
          { id: 'prs', label: 'Bills and Acts' },
          { id: 'saved', label: 'Saved' },
        ]}
      />
    </>
  );
}

export type BriefTimePreset = 'ALL' | 'TODAY' | 'WEEK' | 'MONTH' | 'CUSTOM';
export type BriefTrustFilter = 'ALL' | 'HIGH_GROUNDING' | 'CONTESTED';

interface DailyBriefFiltersProps {
  topics: { id: string; label: string }[];
  ministries: string[];
  ministryCounts: Record<string, number>;
  sources: string[];
  topic: string;
  source: string;
  /** Bills and Acts have one source, so the choice is hidden there. */
  fixedSource: boolean;
  ministry: string;
  time: BriefTimePreset;
  trust: BriefTrustFilter;
  startDate: string;
  endDate: string;
  search: string;
  open: boolean;
  resultCount: number;
  loading: boolean;
  onTopic: (value: string) => void;
  onSource: (value: string) => void;
  onMinistry: (value: string) => void;
  onTime: (value: BriefTimePreset) => void;
  onTrust: (value: BriefTrustFilter) => void;
  onStartDate: (value: string) => void;
  onEndDate: (value: string) => void;
  onSearch: (value: string) => void;
  onToggle: () => void;
  onReset: () => void;
}

const TIME_LABEL: Record<BriefTimePreset, string> = { ALL: 'Any time', TODAY: 'Today', WEEK: 'Past 7 days', MONTH: 'Past 30 days', CUSTOM: 'Between two dates' };
const TRUST_LABEL: Record<BriefTrustFilter, string> = { ALL: 'All briefs', HIGH_GROUNDING: 'At least 90% checked', CONTESTED: 'Sources disagree' };
const SOURCE_LABEL: Record<string, string> = { PIB: 'PIB', PRS: 'PRS Legislative Research', RBI: 'RBI', 'THE HINDU': 'The Hindu' };

export function DailyBriefFilters(props: DailyBriefFiltersProps) {
  const { topic, source, fixedSource, ministry, time, trust, search, open, topics } = props;
  const toggleRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current && !open) toggleRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  const sourceOptions = Array.from(new Set(['PIB', 'THE HINDU', 'RBI', ...props.sources.filter((value) => value !== 'PRS'), ...(source !== 'ALL' ? [source] : [])]));
  const ministryOptions = Array.from(new Set([...props.ministries, ...(ministry !== 'ALL' ? [ministry] : [])])).sort();
  const active: { label: string; clear: () => void }[] = [
    ...(topic !== 'ALL' ? [{ label: topics.find((option) => option.id === topic)?.label || topic, clear: () => props.onTopic('ALL') }] : []),
    ...(!fixedSource && source !== 'ALL' ? [{ label: SOURCE_LABEL[source] || source, clear: () => props.onSource('ALL') }] : []),
    ...(ministry !== 'ALL' ? [{ label: ministry, clear: () => props.onMinistry('ALL') }] : []),
    ...(time !== 'ALL' ? [{ label: time === 'CUSTOM' ? `${props.startDate || 'Any date'} to ${props.endDate || 'today'}` : TIME_LABEL[time], clear: () => props.onTime('ALL') }] : []),
    ...(trust !== 'ALL' ? [{ label: TRUST_LABEL[trust], clear: () => props.onTrust('ALL') }] : []),
  ];

  return (
    <div className="mb-6">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1 md:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
          <input type="search" aria-label="Search briefs" placeholder="Search briefs" value={search} onChange={(event) => props.onSearch(event.target.value)} className={`${fieldClass} px-9 [&::-webkit-search-cancel-button]:hidden`} />
          {search && <IconButton label="Clear search" icon={X} onClick={() => props.onSearch('')} className="absolute right-0.5 top-0.5" />}
        </div>
        <Button ref={toggleRef} icon={SlidersHorizontal} aria-expanded={open} aria-controls="daily-brief-filters" onClick={props.onToggle}>
          Filters{active.length > 0 && <span className="tabular-nums text-gold">{active.length}</span>}
        </Button>
      </div>

      {open && (
        <Panel
          id="daily-brief-filters"
          role="region"
          aria-label="Filter briefs"
          className="mt-3 p-5"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              props.onToggle();
            }
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Topic">
              {(id) => <select id={id} value={topic} onChange={(event) => props.onTopic(event.target.value)} className={fieldClass}>
                {topics.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
              </select>}
            </Field>
            {!fixedSource && <Field label="Source">
              {(id) => <select id={id} value={source} onChange={(event) => props.onSource(event.target.value)} className={fieldClass}>
                <option value="ALL">All sources</option>
                {sourceOptions.map((value) => <option key={value} value={value}>{SOURCE_LABEL[value] || value}</option>)}
              </select>}
            </Field>}
            <Field label="Ministry or department">
              {(id) => <select id={id} value={ministry} onChange={(event) => props.onMinistry(event.target.value)} className={fieldClass}>
                <option value="ALL">All ministries</option>
                {ministryOptions.map((value) => <option key={value} value={value}>{value}{props.ministryCounts[value] ? ` (${props.ministryCounts[value]})` : ''}</option>)}
              </select>}
            </Field>
            <Field label="Published">
              {(id) => <select id={id} value={time} onChange={(event) => props.onTime(event.target.value as BriefTimePreset)} className={fieldClass}>
                {Object.entries(TIME_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>}
            </Field>
            {time === 'CUSTOM' && <>
              <Field label="From">{(id) => <input id={id} type="date" value={props.startDate} max={props.endDate || undefined} onChange={(event) => props.onStartDate(event.target.value)} className={fieldClass} />}</Field>
              <Field label="To">{(id) => <input id={id} type="date" value={props.endDate} min={props.startDate || undefined} onChange={(event) => props.onEndDate(event.target.value)} className={fieldClass} />}</Field>
            </>}
            <Field label="Fact check">
              {(id) => <select id={id} value={trust} onChange={(event) => props.onTrust(event.target.value as BriefTrustFilter)} className={fieldClass}>
                {Object.entries(TRUST_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>}
            </Field>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <span role="status" className="text-ui tabular-nums text-ink-3">{props.loading ? 'Looking…' : props.resultCount === 1 ? '1 brief matches' : `${props.resultCount} briefs match`}</span>
            <div className="flex gap-2">
              <Button variant="quiet" onClick={props.onReset}>Clear all</Button>
              <Button variant="secondary" onClick={props.onToggle}>Done</Button>
            </div>
          </div>
        </Panel>
      )}

      {!open && active.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Active filters">
          {active.map((filter) => (
            <Button key={filter.label} size="sm" iconRight={X} aria-label={`Remove filter: ${filter.label}`} onClick={filter.clear}>{filter.label}</Button>
          ))}
          <Button size="sm" variant="quiet" onClick={props.onReset}>Clear all</Button>
        </div>
      )}
    </div>
  );
}
