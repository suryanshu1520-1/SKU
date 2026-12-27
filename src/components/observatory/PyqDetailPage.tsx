import { useEffect, useState } from 'react';
import { Button, PageHeader, Panel, Skeleton } from '../ui';
import { updateDocumentMeta } from '../../lib/seo';

interface VerifiedPrelimsData {
  stage: 'prelims';
  canonicalId: string;
  year: number;
  paper: string;
  bookletSeries?: string | null;
  questionNumber: number;
  stem: string;
  statements: string[];
  passage?: string | null;
  options: Array<{ key: string; text: string }>;
  nodeId?: string | null;
  officialKey: string;
  acceptedKeys: string[];
  keyAuthority: 'official-final';
  explanation?: string | null;
}

interface VerifiedMainsData {
  stage: 'mains';
  canonicalId: string;
  year: number;
  paper: string;
  questionNumber?: number | null;
  subpart?: string | null;
  prompt: string;
  caseStudy?: string | null;
  wordLimit?: number | null;
  marksAllotted?: number | null;
  section?: string | null;
  nodeId?: string | null;
}

type VerifiedPyqData = VerifiedPrelimsData | VerifiedMainsData;

interface PyqDetailPageProps {
  canonicalId: string;
  onBack: () => void;
  onOpenSyllabusNode: (nodeId: string) => void;
  onNavigateArena?: () => void;
}

export default function PyqDetailPage({
  canonicalId,
  onBack,
  onOpenSyllabusNode,
  onNavigateArena,
}: PyqDetailPageProps) {
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [pyq, setPyq] = useState<VerifiedPyqData | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);

    const canonicalPath = `/observatory/pyq/${encodeURIComponent(canonicalId)}`;
    updateDocumentMeta({
      title: `UPSC PYQ ${canonicalId} | Tark`,
      description: `Verified UPSC Civil Services past year question ${canonicalId} on Tark.`,
      canonicalPath,
    });

    (async () => {
      try {
        const res = await fetch(`/api/observatory/pyq/${encodeURIComponent(canonicalId)}`);
        if (!active) return;
        if (!res.ok) {
          setNotFound(true);
          setLoading(false);
          return;
        }
        const json = await res.json();
        if (!active) return;
        if (!json.success || !json.data) {
          setNotFound(true);
          setLoading(false);
          return;
        }
        const item: VerifiedPyqData = json.data;
        setPyq(item);

        if (item.stage === 'prelims') {
          updateDocumentMeta({
            title: `UPSC CSE Prelims ${item.year} ${item.paper} Q${item.questionNumber} (${item.canonicalId}) | Tark`,
            description: `Verified UPSC Prelims ${item.year} ${item.paper} question with official final key (${item.officialKey.toUpperCase()}).`,
            canonicalPath,
          });
        } else {
          const qLabel = item.questionNumber ? `Q${item.questionNumber}${item.subpart ? `(${item.subpart})` : ''}` : item.canonicalId;
          updateDocumentMeta({
            title: `UPSC CSE Mains ${item.year} ${item.paper} ${qLabel} | Tark`,
            description: `Verified UPSC Mains ${item.year} ${item.paper} prompt (${item.canonicalId}).`,
            canonicalPath,
          });
        }
      } catch {
        if (active) setNotFound(true);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [canonicalId]);

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (notFound || !pyq) {
    return (
      <div className="mx-auto w-full max-w-4xl">
        <Panel className="p-8 text-center">
          <h1 className="font-serif text-2xl font-semibold text-ink">Verified question not found</h1>
          <p className="mt-2 text-sm text-ink-2">
            Only UPSC questions with verified official-final answer keys or verified 2023–2025 Mains prompts are published here.
          </p>
          <div className="mt-6">
            <Button variant="primary" onClick={onBack}>Back to Observatory</Button>
          </div>
        </Panel>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div>
        <a
          href="/observatory"
          onClick={(e) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
              e.preventDefault();
              onBack();
            }
          }}
          className="text-xs font-medium text-ink-3 hover:text-ink"
        >
          ← Back to Question Observatory
        </a>
        <PageHeader
          className="mt-3"
          title={
            pyq.stage === 'prelims'
              ? `UPSC Prelims ${pyq.year} ${pyq.paper} — Q${pyq.questionNumber}`
              : `UPSC Mains ${pyq.year} ${pyq.paper}${pyq.questionNumber ? ` — Q${pyq.questionNumber}` : ''}`
          }
          description={`Canonical ID: ${pyq.canonicalId}`}
          actions={onNavigateArena && <Button variant="primary" onClick={onNavigateArena}>Practise in Arena</Button>}
        />
      </div>

      <Panel className="p-6 space-y-5">
        {pyq.stage === 'prelims' ? (
          <>
            {pyq.passage && (
              <blockquote className="border-l-2 border-gold pl-4 text-sm leading-relaxed text-ink-2">
                {pyq.passage}
              </blockquote>
            )}
            <p className="text-base leading-relaxed text-ink">{pyq.stem}</p>
            {pyq.statements.length > 0 && (
              <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink-2">
                {pyq.statements.map((st, idx) => (
                  <li key={idx}>{st}</li>
                ))}
              </ol>
            )}
            <ul className="space-y-2.5">
              {pyq.options.map((opt) => {
                const isCorrect = pyq.acceptedKeys.includes(opt.key);
                return (
                  <li
                    key={opt.key}
                    className={`rounded border p-3 text-sm ${
                      isCorrect ? 'border-emerald-500/50 bg-emerald-950/20 text-ink' : 'border-line text-ink-2'
                    }`}
                  >
                    <strong className="mr-2 uppercase">({opt.key})</strong>
                    <span>{opt.text}</span>
                    {isCorrect && (
                      <span className="ml-2 text-xs font-semibold text-emerald-400">[Official Final Key]</span>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="rounded border border-emerald-500/40 bg-emerald-950/20 p-4 text-sm">
              <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Verified Official UPSC Answer Key
              </div>
              <p className="mt-1 font-semibold text-ink">
                Option ({pyq.officialKey.toUpperCase()}) · Authority: {pyq.keyAuthority}
              </p>
            </div>
            {pyq.explanation && (
              <div className="rounded border border-line p-4 text-sm text-ink-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-ink">Verified Explanation</div>
                <p className="mt-1.5 leading-relaxed">{pyq.explanation}</p>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="flex flex-wrap gap-2 text-xs text-ink-3">
              <span>{pyq.year}</span>
              <span>·</span>
              <span>{pyq.paper}</span>
              {pyq.marksAllotted && (
                <>
                  <span>·</span>
                  <span>{pyq.marksAllotted} Marks</span>
                </>
              )}
              {pyq.wordLimit && (
                <>
                  <span>·</span>
                  <span>{pyq.wordLimit} Words</span>
                </>
              )}
              {pyq.section && (
                <>
                  <span>·</span>
                  <span>Section {pyq.section}</span>
                </>
              )}
            </div>
            {pyq.caseStudy && (
              <blockquote className="border-l-2 border-gold pl-4 text-sm leading-relaxed text-ink-2">
                {pyq.caseStudy}
              </blockquote>
            )}
            <p className="text-base leading-relaxed text-ink">{pyq.prompt}</p>
          </>
        )}

        {pyq.nodeId && (
          <div className="border-t border-line pt-4">
            <a
              href={`/syllabus/${encodeURIComponent(pyq.nodeId)}`}
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  onOpenSyllabusNode(pyq.nodeId!);
                }
              }}
              className="text-xs font-medium text-gold hover:underline"
            >
              Explore {pyq.nodeId} Syllabus Hub →
            </a>
          </div>
        )}
      </Panel>
    </div>
  );
}
