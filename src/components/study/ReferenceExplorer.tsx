import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { StaticFactMatrix } from '../../data/subject-pillars-data';
import { Button, IconButton, Segmented, fieldClass } from '../ui';

type Mode = 'table' | 'recall';

/** One reference table, to compare entries or to test yourself on them. */
export default function ReferenceExplorer({ matrix }: { matrix: StaticFactMatrix }) {
  return <Explorer key={matrix.id} matrix={matrix} />;
}

function Explorer({ matrix }: { matrix: StaticFactMatrix }) {
  const [mode, setMode] = useState<Mode>('table');
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    return term ? matrix.rows.filter((row) => row.some((cell) => cell.toLowerCase().includes(term))) : matrix.rows;
  }, [matrix.rows, query]);
  const [first, ...rest] = matrix.headers;
  const at = Math.min(position, Math.max(rows.length - 1, 0));
  const moveTo = (next: number) => {
    setPosition(next);
    setRevealed(false);
  };
  const search = (value: string) => {
    setQuery(value);
    moveTo(0);
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented<Mode> label="How to use this" value={mode} onChange={(next) => { setMode(next); setRevealed(false); }} items={[{ id: 'table', label: 'Compare' }, { id: 'recall', label: 'Test yourself' }]} />
        <div className="relative min-w-[12rem] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
          <input type="search" aria-label={`Search ${matrix.title}`} placeholder="Find an entry" autoComplete="off" value={query} onChange={(event) => search(event.target.value)} className={`${fieldClass} pl-9`} />
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="py-8 text-center text-sm text-ink-2">
          <p>No entry matches “{query}”.</p>
          <Button size="sm" className="mt-3" onClick={() => search('')}>Show all {matrix.rows.length}</Button>
        </div>
      ) : mode === 'table' ? (
        <div role="region" tabIndex={0} aria-label={`${matrix.title}, table`} className="custom-scrollbar -mx-5 overflow-x-auto px-5 md:-mx-8 md:px-8">
          <table className="w-full min-w-[38rem] border-collapse text-left text-sm leading-relaxed">
            <thead>
              <tr className="border-b border-line-strong">{matrix.headers.map((header) => <th key={header} scope="col" className="py-2 pr-5 align-bottom text-ui font-medium text-ink-3 last:pr-0">{header}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.join('|')} className="border-b border-line align-top last:border-0">
                  <th scope="row" className="py-3 pr-5 font-semibold text-ink">{row[0] || '–'}</th>
                  {rest.map((header, index) => <td key={header} className="py-3 pr-5 text-ink-2 last:pr-0">{row[index + 1] || '–'}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div>
          <p className="text-ui text-ink-3">{first}</p>
          <p className="mt-1 font-serif text-3xl font-medium leading-snug text-ink">{rows[at][0]}</p>
          <div className="mt-5 min-h-[9rem]" aria-live="polite">
            {revealed ? (
              <dl className="page-enter space-y-3 text-sm leading-relaxed">
                {rest.map((header, index) => <div key={header}><dt className="text-ui text-ink-3">{header}</dt><dd className="max-w-[62ch] text-ink">{rows[at][index + 1] || '–'}</dd></div>)}
              </dl>
            ) : (
              <>
                <p className="mb-4 text-sm text-ink-2">Say what you remember, then check it.</p>
                <Button variant="primary" onClick={() => setRevealed(true)}>Show the details</Button>
              </>
            )}
          </div>
          <div className="mt-6 flex items-center gap-1">
            <IconButton label="Previous entry" icon={ChevronLeft} disabled={at === 0} onClick={() => moveTo(at - 1)} />
            <span className="px-1 text-ui tabular-nums text-ink-3">{at + 1} of {rows.length}</span>
            <IconButton label="Next entry" icon={ChevronRight} disabled={at === rows.length - 1} onClick={() => moveTo(at + 1)} />
          </div>
        </div>
      )}
    </div>
  );
}
