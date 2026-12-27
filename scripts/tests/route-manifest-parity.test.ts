import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import {
  CANONICAL_ORIGIN,
  CANONICAL_ROUTES,
  LEGACY_REDIRECTS,
  buildSitemapSkeletonXml,
  canonicalUrlFor,
  getCanonicalHubRoutes,
  getSsrFooterLinks,
  resolveLegacyRedirect,
} from '../../src/lib/route-manifest.js';
import { resolveRoute } from '../../src/lib/routes.js';
import { generateMainSitemap } from '../../server-lib/seo/sitemap.js';
import { getNoindexFallbackHtml } from '../../server-lib/seo/bot-renderer.js';
import app from '../../api/server.js';

const ROOT = process.cwd();

function readJson<T>(relPath: string): T {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8')) as T;
}

function extractLocs(xml: string): string[] {
  return [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].trim());
}

async function withServer<T>(fn: (baseUrl: string) => Promise<T>): Promise<T> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  try {
    return await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
}

test('route manifest has unique canonical paths and valid 301 redirect targets', () => {
  const canonicalPaths = CANONICAL_ROUTES.map((r) => r.path);
  const canonicalSet = new Set(canonicalPaths);
  assert.equal(canonicalSet.size, canonicalPaths.length, 'duplicate canonical route paths detected');

  for (const entry of CANONICAL_ROUTES) {
    assert.ok(entry.path.startsWith('/'), `canonical path must start with '/': ${entry.path}`);
    if (entry.path !== '/') {
      assert.ok(!entry.path.endsWith('/'), `canonical path must not have trailing slash: ${entry.path}`);
    }
    assert.ok(canonicalUrlFor(entry.path).startsWith(CANONICAL_ORIGIN));
  }

  for (const redirect of LEGACY_REDIRECTS) {
    assert.equal(redirect.status, 301, `legacy redirect ${redirect.from} must be 301`);
    assert.ok(!canonicalSet.has(redirect.from), `legacy alias ${redirect.from} must not also be a canonical route`);
    assert.ok(canonicalSet.has(redirect.to), `legacy redirect target ${redirect.to} must be a canonical route`);
  }
});

test('client router resolves every canonical route with matching canonicalPath and never hijacks unmatched paths', () => {
  for (const entry of CANONICAL_ROUTES) {
    const resolved = resolveRoute(entry.path);
    assert.equal(resolved.notFound, false, `expected canonical path ${entry.path} to match`);
    assert.ok(resolved.meta, `expected meta for canonical path ${entry.path}`);
    assert.equal(
      resolved.meta?.canonicalPath,
      entry.path,
      `client canonicalPath mismatch for ${entry.path}: got ${resolved.meta?.canonicalPath}`
    );
  }

  // Dynamic subroutes must keep meta: null so SSR canonical tags are never overwritten
  for (const dynamicPath of [
    '/intelligence/ministry/ministry-of-finance',
    '/intelligence/sample-brief--1234',
    '/daily-edition/2026-04-01',
    '/prs/prs-sample-bill',
  ]) {
    const resolved = resolveRoute(dynamicPath);
    assert.equal(resolved.notFound, false, `expected dynamic route ${dynamicPath} to match`);
    assert.equal(resolved.meta, null, `dynamic route ${dynamicPath} must preserve SSR canonical (meta: null)`);
  }

  // Unmatched paths and unknown hub subpaths must never overwrite SSR canonical with '/'
  for (const invalidPath of [
    '/does-not-exist',
    '/globe/invalid-subpath',
    '/arena/typo',
    '/observatory/nonexistent',
    '/library/unknown',
    '/humanities/unknown',
    '/leaderboard/unknown',
    '/manifesto/unknown',
  ]) {
    const resolved = resolveRoute(invalidPath);
    assert.equal(resolved.notFound, true, `expected invalid path ${invalidPath} to be unmatched`);
    assert.notEqual(resolved.meta?.canonicalPath, '/', `invalid path ${invalidPath} must not supply homepage canonical meta`);
  }
});

test('vercel.json rewrites cover every canonical route and legacy alias while preserving headers and crons', () => {
  const vercel = readJson<{
    cleanUrls: boolean;
    trailingSlash: boolean;
    rewrites: Array<{ source: string; destination: string }>;
    crons: Array<{ path: string; schedule: string }>;
    headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
  }>('vercel.json');

  assert.equal(vercel.cleanUrls, true);
  assert.equal(vercel.trailingSlash, false);
  assert.ok(Array.isArray(vercel.crons) && vercel.crons.length >= 2, 'vercel.json crons must be preserved');
  assert.ok(Array.isArray(vercel.headers) && vercel.headers.length >= 5, 'vercel.json headers must be preserved');

  const apiRewriteSources = new Set(
    vercel.rewrites.filter((r) => r.destination === '/api/server').map((r) => r.source)
  );

  // Every non-root top-level canonical segment must be rewritten to /api/server
  for (const entry of CANONICAL_ROUTES) {
    if (entry.path === '/') continue;
    const topSegment = '/' + entry.path.split('/')[1];
    assert.ok(
      apiRewriteSources.has(topSegment),
      `vercel.json missing /api/server rewrite for canonical route ${topSegment}`
    );
  }

  // Every legacy redirect alias must be rewritten to /api/server so 301s fire at runtime
  for (const redirect of LEGACY_REDIRECTS) {
    assert.ok(
      apiRewriteSources.has(redirect.from),
      `vercel.json missing /api/server rewrite for legacy redirect ${redirect.from}`
    );
  }
});

test('sitemap skeleton, dynamic sitemap, and SSR footer contain zero legacy aliases or duplicates', async () => {
  const forbiddenPaths = new Set(LEGACY_REDIRECTS.map((r) => r.from));

  // Skeleton XML
  const skeletonXml = buildSitemapSkeletonXml();
  assert.ok(!skeletonXml.startsWith('\uFEFF'), 'sitemap skeleton must not start with UTF-8 BOM');
  assert.ok(skeletonXml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  const skeletonLocs = extractLocs(skeletonXml);
  assert.equal(new Set(skeletonLocs).size, skeletonLocs.length, 'duplicate URLs in sitemap skeleton');
  for (const loc of skeletonLocs) {
    assert.ok(loc.startsWith(CANONICAL_ORIGIN), `unexpected origin in skeleton: ${loc}`);
    const pathname = new URL(loc).pathname;
    assert.ok(!forbiddenPaths.has(pathname), `forbidden alias in sitemap skeleton: ${pathname}`);
  }

  // Dynamic sitemap XML
  const mainXml = await generateMainSitemap();
  assert.ok(!mainXml.startsWith('\uFEFF'), 'main sitemap must not start with UTF-8 BOM');
  assert.ok(mainXml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  const mainLocs = extractLocs(mainXml);
  assert.equal(new Set(mainLocs).size, mainLocs.length, 'duplicate URLs in main sitemap');
  const mainLocSet = new Set(mainLocs);
  for (const entry of CANONICAL_ROUTES) {
    assert.ok(
      mainLocSet.has(canonicalUrlFor(entry.path)),
      `canonical route missing from main sitemap: ${entry.path}`
    );
  }
  for (const loc of mainLocs) {
    const pathname = new URL(loc).pathname;
    assert.ok(!forbiddenPaths.has(pathname), `forbidden alias in main sitemap: ${pathname}`);
  }

  // SSR footer links
  const footerLinks = getSsrFooterLinks();
  const canonicalSet = new Set(CANONICAL_ROUTES.map((r) => r.path));
  for (const link of footerLinks) {
    assert.ok(canonicalSet.has(link.path), `SSR footer link must be canonical: ${link.path}`);
    assert.ok(!forbiddenPaths.has(link.path), `SSR footer must not link to alias: ${link.path}`);
  }
});

test('getNoindexFallbackHtml strips canonical and og:url and enforces noindex, follow', () => {
  const html = getNoindexFallbackHtml();
  assert.ok(!/<link\s+rel=["']canonical["']/i.test(html), 'fallback HTML must not contain canonical link');
  assert.ok(!/<meta\s+property=["']og:url["']/i.test(html), 'fallback HTML must not contain og:url');
  assert.ok(
    /<meta\s+name=["']robots["']\s+content=["']noindex,\s*follow["']\s*\/?>/i.test(html),
    'fallback HTML must include noindex, follow robots meta'
  );

  // Guard against accidental reintroduction of getBaseHtml in api/server.ts
  const apiServerSource = fs.readFileSync(path.join(ROOT, 'api/server.ts'), 'utf8');
  assert.ok(!apiServerSource.includes('getBaseHtml'), 'api/server.ts must use getNoindexFallbackHtml instead of getBaseHtml');
});

test('HTTP server enforces 301 legacy redirects, 404 hub subpaths, canonical hubs, and valid sitemap.xml', async () => {
  await withServer(async (baseUrl) => {
    // 1. Required legacy 301 redirects (including query string preservation)
    const expectedRedirects: Array<[string, string]> = [
      ['/thinkers', '/humanities'],
      ['/thinkers?ref=bookmark', '/humanities?ref=bookmark'],
      ['/earth-systems', '/globe'],
      ['/pillars', '/library'],
      ['/tracker', '/intelligence'],
      ['/brief', '/intelligence'],
      ['/syllabus', '/library'],
      ['/sources', '/manifesto'],
      ['/current-affairs', '/intelligence'],
      ['/news', '/intelligence'],
      ['/news/sample-article', '/intelligence/sample-article'],
    ];

    for (const [from, expectedLocation] of expectedRedirects) {
      const res = await fetch(`${baseUrl}${from}`, { redirect: 'manual' });
      assert.equal(res.status, 301, `expected HTTP 301 for ${from}, got ${res.status}`);
      assert.equal(
        res.headers.get('location'),
        expectedLocation,
        `expected Location ${expectedLocation} for ${from}, got ${res.headers.get('location')}`
      );
      // Verify helper parity
      assert.equal(resolveLegacyRedirect(from.split('?')[0], from), expectedLocation);
    }

    // 2. Invalid hub subpaths return HTTP 404 with noindex, follow and no canonical tag
    for (const badSubpath of [
      '/globe/invalid-subpath',
      '/arena/typo',
      '/library/nonexistent',
      '/humanities/nonexistent',
      '/observatory/nonexistent',
      '/leaderboard/nonexistent',
      '/manifesto/nonexistent',
    ]) {
      const res = await fetch(`${baseUrl}${badSubpath}`, { redirect: 'manual' });
      const body = await res.text();
      assert.equal(res.status, 404, `expected HTTP 404 for ${badSubpath}, got ${res.status}`);
      assert.ok(
        /<meta\s+name=["']robots["']\s+content=["']noindex,\s*follow["']\s*\/?>/i.test(body),
        `expected noindex, follow on 404 body for ${badSubpath}`
      );
      assert.ok(!/<link\s+rel=["']canonical["']/i.test(body), `404 body for ${badSubpath} must not have canonical link`);
    }

    // 3. Canonical hubs return 200 with exact self-referencing canonical and clean SSR footer
    for (const { path: hubPath } of getCanonicalHubRoutes()) {
      const res = await fetch(`${baseUrl}${hubPath}?seo=1`, { redirect: 'manual' });
      const body = await res.text();
      assert.equal(res.status, 200, `expected HTTP 200 for canonical hub ${hubPath}, got ${res.status}`);
      assert.ok(
        body.includes(`<link rel="canonical" href="${canonicalUrlFor(hubPath)}" />`),
        `expected self-referencing canonical ${canonicalUrlFor(hubPath)} on ${hubPath}`
      );
      assert.ok(!body.includes('href="/syllabus"'), `SSR HTML for ${hubPath} must not link to /syllabus`);
      assert.ok(!body.includes('href="/sources"'), `SSR HTML for ${hubPath} must not link to /sources`);
      assert.ok(!body.includes('href="/thinkers"'), `SSR HTML for ${hubPath} must not link to /thinkers`);
    }

    // 4. /sitemap.xml returns valid UTF-8 XML without BOM and zero alias URLs
    const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`, { redirect: 'manual' });
    const sitemapBuf = Buffer.from(await sitemapRes.arrayBuffer());
    assert.equal(sitemapRes.status, 200);
    assert.ok(
      (sitemapRes.headers.get('content-type') || '').includes('application/xml'),
      'sitemap.xml must return application/xml content-type'
    );
    assert.ok(
      !(sitemapBuf[0] === 0xef && sitemapBuf[1] === 0xbb && sitemapBuf[2] === 0xbf),
      'sitemap.xml must not contain UTF-8 BOM bytes'
    );
    const sitemapText = sitemapBuf.toString('utf8');
    assert.ok(sitemapText.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    const locs = extractLocs(sitemapText);
    assert.equal(new Set(locs).size, locs.length, 'sitemap.xml must not contain duplicate <loc> entries');
    for (const alias of LEGACY_REDIRECTS) {
      assert.ok(
        !locs.includes(canonicalUrlFor(alias.from)),
        `sitemap.xml must not contain legacy alias ${alias.from}`
      );
    }
  });
});
