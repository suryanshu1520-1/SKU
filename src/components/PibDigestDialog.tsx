import { useEffect, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import { ChevronLeft, ChevronRight, Landmark, Moon, Printer, Sun } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAsyncData } from '../lib/useAsyncData';
import { EmptyState } from './shared';
import { Button, Dialog, FetchState, IconButton, Skeleton } from './ui';
import { PrintSheet, formatFilenameDate, formatPrintFilename, usePrintSheet } from './print';

interface PibDigestItem {
  id: string;
  title: string;
  date: string;
  content: string;
}

const formatDate = (value: string) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

const markdown = {
  p: ({ node, ...props }: any) => <p className="mb-4" {...props} />,
  h1: ({ node, ...props }: any) => <h3 className="mb-3 mt-8 font-sans text-xl font-semibold leading-snug text-ink first:mt-0" {...props} />,
  h2: ({ node, ...props }: any) => <h3 className="mb-3 mt-8 font-sans text-xl font-semibold leading-snug text-ink first:mt-0" {...props} />,
  h3: ({ node, ...props }: any) => <h4 className="mb-2 mt-6 font-sans text-base font-semibold text-ink" {...props} />,
  ul: ({ node, ...props }: any) => <ul className="mb-4 list-disc space-y-1.5 pl-5" {...props} />,
  ol: ({ node, ...props }: any) => <ol className="mb-4 list-decimal space-y-1.5 pl-5" {...props} />,
  strong: ({ node, ...props }: any) => <strong className="font-semibold text-ink" {...props} />,
  blockquote: ({ node, ...props }: any) => <blockquote className="my-5 rounded-md bg-raised/50 px-4 py-3 italic" {...props} />,
  table: ({ node, ...props }: any) => <div className="mb-5 overflow-x-auto rounded-md border border-line"><table className="w-full border-collapse font-sans text-sm" {...props} /></div>,
  th: ({ node, ...props }: any) => <th className="border-b border-line-strong px-3 py-2 text-left font-semibold text-ink" {...props} />,
  td: ({ node, ...props }: any) => <td className="border-b border-line px-3 py-2 tabular-nums" {...props} />,
};

/** The day's PIB releases as one long read. Arrow keys move between days. */
export default function PibDigestDialog({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const [light, setLight] = useState(false);
  const { isPrinting, triggerPrint } = usePrintSheet();

  const digestQuery = useAsyncData<PibDigestItem[]>(
    async (signal) => {
      const { data, error } = await supabase
        .from('pib_digests')
        .select('*')
        .order('date', { ascending: false })
        .abortSignal(signal);
      if (error) {
        console.error('[PibDigestDialog] Fetch error:', error);
        throw error;
      }
      return (data as PibDigestItem[]) || [];
    },
    [],
    { enabled: isOpen }
  );

  useEffect(() => {
    if (isOpen) setIndex(0);
  }, [isOpen, digestQuery.data]);

  const digests = digestQuery.status === 'success' ? digestQuery.data : [];
  const total = digests.length;
  useEffect(() => {
    if (!isOpen || total < 2) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') setIndex((i) => Math.min(total - 1, i + 1));
      else if (event.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, total]);

  const digest = digests?.[index];
  const minutes = useMemo(() => Math.max(1, Math.round((digest?.content || '').trim().split(/\s+/).filter(Boolean).length / 200)), [digest]);

  const handleExportPdf = () => {
    if (!digest) return;
    const filename = formatPrintFilename([
      'Tark PIB Digest',
      digest.title,
      formatFilenameDate(digest.date),
    ]);
    triggerPrint(filename);
  };

  return (
    <>
      <Dialog
        isOpen={isOpen}
        onClose={onClose}
        size="lg"
        className={light ? 'light-theme' : undefined}
        title={digest?.title || 'PIB digest'}
        description={digest ? `Press Information Bureau, ${formatDate(digest.date)}. About ${minutes} min to read.` : undefined}
        actions={digest && (
          <div className="flex items-center gap-1">
            <IconButton label="Print or save as PDF" icon={Printer} onClick={handleExportPdf} />
            <IconButton label={light ? 'Read on a dark page' : 'Read on a light page'} icon={light ? Moon : Sun} onClick={() => setLight((v) => !v)} />
          </div>
        )}
        scrollKey={digest?.id}
        footer={total > 1 && (
          <div className="flex w-full items-center justify-between gap-3">
            <Button icon={ChevronLeft} disabled={index === 0} onClick={() => setIndex(index - 1)}>Newer</Button>
            <span className="text-ui tabular-nums text-ink-3">{index + 1} of {total}</span>
            <Button iconRight={ChevronRight} disabled={index === total - 1} onClick={() => setIndex(index + 1)}>Older</Button>
          </div>
        )}
      >
        <FetchState
          status={digestQuery.status}
          loading={
            <div className="space-y-3 py-2" role="status">
              <span className="sr-only">Loading PIB digest</span>
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-11/12" />
              <Skeleton className="h-4 w-4/5" />
            </div>
          }
          errorMessage="The PIB digest didn't load. Check your connection and try again."
          onRetry={digestQuery.retry}
          isEmpty={!digest}
          empty={<EmptyState icon={Landmark} title="No digest yet" description="The next one appears here once PIB has published the day's releases." />}
        >
          {digest && (
            <div className="mx-auto max-w-[68ch] font-serif text-lg leading-relaxed text-ink-2">
              <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]} components={markdown}>
                {digest.content || 'This digest is empty.'}
              </ReactMarkdown>
            </div>
          )}
        </FetchState>
      </Dialog>

      {digest && (
        <PrintSheet
          active={isPrinting}
          kind="PIB digest"
          title={digest.title || 'PIB Digest'}
          subtitle={`Press Information Bureau, ${formatDate(digest.date)}. About ${minutes} minutes to read.`}
        >
          <div className="tark-print-markdown">
            <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]}>
              {digest.content || 'This digest is empty.'}
            </ReactMarkdown>
          </div>
        </PrintSheet>
      )}
    </>
  );
}
