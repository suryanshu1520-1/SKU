import { useEffect, useState, type MouseEvent } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { getArticleUrl } from '../../lib/seo';
import { Panel, Skeleton, buttonClass } from '../ui';

interface PreviewArticle {
  id: string;
  headline: string;
  url: string;
  source: string;
  createdAt: string | null;
  bullets: string[];
}

const record = (value: unknown) => (value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null);
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

function readArticle(value: unknown): PreviewArticle | null {
  const row = record(value);
  const summary = record(row?.summary);
  if (!row || !summary) return null;
  const article = {
    id: text(row.id),
    headline: text(row.headline),
    url: text(row.url),
    source: text(row.source),
    createdAt: Number.isFinite(Date.parse(text(row.created_at))) ? text(row.created_at) : null,
    bullets: Array.isArray(summary.bullets) ? summary.bullets.map(text).filter(Boolean).slice(0, 2) : [],
  };
  return article.id && article.headline && article.source && article.bullets.length > 0 && /^https?:\/\//.test(article.url) ? article : null;
}

function openArticle(event: MouseEvent<HTMLAnchorElement>) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  window.history.pushState(null, '', event.currentTarget.href);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

/** The newest story in the Daily Brief. Shows nothing when there is none to show. */
export default function IntelligencePreview() {
  const [article, setArticle] = useState<PreviewArticle | null | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();
    let current = true;
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    (async () => {
      let found: PreviewArticle | null = null;
      try {
        // The same public feed and exclusions as the Daily Brief.
        const { data } = await supabase
          .from('current_affairs')
          .select('id,headline,url,source,created_at,summary')
          .neq('source', 'PIB_Digest')
          .neq('source', 'PRS')
          .order('created_at', { ascending: false })
          .limit(6)
          .abortSignal(controller.signal);
        found = (Array.isArray(data) ? data : []).map(readArticle).find((item) => item !== null) ?? null;
      } catch {
        /* offline */
      }
      window.clearTimeout(timeout);
      if (current) setArticle(found);
    })();
    return () => {
      current = false;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, []);

  if (article === null) return null;
  if (!article) return <Skeleton className="h-[22rem] rounded-lg" />;
  return (
    <Panel className="page-enter p-6 md:p-8">
      <p className="flex flex-wrap gap-x-3 text-ui text-ink-3">
        <span className="font-medium text-ink-2">{article.source}</span>
        {article.createdAt && <time dateTime={article.createdAt}>{new Date(article.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })}</time>}
      </p>
      <h2 className="mt-3 font-serif text-2xl font-medium leading-snug tracking-tight text-ink md:text-3xl">
        <a href={getArticleUrl(article)} onClick={openArticle} className="transition-colors hover:text-gold">{article.headline}</a>
      </h2>
      <div className="mt-4 space-y-3 text-base leading-relaxed text-ink-2">{article.bullets.map((bullet) => <p key={bullet}>{bullet}</p>)}</div>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <a href={getArticleUrl(article)} onClick={openArticle} className={buttonClass('secondary')}>Read this brief</a>
        <a href={article.url} target="_blank" rel="noopener noreferrer" className="tap inline-flex items-center gap-1 text-sm text-ink-2 hover:text-ink hover:underline">Original source <ArrowUpRight className="size-3.5" /></a>
      </div>
    </Panel>
  );
}
