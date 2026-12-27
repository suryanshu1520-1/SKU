import { useEffect, useState } from 'react';
import { Button, PageHeader, Panel, SectionHeading, Skeleton } from '../ui';
import { updateDocumentMeta } from '../../lib/seo';

interface NodeProfileResponse {
  success: boolean;
  node: {
    id: string;
    paper: string;
    parent?: string | null;
    path?: string[];
    gloss: string;
  };
  metrics: {
    prelimsTotal: { value: number };
    mainsTotal: { value: number };
    lastTestedYear: number | null;
    isDroughtTopic: boolean;
  };
}

interface PrelimsQuestionItem {
  id: string;
  year: number;
  paper: string;
  questionNum?: number;
  stem: string;
  statements?: string[];
}

interface MainsQuestionItem {
  id: string;
  canonicalId?: string;
  year: number;
  paper: string;
  questionNum?: number;
  marks?: number | null;
  wordLimit?: number | null;
  prompt: string;
}

interface LinkedArticleItem {
  id: string;
  title: string;
  publishedAt?: string;
  sourceName?: string;
  summary?: string;
  route: string;
}

interface SyllabusNodeHubProps {
  nodeId: string;
  onBack: () => void;
  onOpenPyq: (canonicalId: string) => void;
  onPractice?: (subject: string) => void;
}

export default function SyllabusNodeHub({ nodeId, onBack, onOpenPyq, onPractice }: SyllabusNodeHubProps) {
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [profile, setProfile] = useState<NodeProfileResponse | null>(null);
  const [prelims, setPrelims] = useState<PrelimsQuestionItem[]>([]);
  const [mains, setMains] = useState<MainsQuestionItem[]>([]);
  const [articles, setArticles] = useState<LinkedArticleItem[]>([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);

    const canonicalPath = `/syllabus/${encodeURIComponent(nodeId)}`;
    updateDocumentMeta({
      title: `${nodeId} — UPSC Syllabus Hub | Tark`,
      description: `Verified UPSC Prelims & Mains PYQs and linked current affairs briefs for syllabus node ${nodeId}.`,
      canonicalPath,
    });

    (async () => {
      try {
        const [nodeRes, prelimsRes, mainsRes, articlesRes] = await Promise.all([
          fetch(`/api/syllabus/nodes/${encodeURIComponent(nodeId)}`),
          fetch(`/api/syllabus/nodes/${encodeURIComponent(nodeId)}/questions?stage=prelims&pageSize=10`),
          fetch(`/api/syllabus/nodes/${encodeURIComponent(nodeId)}/questions?stage=mains&pageSize=10`),
          fetch(`/api/syllabus/nodes/${encodeURIComponent(nodeId)}/articles?pageSize=8`),
        ]);

        if (!active) return;

        if (nodeRes.status === 404) {
          setNotFound(true);
          setLoading(false);
          return;
        }

        const nodeData: NodeProfileResponse = await nodeRes.json();
        const prelimsData = prelimsRes.ok ? await prelimsRes.json() : { questions: [] };
        const mainsData = mainsRes.ok ? await mainsRes.json() : { questions: [] };
        const articlesData = articlesRes.ok ? await articlesRes.json() : { articles: [] };

        if (!active) return;

        if (!nodeData.success || !nodeData.node) {
          setNotFound(true);
          setLoading(false);
          return;
        }

        setProfile(nodeData);
        setPrelims(Array.isArray(prelimsData.questions) ? prelimsData.questions : []);
        setMains(Array.isArray(mainsData.questions) ? mainsData.questions : []);
        setArticles(Array.isArray(articlesData.articles) ? articlesData.articles : []);

        const shortGloss = nodeData.node.gloss ? `: ${nodeData.node.gloss.slice(0, 68)}` : '';
        updateDocumentMeta({
          title: `${nodeData.node.id}${shortGloss} | Tark`,
          description: `${nodeData.node.paper} UPSC syllabus hub for ${nodeData.node.id}: ${nodeData.node.gloss}`,
          canonicalPath,
        });
      } catch {
        if (active) setNotFound(true);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [nodeId]);

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-5 w-96 max-w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (notFound || !profile) {
    return (
      <div className="mx-auto w-full max-w-4xl">
        <Panel className="p-8 text-center">
          <h1 className="font-serif text-2xl font-semibold text-ink">Syllabus node not found</h1>
          <p className="mt-2 text-sm text-ink-2">
            The syllabus node <code className="text-ink">{nodeId}</code> does not exist in the canonical UPSC taxonomy.
          </p>
          <div className="mt-6">
            <Button variant="primary" onClick={onBack}>Back to Observatory</Button>
          </div>
        </Panel>
      </div>
    );
  }

  const { node, metrics } = profile;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8">
      <div>
        <a
          href="/observatory?tab=matrix"
          onClick={(e) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
              e.preventDefault();
              onBack();
            }
          }}
          className="text-xs font-medium text-ink-3 hover:text-ink"
        >
          ← Back to Observatory topics
        </a>
        <PageHeader
          className="mt-3"
          title={node.id}
          description={node.gloss}
          actions={
            onPractice && (
              <Button variant="primary" onClick={() => onPractice(node.paper)}>
                Practise {node.paper}
              </Button>
            )
          }
        />
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-ink-3">
          <span className="rounded border border-line px-2.5 py-1 text-ink">{node.paper}</span>
          <span className="rounded border border-line px-2.5 py-1 tabular-nums">
            Prelims PYQs: {metrics.prelimsTotal.value}
          </span>
          <span className="rounded border border-line px-2.5 py-1 tabular-nums">
            Mains prompts (2023–2025): {metrics.mainsTotal.value}
          </span>
          {metrics.lastTestedYear && (
            <span className="rounded border border-line px-2.5 py-1 tabular-nums">
              Last tested: {metrics.lastTestedYear}
            </span>
          )}
        </div>
      </div>

      <section>
        <SectionHeading
          title="Verified Mains prompts (2023–2025)"
          description="Official UPSC Civil Services Mains prompts from the verified canonical release."
        />
        <Panel>
          {mains.length === 0 ? (
            <p className="p-6 text-sm text-ink-3">No 2023–2025 Mains prompts available for this paper.</p>
          ) : (
            <ul className="divide-y divide-line">
              {mains.map((m) => {
                const cid = m.canonicalId || m.id;
                const href = `/observatory/pyq/${encodeURIComponent(cid)}`;
                return (
                  <li key={cid} className="p-5 md:p-6">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-3">
                      <span className="font-semibold text-ink">{m.year}</span>
                      <span>·</span>
                      <span>{m.paper}</span>
                      {m.marks && (
                        <>
                          <span>·</span>
                          <span>{m.marks} marks</span>
                        </>
                      )}
                      {m.wordLimit && (
                        <>
                          <span>·</span>
                          <span>{m.wordLimit} words</span>
                        </>
                      )}
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-ink">{m.prompt}</p>
                    <div className="mt-3">
                      <a
                        href={href}
                        onClick={(e) => {
                          if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                            e.preventDefault();
                            onOpenPyq(cid);
                          }
                        }}
                        className="text-xs font-medium text-gold hover:underline"
                      >
                        Open verified PYQ page →
                      </a>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </section>

      <section>
        <SectionHeading
          title="Prelims past questions"
          description="Historical UPSC Prelims questions mapped to this syllabus node."
        />
        <Panel>
          {prelims.length === 0 ? (
            <p className="p-6 text-sm text-ink-3">No Prelims questions mapped directly to this node yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {prelims.map((q) => (
                <li key={q.id} className="p-5 md:p-6">
                  <div className="text-xs text-ink-3">
                    <span className="font-semibold text-ink">{q.year}</span> · {q.paper}
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-ink">{q.stem}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </section>

      <section>
        <SectionHeading
          title="Node-linked current affairs briefs"
          description="Recent official policy signals and editorial analyses tagged to this micro-theme."
        />
        <Panel>
          {articles.length === 0 ? (
            <p className="p-6 text-sm text-ink-3">No recent current affairs briefs linked to this syllabus node.</p>
          ) : (
            <ul className="divide-y divide-line">
              {articles.map((art) => (
                <li key={art.id} className="p-5 md:p-6">
                  <div className="text-xs text-ink-3">{art.sourceName || 'Tark Intelligence'}</div>
                  <a href={art.route} className="mt-1 block text-base font-semibold text-ink hover:underline">
                    {art.title}
                  </a>
                  {art.summary && <p className="mt-1.5 text-sm text-ink-2">{art.summary}</p>}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </section>
    </div>
  );
}
