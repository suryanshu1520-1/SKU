import { useEffect, useState } from 'react';
import { BookOpen, Bookmark, ChevronDown, CircleAlert, Printer, Quote, Search, Trash2 } from 'lucide-react';
import type { SavedInsight } from '../../types';
import type { Passage } from '../../types/humanities';
import type { CurrentAffairsItem } from '../CurrentAffairs';
import { articleIssuerLabel } from '../../lib/article-classification';
import { ConceptInsightRenderer, EmptyState } from '../shared';
import { Button, IconButton, Notice, Segmented, Skeleton, fieldClass } from '../ui';
import {
  PrintSheet,
  formatFilenameDate,
  formatPrintDate,
  formatPrintFilename,
  usePrintSheet,
} from '../print';
import { BriefPrintContent } from '../print/BriefPrintContent';
import { longDate } from './format';
import type { Loaded, SavedArticle } from './useProfileData';

type Shelf = 'notes' | 'articles' | 'passages';
export interface SavedPassage {
  passage: Passage;
  thinkerId: string;
  source: string;
  position: number;
}

interface SavedProps {
  notes: Loaded<SavedInsight[]>;
  articles: Loaded<SavedArticle[]>;
  onRemoveNote: (id: string) => Promise<void>;
  onRemoveArticle: (id: string) => Promise<void>;
  onOpenArticle: (articleId: string) => void;
  onOpenPassage: (thinkerId: string, position: number) => void;
}

const EMPTY = {
  notes: { icon: BookOpen, title: 'No saved notes', description: 'Save an explanation while you practise and it will be here to revise from.' },
  articles: { icon: Bookmark, title: 'No saved stories', description: 'Save a story from the Daily Brief and it will be kept here.' },
  passages: { icon: Quote, title: 'No saved passages', description: 'Save a passage from Primary Thinkers to quote in an answer.' },
};
const countOf = (list: Loaded<unknown[]>) => (Array.isArray(list) ? list.length : undefined);

export function Saved({ notes, articles, onRemoveNote, onRemoveArticle, onOpenArticle, onOpenPassage }: SavedProps) {
  const [shelf, setShelf] = useState<Shelf>('notes');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [passages, setPassages] = useState<Loaded<SavedPassage[]>>(null);
  const { isPrinting, triggerPrint } = usePrintSheet();

  // The passages live with the thinkers' texts, which are too large to load with the profile.
  useEffect(() => {
    import('../HumanitiesReader').then((reader) => setPassages(reader.listSavedPassages())).catch(() => setPassages('failed'));
  }, []);

  const remove = (id: string, action: () => Promise<void> | void) => async () => {
    setRemoving(id);
    setFailed(false);
    try {
      await action();
    } catch (err) {
      console.error('Could not remove a saved item:', err);
      setFailed(true);
    } finally {
      setRemoving(null);
    }
  };

  const wanted = query.trim().toLowerCase();
  const matches = (...texts: Array<string | undefined>) => !wanted || texts.some((text) => text?.toLowerCase().includes(wanted));
  const list = { notes, articles, passages }[shelf];
  const filteredArticles = Array.isArray(articles)
    ? articles.filter(({ current_affairs: story }) => matches(story.headline, story.ministry, story.source))
    : [];

  const handleExportSavedStories = () => {
    if (filteredArticles.length === 0) return;
    const filename = formatPrintFilename([
      'Tark Saved Stories',
      query.trim() ? `Filter ${query.trim()}` : null,
      formatFilenameDate(new Date()),
    ]);
    triggerPrint(filename);
  };

  const rows = !Array.isArray(list) ? [] : shelf === 'notes'
    ? (notes as SavedInsight[]).filter((note) => matches(note.question_text, note.insight_text)).map((note) => {
        const expanded = open === note.id;
        return (
          <li key={note.id} className="py-1.5">
            <div className="flex items-start gap-1">
              <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : note.id)} className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-start gap-3 rounded-md py-2 text-left">
                <ChevronDown aria-hidden="true" className={`mt-1 size-4 shrink-0 text-ink-3 transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`} />
                <span className="min-w-0">
                  <span className={`block font-serif text-base leading-relaxed text-ink ${expanded ? '' : 'line-clamp-2'}`}>{note.question_text}</span>
                  <span className="mt-0.5 block text-ui text-ink-3">Saved {longDate(note.created_at)}</span>
                </span>
              </button>
              <IconButton label="Remove this note" icon={Trash2} disabled={removing === note.id} onClick={remove(note.id, () => onRemoveNote(note.id))} className="mt-1" />
            </div>
            {expanded && <div className="page-enter max-w-3xl pb-4 pl-7 pt-2"><ConceptInsightRenderer content={note.insight_text} showBadges /></div>}
          </li>
        );
      })
    : shelf === 'articles'
      ? filteredArticles.map((saved) => (
          <li key={saved.id} className="flex items-start gap-1 py-2">
            <button type="button" onClick={() => onOpenArticle(saved.current_affairs.id)} className="group min-w-0 flex-1 cursor-pointer rounded-md py-1.5 text-left">
              <span className="block text-base font-medium leading-snug text-ink group-hover:text-gold">{saved.current_affairs.headline}</span>
              <span className="mt-1 block text-ui text-ink-3">{[saved.current_affairs.source, longDate(saved.current_affairs.created_at)].filter(Boolean).join(', ')}</span>
            </button>
            <IconButton label="Remove this story" icon={Trash2} disabled={removing === saved.id} onClick={remove(saved.id, () => onRemoveArticle(saved.id))} />
          </li>
        ))
      : (passages as SavedPassage[]).filter(({ passage, source }) => matches(passage.text, source)).map(({ passage, thinkerId, source, position }) => (
          <li key={passage.id} className="flex items-start gap-1 py-2">
            <button type="button" onClick={() => onOpenPassage(thinkerId, position)} className="group min-w-0 flex-1 cursor-pointer rounded-md py-1.5 text-left">
              <span className="line-clamp-3 font-serif text-base leading-relaxed text-ink group-hover:text-gold">{passage.text}</span>
              <span className="mt-1 block text-ui text-ink-3">{source}</span>
            </button>
            <IconButton
              label="Remove this passage"
              icon={Trash2}
              disabled={removing === passage.id}
              onClick={remove(passage.id, async () => {
                const reader = await import('../HumanitiesReader');
                reader.forgetSavedPassage(passage.id);
                setPassages(reader.listSavedPassages());
              })}
            />
          </li>
        ));

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmented<Shelf>
          label="What you saved"
          className="w-full sm:w-auto"
          value={shelf}
          onChange={(next) => {
            setShelf(next);
            setQuery('');
          }}
          items={[{ id: 'notes', label: 'Notes', count: countOf(notes) }, { id: 'articles', label: 'Stories', count: countOf(articles) }, { id: 'passages', label: 'Passages', count: countOf(passages) }]}
        />
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {(countOf(list) ?? 0) > 5 && (
            <label className="relative block flex-1 sm:w-64 sm:flex-none">
              <span className="sr-only">Search what you saved</span>
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search" className={`${fieldClass} pl-9`} />
            </label>
          )}
          {shelf === 'articles' && filteredArticles.length > 0 && (
            <Button
              size="sm"
              variant="secondary"
              icon={Printer}
              onClick={handleExportSavedStories}
              title="Compile visible saved stories into a printable PDF revision booklet"
            >
              Export PDF
            </Button>
          )}
        </div>
      </div>
      {failed && <Notice tone="bad" icon={CircleAlert} role="alert" className="mt-4">That was not removed. Please try again.</Notice>}
      <div className="mt-5" key={shelf}>
        {list === null ? (
          <div className="space-y-2" role="status"><span className="sr-only">Loading</span><Skeleton className="h-14" /><Skeleton className="h-14" /><Skeleton className="h-14" /></div>
        ) : list === 'failed' ? (
          <Notice tone="bad" icon={CircleAlert} role="alert">These did not load. Please refresh the page.</Notice>
        ) : list.length === 0 ? (
          <EmptyState {...EMPTY[shelf]} />
        ) : rows.length === 0 ? (
          <p className="py-10 text-center text-sm text-ink-2">Nothing saved matches “{query}”.</p>
        ) : (
          <ul className="page-enter divide-y divide-line border-y border-line">{rows}</ul>
        )}
      </div>
      <PrintSheet
        active={isPrinting}
        kind="Saved Stories Booklet"
        title="Saved Stories Revision Booklet"
        subtitle={`${filteredArticles.length} saved ${filteredArticles.length === 1 ? 'story' : 'stories'}${query.trim() ? ` matching “${query.trim()}”` : ''}`}
        meta={[`Compiled ${formatPrintDate(new Date())}`]}
      >
        {filteredArticles.map((saved, index) => {
          const story = saved.current_affairs;
          const briefItem: CurrentAffairsItem = {
            ...story,
            summary: story.summary ?? { bullets: [] },
          };
          const issuer = articleIssuerLabel(briefItem);
          return (
            <article key={saved.id} className="tark-print-story tark-print-story--page-break">
              <header className="tark-print-story-header">
                <div className="tark-print-story-kicker">
                  {[
                    `Story ${index + 1} of ${filteredArticles.length}`,
                    story.source,
                    issuer,
                    formatPrintDate(story.created_at),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
                <h2 className="tark-print-story-title">{story.headline}</h2>
              </header>
              <BriefPrintContent item={briefItem} />
            </article>
          );
        })}
      </PrintSheet>
    </div>
  );
}
