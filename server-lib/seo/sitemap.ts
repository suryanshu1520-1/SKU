import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { fetchVerifiedSitemapEntries } from './pyq-data.js';
import { ALL_LESSONS } from '../../src/data/earth-systems/lessons/index.js';
import { getSitemapStaticRoutes, canonicalUrlFor } from '../../src/lib/route-manifest.js';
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
    if (uniqueUrls.length >= MAX_SITEMAP_URLS) break;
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

export function clearSitemapCache(): void {
  mainSitemapCache = null;
  newsSitemapCache = null;
}

export const CURRENT_AFFAIRS_PAGE_SIZE = 1000;
export const PIB_DIGESTS_PAGE_SIZE = 1000;
export const MAX_SITEMAP_URLS = 45000;

/** The short articles left out of the last sitemap, sorted, so they can be filled in later. */
export function getExcludedThinStubIds(): string[] {
  return [...lastExcludedStubIds];
}

export interface GenerateMainSitemapOptions {
  supabase?: any;
  bypassCache?: boolean;
}

export async function generateMainSitemap(options?: GenerateMainSitemapOptions): Promise<string> {
  const now = Date.now();
  const useCache = !options?.bypassCache && !options?.supabase;
  if (useCache && mainSitemapCache && (now - mainSitemapCache.timestamp < CACHE_DURATION_MS)) {
    return mainSitemapCache.xml;
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const urls: SitemapUrlEntry[] =
    getSitemapStaticRoutes().map((route) => ({
      loc: canonicalUrlFor(route.path),
      lastmod: todayStr,
      changefreq: route.sitemap.changefreq,
      priority: route.sitemap.priority,
    }));

  // 0a. Add the 10 live Earth-Systems Globe lessons (HELD_LESSONS strictly excluded)
  for (const lesson of ALL_LESSONS) {
    urls.push({
      loc: `https://www.tark.live/globe/${encodeURIComponent(lesson.id)}`,
      lastmod: todayStr,
      changefreq: 'monthly',
      priority: '0.8',
    });
  }

  // 0b. Add all 10 Primary Thinkers (/humanities/:thinkerSlug)
  try {
    const canonPath = path.resolve(process.cwd(), 'src/data/humanities-canon.json');
    if (fs.existsSync(canonPath)) {
      const canonRaw = fs.readFileSync(canonPath, 'utf-8');
      const canonData = JSON.parse(canonRaw);
      if (Array.isArray(canonData?.thinkers)) {
        for (const thinker of canonData.thinkers) {
          if (thinker?.id) {
            urls.push({
              loc: `https://www.tark.live/humanities/${encodeURIComponent(thinker.id)}`,
              lastmod: todayStr,
              changefreq: 'monthly',
              priority: '0.8',
            });
          }
        }
      }
    }
  } catch (err) {
    console.warn('[sitemap] Failed to load humanities canon:', err);
  }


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

  // 2. Query Supabase for Dynamic Current Affairs & Policy Briefs (paginated)
  const supabase = options?.supabase ?? getSupabaseClient();
  if (supabase) {
    const ministrySet = new Set<string>();
    const thinIds: string[] = [];
    try {
      let offset = 0;
      while (urls.length < MAX_SITEMAP_URLS) {
        const { data: articles, error } = await supabase
          .from('current_affairs')
          .select('id, headline, published_at, created_at, source, ministry, summary')
          .neq('source', 'PIB_Digest')
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(offset, offset + CURRENT_AFFAIRS_PAGE_SIZE - 1);

        if (error) {
          console.warn('[sitemap] Supabase current_affairs page error:', error);
          break;
        }

        if (!articles || articles.length === 0) {
          break;
        }

        const { included, excludedStubIds } = partitionSitemapArticles(articles as SitemapArticleRow[]);
        thinIds.push(...excludedStubIds);

        for (const art of included) {
          if (art.ministry && art.ministry.trim().length > 3 && !['GENERAL', 'General Policy'].includes(art.ministry.trim())) {
            ministrySet.add(art.ministry.trim());
          }

          if (art.id && art.headline) {
            if (urls.length >= MAX_SITEMAP_URLS) break;
            const dateStr = formatDate(art.published_at || art.created_at);
            urls.push({
              loc: `https://www.tark.live${articleCanonicalPath(art)}`,
              lastmod: dateStr,
              changefreq: 'weekly',
              priority: '0.8',
            });
          }
        }

        if (articles.length < CURRENT_AFFAIRS_PAGE_SIZE) {
          break;
        }
        offset += CURRENT_AFFAIRS_PAGE_SIZE;
      }
    } catch (err) {
      console.warn('[sitemap] Supabase current affairs query error:', err);
    }

    lastExcludedStubIds = [...new Set(thinIds)].sort();
    if (thinIds.length > 0) console.info(`[sitemap] Left ${thinIds.length} short articles out of sitemap.xml`);

    // Programmatic Ministry Hubs (deduplicated by canonical slug)
    const seenMinistries = new Set<string>();
    for (const min of ministrySet) {
      if (urls.length >= MAX_SITEMAP_URLS) break;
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

    // 3. Query PIB Digests for daily edition archives (paginated and strictly deduplicated by date)
    try {
      const seenDates = new Set<string>();
      let offset = 0;
      while (urls.length < MAX_SITEMAP_URLS) {
        const { data: digests, error } = await supabase
          .from('pib_digests')
          .select('date, created_at')
          .order('date', { ascending: false })
          .order('created_at', { ascending: false })
          .range(offset, offset + PIB_DIGESTS_PAGE_SIZE - 1);

        if (error) {
          console.warn('[sitemap] Supabase pib_digests page error:', error);
          break;
        }

        if (!digests || digests.length === 0) {
          break;
        }

        for (const dig of digests) {
          if (dig.date && !seenDates.has(dig.date)) {
            if (urls.length >= MAX_SITEMAP_URLS) break;
            seenDates.add(dig.date);
            urls.push({
              loc: `https://www.tark.live/daily-edition/${encodeURIComponent(dig.date)}`,
              lastmod: formatDate(dig.created_at || dig.date),
              changefreq: 'monthly',
              priority: '0.75',
            });
          }
        }

        if (digests.length < PIB_DIGESTS_PAGE_SIZE) {
          break;
        }
        offset += PIB_DIGESTS_PAGE_SIZE;
      }
    } catch (err) {
      console.warn('[sitemap] Supabase pib_digests query error:', err);
    }

    // 4. Emit verified /syllabus/:nodeId hubs (non-empty nodes only) and verified /observatory/pyq/:canonicalId pages
    try {
      const verified = await fetchVerifiedSitemapEntries(supabase);

      for (const nodeId of verified.activeSyllabusNodeIds) {
        urls.push({
          loc: `https://www.tark.live/syllabus/${encodeURIComponent(nodeId)}`,
          lastmod: todayStr,
          changefreq: 'weekly',
          priority: '0.8',
        });
      }

      for (const canonicalId of verified.prelimsCanonicalIds) {
        urls.push({
          loc: `https://www.tark.live/observatory/pyq/${encodeURIComponent(canonicalId)}`,
          lastmod: todayStr,
          changefreq: 'monthly',
          priority: '0.75',
        });
      }

      for (const canonicalId of verified.mainsCanonicalIds) {
        urls.push({
          loc: `https://www.tark.live/observatory/pyq/${encodeURIComponent(canonicalId)}`,
          lastmod: todayStr,
          changefreq: 'monthly',
          priority: '0.75',
        });
      }
    } catch (err) {
      console.warn('[sitemap] Failed to load verified PYQ/syllabus URLs:', err);
    }
  }

  const xml = buildMainSitemapXml(urls);
  if (useCache) {
    mainSitemapCache = { xml, timestamp: now };
  }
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

