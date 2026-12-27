import { useEffect, useMemo, useState } from 'react';
import { Bookmark, Check, ChevronLeft, ChevronRight, Copy, Search, SearchX, X } from 'lucide-react';
import { AnswerOption } from '../arena/AnswerOption';
import { EmptyState } from '../shared';
import { Button, Field, IconButton, Notice, Panel, SearchFilters, Skeleton, fieldClass } from '../ui';
import { SAMPLE_QUESTIONS } from '../../data/observatory';

interface PastQuestion {
  id: string;
  year: number | null;
  era?: string;
  subject: string;
  stem: string;
  options: string[] | Record<string, string>;
  correctKey: string | null;
  key_status?: 'verified' | 'key_unavailable' | 'withdrawn';
  eligibility_tier?: 'scored' | 'reference_only';
  cognitiveType: string;
  trapAnalysis?: string;
}

const PAGE_SIZE = 10;
const BOOKMARKS_KEY = 'tark_observatory_bookmarks';
const LETTERS = ['A', 'B', 'C', 'D'];

const SUBJECTS = [
  ['All', 'All subjects'], ['Polity', 'Polity'], ['Economy', 'Economy'], ['Environment', 'Environment'],
  ['Geography', 'Geography'], ['History', 'History and culture'], ['Science', 'Science and technology'], ['CSAT', 'CSAT'],
];
const RANGES = [
  ['2011-2025', '2011 to 2025'], ['2020-2025', '2020 to 2025'], ['2015-2019', '2015 to 2019'], ['2011-2014', '2011 to 2014'], ['All', 'Every year since 2000'],
];
const YEARS = Array.from({ length: 15 }, (_, i) => String(2025 - i));
/** Years with no cleaned questions to sit, so the practise buttons stay away. */
const READ_ONLY_YEARS = ['2025', '2024', '2020'];
const FORMATS = [
  ['All', 'All types'], ['Direct', 'One fact'], ['Pair-Matching', 'How many are correct'], ['Multi-Statement', 'Statements 1 and 2'], ['Assumption', 'CSAT assumption'],
];

/** Some older papers were recovered without their options, which read "Option A", "Option B". */
function optionsMissing(options: PastQuestion['options'] | undefined): boolean {
  const values = Array.isArray(options) ? options : options ? Object.values(options) : [];
  if (values.length === 0) return true;
  return values.filter((value) => typeof value === 'string' && /^(\(?[a-d]\)?[\s.:-]*)?option\s*[a-d]?$/i.test(value.trim())).length >= 2;
}

const optionList = (options: PastQuestion['options']) => (Array.isArray(options) ? options : Object.values(options || {}));

function readBookmarks(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(BOOKMARKS_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function matches(question: PastQuestion, search: string, subject: string, range: string, format: string) {
  const [from, to] = range === 'All' ? [0, 9999] : range.includes('-') ? range.split('-').map(Number) : [Number(range), Number(range)];
  const text = `${question.stem} ${question.trapAnalysis} ${optionList(question.options).join(' ')}`.toLowerCase();
  return (subject === 'All' || question.subject.toLowerCase().includes(subject.toLowerCase()))
    && question.year >= from && question.year <= to
    && (format === 'All' || question.cognitiveType.toLowerCase().includes(format.toLowerCase()))
    && (!search || text.includes(search.toLowerCase()));
}

export interface ObservatoryPracticeFilter {
  subject: string;
  range?: string;
  format?: string;
  search?: string;
  count?: number;
}

export default function PastQuestions({ onPractice }: { onPractice?: (request: ObservatoryPracticeFilter) => void }) {
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('All');
  const [range, setRange] = useState('2011-2025');
  const [format, setFormat] = useState('All');
  const [includeIncomplete, setIncludeIncomplete] = useState(false);
  const [onlySaved, setOnlySaved] = useState(false);
  const [page, setPage] = useState(1);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [struck, setStruck] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState(readBookmarks);
  const [copied, setCopied] = useState<string | null>(null);

  const [result, setResult] = useState<{ questions: PastQuestion[]; total: number; pages: number } | null>(null);
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          q: search, subject, era: range, cognitiveType: format, quality: includeIncomplete ? 'all' : 'verified', page: String(page), limit: String(PAGE_SIZE),
        });
        const res = await fetch(`/api/analytics/observatory/pyqs?${params}`, { signal: controller.signal });
        const json = res.ok ? await res.json() : null;
        if (!json?.success) throw new Error('No questions returned');
        setResult({ questions: json.data || [], total: json.total || 0, pages: json.totalPages || 1 });
        setOffline(false);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        const questions = SAMPLE_QUESTIONS.filter((question) => matches(question, search, subject, range, format));
        setResult({ questions, total: questions.length, pages: 1 });
        setOffline(true);
      }
      setLoading(false);
    };
    const timer = setTimeout(load, 150);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [search, subject, range, format, includeIncomplete, page]);

  const questions = useMemo(() => {
    let list = result?.questions ?? [];
    if (!includeIncomplete) list = list.filter((question) => !optionsMissing(question.options));
    if (onlySaved) list = list.filter((question) => saved.has(question.id));
    return list;
  }, [result, includeIncomplete, onlySaved, saved]);

  const tally = useMemo(() => {
    let right = 0;
    let wrong = 0;
    for (const question of result?.questions ?? []) {
      const answer = answers[question.id];
      const verifiedKey =
        question.key_status === 'key_unavailable' ||
        question.key_status === 'withdrawn' ||
        question.eligibility_tier === 'reference_only'
          ? null
          : question.correctKey?.toUpperCase() || null;
      if (!answer || !verifiedKey) continue;
      if (answer === verifiedKey) right += 1;
      else wrong += 1;
    }
    return { right, wrong, marks: right * 2 - wrong * 0.66 };
  }, [answers, result]);

  const change = (apply: () => void) => {
    apply();
    setPage(1);
  };
  const reset = () => change(() => {
    setSearch('');
    setSubject('All');
    setRange('2011-2025');
    setFormat('All');
    setOnlySaved(false);
  });

  const toggleSaved = (id: string) => setSaved((previous) => {
    const next = new Set(previous);
    next.has(id) ? next.delete(id) : next.add(id);
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify([...next]));
    } catch {
      /* private browsing */
    }
    return next;
  });

  const copy = async (question: PastQuestion) => {
    const key = question.correctKey ? question.correctKey.toUpperCase() : question.key_status === 'withdrawn' ? 'Withdrawn by UPSC' : 'Key unavailable';
    await navigator.clipboard?.writeText(
      `UPSC Prelims ${question.year ?? 'Year N/A'}, ${question.subject}\n\n${question.stem}\n\n${optionList(question.options).join('\n')}\n\nAnswer: ${key}\n${question.trapAnalysis || ''}`
    );
    setCopied(question.id);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div>
      <SearchFilters
        active={[subject !== SUBJECTS[0][0], range !== RANGES[0][0], format !== FORMATS[0][0], onlySaved, includeIncomplete].filter(Boolean).length}
        search={(
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
        <input
          type="search"
          aria-label="Search past questions"
          placeholder="Search for a topic, an Act or a judgment"
          value={search}
          onChange={(event) => change(() => setSearch(event.target.value))}
          className={`${fieldClass} px-9 [&::-webkit-search-cancel-button]:hidden`}
        />
        {search && <IconButton label="Clear search" icon={X} onClick={() => change(() => setSearch(''))} className="absolute inset-y-0 right-0.5 my-auto" />}
      </div>
        )}
      >
        <Field label="Subject">
          {(id) => <select id={id} value={subject} onChange={(event) => change(() => setSubject(event.target.value))} className={fieldClass}>
            {SUBJECTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>}
        </Field>
        <Field label="Year">
          {(id) => <select id={id} value={range} onChange={(event) => change(() => setRange(event.target.value))} className={fieldClass}>
            {RANGES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            <optgroup label="One year">{YEARS.map((year) => <option key={year} value={year}>{year}</option>)}</optgroup>
          </select>}
        </Field>
        <div className="col-span-2 md:col-span-1">
          <Field label="Type of question">
            {(id) => <select id={id} value={format} onChange={(event) => change(() => setFormat(event.target.value))} className={fieldClass}>
              {FORMATS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>}
          </Field>
        </div>
        <div className="col-span-full flex flex-wrap items-center gap-x-6 text-ui text-ink-2">
          <label className="inline-flex min-h-11 items-center gap-2 md:min-h-8 cursor-pointer">
            <input type="checkbox" checked={onlySaved} onChange={(event) => change(() => setOnlySaved(event.target.checked))} className="size-4 accent-gold" /> Saved only
          </label>
          <label className="inline-flex min-h-11 items-center gap-2 md:min-h-8 cursor-pointer">
            <input type="checkbox" checked={includeIncomplete} onChange={(event) => change(() => setIncludeIncomplete(event.target.checked))} className="size-4 accent-gold" /> Include questions with lost options
          </label>
        </div>
      </SearchFilters>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line pb-3">
        <p role="status" className="text-sm tabular-nums text-ink-2">
          {loading ? 'Looking…' : onlySaved ? `${questions.length} saved on this page` : `${(result?.total ?? 0).toLocaleString('en-IN')} questions`}
          {tally.right + tally.wrong > 0 && (
            <span className="ml-3 text-ink-3">
              You: {tally.right} right, {tally.wrong} wrong, {tally.marks < 0 ? '−' : ''}{Math.abs(tally.marks).toFixed(2)} marks{' '}
              <button type="button" onClick={() => setAnswers({})} className="text-cyan hover:underline cursor-pointer">Start over</button>
            </span>
          )}
        </p>
        {onPractice && !READ_ONLY_YEARS.includes(range) && !loading && !onlySaved && (result?.total ?? 0) > 0 && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              onPractice({
                subject,
                range,
                format,
                search: search.trim() || undefined,
                count: Math.min(10, result?.total ?? 10),
              })
            }
          >
            Practise these
          </Button>
        )}
      </div>

      {offline && !loading && <Notice tone="warn" className="mt-4">The question bank is not answering, so this is a small sample. Try again in a minute.</Notice>}

      {loading && !result ? (
        <div className="mt-5 space-y-4" aria-label="Loading questions">{[0, 1, 2].map((n) => <Skeleton key={n} className="h-64 rounded-lg" />)}</div>
      ) : questions.length === 0 ? (
        <div className="mt-5"><EmptyState icon={SearchX} title="No questions match" description="Try fewer words, or widen the years." actionText="Clear everything" onAction={reset} /></div>
      ) : (
        <ol className={`mt-5 space-y-5 transition-opacity duration-150 ${loading ? 'opacity-50' : ''}`}>
          {questions.map((question) => {
            const answer = answers[question.id];
            const key = (question.correctKey || '').toUpperCase();
            const lost = optionsMissing(question.options);
            return (
              <li key={question.id}>
                <Panel className="px-5 py-4 md:px-7 md:py-6">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-ui tabular-nums text-ink-3"><span className="text-ink-2">Prelims {question.year}</span>, {question.subject}</p>
                    <div className="-my-1 -mr-2 flex">
                      <IconButton label={copied === question.id ? 'Copied' : 'Copy question'} icon={copied === question.id ? Check : Copy} onClick={() => copy(question)} />
                      <IconButton label={saved.has(question.id) ? 'Remove from saved' : 'Save question'} icon={Bookmark} pressed={saved.has(question.id)} onClick={() => toggleSaved(question.id)} />
                    </div>
                  </div>
                  <p className="mt-2 max-w-[70ch] whitespace-pre-line font-serif text-lg leading-relaxed text-ink">{question.stem}</p>
                  {lost ? (
                    <p className="mt-4 text-sm text-ink-3">The options for this older paper could not be recovered. It is here to show what was asked.</p>
                  ) : (
                    <div role="radiogroup" aria-label={`Options, Prelims ${question.year}`} className="mt-4 grid gap-2 md:grid-cols-2">
                      {optionList(question.options).slice(0, 4).map((option, index) => {
                        const letter = LETTERS[index];
                        const strikeId = `${question.id}:${letter}`;
                        return (
                          <AnswerOption
                            key={letter}
                            optionKey={letter}
                            optionVal={String(option)}
                            isSelected={answer === letter}
                            isQuestionLocked={answer !== undefined}
                            isOptionCorrect={letter === key}
                            isStruck={struck.has(strikeId)}
                            onSelect={(id) => setAnswers((previous) => ({ ...previous, [question.id]: id }))}
                            onToggleStrike={() => setStruck((previous) => {
                              const next = new Set(previous);
                              next.has(strikeId) ? next.delete(strikeId) : next.add(strikeId);
                              return next;
                            })}
                          />
                        );
                      })}
                    </div>
                  )}
                  {answer && !lost && (
                    <div role="status" className="mt-4 border-t border-line pt-4">
                      {!key || question.key_status === 'key_unavailable' || question.key_status === 'withdrawn' ? (
                        <p className="text-sm font-semibold text-ink-2">
                          {question.key_status === 'withdrawn'
                            ? 'Withdrawn by UPSC — excluded from scored evaluation.'
                            : 'Official UPSC final key unavailable — reference only (excluded from score).'}
                        </p>
                      ) : (
                        <p className={`text-sm font-semibold ${answer === key ? 'text-good' : 'text-bad'}`}>{answer === key ? 'Right.' : `Not this one. The answer is ${key}.`}</p>
                      )}
                      {question.trapAnalysis && <p className="mt-1 max-w-[70ch] whitespace-pre-line text-base leading-relaxed text-ink-2">{question.trapAnalysis}</p>}
                      {onPractice && !READ_ONLY_YEARS.includes(range) && (
                        <Button
                          size="sm"
                          className="mt-3"
                          onClick={() =>
                            onPractice({
                              subject: subject !== 'All' ? subject : question.subject,
                              range,
                              format,
                              search: search.trim() || undefined,
                              count: 10,
                            })
                          }
                        >
                          Practise 10 like this
                        </Button>
                      )}
                    </div>
                  )}
                </Panel>
              </li>
            );
          })}
        </ol>
      )}

      {result && result.pages > 1 && !onlySaved && (
        <nav aria-label="Pages of questions" className="mt-6 flex items-center justify-between">
          <Button icon={ChevronLeft} disabled={page === 1 || loading} onClick={() => { setPage(page - 1); window.scrollTo({ top: 0 }); }}>Previous</Button>
          <span className="text-ui tabular-nums text-ink-3">Page {page} of {result.pages}</span>
          <Button iconRight={ChevronRight} disabled={page >= result.pages || loading} onClick={() => { setPage(page + 1); window.scrollTo({ top: 0 }); }}>Next</Button>
        </nav>
      )}
    </div>
  );
}
