import { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { ArrowUpRight, Search } from 'lucide-react';
import type { CanonWorkMeta } from '../../data/canon-original-works';
import { Button, Notice, Panel, Skeleton, fieldClass } from '../ui';

const LOWER = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with']);

/** The scanned books set their headings in capitals. */
function headingText(raw: string): string {
  const text = raw.replace(/[*_]/g, '').trim();
  if (text !== text.toUpperCase()) return text;
  return text
    .toLowerCase()
    .replace(/[^\s—–-]+/g, (word, index: number) => (/^[ivxlc]+[.:]?$/.test(word) && word !== 'i' ? word.toUpperCase() : index > 0 && LOWER.has(word) ? word : word.replace(/[a-z]/, (letter) => letter.toUpperCase())))
    .replace(/\b([a-z])\.(?=\s|[a-z]\.)/gi, (initial) => initial.toUpperCase());
}

export default function ThinkerFullText({ work }: { work: CanonWorkMeta }) {
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let current = true;
    setText(null);
    setFailed(false);
    work.loadContent().then(
      (raw) => current && setText(raw.replace(/^---[\s\S]*?---\s*/, '')),
      () => current && setFailed(true)
    );
    return () => {
      current = false;
    };
  }, [work, attempt]);

  const sections = useMemo(() => (text ?? '').split(/\n(?=## )/), [text]);
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? sections.filter((section) => section.toLowerCase().includes(needle)) : sections;
  }, [sections, query]);
  const headings = useMemo(() => shown.map((section) => section.match(/^## (.+)/)?.[1]).filter((heading): heading is string => !!heading), [shown]);
  const markdown = useMemo(
    () => (
      <ReactMarkdown
        components={{
          h1: ({ children }) => <h3 className="mb-4 mt-10 font-serif text-2xl font-medium leading-snug text-ink first:mt-0">{typeof children === 'string' ? headingText(children) : children}</h3>,
          h2: ({ children }) => <h3 data-section className="mb-4 mt-12 scroll-mt-20 font-serif text-2xl font-medium leading-snug text-ink first:mt-0">{typeof children === 'string' ? headingText(children) : children}</h3>,
          h3: ({ children }) => <h4 className="mb-3 mt-8 text-base font-semibold text-ink">{children}</h4>,
          p: ({ children }) => <p className="mb-5">{children}</p>,
          blockquote: ({ children }) => <blockquote className="my-6 pl-6 italic text-ink-2">{children}</blockquote>,
          hr: () => <hr className="my-8 border-line" />,
        }}
      >
        {shown.join('\n\n')}
      </ReactMarkdown>
    ),
    [shown]
  );

  return (
    <div>
      <Panel className="p-5 md:p-6">
        <h3 className="font-serif text-2xl font-medium leading-snug text-ink">{work.title}</h3>
        <p className="mt-0.5 text-sm text-ink-3">{work.author}, {typeof work.year === 'number' && work.year < 0 ? `around ${-work.year} BCE` : work.year}</p>
        <p className="mt-3 max-w-[65ch] text-sm leading-relaxed text-ink-2">{work.summary}</p>
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-ui tabular-nums text-ink-3">
          <span>About {work.wordCountApprox.toLocaleString('en-IN')} words</span>
          <span>{work.pdBasis}</span>
          <a href={work.source} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-cyan hover:underline">Where this text comes from <ArrowUpRight className="size-3.5" /></a>
        </p>
      </Panel>

      {failed ? (
        <Notice tone="bad" role="alert" className="mt-5">
          The book did not load. <button type="button" onClick={() => setAttempt((n) => n + 1)} className="font-medium text-cyan hover:underline cursor-pointer">Try again</button>
        </Notice>
      ) : text === null ? (
        <div className="mt-8 space-y-4" aria-label="Loading the book">{[90, 100, 95, 60].map((width) => <div key={width} style={{ width: `${width}%` }}><Skeleton className="h-5" /></div>)}</div>
      ) : (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
              <input type="search" aria-label="Search inside the book" placeholder="Search inside the book" value={query} onChange={(event) => setQuery(event.target.value)} className={`${fieldClass} pl-9`} />
            </div>
            {headings.length > 1 && (
              <select
                aria-label="Go to a section"
                value=""
                onChange={(event) => bodyRef.current?.querySelectorAll('[data-section]')[Number(event.target.value)]?.scrollIntoView({ block: 'start' })}
                className={fieldClass}
              >
                <option value="" disabled>Go to a section</option>
                {headings.map((heading, index) => <option key={index} value={index}>{headingText(heading)}</option>)}
              </select>
            )}
          </div>
          {shown.length === 0 ? (
            <div className="mt-8 text-sm text-ink-2">
              <p>“{query}” is not in this book.</p>
              <Button size="sm" className="mt-3" onClick={() => setQuery('')}>Show the whole book</Button>
            </div>
          ) : (
            <div ref={bodyRef} className="mt-8 max-w-[68ch] font-serif text-lg leading-[1.8] text-ink">{markdown}</div>
          )}
        </>
      )}
    </div>
  );
}
