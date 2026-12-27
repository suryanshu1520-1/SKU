import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { ALL_LESSONS, HELD_LESSONS } from '../../src/data/earth-systems/lessons/index.js';
import canonData from '../../src/data/humanities-canon.json' with { type: 'json' };
import { generateMainSitemap } from '../../server-lib/seo/sitemap.js';
import { renderGlobeLessonSeoHtml, renderThinkerSeoHtml } from '../../server-lib/seo/bot-renderer.js';
import { seoRouter } from '../../server-lib/seo/routes.js';
import { resolveRoute } from '../../src/lib/routes.js';
import { buildAutopsyShareText } from '../../src/lib/autopsyShare.js';

function startTestServer() {
  const app = express();
  app.use(seoRouter);
  return new Promise<{ server: http.Server; baseUrl: string }>((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      assert.ok(addr && typeof addr === 'object');
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function requestRaw(baseUrl: string, pathAndQuery: string): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.get(`${baseUrl}${pathAndQuery}`, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode || 0, headers: res.headers, body }));
    });
    req.on('error', reject);
  });
}

test('sitemap includes all 10 live globe lessons and 10 thinkers, excludes HELD_LESSONS and /thinkers', async () => {
  const xml = await generateMainSitemap();
  assert.equal(xml.charCodeAt(0) === 0xfeff, false, 'sitemap XML must be BOM-free');

  for (const lesson of ALL_LESSONS) {
    assert.ok(
      xml.includes(`<loc>https://www.tark.live/globe/${lesson.id}</loc>`),
      `missing live lesson in sitemap: ${lesson.id}`
    );
  }
  for (const held of HELD_LESSONS) {
    assert.equal(
      xml.includes(`/globe/${held.id}`),
      false,
      `held lesson must never appear in sitemap: ${held.id}`
    );
  }
  for (const thinker of canonData.thinkers) {
    assert.ok(
      xml.includes(`<loc>https://www.tark.live/humanities/${thinker.id}</loc>`),
      `missing thinker in sitemap: ${thinker.id}`
    );
  }
  assert.equal(
    xml.includes('<loc>https://www.tark.live/thinkers</loc>'),
    false,
    'duplicate /thinkers hub must be removed from sitemap'
  );
  assert.ok(
    xml.includes('<loc>https://www.tark.live/humanities</loc>'),
    '/humanities hub must remain in sitemap'
  );
});

test('renderGlobeLessonSeoHtml renders unique metadata for all 10 live lessons and null for HELD_LESSONS', () => {
  const titles = new Set<string>();
  for (const lesson of ALL_LESSONS) {
    const html = renderGlobeLessonSeoHtml(lesson.id);
    assert.ok(html, `expected SSR HTML for ${lesson.id}`);
    assert.ok(html.includes(`<link rel="canonical" href="https://www.tark.live/globe/${lesson.id}" />`), `canonical mismatch for ${lesson.id}`);
    assert.ok(html.includes(`property="og:url" content="https://www.tark.live/globe/${lesson.id}"`), `og:url mismatch for ${lesson.id}`);
    const titleMatch = html.match(/<title>(.*?)<\/title>/);
    assert.ok(titleMatch?.[1], `missing <title> for ${lesson.id}`);
    titles.add(titleMatch[1]);
  }
  assert.equal(titles.size, ALL_LESSONS.length, 'every live lesson must have a unique title');

  for (const held of HELD_LESSONS) {
    assert.equal(renderGlobeLessonSeoHtml(held.id), null, `held lesson must return null: ${held.id}`);
  }
  assert.equal(renderGlobeLessonSeoHtml('lesson_does_not_exist'), null);
});

test('renderThinkerSeoHtml renders unique metadata for all 10 thinkers and null for unknown slugs', () => {
  const titles = new Set<string>();
  for (const thinker of canonData.thinkers) {
    const html = renderThinkerSeoHtml(thinker.id);
    assert.ok(html, `expected SSR HTML for ${thinker.id}`);
    assert.ok(html.includes(`<link rel="canonical" href="https://www.tark.live/humanities/${thinker.id}" />`), `canonical mismatch for ${thinker.id}`);
    assert.ok(html.includes(`property="og:url" content="https://www.tark.live/humanities/${thinker.id}"`), `og:url mismatch for ${thinker.id}`);
    const titleMatch = html.match(/<title>(.*?)<\/title>/);
    assert.ok(titleMatch?.[1], `missing <title> for ${thinker.id}`);
    titles.add(titleMatch[1]);
  }
  assert.equal(titles.size, canonData.thinkers.length, 'every thinker must have a unique title');
  assert.equal(renderThinkerSeoHtml('unknown-thinker'), null);
});

test('seoRouter serves 200 SSR HTML, 404 noindex for held/unknown routes, and 301 redirects for legacy /thinkers URLs', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const farakka = await requestRaw(baseUrl, '/globe/lesson_farakka?seo=1');
    assert.equal(farakka.status, 200);
    assert.ok(farakka.body.includes('<link rel="canonical" href="https://www.tark.live/globe/lesson_farakka" />'));
    assert.ok(farakka.body.includes('The Ganga at Farakka'));

    const ambedkar = await requestRaw(baseUrl, '/humanities/ambedkar?seo=1');
    assert.equal(ambedkar.status, 200);
    assert.ok(ambedkar.body.includes('<link rel="canonical" href="https://www.tark.live/humanities/ambedkar" />'));
    assert.ok(ambedkar.body.includes('Dr. B. R. Ambedkar'));

    const held = await requestRaw(baseUrl, '/globe/lesson_hormuz?seo=1');
    assert.equal(held.status, 404);
    assert.ok(held.body.includes('noindex, follow'));

    const unknownThinker = await requestRaw(baseUrl, '/humanities/unknown?seo=1');
    assert.equal(unknownThinker.status, 404);
    assert.ok(unknownThinker.body.includes('noindex, follow'));

    const thinkersHub = await requestRaw(baseUrl, '/thinkers');
    assert.equal(thinkersHub.status, 301);
    assert.equal(thinkersHub.headers.location, '/humanities');

    const thinkersSlug = await requestRaw(baseUrl, '/thinkers/ambedkar');
    assert.equal(thinkersSlug.status, 301);
    assert.equal(thinkersSlug.headers.location, '/humanities/ambedkar');

    const thinkersWithPassage = await requestRaw(baseUrl, '/thinkers/ambedkar?passage=3');
    assert.equal(thinkersWithPassage.status, 301);
    assert.equal(thinkersWithPassage.headers.location, '/humanities/ambedkar?passage=3');

    const legacyQuery = await requestRaw(baseUrl, '/humanities?thinker=ambedkar&view=book');
    assert.equal(legacyQuery.status, 301);
    assert.equal(legacyQuery.headers.location, '/humanities/ambedkar?view=book');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('resolveRoute defers document meta to deep-link detail components', () => {
  assert.equal(resolveRoute('/globe/lesson_cauvery').tab, 'globe');
  assert.equal(resolveRoute('/globe/lesson_cauvery').meta, null);
  assert.ok(resolveRoute('/globe').meta);

  assert.equal(resolveRoute('/humanities/kant').tab, 'humanities');
  assert.equal(resolveRoute('/humanities/kant').meta, null);
  assert.ok(resolveRoute('/humanities').meta);
});

test('buildAutopsyShareText formats diagnostic summary cleanly without PII', () => {
  const text = buildAutopsyShareText({
    title: 'Geography Practice',
    correct: 7,
    incorrect: 3,
    unattempted: 0,
    weakestSubject: { name: 'Geography', accuracy: 50 },
  });
  assert.ok(text.includes('12.02 / 20'));
  assert.ok(text.includes('70% accuracy'));
  assert.ok(text.includes('Weakest subject: Geography (50%)'));
  assert.ok(text.includes('https://www.tark.live/arena'));
  assert.equal(text.includes('@'), false, 'must not contain email addresses');
});
