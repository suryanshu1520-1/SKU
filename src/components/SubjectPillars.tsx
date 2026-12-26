import { lazy, Suspense, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { ArrowRight, Brain, ChevronLeft, ChevronRight, Search, SearchX, X } from 'lucide-react';
import type { CandidatePreferences } from '../types';
import { getOptionalSubject } from '../data/optional-subjects';
import {
  STUDY_SUBJECTS, STUDY_RESOURCES, STUDY_VIEW_LABEL, STUDY_KIND_LABEL,
  resourcesForSubject, searchStudyResources, resolveStudySelection, studySelectionForResource, getStudyUrl,
  type StudyResource, type StudySelection, type StudyView,
} from '../lib/study-library';
import { EmptyState } from './shared';
import StudyResourceContent from './study/StudyResourceContent';
import { Button, IconButton, PageHeader, Panel, SectionHeading, Segmented, Tabs, fieldClass } from './ui';

interface SubjectPillarsProps {
  candidatePreferences?: CandidatePreferences;
  onLaunchPractice?: (subjectCategory: string) => void;
  onNavigateArena?: () => void;
}

const VIEWS: StudyView[] = ['notes', 'explore', 'writing'];
const loadPsyche = () => import('./ExaminerPsycheModal').then((module) => ({ default: module.ExaminerPsycheModal }));
const ExaminerPsycheModal = lazy(loadPsyche);

const plainClick = (event: MouseEvent<HTMLAnchorElement>) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

export default function SubjectPillars({ candidatePreferences, onLaunchPractice, onNavigateArena }: SubjectPillarsProps) {
  const preferredSubjectId = useMemo(() => {
    const focus = candidatePreferences?.focusPillars?.[0]?.toUpperCase();
    return STUDY_SUBJECTS.find((subject) => subject.paper === focus)?.id;
  }, [candidatePreferences?.focusPillars]);
  const [selection, setSelection] = useState<StudySelection>(() => resolveStudySelection(new URLSearchParams(window.location.search), preferredSubjectId));
  const [query, setQuery] = useState('');
  const [psycheOpen, setPsycheOpen] = useState(false);
  const [psycheUsed, setPsycheUsed] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const subject = STUDY_SUBJECTS.find((entry) => entry.id === selection.subjectId)!;
  const items = resourcesForSubject(subject.id, selection.view);
  const resource = STUDY_RESOURCES.find((entry) => entry.id === selection.itemId)!;
  const position = items.findIndex((entry) => entry.id === resource.id);
  const views = VIEWS.filter((view) => resourcesForSubject(subject.id, view).length > 0);
  const results = useMemo(() => searchStudyResources(query), [query]);
  const optional = candidatePreferences?.optionalSubject ? getOptionalSubject(candidatePreferences.optionalSubject) : null;
  const canPractise = Boolean(onLaunchPractice && subject.paper !== 'GS4');

  useEffect(() => {
    const sync = () => {
      if (!window.location.pathname.startsWith('/library')) return;
      setSelection(resolveStudySelection(new URLSearchParams(window.location.search), preferredSubjectId));
      setQuery('');
      setPsycheOpen(false);
    };
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, [preferredSubjectId]);

  function navigate(next: StudySelection, focusReader = false) {
    setSelection(next);
    setQuery('');
    const url = getStudyUrl(next);
    if (window.location.pathname + window.location.search !== url) window.history.pushState(null, '', url);
    if (focusReader) requestAnimationFrame(() => {
      headingRef.current?.focus({ preventScroll: true });
      headingRef.current?.scrollIntoView({ block: 'nearest' });
    });
  }
  const openResource = (entry: StudyResource) => navigate(studySelectionForResource(entry), true);
  const follow = (event: MouseEvent<HTMLAnchorElement>, entry: StudyResource) => {
    if (!plainClick(event)) return;
    event.preventDefault();
    openResource(entry);
  };

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader
        title="Study Library"
        description="Find a concept, compare the details, then practise it."
        actions={
          <Button icon={Brain} aria-haspopup="dialog" onPointerEnter={loadPsyche} onClick={() => { setPsycheUsed(true); setPsycheOpen(true); }}>Examiner’s Psyche</Button>
        }
      />

      <div className="relative mb-6" role="search">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
        <input
          type="search"
          aria-label="Search the study library"
          placeholder="Search every subject"
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className={`${fieldClass} px-9 [&::-webkit-search-cancel-button]:hidden`}
        />
        {query && <IconButton label="Clear search" icon={X} onClick={() => setQuery('')} className="absolute right-0.5 top-0.5" />}
      </div>

      {query.trim() ? (
        <section>
          <SectionHeading title={<span role="status">{results.length} {results.length === 1 ? 'result' : 'results'}</span>} actions={<Button variant="quiet" size="sm" onClick={() => setQuery('')}>Clear</Button>} />
          {results.length > 0 ? (
            <Panel>
              <ul className="divide-y divide-line">
                {results.map((entry) => (
                  <li key={entry.id}>
                    <a href={getStudyUrl(studySelectionForResource(entry))} onClick={(event) => follow(event, entry)} className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-raised">
                      <span className="min-w-0">
                        <span className="block text-base font-medium text-ink">{entry.title}</span>
                        <span className="block text-ui text-ink-3">{STUDY_SUBJECTS.find((item) => item.id === entry.subjectId)?.title}, {STUDY_KIND_LABEL[entry.kind].toLowerCase()}</span>
                      </span>
                      <ArrowRight className="size-4 shrink-0 text-ink-3" />
                    </a>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : (
            <EmptyState icon={SearchX} title="Nothing matches yet" description="Try a broader word, such as writs, wetlands or monetary policy." actionText="Clear search" onAction={() => setQuery('')} />
          )}
        </section>
      ) : (
        <>
          <Tabs
            label="Subjects"
            value={subject.id}
            onChange={(id) => navigate(resolveStudySelection(new URLSearchParams({ subject: id })))}
            items={STUDY_SUBJECTS.map((entry) => ({ id: entry.id, label: entry.title }))}
          />
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 py-5">
            <p className="max-w-[60ch] text-sm leading-relaxed text-ink-2">{subject.description}</p>
            {(canPractise || onNavigateArena) && (
              <Button onClick={() => (canPractise ? onLaunchPractice?.(subject.paper) : onNavigateArena?.())}>{canPractise ? 'Practise this subject' : 'Go to the Test Arena'}</Button>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
            <div className="space-y-4">
              {views.length > 1 && (
                <Segmented
                  label="What to study"
                  className="w-full"
                  value={selection.view}
                  onChange={(view) => navigate(resolveStudySelection(new URLSearchParams({ subject: subject.id, view })))}
                  items={views.map((view) => ({ id: view, label: STUDY_VIEW_LABEL[view] }))}
                />
              )}
              <select aria-label={STUDY_VIEW_LABEL[selection.view]} value={resource.id} onChange={(event) => openResource(items.find((entry) => entry.id === event.target.value)!)} className={`${fieldClass} lg:hidden`}>
                {items.map((entry) => <option key={entry.id} value={entry.id}>{entry.title}</option>)}
              </select>
              <nav aria-label={STUDY_VIEW_LABEL[selection.view]} className="hidden lg:block">
                <ul className="space-y-0.5">
                  {items.map((entry) => {
                    const current = entry.id === resource.id;
                    return (
                      <li key={entry.id}>
                        <a
                          href={getStudyUrl(studySelectionForResource(entry))}
                          aria-current={current ? 'page' : undefined}
                          onClick={(event) => follow(event, entry)}
                          className={`block rounded-md px-3 py-2 text-sm leading-snug transition-colors duration-150 ${current ? 'bg-raised font-medium text-ink' : 'text-ink-2 hover:bg-raised/50 hover:text-ink'}`}
                        >
                          {entry.title}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </div>

            <Panel className="min-w-0 self-start px-5 py-5 md:px-8 md:py-7">
              <article key={resource.id} className="page-enter" aria-labelledby="study-resource-title">
                <h2 id="study-resource-title" ref={headingRef} tabIndex={-1} className="scroll-mt-20 font-serif text-2xl font-medium leading-snug tracking-tight text-ink outline-none md:text-3xl">{resource.title}</h2>
                <p className="mb-5 mt-1 text-ui text-ink-3">{STUDY_KIND_LABEL[resource.kind]}{resource.kind === 'reference' ? `, ${resource.content.rows.length} entries` : ''}</p>
                <StudyResourceContent resource={resource} />
              </article>
              <div className="mt-8 flex items-center justify-between gap-3 border-t border-line pt-4">
                <p className="text-ui leading-relaxed text-ink-3">Written by Tark. Check it against the original sources.</p>
                <nav aria-label="Resources in this list" className="flex shrink-0 items-center gap-1">
                  <IconButton label="Previous" icon={ChevronLeft} disabled={position === 0} onClick={() => openResource(items[position - 1])} />
                  <span className="px-1 text-ui tabular-nums text-ink-3">{position + 1} of {items.length}</span>
                  <IconButton label="Next" icon={ChevronRight} disabled={position === items.length - 1} onClick={() => openResource(items[position + 1])} />
                </nav>
              </div>
            </Panel>
          </div>

          {optional && (
            <section className="mt-10 border-t border-line pt-6">
              <SectionHeading title={`Your optional: ${optional.name}`} />
              <p className="max-w-[70ch] text-sm leading-relaxed text-ink-2">{optional.mainsStrategyTip}</p>
            </section>
          )}
        </>
      )}

      {psycheUsed && (
        <Suspense fallback={null}>
          <ExaminerPsycheModal
            isOpen={psycheOpen}
            onClose={() => setPsycheOpen(false)}
            onLaunchPractice={onLaunchPractice}
            onNavigateArena={onNavigateArena}
          />
        </Suspense>
      )}
    </div>
  );
}
