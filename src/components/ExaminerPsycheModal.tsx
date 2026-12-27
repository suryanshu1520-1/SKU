import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import { normalizeStemMarkdown } from './exam/lib/itemLayout';
import {
  formatOperatorLabel, normalizeArchiveTableMarkdown, parseNodeDetail, parseOverview, practicePaper,
  type ArchiveQuestion, type PracticePaper, type PsycheOverview, type TopicRow,
} from '../lib/examiner-psyche-view';
import { CoverageBadges } from './observatory/CoverageBadges';
import { Badge, Button, Dialog, Field, Notice, SectionHeading, Segmented, Skeleton, Tabs, fieldClass } from './ui';

interface ExaminerPsycheModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLaunchPractice?: (subjectCategory: string) => void;
  onNavigateArena?: () => void;
}

const SECTIONS = [
  { id: 'bank', label: 'By subject' },
  { id: 'formats', label: 'Formats' },
  { id: 'wording', label: 'Wording' },
  { id: 'patterns', label: 'Topics' },
  { id: 'recurring', label: 'Worth revisiting' },
  { id: 'csat', label: 'CSAT' },
  { id: 'perspectives', label: 'Both sides' },
  { id: 'directives', label: 'Directive words' },
] as const;
type SectionId = typeof SECTIONS[number]['id'];
type Request<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T };
type Practise = (paper: PracticePaper) => void;

const body = 'max-w-[68ch] text-sm leading-relaxed text-ink-2';

/** Loads and parses one read-only analytics response, with a way to try again. */
function useRequest<T>(url: string | null, parse: (value: unknown) => T): [Request<T>, () => void] {
  const [request, setRequest] = useState<Request<T>>({ status: 'loading' });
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

function Failed({ retry }: { retry: () => void }) {
  return <Notice tone="bad" role="alert">This did not load. <button type="button" onClick={retry} className="font-medium text-cyan hover:underline cursor-pointer">Try again</button></Notice>;
}

const Nothing = ({ children }: { children: ReactNode }) => <p role="status" className="py-8 text-center text-sm text-ink-2">{children}</p>;

function PractiseButton({ paper, onPractise }: { paper: unknown; onPractise?: Practise }) {
  const target = practicePaper(paper);
  if (!target || !onPractise) return null;
  return <Button size="sm" className="justify-self-start" onClick={() => onPractise(target)}>Practise</Button>;
}

function Question({ question }: { question: ArchiveQuestion }) {
  const [showKey, setShowKey] = useState(false);
  const about = [question.stage === 'prelims' ? 'Prelims' : 'Mains', question.year?.toString(), question.paper, question.marks !== null ? `${question.marks} marks` : ''].filter(Boolean).join(', ');
  return (
    <article className="border-t border-line py-5" aria-label={about}>
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-ui tabular-nums text-ink-3">{about}</p>
        {question.primaryOperator && <Badge tone="warn">{formatOperatorLabel(question.primaryOperator)}</Badge>}
        {question.statutoryAnchor && <Badge tone="neutral">{question.statutoryAnchor}</Badge>}
      </div>
      <div className="mt-2 max-w-[68ch] space-y-3 font-serif text-lg leading-relaxed text-ink [&_ol]:list-decimal [&_ol]:pl-6 [&_td]:border [&_td]:border-line [&_td]:px-3 [&_td]:py-1.5 [&_th]:border [&_th]:border-line [&_th]:px-3 [&_th]:py-1.5">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeSanitize]}
          skipHtml
          disallowedElements={['img']}
          components={{ table: ({ children }) => <div role="region" aria-label="Table in the question" tabIndex={0} className="custom-scrollbar overflow-x-auto text-base"><table className="border-collapse">{children}</table></div> }}
        >
          {normalizeStemMarkdown(normalizeArchiveTableMarkdown(question.prompt))}
        </ReactMarkdown>
      </div>
      {question.options.length > 0 && (
        <ol aria-label="Options" className="mt-3 space-y-1.5 text-sm">
          {question.options.map((option) => {
            const correct = showKey && option.key === question.answerKey;
            return <li key={option.key} className={`flex gap-3 ${correct ? 'font-semibold text-good' : 'text-ink-2'}`}><span className="w-4 shrink-0 text-ink-3">{option.key}</span>{option.text}</li>;
          })}
        </ol>
      )}
      {question.stage === 'prelims' && (question.answerKey ? (
        <div className="mt-3 flex items-center gap-3 text-sm">
          <Button size="sm" aria-expanded={showKey} onClick={() => setShowKey(!showKey)}>{showKey ? 'Hide the answer' : 'Show the answer'}</Button>
          <span role="status" className="text-ink">{showKey && question.answerKey}</span>
        </div>
      ) : <p className="mt-3 text-ui text-ink-3">We don’t have an answer key for this one.</p>)}
      {question.stage === 'mains' && question.notes.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="max-md:py-2.5 font-medium text-cyan cursor-pointer hover:underline">Notes for answering</summary>
          <ul className="mt-2 max-w-[65ch] list-disc space-y-1.5 pl-5 leading-relaxed text-ink-2">{question.notes.map((note) => <li key={note}>{note}</li>)}</ul>
        </details>
      )}
    </article>
  );
}

function RelatedQuestions({ nodeId }: { nodeId: string }) {
  const [request, retry] = useRequest(`/api/analytics/examiner-psyche/node/${encodeURIComponent(nodeId)}`, parseNodeDetail);
  const [stage, setStage] = useState('');
  const [year, setYear] = useState('');
  if (request.status === 'loading') return <div className="space-y-3 pt-3" aria-label="Loading questions"><Skeleton className="h-24" /><Skeleton className="h-24" /></div>;
  if (request.status === 'error') return <div className="pt-3"><Failed retry={retry} /></div>;
  const detail = request.data;
  const questions = detail.questions;
  const operatorHeader = (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      {detail.dominantOperator ? (
        <Badge tone="gold">Dominant trap: {formatOperatorLabel(detail.dominantOperator)}</Badge>
      ) : (
        <Badge tone="neutral">Trap operator: Unverified (insufficient tagged sample)</Badge>
      )}
    </div>
  );
  if (questions.length === 0) return <div className="pt-3">{operatorHeader}<Nothing>No past questions on this topic yet.</Nothing></div>;
  const years = [...new Set(questions.flatMap((question) => question.year ?? []))].sort((a, b) => b - a);
  const shown = questions.filter((question) => (!stage || question.stage === stage) && (!year || String(question.year) === year));
  return (
    <div className="pt-3">
      {operatorHeader}
      <p className="text-ui text-ink-3">Matched to this topic by deterministic syllabus rules; unverified items are staged for key review.</p>
      <div className="my-3 grid grid-cols-2 gap-3 sm:max-w-sm">
        <Field label="Stage">{(id) => <select id={id} value={stage} onChange={(event) => setStage(event.target.value)} className={fieldClass}><option value="">Both</option><option value="prelims">Prelims</option><option value="mains">Mains</option></select>}</Field>
        <Field label="Year">{(id) => <select id={id} value={year} onChange={(event) => setYear(event.target.value)} className={fieldClass}><option value="">Any year</option>{years.map((item) => <option key={item}>{item}</option>)}</select>}</Field>
      </div>
      {shown.length > 0 ? shown.map((question) => <Question key={`${question.stage}-${question.id}`} question={question} />) : <Nothing>None from that stage and year.</Nothing>}
    </div>
  );
}

function Topic({ topic, onPractise }: { topic: TopicRow; onPractise?: Practise }) {
  const [open, setOpen] = useState(false);
  const facts = [topic.paper, topic.prelims !== null && `${topic.prelims} in Prelims`, topic.mains !== null && `${topic.mains} in Mains`, topic.lastYear !== null && `last in ${topic.lastYear}`].filter(Boolean).join(', ');
  return (
    <details className="group" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="flex list-none items-center justify-between gap-4 py-3 cursor-pointer hover:text-gold [&::-webkit-details-marker]:hidden">
        <span className="min-w-0"><span className="block text-base font-medium text-ink">{topic.title}</span>{facts && <span className="block text-ui tabular-nums text-ink-3">{facts}</span>}</span>
        <ChevronDown className="size-4 shrink-0 text-ink-3 transition-transform duration-150 group-open:rotate-180" />
      </summary>
      <div className="pb-4"><PractiseButton paper={topic.paper} onPractise={onPractise} />{open && <RelatedQuestions nodeId={topic.id} />}</div>
    </details>
  );
}

function BySubject({ data, onPractise }: { data: PsycheOverview; onPractise?: Practise }) {
  const most = Math.max(1, ...data.subjects.map((subject) => subject.count));
  return (
    <>
      <SectionHeading title="Questions by subject" description="How many past questions we hold for each. This is our collection, not the weight of the exam." />
      {data.subjects.length === 0 ? <Nothing>No counts came back.</Nothing> : (
        <ul className="divide-y divide-line">
          {data.subjects.map((subject) => (
            <li key={subject.subject} className="grid items-center gap-x-6 gap-y-2 py-4 sm:grid-cols-[1fr_auto]">
              <div>
                <div className="flex items-baseline justify-between gap-4"><h3 className="text-base font-medium text-ink">{subject.subject}</h3><span className="text-sm tabular-nums text-ink-2">{subject.count.toLocaleString('en-IN')}</span></div>
                <div aria-hidden="true" className="mt-1.5 h-1 rounded-full bg-raised"><div className="h-full rounded-full bg-gold" style={{ width: `${(subject.count / most) * 100}%` }} /></div>
                {subject.focus && <p className="mt-2 text-ui leading-relaxed text-ink-3">{subject.focus}</p>}
              </div>
              <PractiseButton paper={subject.paper} onPractise={onPractise} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Formats({ data }: { data: PsycheOverview }) {
  return (
    <>
      <SectionHeading title="How the format has changed" description="What each change asks of your preparation." />
      {data.formats.length === 0 ? <Nothing>Nothing came back.</Nothing> : (
        <ol className="divide-y divide-line">
          {data.formats.map((format) => (
            <li key={format.title} className="grid gap-x-8 gap-y-1 py-4 sm:grid-cols-[8rem_1fr]">
              <h3 className="text-base font-medium tabular-nums text-gold">{format.span || format.title}</h3>
              <div><p className="text-base font-medium text-ink">{format.pivot || format.title}</p>{format.takeaway && <p className={`mt-1 ${body}`}>{format.takeaway}</p>}</div>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

function Wording({ data }: { data: PsycheOverview }) {
  return (
    <>
      <SectionHeading title="Words that change a statement" description="How often statements with each word turned out true. No word decides an answer on its own." />
      {data.qualifiers.length === 0 ? <Nothing>No samples came back.</Nothing> : (
        <>
          <div className="grid gap-8 md:grid-cols-2">
            {(['absolute', 'qualified'] as const).map((group) => {
              const rows = data.qualifiers.filter((row) => row.group === group);
              return rows.length > 0 && (
                <table key={group} className="w-full self-start text-left text-sm tabular-nums">
                  <caption className="mb-2 text-left text-base font-semibold text-ink">{group === 'absolute' ? 'Absolute words' : 'Careful words'}</caption>
                  <thead><tr className="border-b border-line-strong text-ui text-ink-3"><th scope="col" className="py-2 font-medium">Word</th><th scope="col" className="py-2 text-right font-medium">Statements</th><th scope="col" className="py-2 text-right font-medium">True</th></tr></thead>
                  <tbody>{rows.map((row) => <tr key={row.token} className="border-b border-line"><th scope="row" className="py-2 font-medium text-ink">{row.token}</th><td className="py-2 text-right text-ink-2">{row.sampleSize.toLocaleString('en-IN')}</td><td className="py-2 text-right text-ink">{row.truePct === null ? '–' : `${row.truePct}%`}</td></tr>)}</tbody>
                </table>
              );
            })}
          </div>
          <p className={`mt-6 ${body}`}>“1 only” in an answer option just picks a statement. It does not make the statement itself absolute.</p>
        </>
      )}
    </>
  );
}

function Topics({ data, onPractise }: { data: PsycheOverview; onPractise?: Practise }) {
  const [group, setGroup] = useState<'core' | 'dormant'>('core');
  const [paper, setPaper] = useState('');
  const [query, setQuery] = useState('');
  const topics = group === 'core' ? data.coreTopics : data.dormantTopics;
  const papers = [...new Set([...data.coreTopics, ...data.dormantTopics].map((topic) => topic.paper).filter(Boolean))].sort();
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return topics.filter((topic) => (!paper || topic.paper === paper) && (!needle || topic.title.toLowerCase().includes(needle)));
  }, [topics, paper, query]);
  return (
    <>
      <SectionHeading title="Topics in past papers" description="Open one to read its questions. A gap in our records does not predict the next paper." />
      <div className="mb-3 grid gap-3 sm:grid-cols-[auto_1fr_9rem]">
        <Segmented<'core' | 'dormant'> label="Which topics" value={group} onChange={setGroup} items={[{ id: 'core', label: 'Asked often' }, { id: 'dormant', label: 'Not lately' }]} />
        <input type="search" aria-label="Find a topic" placeholder="Find a topic" value={query} onChange={(event) => setQuery(event.target.value)} className={fieldClass} />
        <select aria-label="Paper" value={paper} onChange={(event) => setPaper(event.target.value)} className={fieldClass}><option value="">Any paper</option>{papers.map((item) => <option key={item}>{item}</option>)}</select>
      </div>
      {shown.length > 0 ? <div className="divide-y divide-line">{shown.map((topic) => <Topic key={`${group}-${topic.id}`} topic={topic} onPractise={onPractise} />)}</div> : <Nothing>No topic matches.</Nothing>}
    </>
  );
}

function Revisit({ data, onPractise }: { data: PsycheOverview; onPractise?: Practise }) {
  return (
    <>
      <SectionHeading title="Worth revisiting" description="Our pick of themes that catch people out more than once." />
      {data.recurringTopics.length > 0
        ? <div className="divide-y divide-line">{data.recurringTopics.map((topic) => <Topic key={topic.id} topic={{ ...topic, prelims: null, mains: null, lastYear: null }} onPractise={onPractise} />)}</div>
        : <Nothing>Nothing came back.</Nothing>}
    </>
  );
}

function Csat({ data, onPractise }: { data: PsycheOverview; onPractise?: Practise }) {
  return (
    <>
      <SectionHeading title="CSAT" description="What to work on for comprehension, numbers and logic." actions={<PractiseButton paper="CSAT" onPractise={onPractise} />} />
      {data.csat.length === 0 ? <Nothing>Nothing came back.</Nothing> : (
        <div className="divide-y divide-line">
          {data.csat.map((guide) => <section key={guide.title} className="py-4"><h3 className="text-base font-medium text-ink">{guide.title}</h3>{guide.focus && <p className={`mt-1 ${body}`}>{guide.focus}</p>}{guide.approach && <p className={`mt-2 ${body}`}>{guide.approach}</p>}</section>)}
        </div>
      )}
    </>
  );
}

function Pick({ label, titles, value, onChange }: { label: string; titles: string[]; value: number; onChange: (value: number) => void }) {
  return <select aria-label={label} value={value} onChange={(event) => onChange(Number(event.target.value))} className={`${fieldClass} sm:!w-72`}>{titles.map((title, index) => <option key={title} value={index}>{title}</option>)}</select>;
}

function BothSides({ data }: { data: PsycheOverview }) {
  const [index, setIndex] = useState(0);
  const guide = data.perspectives[index];
  return (
    <>
      <SectionHeading
        title="Argue both sides"
        description="Qualitative editorial framework: read two views, then build an answer that meets both."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">Editorial rubric</Badge>
            {guide && <Pick label="Question" titles={data.perspectives.map((item) => item.title)} value={index} onChange={setIndex} />}
          </div>
        }
      />
      {!guide ? <Nothing>Nothing came back.</Nothing> : (
        <article key={guide.title} className="page-enter">
          <h3 className="font-serif text-2xl font-medium leading-snug text-ink">{guide.title}</h3>
          {guide.papers.length > 0 && <p className="mt-1 text-ui text-ink-3">{guide.papers.join(', ')}</p>}
          <div className="mt-4 grid gap-6 md:grid-cols-2 md:gap-8">
            <section><h4 className="text-sm font-semibold text-ink">One view</h4><p className={`mt-1 ${body}`}>{guide.thesis}</p></section>
            <section><h4 className="text-sm font-semibold text-ink">The other</h4><p className={`mt-1 ${body}`}>{guide.antithesis}</p></section>
          </div>
          {guide.synthesis && <section className="mt-6 border-t border-line pt-4"><h4 className="text-sm font-semibold text-ink">Bringing them together</h4><p className="mt-1 max-w-[65ch] font-serif text-lg leading-relaxed text-ink">{guide.synthesis}</p></section>}
        </article>
      )}
    </>
  );
}

function Directives({ data }: { data: PsycheOverview }) {
  const [index, setIndex] = useState(0);
  const guide = data.directives[index];
  return (
    <>
      <SectionHeading
        title="Directive words"
        description="Qualitative editorial rubric: let the first word of a Mains question shape the answer."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">Editorial rubric</Badge>
            {guide && <Pick label="Directive" titles={data.directives.map((item) => item.title)} value={index} onChange={setIndex} />}
          </div>
        }
      />
      {!guide ? <Nothing>Nothing came back.</Nothing> : (
        <article key={guide.title} className="page-enter">
          <h3 className="font-serif text-2xl font-medium leading-snug text-ink">{guide.title}</h3>
          {guide.intent && <p className={`mt-2 ${body}`}>{guide.intent}</p>}
          {guide.steps.length > 0 && <ol className="mt-4 max-w-[65ch] list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink marker:text-ink-3">{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol>}
          {guide.pitfall && <p className={`mt-4 ${body}`}><strong className="font-semibold text-ink">Avoid:</strong> {guide.pitfall}</p>}
        </article>
      )}
    </>
  );
}

export function ExaminerPsycheModal({ isOpen, onClose, onLaunchPractice, onNavigateArena }: ExaminerPsycheModalProps) {
  const [section, setSection] = useState<SectionId>('bank');
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    contentRef.current?.parentElement?.scrollTo({ top: 0 });
  }, [section]);
  const [request, retry] = useRequest(isOpen ? '/api/analytics/examiner-psyche/overview' : null, parseOverview);
  const leaveFor = <T extends unknown[]>(go?: (...args: T) => void) => go && ((...args: T) => { onClose(); go(...args); });
  const onPractise = leaveFor(onLaunchPractice);

  const render = (data: PsycheOverview) => {
    switch (section) {
      case 'bank': return <BySubject data={data} onPractise={onPractise} />;
      case 'formats': return <Formats data={data} />;
      case 'wording': return <Wording data={data} />;
      case 'patterns': return <Topics data={data} onPractise={onPractise} />;
      case 'recurring': return <Revisit data={data} onPractise={onPractise} />;
      case 'csat': return <Csat data={data} onPractise={onPractise} />;
      case 'perspectives': return <BothSides data={data} />;
      case 'directives': return <Directives data={data} />;
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      className="sm:h-[86dvh]"
      title="Examiner’s Psyche"
      description="How UPSC frames its questions, and how to prepare for that."
      actions={onNavigateArena && <Button variant="quiet" size="sm" iconRight={ArrowRight} className="max-sm:!hidden" onClick={leaveFor(onNavigateArena)}>Test Arena</Button>}
    >
      <Tabs<SectionId> label="Sections" value={section} onChange={setSection} items={[...SECTIONS]} className="sticky -top-4 z-10 -mt-4 bg-panel pt-1" />
      <div ref={contentRef} key={section} className="page-enter pt-5">
        {request.status === 'loading' ? <div className="space-y-4" aria-label="Loading">{[0, 1, 2, 3].map((n) => <Skeleton key={n} className="h-16" />)}</div>
          : request.status === 'error' ? <Failed retry={retry} />
          : (
            <>
              <CoverageBadges audit={request.data.integrityAudit} className="mb-5" />
              {render(request.data)}
            </>
          )}
      </div>
    </Dialog>
  );
}
