import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, Check, ChevronLeft, ChevronRight, Copy, Search, SearchX, Trash2 } from 'lucide-react';
import canonData from '../data/humanities-canon.json';
import { getCanonOriginalWork } from '../data/canon-original-works';
import { THINKER_PROFILES, TRADITIONS } from '../data/thinker-profiles';
import { ROUTE_META_DEFAULTS, updateDocumentMeta } from '../lib/seo';
import type { HumanitiesCanon, Passage, PyqCitation, Thinker } from '../types/humanities';
import { EmptyState } from './shared';
import ThinkerEngravingSvg from './ThinkerEngravingSvg';
import ThinkerFullText from './thinkers/ThinkerFullText';
import { Button, Dialog, Field, IconButton, PageHeader, Panel, SearchFilters, SectionHeading, Tabs, fieldClass } from './ui';

const { thinkers: THINKERS } = canonData as HumanitiesCanon;
const SAVED_KEY = 'tark_saved_passages';
const PAPERS = ['GS-I', 'GS-II', 'GS-IV', 'Essay'];
const YEARS = Array.from(new Set(THINKERS.flatMap((thinker) => thinker.passages.flatMap((passage) => passage.pyqCitations.map((cite) => cite.year))))).sort((a, b) => b - a);

export function togglePinPassage(currentPinned: Passage[], passage: Passage): Passage[] {
  return isPassagePinned(currentPinned, passage.id) ? currentPinned.filter((p) => p.id !== passage.id) : [...currentPinned, passage];
}

export function isPassagePinned(pinnedList: Passage[], passageId: string): boolean {
  return pinnedList.some((p) => p.id === passageId);
}

/** The saved passages, for the profile to list. */
export function listSavedPassages() {
  const saved = readSaved();
  return THINKERS.flatMap((thinker) =>
    thinker.passages.flatMap((passage, index) => (isPassagePinned(saved, passage.id) ? [{ passage, thinkerId: thinker.id, source: `${thinker.name}, ${thinker.workTitle}`, position: index + 1 }] : []))
  );
}

export function forgetSavedPassage(id: string) {
  localStorage.setItem(SAVED_KEY, JSON.stringify(readSaved().filter((passage) => passage.id !== id).map((passage) => passage.id)));
}

type View = 'passages' | 'book';
interface Place {
  thinker: Thinker | null;
  index: number;
  view: View;
}

function thinkerSlugFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const match = window.location.pathname.match(/^\/(?:humanities|thinkers)\/([^/?#]+)/i);
  if (match?.[1]) {
    try {
      return decodeURIComponent(match[1]).trim().toLowerCase();
    } catch {
      return match[1].trim().toLowerCase();
    }
  }
  const param = new URLSearchParams(window.location.search).get('thinker');
  return param ? param.trim().toLowerCase() : null;
}

function placeFromUrl(): Place {
  const params = new URLSearchParams(window.location.search);
  const slug = thinkerSlugFromLocation();
  const thinker = slug ? THINKERS.find((item) => item.id.toLowerCase() === slug) ?? null : null;
  const index = Number(params.get('passage')) - 1;
  return {
    thinker,
    index: thinker && index > 0 && index < thinker.passages.length ? index : 0,
    view: thinker && params.get('view') === 'book' && getCanonOriginalWork(thinker.id) ? 'book' : 'passages',
  };
}

function urlFor({ thinker, index, view }: Place): string {
  const url = new URL(window.location.href);
  url.pathname = thinker ? `/humanities/${encodeURIComponent(thinker.id)}` : '/humanities';
  url.search = '';
  if (thinker) {
    if (view === 'book') url.searchParams.set('view', 'book');
    else if (index > 0) url.searchParams.set('passage', String(index + 1));
  }
  return url.pathname + url.search;
}

function readSaved(): Passage[] {
  try {
    const ids: string[] = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
    return THINKERS.flatMap((thinker) => thinker.passages).filter((passage) => ids.includes(passage.id));
  } catch {
    return [];
  }
}

const shownYear = (year: number) => (year < 0 ? `around ${-year} BCE` : String(year));
const askedIn = (cite: PyqCitation) => `${cite.paper}, ${cite.year}`;
const quoteText = (thinker: Thinker, passage: Passage) =>
  `“${passage.text}”\n${thinker.name}, ${thinker.workTitle} (${shownYear(thinker.year)})${passage.pyqCitations.length ? `\nAsked in UPSC ${passage.pyqCitations.map(askedIn).join('; ')}` : ''}`;

function Portrait({ id, className, still = false }: { id: string; className: string; still?: boolean }) {
  return (
    <ThinkerEngravingSvg
      who={id}
      stroke="var(--color-gold)"
      stroke2="var(--color-ink-3)"
      accent="var(--color-gold)"
      head="var(--color-raised)"
      guideOpacity={still ? 0 : 0.2}
      className={`${className} ${still ? '[&_*]:!animate-none' : ''}`}
    />
  );
}

interface HumanitiesReaderProps {
  onNavigateLibrary?: () => void;
  onNavigateObservatory?: () => void;
  onNavigateArena?: () => void;
}

function localNav(navigate?: () => void) {
  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (!navigate || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate();
  };
}

export default function HumanitiesReader({ onNavigateLibrary, onNavigateObservatory, onNavigateArena }: HumanitiesReaderProps) {
  const [place, setPlace] = useState<Place>(placeFromUrl);
  const [query, setQuery] = useState('');
  const [paper, setPaper] = useState('');
  const [year, setYear] = useState('');
  const [tradition, setTradition] = useState('');
  const [saved, setSaved] = useState<Passage[]>(readSaved);
  const [savedOpen, setSavedOpen] = useState(false);
  const [copied, setCopied] = useState<'passage' | 'saved' | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const { thinker, index, view } = place;
  const passage = thinker?.passages[index];

  useEffect(() => {
    const sync = () => setPlace(placeFromUrl());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  useEffect(() => {
    if (thinker) {
      updateDocumentMeta({
        title: `${thinker.name} — ${thinker.workTitle} | Primary Thinkers | Tark`,
        description: `Primary passages from ${thinker.name}'s ${thinker.workTitle} (${shownYear(thinker.year)}) with UPSC Mains GS-IV Ethics and Essay PYQ citations on Tark.`,
        canonicalPath: `/humanities/${encodeURIComponent(thinker.id)}`,
      });
    } else {
      updateDocumentMeta(ROUTE_META_DEFAULTS.humanities);
    }
  }, [thinker]);

  const go = useCallback((next: Place, how: 'push' | 'replace' = 'push') => {
    window.history[how === 'push' ? 'pushState' : 'replaceState']({}, '', urlFor(next));
    setPlace(next);
    window.scrollTo({ top: 0 });
  }, []);
  const open = (next: Thinker, at = 0) => go({ thinker: next, index: at, view: 'passages' });
  const step = useCallback((by: number) => {
    if (!thinker) return;
    const count = thinker.passages.length;
    go({ thinker, index: (index + by + count) % count, view: 'passages' }, 'replace');
  }, [thinker, index, go]);

  const toggleSaved = useCallback((item: Passage) => setSaved((previous) => {
    const next = togglePinPassage(previous, item);
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(next.map(({ id }) => id)));
    } catch {
      /* private browsing */
    }
    return next;
  }), []);

  const copy = useCallback((what: 'passage' | 'saved', text: string) => {
    navigator.clipboard?.writeText(text);
    setCopied(what);
    window.setTimeout(() => setCopied(null), 1800);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.metaKey || event.ctrlKey || event.altKey || savedOpen || target.closest('input, textarea, select, [role="tablist"], [role="dialog"]')) return;
      if (event.key === '/' && !thinker) searchRef.current?.focus();
      else if (event.key === 'Escape' && thinker) go({ thinker: null, index: 0, view: 'passages' });
      else if (thinker && passage && view === 'passages') {
        if (event.key === 'ArrowRight') step(1);
        else if (event.key === 'ArrowLeft') step(-1);
        else if (event.key.toLowerCase() === 'p') toggleSaved(passage);
        else if (event.key.toLowerCase() === 'c') copy('passage', quoteText(thinker, passage));
        else return;
      } else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [thinker, passage, view, savedOpen, step, go, toggleSaved, copy]);

  const group = TRADITIONS.find((item) => item.id === tradition);
  const shownThinkers = THINKERS.filter((item) => !group || group.ids.includes(item.id));
  const searching = !!(query.trim() || paper || year);
  const results = useMemo(() => {
    if (!searching) return [];
    const needle = query.trim().toLowerCase();
    return shownThinkers.flatMap((item) => item.passages.map((entry, at) => ({ thinker: item, passage: entry, at }))).filter(({ thinker: by, passage: entry }) => {
      if ((paper || year) && !entry.pyqCitations.some((cite) => (!paper || cite.paper === paper) && (!year || String(cite.year) === year))) return false;
      return !needle || `${entry.text} ${by.name} ${by.workTitle} ${entry.pyqCitations.map((cite) => cite.note ?? '').join(' ')}`.toLowerCase().includes(needle);
    });
  }, [searching, query, paper, year, tradition]);
  const clear = () => {
    setQuery('');
    setPaper('');
    setYear('');
    setTradition('');
  };

  const savedButton = <Button icon={Bookmark} onClick={() => setSavedOpen(true)}>Saved{saved.length > 0 ? ` (${saved.length})` : ''}</Button>;
  const savedByThinker = THINKERS.map((item) => ({ thinker: item, passages: item.passages.filter((entry) => isPassagePinned(saved, entry.id)) })).filter((item) => item.passages.length > 0);
  const savedDialog = (
    <Dialog
      isOpen={savedOpen}
      onClose={() => setSavedOpen(false)}
      title="Saved passages"
      description="Compare what different thinkers say, or copy the lot into your notes."
      size="lg"
      footer={saved.length > 0 && (
        <Button variant="primary" icon={copied === 'saved' ? Check : Copy} onClick={() => copy('saved', savedByThinker.flatMap((item) => item.passages.map((entry) => quoteText(item.thinker, entry))).join('\n\n'))}>
          {copied === 'saved' ? 'Copied' : 'Copy all'}
        </Button>
      )}
    >
      {saved.length === 0 ? (
        <EmptyState icon={Bookmark} title="Nothing saved yet" description="Open a thinker and save the lines you would quote in an answer." />
      ) : (
        <div className="space-y-6">
          {savedByThinker.map((item) => (
            <section key={item.thinker.id}>
              <h3 className="text-sm font-semibold text-ink">{item.thinker.name}</h3>
              <ul className="mt-1 divide-y divide-line">
                {item.passages.map((entry) => (
                  <li key={entry.id} className="flex items-start gap-2 py-3">
                    <button type="button" onClick={() => { setSavedOpen(false); open(item.thinker, item.thinker.passages.indexOf(entry)); }} className="min-w-0 flex-1 text-left cursor-pointer hover:text-gold">
                      <span className="line-clamp-3 font-serif text-base leading-relaxed text-ink">{entry.text}</span>
                      <span className="mt-1 block text-ui tabular-nums text-ink-3">{entry.pyqCitations.map(askedIn).join('; ')}</span>
                    </button>
                    <IconButton label="Remove" icon={Trash2} onClick={() => toggleSaved(entry)} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Dialog>
  );

  if (thinker && passage) {
    const work = getCanonOriginalWork(thinker.id);
    const isSaved = isPassagePinned(saved, passage.id);
    return (
      <div key={thinker.id} className="page-enter mx-auto w-full max-w-5xl">
        <div className="mb-5 flex items-center justify-between gap-3">
          <Button variant="quiet" icon={ArrowLeft} className="-ml-3" onClick={() => go({ thinker: null, index: 0, view: 'passages' })}>All thinkers</Button>
          {savedButton}
        </div>
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_13rem]">
          <article className="min-w-0">
            <header className="mb-5 flex items-center gap-5">
              <Portrait id={thinker.id} className="size-20 shrink-0 md:size-28" />
              <div className="min-w-0">
                <h1 className="font-serif text-3xl font-medium leading-tight tracking-tight text-ink md:text-4xl">{thinker.name}</h1>
                <p className="mt-1 text-sm text-ink-2">{THINKER_PROFILES[thinker.id]?.era}. {thinker.workTitle}, {shownYear(thinker.year)}</p>
              </div>
            </header>
            {work && (
              <Tabs<View>
                label="What to read"
                value={view}
                onChange={(next) => go({ thinker, index, view: next }, 'replace')}
                items={[{ id: 'passages', label: 'Passages', count: thinker.passages.length }, { id: 'book', label: 'The whole book' }]}
              />
            )}
            {view === 'book' && work ? (
              <div className="pt-6"><ThinkerFullText work={work} /></div>
            ) : (
              <div className="pt-6">
                <blockquote key={passage.id} className="page-enter max-w-[62ch] whitespace-pre-line font-serif text-xl leading-[1.75] text-ink first-letter:float-left first-letter:mr-2 first-letter:mt-1 first-letter:text-6xl first-letter:leading-[0.85] first-letter:text-gold">
                  {passage.text}
                </blockquote>
                <div className="mt-8 border-t border-line pt-5">
                  <h2 className="text-sm font-semibold text-ink">{passage.pyqCitations.length > 0 ? 'Where UPSC used this idea' : 'Not linked to a past question yet'}</h2>
                  <ul className="mt-2 max-w-[65ch] space-y-2 text-sm leading-relaxed text-ink-2">
                    {passage.pyqCitations.map((cite) => (
                      <li key={askedIn(cite)}><span className="font-medium tabular-nums text-gold">{askedIn(cite)}.</span> {cite.note}</li>
                    ))}
                  </ul>
                </div>
                <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex gap-2">
                    <Button icon={isSaved ? BookmarkCheck : Bookmark} aria-pressed={isSaved} title="Save (P)" onClick={() => toggleSaved(passage)}>{isSaved ? 'Saved' : 'Save'}</Button>
                    <Button icon={copied === 'passage' ? Check : Copy} title="Copy with its source (C)" onClick={() => copy('passage', quoteText(thinker, passage))}>{copied === 'passage' ? 'Copied' : 'Copy'}</Button>
                  </div>
                  <nav aria-label="Passages" className="flex items-center gap-1">
                    <IconButton label="Previous passage" icon={ChevronLeft} onClick={() => step(-1)} />
                    <span className="px-1 text-ui tabular-nums text-ink-3" aria-live="polite">{index + 1} of {thinker.passages.length}</span>
                    <IconButton label="Next passage" icon={ChevronRight} onClick={() => step(1)} />
                  </nav>
                </div>
              </div>
            )}
          </article>
          <aside className="border-t border-line pt-6 lg:border-0 lg:pt-0">
            <nav aria-label="Other thinkers" className="lg:sticky lg:top-8 space-y-6">
              <div>
                <h2 className="mb-2 text-sm font-semibold text-ink">Other thinkers</h2>
                <ul className="grid grid-cols-2 gap-x-4 lg:grid-cols-1">
                  {THINKERS.filter((item) => item.id !== thinker.id).map((item) => (
                    <li key={item.id}>
                      <a
                        href={`/humanities/${encodeURIComponent(item.id)}`}
                        onClick={(event) => {
                          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                          event.preventDefault();
                          open(item);
                        }}
                        className="block w-full py-2.5 text-left md:py-1.5 text-sm text-ink-2 transition-colors hover:text-gold"
                      >
                        {item.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
              {(onNavigateLibrary || onNavigateObservatory || onNavigateArena) && (
                <div className="border-t border-line pt-4">
                  <h2 className="mb-2 text-sm font-semibold text-ink">Continue preparing</h2>
                  <ul className="space-y-2 text-sm">
                    {onNavigateLibrary && (
                      <li>
                        <a href="/library" onClick={localNav(onNavigateLibrary)} className="inline-flex items-center gap-1 text-gold hover:underline">
                          GS-IV Ethics & Study Library <ArrowRight className="size-3.5" />
                        </a>
                      </li>
                    )}
                    {onNavigateObservatory && (
                      <li>
                        <a href="/observatory" onClick={localNav(onNavigateObservatory)} className="inline-flex items-center gap-1 text-ink-2 hover:text-gold hover:underline">
                          Explore UPSC PYQ Observatory <ArrowRight className="size-3.5" />
                        </a>
                      </li>
                    )}
                    {onNavigateArena && (
                      <li>
                        <a href="/arena" onClick={localNav(onNavigateArena)} className="inline-flex items-center gap-1 text-ink-2 hover:text-gold hover:underline">
                          Practice in Test Arena <ArrowRight className="size-3.5" />
                        </a>
                      </li>
                    )}
                  </ul>
                </div>
              )}
            </nav>
          </aside>
        </div>
        {savedDialog}
      </div>
    );
  }

  const today = THINKERS[Math.floor(Date.now() / 86_400_000) % THINKERS.length];
  const profile = THINKER_PROFILES[today.id];
  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader
        title="Primary Thinkers"
        description="Ten thinkers UPSC keeps returning to, in their own words, with the papers that used each idea."
        actions={savedButton}
      />
      <SearchFilters
        className="mb-8"
        active={[paper, year, tradition].filter(Boolean).length}
        search={(
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
            <input ref={searchRef} type="search" aria-label="Search the passages" placeholder="A word, an idea or a name" value={query} onChange={(event) => setQuery(event.target.value)} className={`${fieldClass} pl-9`} />
          </div>
        )}
      >
        <Field label="Paper">
          {(id) => <select id={id} value={paper} onChange={(event) => setPaper(event.target.value)} className={fieldClass}><option value="">Any paper</option>{PAPERS.map((name) => <option key={name}>{name}</option>)}</select>}
        </Field>
        <Field label="Year asked">
          {(id) => <select id={id} value={year} onChange={(event) => setYear(event.target.value)} className={fieldClass}><option value="">Any year</option>{YEARS.map((value) => <option key={value}>{value}</option>)}</select>}
        </Field>
        <div className="col-span-2 md:col-span-1">
          <Field label="Tradition">
            {(id) => <select id={id} value={tradition} onChange={(event) => setTradition(event.target.value)} className={fieldClass}><option value="">All ten</option>{TRADITIONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>}
          </Field>
        </div>
      </SearchFilters>

      {searching ? (
        <section>
          <SectionHeading title={`${results.length} ${results.length === 1 ? 'passage' : 'passages'}`} actions={<Button variant="quiet" size="sm" onClick={clear}>Clear</Button>} />
          {results.length === 0 ? (
            <EmptyState icon={SearchX} title="No passage matches" description="Try one word, or take off a filter." actionText="Clear everything" onAction={clear} />
          ) : (
            <Panel>
              <ul className="divide-y divide-line">
                {results.map((result) => (
                  <li key={result.passage.id}>
                    <button type="button" onClick={() => open(result.thinker, result.at)} className="block w-full px-5 py-4 text-left transition-colors hover:bg-raised cursor-pointer md:px-6">
                      <span className="line-clamp-3 max-w-[75ch] font-serif text-lg leading-relaxed text-ink">{result.passage.text}</span>
                      <span className="mt-1.5 block text-ui tabular-nums text-ink-3"><span className="text-ink-2">{result.thinker.name}</span>, {result.passage.pyqCitations.map(askedIn).join('; ')}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </section>
      ) : (
        <>
          {!group && (
            <Panel className="mb-10 grid items-center gap-6 p-6 sm:grid-cols-[11rem_1fr] md:gap-10 md:p-9">
              <Portrait id={today.id} className="mx-auto size-40 sm:size-44" />
              <div>
                <p className="max-w-[52ch] font-serif text-2xl leading-relaxed text-ink">“{profile.voice}”</p>
                <p className="mt-3 text-sm text-ink-2">{today.name}, {profile.workShort}</p>
                <Button variant="primary" className="mt-5" onClick={() => open(today)}>Read {today.name.split(' ').pop()?.replace(/[()]/g, '') === 'Chanakya' ? 'Kautilya' : today.name.split(' ').pop()}</Button>
              </div>
            </Panel>
          )}
          <SectionHeading title={group ? group.label : 'All thinkers'} />
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-5">
            {shownThinkers.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => open(item)} className="group flex h-full w-full flex-col items-center rounded-lg border border-line bg-panel px-3 pb-4 pt-5 text-center transition-colors duration-150 hover:border-gold/50 hover:bg-raised cursor-pointer">
                  <Portrait id={item.id} className="size-24" still />
                  <span className="mt-3 font-serif text-lg leading-snug text-ink">{item.name}</span>
                  <span className="mt-1 text-ui leading-snug text-ink-3">{THINKER_PROFILES[item.id]?.workShort}, {shownYear(THINKER_PROFILES[item.id]?.workYear ?? item.year)}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {savedDialog}
    </div>
  );
}
