import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { fetchWithAuth } from '../lib/api';
import { ArrowUpRight, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, Printer } from 'lucide-react';
import { PolicyStoryLink } from './policy-story/PolicyStory';
import { SourceAnchor, GroundingBadge, ContestedCard, type VerifiedClaim, type ContestedClaim } from './TrustUI';
import { ConceptInsightRenderer, EmptyState } from './shared';
import { AnswerOption } from './arena/AnswerOption';
import { Badge, Button, Dialog, IconButton, Notice, Panel, Segmented, Skeleton } from './ui';
import { updateDocumentMeta } from '../lib/seo';
import { articleIssuerLabel, classifyArticle } from '../lib/article-classification';
import { parseSyllabusTag } from './CurrentAffairs';
import { PrintSheet, formatFilenameDate, formatPrintFilename, usePrintSheet } from './print';
import {
  getArticleQuizCompletion,
  getEditionQuizCompletion,
  QUIZ_PROGRESS_EVENT,
  recordArticleQuizCompletion,
  recordEditionQuizCompletion,
} from '../lib/quiz-progress';

interface EditionSummary {
  bullets: string[];
  significance?: number;
  tags?: string[];
  prelims?: string;
  mains?: string;
  sources?: string[];
  cluster_size?: number;
  edition_date?: string;
  has_quiz?: boolean;
  claims?: VerifiedClaim[];
  grounding?: number;
  verification_method?: 'live_cite_or_drop_v1';
  contested?: ContestedClaim;
}

interface EditionItem {
  id?: string;
  source: string;
  ministry: string;
  headline: string;
  url: string;
  summary: EditionSummary;
  created_at?: string;
  chain_id?: string;
  ring_depth?: number;
  node_id?: string;
}

interface EditionMcq {
  id: string;
  affair_url?: string;
  headline?: string;
  question_text: string;
  options_matrix: Record<string, string>;
  conceptual_explanation?: string;
  subject_category?: string;
  edition_date?: string;
}

interface DailyEditionProps {
  userId: string;
  onOpenArenaQuiz?: () => void;
  onBrowse: () => void;
  onRequestLogin?: () => void;
}

// Max stories in a finite daily edition (low-cortisol: completable, not infinite).
const EDITION_CAP = 10;

/** Today's date in IST (UTC+5:30) as YYYY-MM-DD. */
function istToday(): string {
  const now = new Date();
  const ist = new Date(now.getTime() + (330 + now.getTimezoneOffset()) * 60_000);
  return `${ist.getFullYear()}-${String(ist.getMonth() + 1).padStart(2, '0')}-${String(ist.getDate()).padStart(2, '0')}`;
}

function readingMinutes(items: EditionItem[]): number {
  const words = items.reduce(
    (n, it) => n + (it.summary.bullets || []).join(' ').split(/\s+/).filter(Boolean).length,
    0
  );
  return Math.max(1, Math.round(words / 200));
}

export default function DailyEdition({ onOpenArenaQuiz, onBrowse, onRequestLogin }: DailyEditionProps) {
  const today = useMemo(istToday, []);
  const initialDate = useMemo(() => {
    if (typeof window === 'undefined') return today;
    const match = window.location.pathname.match(/\/daily-edition\/(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : today;
  }, [today]);

  const [currentDate, setCurrentDate] = useState<string>(initialDate);
  const [items, setItems] = useState<EditionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [readUrls, setReadUrls] = useState<Set<string>>(new Set());
  const [compact, setCompact] = useState(false);
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const { isPrinting, triggerPrint } = usePrintSheet();

  // Listen to popstate for back/forward date navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePop = () => {
      const match = window.location.pathname.match(/\/daily-edition\/(\d{4}-\d{2}-\d{2})/);
      if (match && match[1]) {
        setCurrentDate(match[1]);
      } else if (window.location.pathname === '/daily-edition') {
        setCurrentDate(today);
      }
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, [today]);

  // Quiz state — strictly isolated by currentDate so stale MCQs never replay across dates
  const [quizOpen, setQuizOpen] = useState(false);
  const [mcqsByDate, setMcqsByDate] = useState<Record<string, EditionMcq[]>>({});
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState('');
  const [, setProgressTick] = useState(0);
  const activeDateRef = useRef(currentDate);
  activeDateRef.current = currentDate;
  const quizAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const onProgress = () => setProgressTick((n) => n + 1);
    window.addEventListener(QUIZ_PROGRESS_EVENT, onProgress);
    return () => window.removeEventListener(QUIZ_PROGRESS_EVENT, onProgress);
  }, []);

  const mcqs = mcqsByDate[currentDate] ?? [];
  const editionCompletion = getEditionQuizCompletion(currentDate);

  const readKey = `tark_edition_read_${currentDate}`;

  // Restore per-day read state
  useEffect(() => {
    try {
      const raw = localStorage.getItem(readKey);
      if (raw) setReadUrls(new Set(JSON.parse(raw)));
      else setReadUrls(new Set());
    } catch {
      /* ignore */
    }
  }, [readKey]);

  // Synchronize Daily Edition URL and SEO meta
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const isRoot = window.location.pathname === '/daily-edition';
      const editionUrl = isRoot ? '/daily-edition' : `/daily-edition/${currentDate}`;
      if (!isRoot && window.location.pathname !== editionUrl && !window.location.search.includes('id=')) {
        window.history.pushState(null, '', editionUrl);
      }
      updateDocumentMeta({
        title: `PIB & Daily Current Affairs Edition (${currentDate}) | Tark Intelligence`,
        description: `Verified daily government policy brief and PIB digests for UPSC CSE preparation. Curated on ${currentDate}.`,
        canonicalPath: editionUrl,
      });
    }
  }, [currentDate]);

  const persistRead = useCallback(
    (next: Set<string>) => {
      setReadUrls(next);
      try {
        localStorage.setItem(readKey, JSON.stringify([...next]));
      } catch {
        /* ignore */
      }
    },
    [readKey]
  );

  // Fetch edition items for currentDate and reset any active quiz state from another date
  useEffect(() => {
    let alive = true;
    quizAbortRef.current?.abort();
    quizAbortRef.current = null;
    setQuizOpen(false);
    setQuizLoading(false);
    setQuizError('');
    (async () => {
      setLoading(true);
      try {
        let query = supabase
          .from('current_affairs')
          .select('*')
          .neq('source', 'PIB_Digest')
          .neq('source', 'PRS');

        if (currentDate === today) {
          const since = new Date(Date.now() - 36 * 3600 * 1000).toISOString();
          query = query.gte('created_at', since);
        } else {
          query = query.or(`created_at.like.${currentDate}%,published_at.like.${currentDate}%`);
        }

        const { data, error } = await query
          .order('created_at', { ascending: false })
          .limit(120);

        if (error) throw error;
        if (!alive) return;

        const scored = (data || [])
          .filter((it: EditionItem) => typeof it.summary?.significance === 'number')
          .sort(
            (a: EditionItem, b: EditionItem) =>
              (b.summary.significance || 0) - (a.summary.significance || 0)
          )
          .slice(0, EDITION_CAP);
        setItems(scored);
      } catch (err) {
        console.error('[DailyEdition] fetch failed:', err);
        if (alive) setItems([]);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [currentDate, today]);

  const toggleRead = (url: string) => {
    const next = new Set(readUrls);
    next.has(url) ? next.delete(url) : next.add(url);
    persistRead(next);
  };

  const toggleOpened = (url: string) => {
    setOpened((prev) => {
      const next = new Set(prev);
      next.has(url) ? next.delete(url) : next.add(url);
      return next;
    });
  };

  const openQuiz = async () => {
    const requestedDate = currentDate;
    setQuizOpen(true);
    setQuizError('');
    if (Object.prototype.hasOwnProperty.call(mcqsByDate, requestedDate)) {
      return;
    }

    quizAbortRef.current?.abort();
    const controller = new AbortController();
    quizAbortRef.current = controller;
    setQuizLoading(true);

    try {
      const params = new URLSearchParams({
        edition_date: requestedDate,
        mode: 'edition',
        count: String(Math.max(items.length, EDITION_CAP)),
      });
      const response = await fetchWithAuth(`/api/current-affairs-quiz?${params.toString()}`, {
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`Failed to load edition quiz (${response.status})`);
      }
      const data = await response.json();
      if (activeDateRef.current !== requestedDate) return;
      const list: EditionMcq[] = Array.isArray(data?.questions) ? data.questions : [];
      setMcqsByDate((prev) => ({ ...prev, [requestedDate]: list }));
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      console.error('[DailyEdition] quiz fetch failed:', err);
      if (activeDateRef.current === requestedDate) {
        setQuizError('We could not load the questions for this edition. Try again in a moment.');
      }
    } finally {
      if (activeDateRef.current === requestedDate) {
        setQuizLoading(false);
      }
    }
  };

  const prevDate = useMemo(() => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
  }, [currentDate]);

  const nextDate = useMemo(() => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + 1);
    const nextStr = d.toISOString().split('T')[0];
    return nextStr <= today ? nextStr : null;
  }, [currentDate, today]);

  const doneCount = items.filter((i) => readUrls.has(i.url)).length;
  const allDone = items.length > 0 && doneCount === items.length;
  const quizCount = items.filter((i) => i.summary.has_quiz).length;
  const isToday = currentDate === today;
  const dateLabel = new Date(currentDate).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const fullDateLabel = new Date(currentDate).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const handleExportPdf = () => {
    const filename = formatPrintFilename(['Tark Daily Edition', formatFilenameDate(currentDate) || currentDate]);
    triggerPrint(filename);
  };

  return (
    <section className="mx-auto w-full max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex items-center gap-1">
          <IconButton label="Day before" icon={ChevronLeft} onClick={() => setCurrentDate(prevDate)} className="-ml-2.5" />
          <h2 className="text-lg font-semibold tabular-nums text-ink">{isToday ? 'Today' : dateLabel}</h2>
          <IconButton label="Day after" icon={ChevronRight} disabled={!nextDate} onClick={() => nextDate && setCurrentDate(nextDate)} />
          {!isToday && <Button size="sm" variant="quiet" onClick={() => setCurrentDate(today)}>Back to today</Button>}
        </div>
        {items.length > 0 && !loading && (
          <div className="flex flex-wrap items-center gap-2">
            <Segmented<'full' | 'short'> label="How much to show" value={compact ? 'short' : 'full'} onChange={(id) => setCompact(id === 'short')} items={[{ id: 'full', label: 'Full' }, { id: 'short', label: 'Headlines' }]} />
            <Button size="sm" variant="secondary" icon={Printer} onClick={handleExportPdf} title="Print or save edition as PDF">
              Export PDF
            </Button>
            {editionCompletion && (
              <Badge tone="good">Quiz done · {editionCompletion.correct}/{editionCompletion.total}</Badge>
            )}
            {quizCount > 0 && (
              <Button size="sm" onClick={openQuiz}>
                {editionCompletion ? 'Retake quiz' : 'Quiz me'}
              </Button>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <div className="mt-6 space-y-4" aria-label="Loading the edition">
          {[0, 1, 2].map((n) => <Skeleton key={n} className="h-44 w-full rounded-lg" />)}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={CalendarDays}
            title={isToday ? "Today's edition isn't out yet" : 'No edition for this day'}
            description={isToday ? 'It is put together as the ministries publish. Yesterday’s is one step back.' : 'Try the day before, or browse all the briefs.'}
            actionText="Browse all briefs"
            onAction={onBrowse}
          />
        </div>
      ) : (
        <>
          <div className="mt-4">
            <div className="flex justify-between text-ui tabular-nums text-ink-3">
              <span>{doneCount} of {items.length} read</span>
              <span>About {readingMinutes(items)} min in all</span>
            </div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-raised">
              <div className={`h-full rounded-full transition-[width] duration-200 ease-out-quint ${allDone ? 'bg-good' : 'bg-gold'}`} style={{ width: `${(doneCount / items.length) * 100}%` }} />
            </div>
          </div>

          <div role="list" className="mt-6 space-y-4">
            {items.map((item) => {
              const s = item.summary;
              const classification = classifyArticle({ ...item, summary: { ...s } });
              const isRead = readUrls.has(item.url);
              const isOpen = !compact || opened.has(item.url);
              const others = (s.cluster_size || (s.sources?.length ?? 1)) - 1;
              return (
                <Panel key={item.url} role="listitem" className="px-5 py-4 md:px-6 md:py-5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-ui text-ink-3">
                    <span className="text-ink-2">{articleIssuerLabel(item)}</span>
                    <span>{item.source}</span>
                    {classification.primary && <span>{classification.primary.paper}, {classification.primary.topic}</span>}
                    {others > 0 && <Badge>{others === 1 ? '1 more source' : `${others} more sources`}</Badge>}
                    {getArticleQuizCompletion(item.url) ? (
                      <Badge tone="good">Practised</Badge>
                    ) : s.has_quiz ? (
                      <Badge tone="gold">MCQ ready</Badge>
                    ) : null}
                    <GroundingBadge grounding={s.grounding} verificationMethod={s.verification_method} source={item.source} sourceUrl={item.url} />
                  </div>
                  <h3 className={`mt-2 font-serif text-xl font-medium leading-snug text-balance ${isRead ? 'text-ink-2' : 'text-ink'}`}>
                    {compact ? (
                      <button type="button" aria-expanded={isOpen} onClick={() => toggleOpened(item.url)} className="flex w-full items-start justify-between gap-3 text-left cursor-pointer">
                        {item.headline}
                        <ChevronDown className={`mt-1 size-4 shrink-0 text-ink-3 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} />
                      </button>
                    ) : item.headline}
                  </h3>
                  {isOpen && (
                    <>
                      <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-ink-2 marker:text-ink-3">
                        {(s.bullets || []).slice(0, 3).map((bullet, i) => {
                          const claim = (s.claims || []).find((c) => c.text?.trim() === bullet?.trim()) || (s.claims || [])[i];
                          return <li key={i}>{bullet}{claim && <SourceAnchor claim={claim} />}</li>;
                        })}
                      </ul>
                      <ContestedCard contested={s.contested} />
                      {(s.prelims || s.mains) && (
                        <dl className="mt-4 grid gap-4 border-t border-line pt-4 text-sm leading-relaxed sm:grid-cols-2 sm:gap-6">
                          {s.prelims && <div><dt className="font-semibold text-ink">For Prelims</dt><dd className="mt-0.5 text-ink-2">{s.prelims}</dd></div>}
                          {s.mains && <div><dt className="font-semibold text-ink">For Mains</dt><dd className="mt-0.5 text-ink-2">{s.mains}</dd></div>}
                        </dl>
                      )}
                    </>
                  )}
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button size="sm" variant={isRead ? 'quiet' : 'secondary'} icon={Check} aria-pressed={isRead} onClick={() => toggleRead(item.url)} className={isRead ? '-ml-3 text-good' : ''}>
                        {isRead ? 'Read' : 'Mark as read'}
                      </Button>
                      <PolicyStoryLink item={item} />
                    </div>
                    {item.url && (
                      <a href={item.url} target="_blank" rel="noopener noreferrer" className="tap inline-flex items-center gap-1 text-ui">
                        Original <ArrowUpRight className="size-3.5" />
                      </a>
                    )}
                  </div>
                </Panel>
              );
            })}
          </div>

          {allDone && (
            <Notice tone="good" icon={CircleCheck} className="mt-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span><strong className="font-semibold text-ink">That is the whole edition.</strong> A few questions now will help it stick.</span>
                <div className="flex gap-2">
                  {quizCount > 0 && <Button size="sm" onClick={openQuiz}>Quiz me</Button>}
                  {onOpenArenaQuiz && <Button size="sm" variant="primary" onClick={onOpenArenaQuiz}>Timed drill</Button>}
                </div>
              </div>
            </Notice>
          )}
        </>
      )}

      <EditionQuiz
        isOpen={quizOpen}
        editionDate={currentDate}
        mcqs={mcqs}
        loading={quizLoading}
        errorMsg={quizError}
        onRequestLogin={onRequestLogin}
        onComplete={(score, total) => {
          if (total > 0) {
            recordEditionQuizCompletion({ editionDate: currentDate, correct: score, total });
          }
        }}
        onClose={() => setQuizOpen(false)}
      />

      <PrintSheet
        active={isPrinting}
        kind="Daily Edition"
        title={`Daily Current Affairs Edition — ${fullDateLabel}`}
        subtitle={`${items.length} curated ${items.length === 1 ? 'story' : 'stories'} · About ${readingMinutes(items)} min read`}
        meta={[`Edition date: ${currentDate}`, 'Verified PIB & Policy Intelligence']}
      >
        {items.map((item, idx) => {
          const s = item.summary;
          const classification = classifyArticle({ ...item, summary: { ...s } });
          const issuer = articleIssuerLabel(item);
          const parsedTags = (s.tags || []).map((t) => parseSyllabusTag(t)).filter((t) => t.full);
          const others = (s.cluster_size || (s.sources?.length ?? 1)) - 1;
          return (
            <article key={item.url || idx} className="tark-print-story">
              <header className="tark-print-story-header">
                <div className="tark-print-story-kicker">
                  {[
                    `Story ${idx + 1} of ${items.length}`,
                    issuer,
                    item.source,
                    classification.primary ? `${classification.primary.paper} · ${classification.primary.topic}` : null,
                    others > 0 ? `+${others} more ${others === 1 ? 'source' : 'sources'}` : null,
                    typeof s.grounding === 'number' ? `${s.grounding}% grounded` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
                <h2 className="tark-print-story-title">{item.headline}</h2>
              </header>

              {(s.bullets || []).length > 0 && (
                <ul className="tark-print-list">
                  {(s.bullets || []).map((bullet, bulletIdx) => (
                    <li key={bulletIdx}>{bullet}</li>
                  ))}
                </ul>
              )}

              {s.contested && (
                <div className="tark-print-callout">
                  <h4 className="tark-print-callout-title">
                    Contested figure: {s.contested.entity} — {s.contested.metric} ({s.contested.period})
                  </h4>
                  <ul className="tark-print-list">
                    {s.contested.sides.map((side, sideIdx) => (
                      <li key={sideIdx}>
                        <strong>{side.source}:</strong> {side.value} — “{side.quote}”
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {(s.prelims || s.mains) && (
                <div className="tark-print-two-col">
                  {s.prelims && (
                    <div>
                      <h4 className="tark-print-note-title">For Prelims</h4>
                      <p>{s.prelims}</p>
                    </div>
                  )}
                  {s.mains && (
                    <div>
                      <h4 className="tark-print-note-title">For Mains</h4>
                      <p>{s.mains}</p>
                    </div>
                  )}
                </div>
              )}

              {parsedTags.length > 0 && (
                <ul className="tark-print-tag-list" aria-label="Syllabus tags">
                  {parsedTags.map((tag, tagIdx) => (
                    <li key={tagIdx} className="tark-print-tag">
                      {tag.full}
                    </li>
                  ))}
                </ul>
              )}

              {item.url && <p className="tark-print-source-url">Source: {item.url}</p>}
            </article>
          );
        })}
      </PrintSheet>
    </section>
  );
}

/** Practice questions written from the day's stories. Nothing here is ranked. */
function EditionQuiz({
  isOpen,
  editionDate,
  mcqs,
  loading,
  errorMsg,
  onRequestLogin,
  onComplete,
  onClose,
}: {
  isOpen: boolean;
  editionDate: string;
  mcqs: EditionMcq[];
  loading: boolean;
  errorMsg?: string;
  onRequestLogin?: () => void;
  onComplete: (score: number, total: number) => void;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [struck, setStruck] = useState<Set<string>>(new Set());
  const [marking, setMarking] = useState<{ correct_option?: string; explanation?: string } | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [checking, setChecking] = useState(false);
  const [score, setScore] = useState(0);
  const recordedCompletionRef = useRef(false);
  const [marked, setMarked] = useState(0);
  const question = mcqs[index];
  const finished = mcqs.length > 0 && index >= mcqs.length;

  const reset = () => {
    setPicked(null);
    setMarking(null);
    setAuthRequired(false);
    setStruck(new Set());
  };

  useEffect(() => {
    if (!isOpen) return;
    setIndex(0);
    setScore(0);
    setMarked(0);
    recordedCompletionRef.current = false;
    reset();
  }, [isOpen, editionDate, mcqs]);

  useEffect(() => {
    // A guest's answers are not marked, so finishing is not a score of nought.
    if (finished && marked === mcqs.length && !recordedCompletionRef.current) {
      recordedCompletionRef.current = true;
      onComplete(score, mcqs.length);
    }
  }, [finished, marked, score, mcqs.length, onComplete]);

  const choose = async (key: string) => {
    if (picked || !question) return;
    setPicked(key);
    setChecking(true);
    setAuthRequired(false);
    const questionId = question.id.startsWith('ca_') ? question.id : `ca_${question.id}`;
    try {
      const res = await fetchWithAuth('/api/explanation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId, question: question.question_text }),
      });
      if (res.status === 401) {
        setAuthRequired(true);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setMarking(data);
        if (data.correct_option) setMarked((n) => n + 1);
        const isCorrect = Boolean(data.correct_option && data.correct_option === key);
        if (isCorrect) setScore((n) => n + 1);
        if (question.affair_url) {
          recordArticleQuizCompletion({
            affairUrl: question.affair_url,
            questionId,
            correct: isCorrect ? 1 : 0,
            total: 1,
            articleCorrect: isCorrect,
          });
        }
      }
    } catch (err) {
      console.warn('Failed to verify answer:', err);
    } finally {
      setChecking(false);
    }
  };

  const optionEntries = question?.options_matrix ? Object.entries(question.options_matrix) : [];

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      scrollKey={`${editionDate}-${index}`}
      title={finished ? `You got ${score} of ${mcqs.length}` : `Quiz on ${new Date(editionDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`}
      description={finished ? (score === mcqs.length ? 'All of them right.' : 'Go back over the stories you missed while they are fresh.') : question ? `Question ${index + 1} of ${mcqs.length}` : undefined}
      footer={
        finished || (!loading && mcqs.length === 0)
          ? <Button variant="primary" onClick={onClose}>Done</Button>
          : question && <Button variant="primary" disabled={!picked || checking} onClick={() => { reset(); setIndex(index + 1); }}>{index + 1 === mcqs.length ? 'See your score' : 'Next question'}</Button>
      }
    >
      {loading ? (
        <div className="space-y-3 py-2"><Skeleton className="h-5 w-4/5" />{[0, 1, 2, 3].map((n) => <Skeleton key={n} className="h-12" />)}</div>
      ) : errorMsg ? (
        <p className="py-2 text-sm text-bad">{errorMsg}</p>
      ) : mcqs.length === 0 ? (
        <p className="py-2 text-sm text-ink-2">There are no questions for this edition yet.</p>
      ) : question ? (
        <>
          <p id="edition-question" className="whitespace-pre-line font-serif text-xl leading-snug text-ink">{question.question_text}</p>
          <div role="radiogroup" aria-labelledby="edition-question" className="mt-4 space-y-2">
            {optionEntries.map(([key, option]) => (
              <AnswerOption
                key={key}
                optionKey={key}
                optionVal={option}
                isSelected={picked === key}
                isQuestionLocked={picked !== null}
                isOptionCorrect={marking?.correct_option ? marking.correct_option === key : undefined}
                isStruck={struck.has(key)}
                onSelect={choose}
                onToggleStrike={(id) => setStruck((prev) => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; })}
              />
            ))}
          </div>
          {picked && !checking && (
            <div className="mt-5 border-t border-line pt-4" role="status">
              {marking ? (
                <>
                  <p className={`mb-2 text-sm font-semibold ${marking.correct_option === picked ? 'text-good' : 'text-bad'}`}>
                    {marking.correct_option === picked ? 'Right.' : `Not this one. The answer is ${marking.correct_option}.`}
                  </p>
                  <ConceptInsightRenderer content={marking.explanation || question.conceptual_explanation} showBadges={false} />
                </>
              ) : authRequired ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-ink-2">Sign in to grade your answer and reveal the explanation.</p>
                  {onRequestLogin && (
                    <Button size="sm" variant="primary" onClick={() => { onClose(); onRequestLogin(); }}>
                      Sign in
                    </Button>
                  )}
                </div>
              ) : (
                <p className="text-sm text-ink-2">We could not mark this answer. Check your connection and try again.</p>
              )}
            </div>
          )}
        </>
      ) : null}
    </Dialog>
  );
}
