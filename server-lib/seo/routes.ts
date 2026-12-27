import { Router, Request, Response, NextFunction } from 'express';
import { generateMainSitemap, generateNewsSitemap, getAllSitemapUrls, articleCanonicalPath } from './sitemap.js';
import {
  fetchArticleForSeo,
  renderSeoHtml,
  renderHubSeoHtml,
  renderGsHubSeoHtml,
  renderMinistryHubSeoHtml,
  renderDailyEditionSeoHtml,
  renderLegalSeoHtml,
  renderSyllabusNodeSeoHtml,
  renderPyqSeoHtml,
  getBaseHtml,
} from './bot-renderer.js';
import {
  fetchVerifiedPyqByCanonicalId,
  fetchSyllabusNodeHubData,
} from './pyq-data.js';
import { isValidCanonicalNodeId } from '../../src/lib/syllabus-mapping.js';
import { INDEXNOW_KEY, submitToIndexNow } from './indexnow.js';

export const seoRouter = Router();

function shouldServeSeoHtml(req: Request): boolean {
  if (req.query.seo === 'true' || req.query.seo === '1') return true;
  if (process.env.NODE_ENV === 'production') return true;
  const ua = req.headers['user-agent'] || '';
  return /googlebot|bingbot|yandex|baiduspider|facebookexternalhit|twitterbot|rogerbot|linkedinbot|embedly|quora link preview|showyoubot|outbrain|pinterest|slackbot|vkShare|W3C_Validator|whatsapp/i.test(ua);
}

function passThroughOrBaseHtml(req: Request, res: Response, next: NextFunction): boolean {
  if (shouldServeSeoHtml(req)) return false;
  if (process.env.NODE_ENV !== 'production') {
    next();
    return true;
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(getBaseHtml());
  return true;
}

// 0. Legacy alias trees: /news/* and /current-affairs duplicated /intelligence/*
// content 1:1 (same body, same canonical) — a duplicate-content tree Google had
// to crawl and discard. Consolidate with permanent redirects.
seoRouter.use((req: Request, res: Response, next: NextFunction) => {
  if (req.path === '/current-affairs' || req.path === '/news' || req.path.startsWith('/news/')) {
    const target = req.path === '/current-affairs'
      ? '/intelligence'
      : req.path.replace(/^\/news/, '/intelligence');
    const qIdx = req.url.indexOf('?');
    const qs = qIdx >= 0 ? req.url.slice(qIdx) : '';
    return res.redirect(301, target + qs);
  }
  return next();
});

// 1. IndexNow Verification Key Route
seoRouter.get([`/${INDEXNOW_KEY}.txt`, `/api/${INDEXNOW_KEY}.txt`], (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.status(200).send(INDEXNOW_KEY);
});

// 2. IndexNow Real-Time Instant Ping Trigger Endpoint
seoRouter.post('/api/seo/indexnow', async (req: Request, res: Response) => {
  try {
    const { urls, submitAll } = req.body || {};

    let targetUrls: string[] = Array.isArray(urls) ? urls : [];

    if (submitAll || targetUrls.length === 0) {
      const sitemapUrls = await getAllSitemapUrls();
      // Submit up to 500 top priority URLs
      targetUrls = sitemapUrls.slice(0, 500);
    }

    const result = await submitToIndexNow(targetUrls);
    return res.status(result.ok ? 200 : 500).json(result);
  } catch (err: any) {
    console.error('[seo-router] IndexNow manual trigger error:', err);
    return res.status(500).json({ ok: false, error: err?.message || 'Failed to submit' });
  }
});

// Static-page skeleton served if the database is unreachable: a sitemap must
// never answer 5xx (Google demotes the whole sitemap on repeated errors).
const SITEMAP_SKELETON_XML = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://www.tark.live/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>
  <url><loc>https://www.tark.live/intelligence</loc><changefreq>hourly</changefreq><priority>0.95</priority></url>
  <url><loc>https://www.tark.live/daily-edition</loc><changefreq>daily</changefreq><priority>0.9</priority></url>
  <url><loc>https://www.tark.live/prs</loc><changefreq>weekly</changefreq><priority>0.85</priority></url>
  <url><loc>https://www.tark.live/arena</loc><changefreq>daily</changefreq><priority>0.9</priority></url>
  <url><loc>https://www.tark.live/syllabus</loc><changefreq>weekly</changefreq><priority>0.85</priority></url>
  <url><loc>https://www.tark.live/observatory</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>
  <url><loc>https://www.tark.live/globe</loc><changefreq>weekly</changefreq><priority>0.85</priority></url>
</urlset>`;

// 3. Dynamic Main XML Sitemap
seoRouter.get(['/sitemap.xml', '/api/sitemap.xml'], async (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  try {
    const xml = await generateMainSitemap();
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).send(xml);
  } catch (err: any) {
    console.error('[seo-router] Error generating main sitemap:', err);
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.status(200).send(SITEMAP_SKELETON_XML);
  }
});

// 4. Dynamic Google News XML Sitemap
seoRouter.get(['/sitemap-news.xml', '/api/sitemap-news.xml'], async (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  try {
    const xml = await generateNewsSitemap();
    res.setHeader('Cache-Control', 'public, max-age=900, s-maxage=900, stale-while-revalidate=3600');
    return res.status(200).send(xml);
  } catch (err: any) {
    console.error('[seo-router] Error generating news sitemap:', err);
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"></urlset>`);
  }
});

/**
 * Fallback shell for timeouts/errors: the homepage HTML carries a canonical to
 * "/", which — served with 200 at an article URL — taught Google that article
 * URLs were "alternate pages" of the homepage. Strip canonical/og:url and mark
 * noindex so a transient failure never miscanonicalizes a page.
 */
function getNoindexFallbackHtml(): string {
  let html = getBaseHtml();
  html = html.replace(/<link\s+rel=["']canonical["']\s+href=["'].*?["']\s*\/?>/i, '');
  html = html.replace(/<meta\s+property=["']og:url["']\s+content=["'].*?["']\s*\/?>/i, '');
  html = html.replace(
    /<meta\s+name=["']robots["']\s+content=["'].*?["']\s*\/?>/i,
    `<meta name="robots" content="noindex, follow" />`
  );
  return html;
}

/** 404 response that still boots the SPA for humans but tells crawlers the truth. */
function sendNotFound(res: Response): Response | void {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
  return res.status(404).send(getNoindexFallbackHtml());
}

// Timeout protection helper to ensure Googlebot and clients never hit Vercel 504 / 500
async function safeRender(renderFn: () => Promise<string>, fallbackHtml: string, maxMs = 3500): Promise<string> {
  let timer: NodeJS.Timeout;
  const timeoutPromise = new Promise<string>((resolve) => {
    timer = setTimeout(() => resolve(fallbackHtml), maxMs);
  });
  try {
    return await Promise.race([renderFn(), timeoutPromise]);
  } catch (err) {
    console.warn('[seo-router] safeRender error fallback:', err);
    return fallbackHtml;
  } finally {
    clearTimeout(timer!);
  }
}

const MINISTRY_ALIASES: Record<string, string> = {
  'ministry-of-commerce-and-industry': 'ministry-of-commerce-industry',
  'ministry-of-law-and-justice': 'ministry-of-law-justice',
  'ministry-of-youth-affairs-and-sports': 'ministry-of-youth-affairs-sports',
  'election-commission': 'election-commission-of-india',
  'parliamentary-affairs': 'ministry-of-parliamentary-affairs',
};

// 5. Programmatic GS Syllabus Hubs (/intelligence/gs-1, /intelligence/gs-2, /intelligence/gs-3, /intelligence/gs-4)
seoRouter.get(
  ['/intelligence/gs-:paper'],
  async (req: Request, res: Response, next: NextFunction) => {
    if (passThroughOrBaseHtml(req, res, next)) return;
    const paper = req.params.paper || '1';
    const html = await safeRender(
      () => renderGsHubSeoHtml(`gs-${paper}`),
      getBaseHtml()
    );
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).send(html);
  }
);

// 6. Programmatic Ministry Hubs (/intelligence/ministry/:slug)
seoRouter.get(
  ['/intelligence/ministry/:slug'],
  async (req: Request, res: Response, next: NextFunction) => {
    const rawSlug = req.params.slug || '';
    if (MINISTRY_ALIASES[rawSlug]) {
      return res.redirect(301, `/intelligence/ministry/${MINISTRY_ALIASES[rawSlug]}`);
    }

    if (passThroughOrBaseHtml(req, res, next)) return;

    const html = await safeRender(
      () => renderMinistryHubSeoHtml(rawSlug),
      getBaseHtml()
    );
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).send(html);
  }
);

// 7. Daily Edition Archive SSR (/daily-edition/:date and /daily-edition)
seoRouter.get('/daily-edition/:date', async (req: Request, res: Response, next: NextFunction) => {
  if (passThroughOrBaseHtml(req, res, next)) return;
  const dateStr = req.params.date;
  const html = await safeRender(
    () => renderDailyEditionSeoHtml(dateStr),
    getBaseHtml()
  );
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(html);
});

seoRouter.get('/daily-edition', async (req: Request, res: Response, next: NextFunction) => {
  if (passThroughOrBaseHtml(req, res, next)) return;
  const html = await safeRender(
    () => renderDailyEditionSeoHtml(),
    getBaseHtml()
  );
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(html);
});

/**
 * Resolve a promise against a hard deadline, distinguishing "not found" from
 * "could not resolve in time" — a timeout must never become a 404 or a hub page.
 */
async function resolveWithTimeout<T>(fn: () => Promise<T>, maxMs = 3500): Promise<{ value: T | null; timedOut: boolean }> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<{ value: null; timedOut: true }>((resolve) => {
    timer = setTimeout(() => resolve({ value: null, timedOut: true }), maxMs);
  });
  try {
    return await Promise.race([
      fn().then((value) => ({ value, timedOut: false as const })),
      timeout,
    ]);
  } catch {
    return { value: null, timedOut: true };
  } finally {
    clearTimeout(timer!);
  }
}

// 8. Intelligence & News Article Routes Handler
async function handleIntelligenceRoute(req: Request, res: Response, next: NextFunction) {
  if (passThroughOrBaseHtml(req, res, next)) return;
  const queryId = typeof req.query.id === 'string' ? req.query.id : undefined;
  const slugSegment = (req.path.split('/')[2] || '').trim();

  // Bare hub (/intelligence) — render the hub listing.
  if (!slugSegment && !queryId) {
    const html = await safeRender(() => renderHubSeoHtml('intelligence'), getNoindexFallbackHtml());
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).send(html);
  }

  const { value: article, timedOut } = await resolveWithTimeout(() => fetchArticleForSeo(req.path, queryId));

  if (!article) {
    if (timedOut) {
      // Transient failure: 200 + noindex so Google neither 404s a live page
      // nor canonicalizes it to the homepage.
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=120');
      return res.status(200).send(getNoindexFallbackHtml());
    }
    // Genuinely unknown article URL: a real 404, not a hub page with 200.
    return sendNotFound(res);
  }

  // Enforce one canonical URL per article: 301 legacy `?id=` URLs, stale
  // slugs, and /news/* duplicates onto the clean path.
  const canonicalPath = articleCanonicalPath(article);
  if (req.path !== canonicalPath || queryId) {
    return res.redirect(301, canonicalPath);
  }

  const html = await safeRender(async () => renderSeoHtml(article, req.url), getNoindexFallbackHtml());
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(html);
}

// 9. PRS Legislative Vault Routes Handler
async function handlePrsRoute(req: Request, res: Response, next: NextFunction) {
  if (passThroughOrBaseHtml(req, res, next)) return;
  const queryId = typeof req.query.id === 'string' ? req.query.id : undefined;
  const slugSegment = (req.path.split('/')[2] || '').trim();

  if (!slugSegment && !queryId) {
    const html = await safeRender(() => renderHubSeoHtml('prs'), getNoindexFallbackHtml());
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).send(html);
  }

  const { value: article, timedOut } = await resolveWithTimeout(() => fetchArticleForSeo(req.path, queryId));

  if (!article) {
    if (timedOut) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=120');
      return res.status(200).send(getNoindexFallbackHtml());
    }
    return sendNotFound(res);
  }

  const canonicalPath = articleCanonicalPath(article);
  if (req.path !== canonicalPath || queryId) {
    return res.redirect(301, canonicalPath);
  }

  const html = await safeRender(async () => renderSeoHtml(article, req.url), getNoindexFallbackHtml());
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(html);
}

// Reserved International News Hub route
seoRouter.get(
  ['/intelligence/international'],
  async (req: Request, res: Response, next: NextFunction) => {
    if (passThroughOrBaseHtml(req, res, next)) return;
    const html = await safeRender(
      () => renderHubSeoHtml('international'),
      getBaseHtml()
    );
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).send(html);
  }
);

seoRouter.get(['/intelligence', '/intelligence/:slug'], handleIntelligenceRoute);
seoRouter.get(['/prs', '/prs/:slug'], handlePrsRoute);

// 10. Legal & Statutory Compliance Routes (Privacy Policy, Terms of Service, Refund Policy)
seoRouter.get(
  ['/privacy', '/terms', '/refund', '/api/privacy', '/api/terms', '/api/refund'],
  (req: Request, res: Response, next: NextFunction) => {
    if (passThroughOrBaseHtml(req, res, next)) return;
    const path = req.path.toLowerCase();
    let type: 'privacy' | 'terms' | 'refund' = 'privacy';
    if (path.includes('terms')) type = 'terms';
    else if (path.includes('refund')) type = 'refund';

    const html = renderLegalSeoHtml(type);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).send(html);
  }
);

// 10b. Verified PYQ Public Read Endpoint (/api/observatory/pyq/:canonicalId)
// Strictly gated to `official-final` `scored` Prelims rows and verified 2023-2025 Mains rows.
seoRouter.get('/api/observatory/pyq/:canonicalId', async (req: Request, res: Response) => {
  const canonicalId = (req.params.canonicalId || '').trim();
  if (!canonicalId) {
    return res.status(404).json({ success: false, error: 'NOT_FOUND', message: 'Missing canonicalId.' });
  }
  try {
    const pyq = await fetchVerifiedPyqByCanonicalId(canonicalId);
    if (!pyq) {
      return res.status(404).json({
        success: false,
        error: 'NOT_FOUND',
        message: 'Verified question not found.',
      });
    }
    res.setHeader('Cache-Control', 'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json({ success: true, data: pyq });
  } catch (err: any) {
    console.warn('[seo-router] Error fetching verified PYQ:', err);
    return res.status(500).json({ success: false, error: 'INTERNAL_ERROR', message: 'Failed to load question.' });
  }
});

// 10c. Programmatic Syllabus Micro-Theme Hubs (/syllabus/:nodeId)
// Registered BEFORE the catch-all HUB_ROUTES loop so /syllabus/:nodeId gets unique SSR & canonical.
seoRouter.get('/syllabus/:nodeId', async (req: Request, res: Response, next: NextFunction) => {
  if (passThroughOrBaseHtml(req, res, next)) return;
  const nodeId = (req.params.nodeId || '').trim();
  if (!nodeId || !isValidCanonicalNodeId(nodeId)) {
    return sendNotFound(res);
  }

  const { value: hubData, timedOut } = await resolveWithTimeout(() => fetchSyllabusNodeHubData(nodeId));
  if (!hubData) {
    if (timedOut) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=120');
      return res.status(200).send(getNoindexFallbackHtml());
    }
    return sendNotFound(res);
  }

  const html = renderSyllabusNodeSeoHtml(hubData);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(html);
});

// 10d. Verified Individual PYQ Pages (/observatory/pyq/:canonicalId)
// Registered BEFORE the catch-all HUB_ROUTES loop; strictly gated by Zero-Hallucination Gate.
seoRouter.get('/observatory/pyq/:canonicalId', async (req: Request, res: Response, next: NextFunction) => {
  if (passThroughOrBaseHtml(req, res, next)) return;
  const canonicalId = (req.params.canonicalId || '').trim();
  if (!canonicalId) {
    return sendNotFound(res);
  }

  const { value: pyq, timedOut } = await resolveWithTimeout(() => fetchVerifiedPyqByCanonicalId(canonicalId));
  if (!pyq) {
    if (timedOut) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=120');
      return res.status(200).send(getNoindexFallbackHtml());
    }
    return sendNotFound(res);
  }

  const html = renderPyqSeoHtml(pyq);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(html);
});

// 11. Core Platform Hub Routes (Self-Referencing Canonical Hubs)
const HUB_ROUTES: Record<string, Parameters<typeof renderHubSeoHtml>[0]> = {
  '/observatory': 'observatory',
  '/globe': 'globe',
  '/earth-systems': 'globe',
  '/syllabus': 'syllabus',
  '/arena': 'arena',
  '/thinkers': 'thinkers',
  '/humanities': 'humanities',
  '/manifesto': 'manifesto',
  '/sources': 'sources',
  '/leaderboard': 'leaderboard',
  '/library': 'library',
};

for (const [routePath, section] of Object.entries(HUB_ROUTES)) {
  seoRouter.get([routePath, `${routePath}/:sub*`], async (req: Request, res: Response, next: NextFunction) => {
    if (passThroughOrBaseHtml(req, res, next)) return;
    try {
      const html = await renderHubSeoHtml(section);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
      return res.status(200).send(html);
    } catch (err) {
      console.warn(`[seo-router] Error rendering hub ${section}:`, err);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.status(200).send(getBaseHtml());
    }
  });
}
