import { useEffect, useMemo, useState } from 'react';
import {
  formatOperatorLabel,
  parseNodeDetail,
  practicePaper,
  type NodeDetailView,
  type TopicRow,
} from '../../lib/examiner-psyche-view';
import type { OverviewRequest } from '../Observatory';
import { Badge, Button, Notice, Panel, SectionHeading, Skeleton, fieldClass } from '../ui';

type NodeRequest =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: NodeDetailView };

function TopicNodeInspector({ nodeId }: { nodeId: string }) {
  const [request, setRequest] = useState<NodeRequest>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setRequest({ status: 'loading' });
    fetch(`/api/analytics/examiner-psyche/node/${encodeURIComponent(nodeId)}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((payload) => {
        if (!controller.signal.aborted) {
          setRequest({ status: 'ready', data: parseNodeDetail(payload) });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setRequest({ status: 'error' });
        }
      });
    return () => controller.abort();
  }, [nodeId, attempt]);

  if (request.status === 'loading') {
    return (
      <div className="mt-3 space-y-2" aria-label="Loading topic questions">
        <Skeleton className="h-10" />
        <Skeleton className="h-16" />
      </div>
    );
  }

  if (request.status === 'error') {
    return (
      <Notice tone="bad" role="alert" className="mt-3">
        Could not load verified questions for this topic.{' '}
        <button type="button" onClick={() => setAttempt((n) => n + 1)} className="font-medium text-cyan hover:underline cursor-pointer">
          Try again
        </button>
      </Notice>
    );
  }

  const detail = request.data;
  const preview = detail.questions.slice(0, 4);

  return (
    <div className="mt-3 space-y-3 border-t border-line pt-3">
      <div className="flex flex-wrap items-center gap-2">
        {detail.dominantOperator ? (
          <Badge tone="gold">Dominant trap: {formatOperatorLabel(detail.dominantOperator)}</Badge>
        ) : (
          <Badge tone="neutral">Trap operator: Unverified (insufficient tagged sample)</Badge>
        )}
        <span className="text-ui tabular-nums text-ink-3">
          {detail.questions.length} archived {detail.questions.length === 1 ? 'question' : 'questions'}
        </span>
      </div>

      {preview.length === 0 ? (
        <p className="text-sm text-ink-3">No archived past questions are linked to this syllabus node yet.</p>
      ) : (
        <ul className="space-y-3">
          {preview.map((q) => (
            <li key={`${q.stage}-${q.id}`} className="rounded-md border border-line bg-raised/40 p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2 text-ui tabular-nums text-ink-3">
                <span>{[q.stage === 'prelims' ? 'Prelims' : 'Mains', q.year, q.paper].filter(Boolean).join(' · ')}</span>
                {q.primaryOperator && <Badge tone="warn">{formatOperatorLabel(q.primaryOperator)}</Badge>}
                {q.statutoryAnchor && <Badge tone="neutral">{q.statutoryAnchor}</Badge>}
              </div>
              <p className="mt-1.5 line-clamp-3 font-serif text-ink leading-relaxed">{q.prompt}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LiveTopicItem({
  topic,
  rank,
  onPractice,
}: {
  topic: TopicRow;
  rank: number;
  onPractice?: (subject: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const target = practicePaper(topic.paper);
  const metaParts = [
    topic.paper || null,
    topic.prelims !== null ? `${topic.prelims} Prelims` : null,
    topic.mains !== null ? `${topic.mains} Mains` : null,
    topic.lastYear !== null ? `last tested ${topic.lastYear}` : null,
  ].filter(Boolean);

  return (
    <li className="grid gap-x-8 gap-y-4 p-5 md:grid-cols-[2.5rem_1fr_auto] md:p-6">
      <span className="hidden font-serif text-2xl tabular-nums leading-tight text-ink-3 md:block">{rank}</span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold leading-snug text-ink">{topic.title}</h3>
          <Badge tone="neutral" className="font-mono text-[11px]">{topic.id}</Badge>
        </div>
        {metaParts.length > 0 && (
          <p className="mt-0.5 text-ui tabular-nums text-ink-3">{metaParts.join(' · ')}</p>
        )}
        <details className="mt-3 text-sm" onToggle={(event) => setExpanded(event.currentTarget.open)}>
          <summary className="font-medium text-cyan cursor-pointer hover:underline">
            Inspect verified past questions &amp; trap profile
          </summary>
          {expanded && <TopicNodeInspector nodeId={topic.id} />}
        </details>
      </div>
      {onPractice && target && (
        <Button size="sm" className="justify-self-start md:justify-self-end" onClick={() => onPractice(target)}>
          Practise
        </Button>
      )}
    </li>
  );
}

export default function TopicList({
  overview,
  onRetry,
  onPractice,
}: {
  overview: OverviewRequest;
  onRetry: () => void;
  onPractice?: (subject: string) => void;
}) {
  const [paper, setPaper] = useState('All');

  const coreTopics = overview.status === 'ready' ? overview.data.coreTopics : [];
  const papers = useMemo(
    () => ['All', ...Array.from(new Set(coreTopics.map((topic) => topic.paper).filter(Boolean))).sort()],
    [coreTopics],
  );
  const topics = useMemo(
    () => coreTopics.filter((topic) => paper === 'All' || topic.paper === paper),
    [coreTopics, paper],
  );

  return (
    <section>
      <SectionHeading
        title="Topics that keep coming back"
        description="Ranked live from classified syllabus nodes in the Prelims and Mains archive."
        actions={
          <select
            aria-label="Paper"
            value={paper}
            onChange={(event) => setPaper(event.target.value)}
            className={`${fieldClass} !w-48`}
            disabled={overview.status !== 'ready'}
          >
            {papers.map((name) => (
              <option key={name} value={name}>
                {name === 'All' ? 'All papers' : name}
              </option>
            ))}
          </select>
        }
      />

      {overview.status === 'loading' && (
        <div className="space-y-3" aria-label="Loading topics">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      )}

      {overview.status === 'error' && (
        <Notice tone="bad" role="alert">
          Live topic analytics did not load.{' '}
          <button type="button" onClick={onRetry} className="font-medium text-cyan hover:underline cursor-pointer">
            Try again
          </button>
        </Notice>
      )}

      {overview.status === 'ready' && topics.length === 0 && (
        <Notice tone="info" role="status">
          No classified syllabus topics are available for this filter yet.
        </Notice>
      )}

      {overview.status === 'ready' && topics.length > 0 && (
        <Panel>
          <ol className="divide-y divide-line">
            {topics.map((topic, index) => (
              <LiveTopicItem key={topic.id} topic={topic} rank={index + 1} onPractice={onPractice} />
            ))}
          </ol>
        </Panel>
      )}
    </section>
  );
}
