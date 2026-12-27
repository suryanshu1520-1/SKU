import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import { normalizeStemMarkdown } from '../exam/lib/itemLayout';
import {
  normalizeArchiveTableMarkdown, parseArchive, parseOverview, practicePaper,
  type ArchiveQuestion, type PracticePaper, type PsycheOverview, type TopicRow,
} from '../../lib/examiner-psyche-view';
import { normalizeObservatorySubject } from '../../lib/observatory-routing';
import { Button, Field, Notice, Panel, SectionHeading, Skeleton, fieldClass } from '../ui';

export type PsycheRequest<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T };

export interface PsycheOverviewState {
  request: PsycheRequest<PsycheOverview>;
  retry: () => void;
}

export type PractiseHandler = (paper: PracticePaper) => void;

const body = 'max-w-[68ch] text-sm leading-relaxed text-ink-2';

/** Loads and parses one read-only analytics response, with a way to try again. */
export function usePsycheRequest<T>(url: string | null, parse: (value: unknown) => T): [PsycheRequest<T>, () => void] {
  const [request, setRequest] = useState<PsycheRequest<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    setRequest({ status: 'loading' });
    fetch(url, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((value) => !controller.signal.aborted && setRequest({ status: 'ready', data: parse(value) }))
      .catch(() => !controller.signal.aborted && setRequest({ status: 'error' }));
    return () => controller.abort();
  }, [url, attempt]);
  return [request, () => setAttempt((n) => n + 1)];
}

export function usePsycheOverview(): PsycheOverviewState {
  const [request, retry] = usePsycheRequest('/api/analytics/examiner-psyche/overview', parseOverview);
  return { request, retry };
}

export function PsycheLoading({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-label="Loading">
      {Array.from({ length: rows }, (_, n) => <Skeleton key={n} className="h-16" />)}
    </div>
  );
}

export function PsycheFailed({ retry }: { retry: () => void }) {
  return (
    <Notice tone="bad" role="alert">
      This did not load.{' '}
      <button type="button" onClick={retry} className="font-medium text-cyan hover:underline cursor-pointer">
        Try again
      </button>
    </Notice>
  );
}

export function PsycheEmpty({ children }: { children: ReactNode }) {
  return <p role="status" className="py-8 text-center text-sm text-ink-2">{children}</p>;
}

export function PractisePaperButton({ paper, onPractise }: { paper: unknown; onPractise?: PractiseHandler }) {
  const target = practicePaper(paper);
  if (!target || !onPractise) return null;
  return <Button size="sm" className="justify-self-start" onClick={() => onPractise(target)}>Practise</Button>;
}

function ArchiveQuestionCard({ question }: { question: ArchiveQuestion }) {
  const [showKey, setShowKey] = useState(false);
  const about = [
    question.stage === 'prelims' ? 'Prelims' : 'Mains',
    question.year?.toString(),
    question.paper,
    question.marks !== null ? `${question.marks} marks` : '',
  ].filter(Boolean).join(', ');

  return (
    <article className="border-t border-line py-5" aria-label={about}>
      <p className="text-ui tabular-nums text-ink-3">{about}</p>
      <div className="mt-2 max-w-[68ch] space-y-3 font-serif text-lg leading-relaxed text-ink [&_ol]:list-decimal [&_ol]:pl-6 [&_td]:border [&_td]:border-line [&_td]:px-3 [&_td]:py-1.5 [&_th]:border [&_th]:border-line [&_th]:px-3 [&_th]:py-1.5">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeSanitize]}
          skipHtml
          disallowedElements={['img']}
          components={{
            table: ({ children }) => (
              <div role="region" aria-label="Table in the question" tabIndex={0} className="custom-scrollbar overflow-x-auto text-base">
                <table className="border-collapse">{children}</table>
              </div>
            ),
          }}
        >
          {normalizeStemMarkdown(normalizeArchiveTableMarkdown(question.prompt))}
        </ReactMarkdown>
      </div>
      {question.options.length > 0 && (
        <ol aria-label="Options" className="mt-3 space-y-1.5 text-sm">
          {question.options.map((option) => {
            const correct = showKey && option.key === question.answerKey;
            return (
              <li key={option.key} className={`flex gap-3 ${correct ? 'font-semibold text-good' : 'text-ink-2'}`}>
                <span className="w-4 shrink-0 text-ink-3">{option.key}</span>
                {option.text}
              </li>
            );
          })}
        </ol>
      )}
      {question.stage === 'prelims' && (question.answerKey ? (
        <div className="mt-3 flex items-center gap-3 text-sm">
          <Button size="sm" aria-expanded={showKey} onClick={() => setShowKey(!showKey)}>
            {showKey ? 'Hide the answer' : 'Show the answer'}
          </Button>
          <span role="status" className="text-ink">{showKey && question.answerKey}</span>
        </div>
      ) : (
        <p className="mt-3 text-ui text-ink-3">We don’t have an answer key for this one.</p>
      ))}
      {question.stage === 'mains' && question.notes.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="max-md:py-2.5 font-medium text-cyan cursor-pointer hover:underline">Notes for answering</summary>
          <ul className="mt-2 max-w-[65ch] list-disc space-y-1.5 pl-5 leading-relaxed text-ink-2">
            {question.notes.map((note) => <li key={note}>{note}</li>)}
          </ul>
        </details>
      )}
    </article>
  );
}

function RelatedQuestions({ nodeId }: { nodeId: string }) {
  const [request, retry] = usePsycheRequest(`/api/analytics/examiner-psyche/node/${encodeURIComponent(nodeId)}`, parseArchive);
  const [stage, setStage] = useState('');
  const [year, setYear] = useState('');

  if (request.status === 'loading') {
    return (
      <div className="space-y-3 pt-3" aria-label="Loading questions">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    );
  }
  if (request.status === 'error') return <div className="pt-3"><PsycheFailed retry={retry} /></div>;

  const questions = request.data;
  if (questions.length === 0) return <PsycheEmpty>No past questions on this topic yet.</PsycheEmpty>;

  const years = [...new Set(questions.flatMap((question) => question.year ?? []))].sort((a, b) => b - a);
  const shown = questions.filter(
    (question) => (!stage || question.stage === stage) && (!year || String(question.year) === year)
  );

  return (
    <div className="pt-3">
      <p className="text-ui text-ink-3">Matched to this topic by software, so a few may be off the mark.</p>
      <div className="my-3 grid grid-cols-2 gap-3 sm:max-w-sm">
        <Field label="Stage">
          {(id) => (
            <select id={id} value={stage} onChange={(event) => setStage(event.target.value)} className={fieldClass}>
              <option value="">Both</option>
              <option value="prelims">Prelims</option>
              <option value="mains">Mains</option>
            </select>
          )}
        </Field>
        <Field label="Year">
          {(id) => (
            <select id={id} value={year} onChange={(event) => setYear(event.target.value)} className={fieldClass}>
              <option value="">Any year</option>
              {years.map((item) => <option key={item}>{item}</option>)}
            </select>
          )}
        </Field>
      </div>
      {shown.length > 0
        ? shown.map((question) => <ArchiveQuestionCard key={`${question.stage}-${question.id}`} question={question} />)
        : <PsycheEmpty>None from that stage and year.</PsycheEmpty>}
    </div>
  );
}

export function TopicArchiveRow({ topic, onPractise }: { topic: TopicRow; onPractise?: PractiseHandler }) {
  const [open, setOpen] = useState(false);
  const facts = [
    topic.paper,
    topic.prelims !== null && `${topic.prelims} in Prelims`,
    topic.mains !== null && `${topic.mains} in Mains`,
    topic.lastYear !== null && `last in ${topic.lastYear}`,
  ].filter(Boolean).join(', ');

  return (
    <details className="group px-5 md:px-6" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="flex list-none items-center justify-between gap-4 py-3.5 cursor-pointer hover:text-gold [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-base font-medium text-ink">{topic.title}</span>
          {facts && <span className="block text-ui tabular-nums text-ink-3">{facts}</span>}
        </span>
        <ChevronDown className="size-4 shrink-0 text-ink-3 transition-transform duration-150 group-open:rotate-180" />
      </summary>
      <div className="pb-4">
        <PractisePaperButton paper={topic.paper} onPractise={onPractise} />
        {open && <RelatedQuestions nodeId={topic.id} />}
      </div>
    </details>
  );
}

export function PsycheBySubject({
  psyche,
  activeSubject,
  onSelectSubject,
  onPractise,
}: {
  psyche: PsycheOverviewState;
  activeSubject?: string;
  onSelectSubject?: (subject: string) => void;
  onPractise?: PractiseHandler;
}) {
  const { request, retry } = psyche;
  return (
    <section>
      <SectionHeading
        title="Questions by subject"
        description="How many past questions we hold for each. This is our collection, not the weight of the exam."
      />
      {request.status === 'loading' ? <PsycheLoading rows={4} />
        : request.status === 'error' ? <PsycheFailed retry={retry} />
        : request.data.subjects.length === 0 ? <Panel className="px-5"><PsycheEmpty>No counts came back.</PsycheEmpty></Panel>
        : (() => {
            const most = Math.max(1, ...request.data.subjects.map((subject) => subject.count));
            return (
              <Panel>
                <ul className="divide-y divide-line">
                  {request.data.subjects.map((subject) => {
                    const mapped = normalizeObservatorySubject(subject.subject);
                    const canBrowse = Boolean(onSelectSubject && mapped !== 'All');
                    const isActive = activeSubject && activeSubject !== 'All' && mapped === activeSubject;
                    return (
                      <li key={subject.subject} className={`grid items-center gap-x-6 gap-y-3 px-5 py-4 md:px-6 sm:grid-cols-[1fr_auto] ${isActive ? 'bg-raised/40' : ''}`}>
                        <div>
                          <div className="flex items-baseline justify-between gap-4">
                            <h3 className="text-base font-medium text-ink">{subject.subject}</h3>
                            <span className="text-sm tabular-nums text-ink-2">{subject.count.toLocaleString('en-IN')}</span>
                          </div>
                          <div aria-hidden="true" className="mt-1.5 h-1 rounded-full bg-raised">
                            <div className="h-full rounded-full bg-gold" style={{ width: `${(subject.count / most) * 100}%` }} />
                          </div>
                          {subject.focus && <p className="mt-2 text-ui leading-relaxed text-ink-3">{subject.focus}</p>}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {canBrowse && (
                            <Button size="sm" variant="quiet" onClick={() => onSelectSubject?.(mapped)}>
                              View questions
                            </Button>
                          )}
                          <PractisePaperButton paper={subject.paper} onPractise={onPractise} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Panel>
            );
          })()}
    </section>
  );
}

export function PsycheFormats({ psyche }: { psyche: PsycheOverviewState }) {
  const { request, retry } = psyche;
  return (
    <section>
      <SectionHeading
        title="How the format has changed"
        description="What each change asks of your preparation."
      />
      {request.status === 'loading' ? <PsycheLoading rows={3} />
        : request.status === 'error' ? <PsycheFailed retry={retry} />
        : request.data.formats.length === 0 ? <Panel className="px-5"><PsycheEmpty>Nothing came back.</PsycheEmpty></Panel>
        : (
          <Panel>
            <ol className="divide-y divide-line">
              {request.data.formats.map((format) => (
                <li key={format.title} className="grid gap-x-8 gap-y-1 px-5 py-4 md:px-6 sm:grid-cols-[9rem_1fr]">
                  <h3 className="text-base font-medium tabular-nums text-gold">{format.span || format.title}</h3>
                  <div>
                    <p className="text-base font-medium text-ink">{format.pivot || format.title}</p>
                    {format.takeaway && <p className={`mt-1 ${body}`}>{format.takeaway}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </Panel>
        )}
    </section>
  );
}

export function PsycheCsat({ psyche, onPractise }: { psyche: PsycheOverviewState; onPractise?: PractiseHandler }) {
  const { request, retry } = psyche;
  return (
    <section>
      <SectionHeading
        title="CSAT"
        description="What to work on for comprehension, numbers and logic."
        actions={<PractisePaperButton paper="CSAT" onPractise={onPractise} />}
      />
      {request.status === 'loading' ? <PsycheLoading rows={3} />
        : request.status === 'error' ? <PsycheFailed retry={retry} />
        : request.data.csat.length === 0 ? <Panel className="px-5"><PsycheEmpty>Nothing came back.</PsycheEmpty></Panel>
        : (
          <Panel>
            <div className="divide-y divide-line">
              {request.data.csat.map((guide) => (
                <section key={guide.title} className="px-5 py-4 md:px-6">
                  <h3 className="text-base font-medium text-ink">{guide.title}</h3>
                  {guide.focus && <p className={`mt-1 ${body}`}>{guide.focus}</p>}
                  {guide.approach && <p className={`mt-2 ${body}`}>{guide.approach}</p>}
                </section>
              ))}
            </div>
          </Panel>
        )}
    </section>
  );
}

export function PsycheBothSides({ psyche }: { psyche: PsycheOverviewState }) {
  const { request, retry } = psyche;
  const [index, setIndex] = useState(0);
  const perspectives = request.status === 'ready' ? request.data.perspectives : [];
  const guide = perspectives[index] ?? perspectives[0];

  return (
    <section>
      <SectionHeading
        title="Argue both sides"
        description="Read two views, then build an answer that meets both."
        actions={guide && (
          <select
            aria-label="Question"
            value={Math.min(index, Math.max(0, perspectives.length - 1))}
            onChange={(event) => setIndex(Number(event.target.value))}
            className={`${fieldClass} sm:!w-72`}
          >
            {perspectives.map((item, itemIndex) => (
              <option key={item.title} value={itemIndex}>{item.title}</option>
            ))}
          </select>
        )}
      />
      {request.status === 'loading' ? <PsycheLoading rows={3} />
        : request.status === 'error' ? <PsycheFailed retry={retry} />
        : !guide ? <Panel className="px-5"><PsycheEmpty>Nothing came back.</PsycheEmpty></Panel>
        : (
          <Panel className="p-5 md:p-7">
            <article key={guide.title} className="page-enter">
              <h3 className="font-serif text-2xl font-medium leading-snug text-ink">{guide.title}</h3>
              {guide.papers.length > 0 && <p className="mt-1 text-ui text-ink-3">{guide.papers.join(', ')}</p>}
              <div className="mt-4 grid gap-6 md:grid-cols-2 md:gap-8">
                <section>
                  <h4 className="text-sm font-semibold text-ink">One view</h4>
                  <p className={`mt-1 ${body}`}>{guide.thesis}</p>
                </section>
                <section>
                  <h4 className="text-sm font-semibold text-ink">The other</h4>
                  <p className={`mt-1 ${body}`}>{guide.antithesis}</p>
                </section>
              </div>
              {guide.synthesis && (
                <section className="mt-6 border-t border-line pt-4">
                  <h4 className="text-sm font-semibold text-ink">Bringing them together</h4>
                  <p className="mt-1 max-w-[65ch] font-serif text-lg leading-relaxed text-ink">{guide.synthesis}</p>
                </section>
              )}
            </article>
          </Panel>
        )}
    </section>
  );
}
