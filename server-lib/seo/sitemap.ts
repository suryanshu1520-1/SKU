import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { isThinArticleStub, type ThinStubSummaryLike } from './thin-stub.js';

export interface SitemapArticleRow {
  id?: string | null;
  headline?: string | null;
  published_at?: string | null;
  created_at?: string | null;
  source?: string | null;
  ministry?: string | null;
  summary?: ThinStubSummaryLike | null;
}

export interface SitemapArticlePartition {
  included: SitemapArticleRow[];
  excludedStubIds: string[];
}

export interface SitemapUrlEntry {
  loc: string;
  lastmod: string;
  changefreq: string;
  priority: string;
}

/**
 * Deterministically partitions current_affairs rows into indexable sitemap articles
 * and excluded thin stub IDs (deduplicated and sorted for the enrichment queue).
 */
export function partitionSitemapArticles(articles: SitemapArticleRow[]): SitemapArticlePartition {
  const included: SitemapArticleRow[] = [];
  const excludedIds = new Set<string>();

  for (const art of articles) {
    if (isThinArticleStub(art)) {
      const id = (art.id || '').trim();
      if (id) excludedIds.add(id);
      continue;
    }
    included.push(art);
  }

  return {
    included,
    excludedStubIds: Array.from(excludedIds).sort(),
  };
}

/**
 * Builds BOM-free UTF-8 XML for the main sitemap with URL deduplication.
 */
export function buildMainSitemapXml(urls: SitemapUrlEntry[]): string {
  const seenLocs = new Set<string>();
  const uniqueUrls: SitemapUrlEntry[] = [];
  for (const u of urls) {
    if (!seenLocs.has(u.loc)) {
      seenLocs.add(u.loc);
      uniqueUrls.push(u);
    }
  }

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
  for (const u of uniqueUrls) {
    xml += `  <url>\n`;
    xml += `    <loc>${escapeXml(u.loc)}</loc>\n`;
    xml += `    <lastmod>${u.lastmod}</lastmod>\n`;
    xml += `    <changefreq>${u.changefreq}</changefreq>\n`;
    xml += `    <priority>${u.priority}</priority>\n`;
    xml += `  </url>\n`;
  }
  xml += `</urlset>\n`;
  return xml;
}

function cleanEnvValue(val: any): string {
  if (typeof val !== 'string') return '';
  let cleaned = val.trim();
  while (cleaned.startsWith('"') || cleaned.startsWith("'")) {
    cleaned = cleaned.substring(1);
  }
  while (cleaned.endsWith('"') || cleaned.endsWith("'")) {
    cleaned = cleaned.substring(0, cleaned.length - 1);
  }
  return cleaned.trim();
}

function getSupabaseClient() {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
  if (!url || !key) return null;
  return createClient(cleanEnvValue(url), cleanEnvValue(key));
}

export function toCleanSlug(title: string, maxLen = 72): string {
  const raw = (title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (raw.length <= maxLen) return raw;
  return raw.slice(0, maxLen).replace(/-[^-]*$/, "");
}

export function slugify(text: string): string {
  return toCleanSlug(text, 72);
}

export const MINISTRY_CANONICAL_ALIASES: Record<string, string> = {
  'ministry-of-commerce-and-industry': 'ministry-of-commerce-industry',
  'ministry-of-law-and-justice': 'ministry-of-law-justice',
  'ministry-of-youth-affairs-and-sports': 'ministry-of-youth-affairs-sports',
  'election-commission': 'election-commission-of-india',
  'parliamentary-affairs': 'ministry-of-parliamentary-affairs',
};

export function normalizeMinistrySlug(rawSlug: string): string {
  const s = slugify(rawSlug);
  return MINISTRY_CANONICAL_ALIASES[s] || s;
}

/**
 * Canonical, query-string-free article path. Google deprioritizes query-param
 * URLs in sitemaps and canonicals; the uuid is embedded in the path instead
 * (`/intelligence/{slug}--{uuid}`), which the bot renderer and the client
 * both resolve in O(1).
 */
export function articleCanonicalPath(item: { id?: string | null; headline?: string | null }): string {
  const id = (item.id || '').trim();
  if (id.startsWith('prs-')) return `/prs/${encodeURIComponent(id)}`;
  const slug = slugify(item.headline || '');
  if (!id) return `/intelligence/${slug}`;
  return `/intelligence/${slug}--${id}`;
}

export function escapeXml(unsafe: string): string {
  return (unsafe || '').replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case '\'': return '&apos;';
      case '"': return '&quot;';
      default: return c;
    }
  });
}

function formatDate(isoString?: string | null): string {
  if (!isoString) return new Date().toISOString().split('T')[0];
  try {
    return new Date(isoString).toISOString().split('T')[0];
  } catch {
    return new Date().toISOString().split('T')[0];
  }
}

let mainSitemapCache: { xml: string; timestamp: number } | null = null;
let newsSitemapCache: { xml: string; timestamp: number } | null = null;
let lastExcludedStubIds: string[] = [];
const CACHE_DURATION_MS = 60 * 60 * 1000; // 1 hour for full sitemap
const NEWS_CACHE_DURATION_MS = 15 * 60 * 1000; // 15 mins for fast-moving Google News
const SITEMAP_PAGE_SIZE = 1000;
const SITEMAP_MAX_ARTICLES = 5000;

/**
 * Returns the deterministic, sorted list of thin-stub article IDs excluded
 * during the most recent `generateMainSitemap()` run for the enrichment queue.
 */
export function getExcludedThinStubIds(): string[] {
  return [...lastExcludedStubIds];
}

export async function generateMainSitemap(): Promise<string> {
  const now = Date.now();
  if (mainSitemapCache && (now - mainSitemapCache.timestamp < CACHE_DURATION_MS)) {
    return mainSitemapCache.xml;
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const urls: SitemapUrlEntry[] = [
    { loc: 'https://www.tark.live/', lastmod: todayStr, changefreq: 'daily', priority: '1.0' },
    { loc: 'https://www.tark.live/intelligence', lastmod: todayStr, changefreq: 'hourly', priority: '0.95' },
    { loc: 'https://www.tark.live/daily-edition', lastmod: todayStr, changefreq: 'daily', priority: '0.9' },
    { loc: 'https://www.tark.live/prs', lastmod: todayStr, changefreq: 'weekly', priority: '0.85' },
    { loc: 'https://www.tark.live/arena', lastmod: todayStr, changefreq: 'daily', priority: '0.9' },
    { loc: 'https://www.tark.live/syllabus', lastmod: todayStr, changefreq: 'weekly', priority: '0.85' },
    { loc: 'https://www.tark.live/thinkers', lastmod: todayStr, changefreq: 'monthly', priority: '0.8' },
    { loc: 'https://www.tark.live/observatory', lastmod: todayStr, changefreq: 'weekly', priority: '0.8' },
    { loc: 'https://www.tark.live/globe', lastmod: todayStr, changefreq: 'weekly', priority: '0.85' },
    { loc: 'https://www.tark.live/manifesto', lastmod: todayStr, changefreq: 'monthly', priority: '0.6' },
    { loc: 'https://www.tark.live/sources', lastmod: todayStr, changefreq: 'monthly', priority: '0.7' },
    { loc: 'https://www.tark.live/privacy', lastmod: todayStr, changefreq: 'monthly', priority: '0.6' },
    { loc: 'https://www.tark.live/terms', lastmod: todayStr, changefreq: 'monthly', priority: '0.6' },
    { loc: 'https://www.tark.live/refund', lastmod: todayStr, changefreq: 'monthly', priority: '0.6' },
    { loc: 'https://www.tark.live/intelligence/gs-1', lastmod: todayStr, changefreq: 'daily', priority: '0.9' },
    { loc: 'https://www.tark.live/intelligence/gs-2', lastmod: todayStr, changefreq: 'daily', priority: '0.9' },
    { loc: 'https://www.tark.live/intelligence/gs-3', lastmod: todayStr, changefreq: 'daily', priority: '0.9' },
    { loc: 'https://www.tark.live/intelligence/gs-4', lastmod: todayStr, changefreq: 'daily', priority: '0.9' },
    { loc: 'https://www.tark.live/intelligence/international', lastmod: todayStr, changefreq: 'daily', priority: '0.9' },
    { loc: 'https://www.tark.live/humanities', lastmod: todayStr, changefreq: 'monthly', priority: '0.75' },
    { loc: 'https://www.tark.live/library', lastmod: todayStr, changefreq: 'weekly', priority: '0.85' },
    { loc: 'https://www.tark.live/leaderboard', lastmod: todayStr, changefreq: 'hourly', priority: '0.7' },
  ];


  // 1. Add PRS Vault Dossiers
  try {
    const prsPath = path.resolve(process.cwd(), 'src/data/prs-vault-dossiers.json');
    if (fs.existsSync(prsPath)) {
      const prsRaw = fs.readFileSync(prsPath, 'utf-8');
      const prsItems = JSON.parse(prsRaw);
      if (Array.isArray(prsItems)) {
        for (const item of prsItems) {
          if (item.id) {
            urls.push({
              loc: `https://www.tark.live/prs/${encodeURIComponent(item.id)}`,
              lastmod: formatDate(item.created_at),
              changefreq: 'monthly',
              priority: '0.85',
            });
          }
        }
      }
    }
  } catch (err) {
    console.warn('[sitemap] Failed to load PRS vault dossiers:', err);
  }

  // 2. Query Supabase for Dynamic Current Affairs & Policy Briefs (paginated past 1000-row PostgREST cap)
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const allArticles: SitemapArticleRow[] = [];
      for (let offset = 0; offset < SITEMAP_MAX_ARTICLES; offset += SITEMAP_PAGE_SIZE) {
        const { data: page, error } = await supabase
          .from('current_affairs')
          .select('id, headline, published_at, created_at, source, ministry, summary')
          .neq('source', 'PIB_Digest')
          .order('created_at', { ascending: false })
          .range(offset, offset + SITEMAP_PAGE_SIZE - 1);

        if (error) {
          console.warn('[sitemap] Supabase current affairs page error:', error.message);
          break;
        }
        if (!page || page.length === 0) break;
        allArticles.push(...(page as SitemapArticleRow[]));
        if (page.length < SITEMAP_PAGE_SIZE) break;
      }

      const { included, excludedStubIds } = partitionSitemapArticles(allArticles);
      lastExcludedStubIds = excludedStubIds;
      if (excludedStubIds.length > 0) {
        console.info(
          `[sitemap] Excluded ${excludedStubIds.length} thin article stubs from sitemap.xml (enrichment queue sample: ${excludedStubIds.slice(0, 5).join(', ')})`
        );
      }

      const ministrySet = new Set<string>();

      for (const art of included) {
        if (art.ministry && art.ministry.trim().length > 3 && !['GENERAL', 'General Policy'].includes(art.ministry.trim())) {
          ministrySet.add(art.ministry.trim());
        }

        if (art.id && art.headline) {
          const dateStr = formatDate(art.published_at || art.created_at);
          urls.push({
            loc: `https://www.tark.live${articleCanonicalPath(art)}`,
            lastmod: dateStr,
            changefreq: 'weekly',
            priority: '0.8',
          });
        }
      }

      // Programmatic Ministry Hubs (deduplicated by canonical slug)
      const seenMinistries = new Set<string>();
      for (const min of ministrySet) {
        const mSlug = normalizeMinistrySlug(min);
        if (mSlug && mSlug.length > 3 && !seenMinistries.has(mSlug)) {
          seenMinistries.add(mSlug);
          urls.push({
            loc: `https://www.tark.live/intelligence/ministry/${mSlug}`,
            lastmod: todayStr,
            changefreq: 'daily',
            priority: '0.85',
          });
        }
      }
    } catch (err) {
      console.warn('[sitemap] Supabase current affairs query error:', err);
    }

    // 3. Query PIB Digests for daily edition archives (strictly deduplicated by date)
    try {
      const { data: digests, error } = await supabase
        .from('pib_digests')
        .select('date, created_at')
        .order('date', { ascending: false })
        .limit(120);

      if (!error && digests) {
        const seenDates = new Set<string>();
        for (const dig of digests) {
          if (dig.date && !seenDates.has(dig.date)) {
            seenDates.add(dig.date);
            urls.push({
              loc: `https://www.tark.live/daily-edition/${encodeURIComponent(dig.date)}`,
              lastmod: formatDate(dig.created_at || dig.date),
              changefreq: 'monthly',
              priority: '0.75',
            });
          }
        }
      }
    } catch (err) {
      console.warn('[sitemap] Supabase pib_digests query error:', err);
    }
  }

  const xml = buildMainSitemapXml(urls);
  mainSitemapCache = { xml, timestamp: now };
  return xml;
}

export async function generateNewsSitemap(): Promise<string> {
  const now = Date.now();
  if (newsSitemapCache && (now - newsSitemapCache.timestamp < NEWS_CACHE_DURATION_MS)) {
    return newsSitemapCache.xml;
  }

  const supabase = getSupabaseClient();
  const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();

  let items: { loc: string; title: string; pubDate: string }[] = [];

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('current_affairs')
        .select('id, headline, published_at, created_at, summary')
        .gte('created_at', twoDaysAgo)
        .order('created_at', { ascending: false })
        .limit(100);

      if (!error && data) {
        for (const art of data as SitemapArticleRow[]) {
          if (isThinArticleStub(art)) continue;
          if (art.id && art.headline) {
            const pubDate = new Date(art.published_at || art.created_at || Date.now()).toISOString();
            items.push({
              loc: `https://www.tark.live${articleCanonicalPath(art)}`,
              title: art.headline,
              pubDate,
            });
          }
        }
      }
    } catch (err) {
      console.warn('[news-sitemap] Failed to fetch recent articles:', err);
    }
  }

  const seenNews = new Set<string>();
  const uniqueItems: typeof items = [];
  for (const item of items) {
    if (!seenNews.has(item.loc)) {
      seenNews.add(item.loc);
      uniqueItems.push(item);
    }
  }

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n`;

  for (const item of uniqueItems) {
    xml += `  <url>\n`;
    xml += `    <loc>${escapeXml(item.loc)}</loc>\n`;
    xml += `    <news:news>\n`;
    xml += `      <news:publication>\n`;
    xml += `        <news:name>Tark Daily Intelligence</news:name>\n`;
    xml += `        <news:language>en</news:language>\n`;
    xml += `      </news:publication>\n`;
    xml += `      <news:publication_date>${item.pubDate}</news:publication_date>\n`;
    xml += `      <news:title>${escapeXml(item.title)}</news:title>\n`;
    xml += `    </news:news>\n`;
    xml += `  </url>\n`;
  }

  xml += `</urlset>\n`;

  newsSitemapCache = { xml, timestamp: now };
  return xml;
}

export async function getAllSitemapUrls(): Promise<string[]> {
  const xml = await generateMainSitemap();
  const matches = xml.matchAll(/<loc>(.*?)<\/loc>/g);
  const urls: string[] = [];
  for (const m of matches) {
    if (m[1]) urls.push(m[1].trim());
  }
  return urls;
}

