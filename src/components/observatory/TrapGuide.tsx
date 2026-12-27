import { useEffect, useId, useMemo, useState } from 'react';
import {
  formatOperatorLabel,
  parseNodeDetail,
  type NodeDetailView,
} from '../../lib/examiner-psyche-view';
import type { OverviewRequest } from '../Observatory';
import { Badge, Notice, Panel, SectionHeading, Skeleton, fieldClass } from '../ui';

const ABSOLUTE = ['under no circumstances', 'always', 'never', 'all', 'every', 'only', 'solely', 'exclusively', 'strictly', 'prohibited'];
const HEDGED = ['can be', 'may be', 'some', 'certain', 'generally', 'primarily', 'likely', 'potential', 'usually'];

function find(words: string[], text: string) {
  return words.filter((word) => new RegExp(`\\b${word}\\b`, 'i').test(text));
}

type NodeRequest =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: NodeDetailView };

export default function TrapGuide({
  overview,
  onRetry,
}: {
  overview: OverviewRequest;
  onRetry: () => void;
}) {
  const id = useId();
  const [statement, setStatement] = useState('All commercial banks in India are strictly prohibited from holding green hydrogen assets under any circumstances.');
  const coreTopics = overview.status === 'ready' ? overview.data.coreTopics : [];
  const [selectedNodeId, setSelectedNodeId] = useState('');
  const [nodeRequest, setNodeRequest] = useState<NodeRequest>({ status: 'idle' });
  const [nodeAttempt, setNodeAttempt] = useState(0);

  useEffect(() => {
    if (!selectedNodeId && coreTopics.length > 0) {
      setSelectedNodeId(coreTopics[0].id);
    }
  }, [coreTopics, selectedNodeId]);

  useEffect(() => {
    if (!selectedNodeId) return;
    const controller = new AbortController();
    setNodeRequest({ status: 'loading' });
    fetch(`/api/analytics/examiner-psyche/node/${encodeURIComponent(selectedNodeId)}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((payload) => {
        if (!controller.signal.aborted) {
          setNodeRequest({ status: 'ready', data: parseNodeDetail(payload) });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setNodeRequest({ status: 'error' });
        }
      });
    return () => controller.abort();
  }, [selectedNodeId, nodeAttempt]);

  const qualifiers = overview.status === 'ready' ? overview.data.qualifiers : [];

  const reading = useMemo(() => {
    const absolute = find(ABSOLUTE, statement);
    const hedged = find(HEDGED, statement);
    if (!statement.trim()) return { tone: 'text-ink-3', text: 'Type a statement to check it.', words: [] };
    if (absolute.length && hedged.length) {
      return { tone: 'text-warn', text: 'It pulls both ways. Look for a named statutory or factual exception.', words: [...absolute, ...hedged] };
    }
    if (absolute.length) {
      const matchedRates = qualifiers.filter((q) =>
        absolute.some((word) => q.token.toLowerCase().includes(word.toLowerCase())),
      );
      const rateNote = matchedRates.length > 0 && matchedRates[0].falsePct !== null
        ? ` In our live archive, “${matchedRates[0].token}” appears in ${matchedRates[0].sampleSize} tagged statements (${matchedRates[0].falsePct}% false).`
        : ' Verify whether the Constitution, statute, or domain allows any exception.';
      return {
        tone: 'text-bad',
        text: `Absolute wording detected.${rateNote}`,
        words: absolute,
      };
    }
    if (hedged.length) {
      const matchedRates = qualifiers.filter((q) =>
        hedged.some((word) => q.token.toLowerCase().includes(word.toLowerCase())),
      );
      const rateNote = matchedRates.length > 0 && matchedRates[0].truePct !== null
        ? ` In our live archive, “${matchedRates[0].token}” appears in ${matchedRates[0].sampleSize} tagged statements (${matchedRates[0].truePct}% true).`
        : ' Careful wording often leaves room for real-world exceptions, but still verify the underlying fact.';
      return {
        tone: 'text-good',
        text: `Qualified wording detected.${rateNote}`,
        words: hedged,
      };
    }
    return { tone: 'text-ink-2', text: 'Nothing in the wording gives it away. Judge it on the facts.', words: [] };
  }, [statement, qualifiers]);

  return (
    <div className="space-y-10">
      <section>
        <SectionHeading
          title="Live qualifier trap rates"
          description="Computed directly from tagged Prelims statements in the database. No wording rule decides an answer on its own."
        />

        {overview.status === 'loading' && (
          <div className="space-y-3" aria-label="Loading qualifier rates">
            <Skeleton className="h-24" />
          </div>
        )}

        {overview.status === 'error' && (
          <Notice tone="bad" role="alert">
            Could not load live qualifier analytics.{' '}
            <button type="button" onClick={onRetry} className="font-medium text-cyan hover:underline cursor-pointer">
              Try again
            </button>
          </Notice>
        )}

        {overview.status === 'ready' && qualifiers.length === 0 && (
          <Notice tone="info" role="status">
            Insufficient verified statement-dissection samples to compute empirical qualifier trap rates yet.
          </Notice>
        )}

        {overview.status === 'ready' && qualifiers.length > 0 && (
          <Panel className="p-5 md:p-7">
            <div className="grid gap-8 md:grid-cols-2">
              {(['absolute', 'qualified'] as const).map((group) => {
                const rows = qualifiers.filter((row) => row.group === group);
                if (rows.length === 0) return null;
                return (
                  <table key={group} className="w-full self-start text-left text-sm tabular-nums">
                    <caption className="mb-2 text-left text-base font-semibold text-ink">
                      {group === 'absolute' ? 'Absolute qualifiers' : 'Qualified wording'}
                    </caption>
                    <thead>
                      <tr className="border-b border-line-strong text-ui text-ink-3">
                        <th scope="col" className="py-2 font-medium">Token</th>
                        <th scope="col" className="py-2 text-right font-medium">Samples</th>
                        <th scope="col" className="py-2 text-right font-medium">True</th>
                        <th scope="col" className="py-2 text-right font-medium">False</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.token} className="border-b border-line">
                          <th scope="row" className="py-2 font-medium text-ink">{row.token}</th>
                          <td className="py-2 text-right text-ink-2">{row.sampleSize.toLocaleString('en-IN')}</td>
                          <td className="py-2 text-right text-ink">{row.truePct === null ? '–' : `${row.truePct}%`}</td>
                          <td className="py-2 text-right text-ink">{row.falsePct === null ? '–' : `${row.falsePct}%`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                );
              })}
            </div>
          </Panel>
        )}
      </section>

      <section>
        <SectionHeading
          title="Verified topic trap inspector"
          description="Pick a syllabus topic to inspect its live trap operator distribution and archived UPSC Prelims questions."
          actions={
            coreTopics.length > 0 && (
              <select
                aria-label="Inspect topic traps"
                value={selectedNodeId}
                onChange={(event) => setSelectedNodeId(event.target.value)}
                className={`${fieldClass} !w-64`}
              >
                {coreTopics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.title} ({topic.id})
                  </option>
                ))}
              </select>
            )
          }
        />

        {overview.status === 'loading' || nodeRequest.status === 'loading' ? (
          <div className="space-y-3" aria-label="Loading topic trap profile">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        ) : overview.status === 'error' ? (
          <Notice tone="bad" role="alert">
            Could not load syllabus topics.{' '}
            <button type="button" onClick={onRetry} className="font-medium text-cyan hover:underline cursor-pointer">
              Try again
            </button>
          </Notice>
        ) : nodeRequest.status === 'error' ? (
          <Notice tone="bad" role="alert">
            Could not load verified trap questions for this topic.{' '}
            <button type="button" onClick={() => setNodeAttempt((n) => n + 1)} className="font-medium text-cyan hover:underline cursor-pointer">
              Try again
            </button>
          </Notice>
        ) : nodeRequest.status === 'ready' ? (
          <Panel className="space-y-5 p-5 md:p-7">
            <div className="flex flex-wrap items-center gap-2">
              {nodeRequest.data.dominantOperator ? (
                <Badge tone="gold">Dominant trap: {formatOperatorLabel(nodeRequest.data.dominantOperator)}</Badge>
              ) : (
                <Badge tone="neutral">Dominant trap: Unverified (insufficient tagged sample)</Badge>
              )}
              {Object.entries(nodeRequest.data.operatorDistribution).map(([op, count]) => (
                <Badge key={op} tone="warn" className="tabular-nums">
                  {formatOperatorLabel(op)}: {count}
                </Badge>
              ))}
            </div>

            {nodeRequest.data.dominantOperator === null && (
              <Notice tone="info">
                No Prelims questions in this topic have verified trap operator tags yet. We do not display placeholder trap classifications.
              </Notice>
            )}

            {nodeRequest.data.questions.length === 0 ? (
              <p className="text-sm text-ink-3">No archived past questions are linked to this topic yet.</p>
            ) : (
              <div className="divide-y divide-line">
                {nodeRequest.data.questions.slice(0, 5).map((q) => (
                  <article key={`${q.stage}-${q.id}`} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2 text-ui tabular-nums text-ink-3">
                      <span>{[q.stage === 'prelims' ? 'Prelims' : 'Mains', q.year, q.paper].filter(Boolean).join(' · ')}</span>
                      {q.primaryOperator && <Badge tone="warn">{formatOperatorLabel(q.primaryOperator)}</Badge>}
                      {q.statutoryAnchor && <Badge tone="neutral">{q.statutoryAnchor}</Badge>}
                    </div>
                    <p className="mt-2 whitespace-pre-line font-serif text-base leading-relaxed text-ink">{q.prompt}</p>
                    {q.answerKey && (
                      <details className="mt-2 text-sm">
                        <summary className="font-medium text-cyan cursor-pointer hover:underline">Show official key</summary>
                        <p className="mt-1 font-semibold text-good">Option {q.answerKey}</p>
                      </details>
                    )}
                  </article>
                ))}
              </div>
            )}
          </Panel>
        ) : (
          <Notice tone="info">Select a classified topic to inspect its live trap profile.</Notice>
        )}
      </section>

      <section>
        <SectionHeading title="Check a statement" description="Paste one from any mock test. This looks only at the wording, not the facts." />
        <Panel className="p-5 md:p-7">
          <label htmlFor={id} className="sr-only">Statement</label>
          <textarea id={id} value={statement} onChange={(event) => setStatement(event.target.value)} rows={3} className={`${fieldClass} !h-auto py-2.5 text-base leading-relaxed`} />
          <div className="mt-3 text-sm leading-relaxed" aria-live="polite">
            <p className={`font-medium ${reading.tone}`}>{reading.text}</p>
            {reading.words.length > 0 && <p className="mt-0.5 text-ink-3">Because of {reading.words.map((word) => `“${word}”`).join(', ')}.</p>}
          </div>
        </Panel>
      </section>
    </div>
  );
}
