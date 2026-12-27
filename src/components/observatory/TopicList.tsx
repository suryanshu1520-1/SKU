import { useEffect, useMemo, useState } from 'react';
import { Button, Panel, SectionHeading, Skeleton, fieldClass } from '../ui';

export interface CatalogSyllabusNode {
  id: string;
  paper: string;
  parent?: string | null;
  path?: string[];
  gloss: string;
  resourceCount: number;
}

interface CatalogResponse {
  success: boolean;
  nodes?: CatalogSyllabusNode[];
}

function paperToArenaCategory(paper: string): string {
  switch ((paper || '').toUpperCase()) {
    case 'GS1':
      return 'history';
    case 'GS2':
      return 'polity';
    case 'GS3':
      return 'economy';
    case 'GS4':
      return 'ethics';
    case 'CSAT':
      return 'csat';
    default:
      return 'polity';
  }
}

export default function TopicList({
  onPractice,
  onSelectNode,
}: {
  onPractice?: (subject: string) => void;
  onSelectNode?: (nodeId: string) => void;
}) {
  const [paper, setPaper] = useState('All');
  const [query, setQuery] = useState('');
  const [nodes, setNodes] = useState<CatalogSyllabusNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    fetch('/api/syllabus/catalog')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<CatalogResponse>;
      })
      .then((data) => {
        if (!active) return;
        if (data.success && Array.isArray(data.nodes)) {
          setNodes(data.nodes);
        } else {
          setError('Unable to load syllabus catalog.');
        }
      })
      .catch(() => {
        if (active) setError('Unable to reach the live syllabus catalog.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const papers = useMemo(() => {
    const unique = Array.from(new Set(nodes.map((n) => n.paper).filter(Boolean))).sort();
    return ['All', ...unique];
  }, [nodes]);

  const filteredNodes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return nodes.filter((node) => {
      if (paper !== 'All' && node.paper !== paper) return false;
      if (!q) return true;
      return (
        node.id.toLowerCase().includes(q) ||
        node.gloss.toLowerCase().includes(q) ||
        (node.path || []).some((p) => p.toLowerCase().includes(q))
      );
    });
  }, [nodes, paper, query]);

  return (
    <section>
      <SectionHeading
        title="Canonical UPSC syllabus topics"
        description="Live 137-node UPSC syllabus catalog with verified past questions and linked current affairs briefs."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              aria-label="Filter syllabus topics"
              placeholder="Search topics..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className={`${fieldClass} !w-48`}
            />
            <select
              aria-label="Paper"
              value={paper}
              onChange={(event) => setPaper(event.target.value)}
              className={`${fieldClass} !w-40`}
            >
              {papers.map((name) => (
                <option key={name} value={name}>
                  {name === 'All' ? 'All papers' : name}
                </option>
              ))}
            </select>
          </div>
        }
      />
      <Panel>
        {loading ? (
          <div className="space-y-4 p-6" aria-busy="true">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : error ? (
          <p className="p-6 text-sm text-ink-3">{error}</p>
        ) : filteredNodes.length === 0 ? (
          <p className="p-6 text-sm text-ink-3">No syllabus topics match your filter.</p>
        ) : (
          <ol className="divide-y divide-line">
            {filteredNodes.map((node, index) => {
              const href = `/syllabus/${encodeURIComponent(node.id)}`;
              const trail = Array.isArray(node.path) && node.path.length > 0 ? node.path.join(' › ') : node.paper;
              return (
                <li key={node.id} className="grid gap-x-8 gap-y-4 p-5 md:grid-cols-[2.5rem_1fr_auto] md:p-6">
                  <span className="hidden font-serif text-xl tabular-nums leading-tight text-ink-3 md:block">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold leading-snug text-ink">
                      <a
                        href={href}
                        onClick={(event) => {
                          if (onSelectNode && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                            event.preventDefault();
                            onSelectNode(node.id);
                          }
                        }}
                        className="hover:underline"
                      >
                        {node.id}
                      </a>
                    </h3>
                    <p className="mt-0.5 text-ui tabular-nums text-ink-3">
                      {node.paper} · {trail}
                      {node.resourceCount > 0 ? ` · ${node.resourceCount} study resources` : ''}
                    </p>
                    <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-ink-2">{node.gloss}</p>
                    <div className="mt-2">
                      <a
                        href={href}
                        onClick={(event) => {
                          if (onSelectNode && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                            event.preventDefault();
                            onSelectNode(node.id);
                          }
                        }}
                        className="text-xs font-medium text-gold hover:underline"
                      >
                        Open syllabus hub →
                      </a>
                    </div>
                  </div>
                  {onPractice && (
                    <Button
                      size="sm"
                      className="justify-self-start md:justify-self-end"
                      onClick={() => onPractice(paperToArenaCategory(node.paper))}
                    >
                      Practise
                    </Button>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </Panel>
    </section>
  );
}
