import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { fetchWithAuth } from '../lib/api';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Sparkles,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Layers,
  Zap,
  X,
  BrainCircuit,
  ChevronRight,
  ChevronDown,
  ExternalLink,
  BookOpen,
  LayoutList,
  Rows3
} from 'lucide-react';
import { RadarCardExtras } from './radar/RadarCardExtras';
import {
  SourceAnchor,
  GroundingBadge,
  ContestedCard,
  type VerifiedClaim,
  type ContestedClaim,
} from './TrustUI';
import { ConceptInsightRenderer } from './shared';
import { updateDocumentMeta } from '../lib/seo';
import { articleIssuerLabel, classifyArticle } from '../lib/article-classification';

const GOLD = '#e0d0ab';
const MUTED_GOLD = '#c8b998';

// ============================================================
// Types — the extended `summary` jsonb contract (P4/P5).
// `.bullets` stays primary; the rest is additive metadata.
// ============================================================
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

interface Mcq {
  id: string;
  affair_url: string;
  headline?: string;
  question: string;
  options: string[];
  correct_index?: number;
  explanation?: string;
  subject?: string;
}

interface DailyEditionProps {
  userId: string;
  compactModeDefault?: boolean;
  onOpenArenaQuiz?: () => void;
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

function getCategoryColor(ministry: string, tags?: string[]): { bar: string; tagBg: string; tagColor: string } {
  const m = (ministry || '').toLowerCase();
  const t = (tags || []).join(' ').toLowerCase();

  if (m.includes('finance') || m.includes('commerce') || m.includes('economy') || t.includes('economy')) {
    return { bar: '#34d399', tagBg: 'rgba(52, 211, 153, 0.1)', tagColor: '#34d399' };
  }
  if (m.includes('environment') || m.includes('forest') || m.includes('climate') || m.includes('agriculture') || t.includes('agriculture')) {
    return { bar: '#e0d0ab', tagBg: 'rgba(224, 208, 171, 0.12)', tagColor: '#e0d0ab' };
  }
  if (m.includes('science') || m.includes('defence') || m.includes('isro') || m.includes('electronics') || t.includes('science')) {
    return { bar: '#0194a8', tagBg: 'rgba(1, 148, 168, 0.15)', tagColor: '#7fd4e0' };
  }
  if (m.includes('health') || m.includes('social') || m.includes('women') || m.includes('education')) {
    return { bar: '#a78bfa', tagBg: 'rgba(167, 139, 250, 0.12)', tagColor: '#c4b5fd' };
  }
  return { bar: '#0194a8', tagBg: 'rgba(1, 148, 168, 0.12)', tagColor: '#9fb0c8' };
}

export default function DailyEdition({ userId, compactModeDefault = false, onOpenArenaQuiz }: DailyEditionProps) {
  const prefersReducedMotion = useReducedMotion();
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
  const [isDensityCompact, setIsDensityCompact] = useState(compactModeDefault);
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());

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

  // Quiz state
  const [quizOpen, setQuizOpen] = useState(false);
  const [mcqs, setMcqs] = useState<Mcq[]>([]);
  const [quizLoading, setQuizLoading] = useState(false);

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

  // Fetch edition items for currentDate
  useEffect(() => {
    let alive = true;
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

  const toggleRead = (url: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const next = new Set(readUrls);
    next.has(url) ? next.delete(url) : next.add(url);
    persistRead(next);
  };

  const toggleCardExpand = (url: string) => {
    setExpandedCards((prev) => {
      const next = new Set(prev);
      if (next.has(url)) next.delete(url);
      else next.add(url);
      return next;
    });
  };

  const openQuiz = async () => {
    setQuizOpen(true);
    if (mcqs.length > 0) return;
    setQuizLoading(true);
    try {
      const urls = items.map((i) => i.url);
      const { data } = await supabase
        .from('current_affairs_mcqs')
        .select('id, affair_url, headline, question, options, subject, edition_date, created_at')
        .in('affair_url', urls);
      setMcqs((data as Mcq[]) || []);
    } catch (err) {
      console.error('[DailyEdition] quiz fetch failed:', err);
      setMcqs([]);
    } finally {
      setQuizLoading(false);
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

  if (loading || items.length === 0) return null;

  const doneCount = items.filter((i) => readUrls.has(i.url)).length;
  const allDone = doneCount === items.length;
  const minutes = readingMinutes(items);
  const quizCount = items.filter((i) => i.summary.has_quiz).length;

  return (
    <section className="mb-10 font-sans text-ink">
      {/* ── Masthead & Completion Bar ── */}
      <div className="p-4 sm:p-5 rounded-md border border-line bg-panel mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="px-2.5 py-1 bg-gold text-on-gold text-xs tabular-nums font-semibold rounded-md flex items-center gap-1.5">
              <Sparkles className="w-3 h-3" />
              Daily Edition
            </span>
            <span className="text-xs tabular-nums text-ink-2 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-cyan" />
              {new Date(currentDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
            </span>
            <div className="flex items-center gap-1 text-xs tabular-nums">
              <a
                href={`/daily-edition/${prevDate}`}
                onClick={(e) => {
                  e.preventDefault();
                  setCurrentDate(prevDate);
                }}
                className="px-2 py-0.5 rounded-md bg-well border border-line text-ink-3 hover:text-gold hover:border-gold/40 transition-colors"
                title={`Previous Day (${prevDate})`}
              >
                &larr; Prev
              </a>
              {nextDate && (
                <a
                  href={`/daily-edition/${nextDate}`}
                  onClick={(e) => {
                    e.preventDefault();
                    setCurrentDate(nextDate);
                  }}
                  className="px-2 py-0.5 rounded-md bg-well border border-line text-ink-3 hover:text-gold hover:border-gold/40 transition-colors"
                  title={`Next Day (${nextDate})`}
                >
                  Next &rarr;
                </a>
              )}
              {currentDate !== today && (
                <a
                  href={`/daily-edition/${today}`}
                  onClick={(e) => {
                    e.preventDefault();
                    setCurrentDate(today);
                  }}
                  className="px-2 py-0.5 rounded-md bg-gold/10 border border-gold/40 text-gold hover:bg-gold hover:text-on-gold transition-colors"
                >
                  Today
                </a>
              )}
            </div>
            <span className="text-ink-3 hidden sm:inline">&bull;</span>
            <span className="text-xs tabular-nums text-ink-3">
              {items.length} curated briefs &bull; ~{minutes} min
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {/* View Density Switcher */}
            <div className="flex items-center border border-line rounded-md bg-well p-0.5">
              <button
                onClick={() => setIsDensityCompact(false)}
                title="Detailed View"
                className={`p-1.5 rounded-md text-xs transition-colors cursor-pointer ${!isDensityCompact ? 'bg-gold text-on-gold' : 'text-ink-3 hover:text-gold'
                  }`}
              >
                <Rows3 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setIsDensityCompact(true)}
                title="Compact Scannable View"
                className={`p-1.5 rounded-md text-xs transition-colors cursor-pointer ${isDensityCompact ? 'bg-gold text-on-gold' : 'text-ink-3 hover:text-gold'
                  }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
              </button>
            </div>

            {quizCount > 0 && (
              <button
                onClick={openQuiz}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-gold/60 text-gold bg-gold/10 hover:bg-gold hover:text-on-gold text-xs tabular-nums font-semibold transition-all cursor-pointer"
              >
                <BrainCircuit className="w-3.5 h-3.5" />
                <span>Test Today ({quizCount})</span>
              </button>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs tabular-nums text-ink-3">
            <span>{allDone ? '✓ All 10 Briefs Completed' : `${doneCount} of ${items.length} read`}</span>
            <span>{Math.round((doneCount / items.length) * 100)}%</span>
          </div>
          <div className="h-1.5 w-full bg-well rounded-full overflow-hidden border border-line">
            <motion.div
              className="h-full rounded-full"
              style={{ background: allDone ? '#34d399' : 'linear-gradient(90deg, #0194a8, #e0d0ab)' }}
              initial={false}
              animate={{ width: `${(doneCount / items.length) * 100}%` }}
              transition={{ type: 'spring', stiffness: 220, damping: 28 }}
            />
          </div>
        </div>
      </div>

      {/* ── Stories Feed ── */}
      <div className="space-y-3">
        {items.map((item, idx) => {
          const s = item.summary;
          const classification = classifyArticle({ ...item, summary: { ...s } });
          const isRead = readUrls.has(item.url);
          const isCardExpanded = !isDensityCompact || expandedCards.has(item.url);
          const colors = getCategoryColor(item.ministry, s.tags);
          const corroboration = (s.cluster_size || (s.sources?.length ?? 1)) - 1;

          return (
            <motion.article
              key={item.url}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: prefersReducedMotion ? 0 : idx * 0.025, duration: 0.25 }}
              className={`group relative rounded-md border transition-all duration-200 overflow-hidden ${isRead
                  ? 'border-line bg-panel/60 opacity-70'
                  : 'border-line bg-panel hover:border-gold/60 hover:bg-raised'
                }`}
            >
              {/* Left Category Accent Strip */}
              <span
                className="absolute top-0 bottom-0 left-0 w-1"
                style={{ backgroundColor: colors.bar }}
              />

              <div className="p-4 sm:p-5 pl-4 sm:pl-6">
                {/* Meta Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="tabular-nums text-xs font-semibold text-gold">
                      §{String(idx + 1).padStart(2, '0')}
                    </span>
                    <span
                      className="px-2 py-0.5 text-xs tabular-nums font-semibold rounded-md border border-line"
                      style={{ background: 'rgba(3,18,42,0.6)', color: colors.tagColor }}
                    >
                      {articleIssuerLabel(item)}
                    </span>
                    <span className="text-xs tabular-nums text-ink-3">
                      {item.source}
                    </span>
                    {corroboration > 0 && (
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-good/10 text-good text-xs tabular-nums font-semibold rounded-md border border-good/25"
                        title={`Corroborated by ${s.sources?.join(', ')}`}
                      >
                        <Layers className="w-2.5 h-2.5" />+{corroboration} src
                      </span>
                    )}
                    <GroundingBadge grounding={s.grounding} verificationMethod={s.verification_method} source={item.source} sourceUrl={item.url} />

                    {/* Lineage & Surge Extras */}
                    <RadarCardExtras dispatchId={item.id} nodeId={item.node_id} variant="edition" />
                  </div>

                  {classification.primary && <p className="text-xs leading-relaxed text-gold">
                    {classification.primary.paper} · {classification.primary.topic}
                  </p>}
                </div>

                {/* Headline */}
                <h3
                  onClick={() => isDensityCompact && toggleCardExpand(item.url)}
                  className={`font-sans font-semibold text-base sm:text-base text-ink group-hover:text-gold transition-colors leading-[1.38] mb-2.5 ${isDensityCompact ? 'cursor-pointer' : ''
                    }`}
                >
                  {item.headline}
                </h3>

                {/* Detailed Content (Always in standard view, collapsible in compact view) */}
                <AnimatePresence initial={false}>
                  {isCardExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      {/* Bullets with Source Anchors */}
                      <div className="space-y-2 mb-3 pt-1">
                        {(s.bullets || []).slice(0, 3).map((b, i) => {
                          const claim = (s.claims || []).find((c) => c.text?.trim() === b?.trim()) || (s.claims || [])[i];
                          return (
                            <div key={i} className="flex items-start gap-2 text-xs sm:text-ui text-ink-2 leading-[1.65]">
                              <span className="text-cyan font-semibold mt-0.5 select-none text-xs">&bull;</span>
                              <p className="flex-1 m-0">
                                {b}
                                {claim && <SourceAnchor claim={claim} />}
                              </p>
                            </div>
                          );
                        })}
                      </div>

                      {/* Contested claim card */}
                      <ContestedCard contested={s.contested} />

                      {/* Prelims & Mains Takeaway Tray */}
                      {(s.prelims || s.mains) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3.5 pt-1">
                          {s.prelims && (
                            <div className="rounded-md bg-well border border-line px-3 py-2">
                              <span className="text-xs tabular-nums font-semibold text-gold flex items-center gap-1.5 mb-1">
                                <Zap className="w-3 h-3 text-cyan" /> Prelims Takeaway
                              </span>
                              <p className="text-xs text-ink-2 leading-[1.55] m-0">{s.prelims}</p>
                            </div>
                          )}
                          {s.mains && (
                            <div className="rounded-md bg-well border border-line px-3 py-2">
                              <span className="text-xs tabular-nums font-semibold text-gold flex items-center gap-1.5 mb-1">
                                <ChevronRight className="w-3 h-3 text-cyan" /> Mains Dimension
                              </span>
                              <p className="text-xs text-ink-2 leading-[1.55] m-0">{s.mains}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Footer Controls */}
                <div className="flex items-center justify-between pt-2.5 border-t border-line">
                  <button
                    onClick={(e) => toggleRead(item.url, e)}
                    className={`inline-flex items-center gap-1.5 text-xs tabular-nums font-semibold transition-colors cursor-pointer ${isRead ? 'text-good' : 'text-ink-3 hover:text-gold'
                      }`}
                  >
                    <span className={`w-4 h-4 rounded-md border flex items-center justify-center transition-all ${isRead
                        ? 'bg-good/25 border-good'
                        : 'border-line bg-well'
                      }`}>
                      {isRead && <Check className="w-3 h-3 text-good" />}
                    </span>
                    <span>{isRead ? 'Completed' : 'Mark as Read'}</span>
                  </button>

                  <div className="flex items-center gap-3">
                    {isDensityCompact && (
                      <button
                        onClick={() => toggleCardExpand(item.url)}
                        className="inline-flex items-center gap-1 text-xs tabular-nums text-ink-3 hover:text-gold cursor-pointer"
                      >
                        <span>{isCardExpanded ? 'Collapse' : 'Expand'}</span>
                        <ChevronDown className={`w-3 h-3 transition-transform ${isCardExpanded ? 'rotate-180' : ''}`} />
                      </button>
                    )}

                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs tabular-nums text-gold hover:underline cursor-pointer"
                      >
                        <span>Primary Source</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>

      {allDone && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-6 rounded-md border border-good/40 bg-good/10 p-5 text-center"
        >
          <CheckCircle2 className="w-6 h-6 text-good mx-auto mb-2" />
          <p className="font-serif text-base text-ink m-0">You're caught up on today's complete edition.</p>
          <p className="text-xs text-ink-2 mt-1 m-0">Consolidate your retention by taking the daily current affairs test.</p>
          {quizCount > 0 && (
            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={openQuiz}
                className="inline-flex items-center gap-2 px-3.5 py-2 bg-raised text-ink border border-line tabular-nums font-semibold text-xs rounded-md hover:bg-raised transition-colors cursor-pointer"
              >
                <BrainCircuit className="w-4 h-4 text-good" />
                Quick Review ({quizCount} MCQs)
              </button>
              {onOpenArenaQuiz && (
                <button
                  onClick={onOpenArenaQuiz}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-gold text-on-gold tabular-nums font-semibold text-xs rounded-md hover:bg-ink transition-colors cursor-pointer"
                >
                  <Zap className="w-4 h-4 text-on-gold" />
                  Launch Timed Arena Battle
                </button>
              )}
            </div>
          )}
        </motion.div>
      )}

      {/* ── Quiz Modal ── */}
      <AnimatePresence>
        {quizOpen && (
          <QuizModal
            mcqs={mcqs}
            loading={quizLoading}
            onClose={() => setQuizOpen(false)}
            prefersReducedMotion={!!prefersReducedMotion}
          />
        )}
      </AnimatePresence>
    </section>
  );
}

// ============================================================
// Inline practice quiz built from today's auto-generated MCQs.
// ============================================================
function QuizModal({
  mcqs,
  loading,
  onClose,
  prefersReducedMotion,
}: {
  mcqs: Mcq[];
  loading: boolean;
  onClose: () => void;
  prefersReducedMotion: boolean;
}) {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [revealedData, setRevealedData] = useState<{ correct_option?: string; explanation?: string } | null>(null);
  const [revealing, setRevealing] = useState(false);

  const q = mcqs[idx];

  const choose = async (i: number) => {
    if (picked !== null || revealing || !q) return;
    setPicked(i);
    setRevealing(true);
    try {
      const res = await fetchWithAuth('/api/explanation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId: `ca_${q.id}` })
      });
      if (res.ok) {
        const data = await res.json();
        setRevealedData(data);
        const pickedLetter = String.fromCharCode(65 + i);
        if (data.correct_option === pickedLetter) {
          setScore((s) => s + 1);
        }
      }
    } catch (err) {
      console.warn('Failed to verify answer:', err);
    } finally {
      setRevealing(false);
    }
  };

  const next = () => {
    if (idx + 1 >= mcqs.length) {
      setFinished(true);
    } else {
      setIdx((n) => n + 1);
      setPicked(null);
      setRevealedData(null);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-canvas/80 font-sans"
    >
      <motion.div
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 8 }}
        className="w-full max-w-2xl rounded-md border border-line bg-raised p-6 shadow-pop text-ink"
      >
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-line">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 bg-gold text-on-gold text-xs tabular-nums font-semibold rounded-md">
              Daily Quiz
            </span>
            {!finished && mcqs.length > 0 && (
              <span className="text-xs tabular-nums text-ink-2">
                Question {idx + 1} of {mcqs.length}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-ink-3 hover:text-gold transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs tabular-nums text-ink-2">Loading questions…</div>
        ) : mcqs.length === 0 ? (
          <div className="py-12 text-center text-xs tabular-nums text-ink-3">
            No practice MCQs available for today's edition yet.
          </div>
        ) : finished ? (
          <div className="py-8 text-center">
            <h4 className="font-serif text-2xl font-medium text-gold mb-2">Practice Session Finished</h4>
            <p className="text-sm text-ink-2 mb-6">
              You scored <strong className="text-good">{score}</strong> out of{' '}
              <strong>{mcqs.length}</strong> ({Math.round((score / mcqs.length) * 100)}%).
            </p>
            <button
              onClick={onClose}
              className="px-5 py-2 rounded-md bg-gold text-on-gold text-xs tabular-nums font-semibold hover:bg-ink transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        ) : (
          <div>
            <div className="mb-2 text-xs tabular-nums text-cyan">
              {q.subject || 'General Studies'} &bull; From today's brief
            </div>
            <h4 className="font-sans text-base sm:text-lg font-semibold text-ink mb-4 leading-snug">
              {q.question}
            </h4>

            <div className="space-y-2 mb-5">
              {q.options.map((opt, i) => {
                const isSelected = picked === i;
                const optLetter = String.fromCharCode(65 + i);
                const isCorrect = revealedData?.correct_option === optLetter;
                let optStyle = 'border-line bg-well text-ink hover:border-gold/60';
                if (picked !== null) {
                  if (revealedData) {
                    if (isCorrect) optStyle = 'border-good bg-good/15 text-good';
                    else if (isSelected) optStyle = 'border-bad bg-bad/15 text-bad';
                    else optStyle = 'border-line bg-raised/60 text-ink-3';
                  } else {
                    if (isSelected) optStyle = 'border-gold bg-gold/10 text-ink';
                    else optStyle = 'border-line bg-raised/60 text-ink-3';
                  }
                }
                return (
                  <button
                    key={i}
                    onClick={() => choose(i)}
                    disabled={picked !== null}
                    className={`w-full text-left p-3 rounded-md border text-xs sm:text-sm font-sans transition-colors flex items-start gap-2.5 cursor-pointer disabled:cursor-default ${optStyle}`}
                  >
                    <span className="tabular-nums text-xs font-semibold shrink-0 opacity-70">
                      {optLetter}.
                    </span>
                    <span className="flex-1">{opt}</span>
                  </button>
                );
              })}
            </div>

            {picked !== null && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3.5 rounded-md bg-well border border-line text-xs text-ink-2 mb-4 leading-relaxed"
              >
                <div className="tabular-nums text-xs font-semibold text-gold mb-1">
                  {revealing ? 'Verifying with server…' : (revealedData ? (revealedData.correct_option === String.fromCharCode(65 + (picked ?? 0)) ? '✓ Correct' : '✕ Incorrect') : 'Answer Locked')}
                </div>
                {revealing ? (
                  <p className="m-0 text-ink-3">Contacting evaluation engine…</p>
                ) : (
                  <ConceptInsightRenderer
                    content={revealedData?.explanation || q.explanation}
                    showBadges={false}
                  />
                )}
              </motion.div>
            )}

            <div className="flex justify-end">
              <button
                onClick={next}
                disabled={picked === null}
                className="px-4 py-2 rounded-md bg-gold text-on-gold text-xs tabular-nums font-semibold hover:bg-ink transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {idx + 1 === mcqs.length ? 'See Results' : 'Next Question →'}
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
