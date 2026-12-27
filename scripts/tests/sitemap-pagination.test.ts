import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  generateMainSitemap,
  CURRENT_AFFAIRS_PAGE_SIZE,
  PIB_DIGESTS_PAGE_SIZE,
  MAX_SITEMAP_URLS,
} from '../../server-lib/seo/sitemap.js';
import {
  fetchRecentPastEditionDates,
  renderDailyEditionSeoHtml,
  PAST_DIGESTS_PAGE_SIZE,
  PAST_DIGESTS_MAX_PAGES,
  PAST_DIGESTS_TARGET_DATES,
} from '../../server-lib/seo/bot-renderer.js';

interface RecordedQuery {
  table: string;
  selectCols: string;
  orders: Array<{ column: string; ascending: boolean }>;
  neqFilters: Array<{ column: string; value: unknown }>;
  range?: { from: number; to: number };
  limit?: number;
}

interface MockTableConfig {
  rows: Record<string, any>[];
  failOnPage?: number; // 0-based page index where error is returned
}

function createMockSupabase(tables: Record<string, MockTableConfig>) {
  const queries: RecordedQuery[] = [];
  const pageCounters: Record<string, number> = {};

  return {
    queries,
    from(table: string) {
      const state: RecordedQuery = {
        table,
        selectCols: '',
        orders: [],
        neqFilters: [],
      };
      let isMaybeSingle = false;

      const execute = async () => {
        queries.push({ ...state, orders: [...state.orders], neqFilters: [...state.neqFilters] });
        const config = tables[table] ?? { rows: [] };
        const pageIdx = pageCounters[table] ?? 0;

        if (state.range) {
          pageCounters[table] = pageIdx + 1;
          if (config.failOnPage !== undefined && pageIdx === config.failOnPage) {
            return { data: null, error: { message: `Simulated error on ${table} page ${pageIdx}` } };
          }
        }

        let rows = [...config.rows];
        for (const f of state.neqFilters) {
          rows = rows.filter((r) => r[f.column] !== f.value);
        }

        if (state.range) {
          rows = rows.slice(state.range.from, state.range.to + 1);
        } else if (state.limit !== undefined) {
          rows = rows.slice(0, state.limit);
        }

        if (isMaybeSingle) {
          return { data: rows[0] ?? null, error: null };
        }
        return { data: rows, error: null };
      };

      const builder: any = {
        select(cols: string) {
          state.selectCols = cols;
          return builder;
        },
        neq(column: string, value: unknown) {
          state.neqFilters.push({ column, value });
          return builder;
        },
        eq() {
          return builder;
        },
        or() {
          return builder;
        },
        order(column: string, opts?: { ascending?: boolean }) {
          state.orders.push({ column, ascending: opts?.ascending ?? true });
          return builder;
        },
        range(from: number, to: number) {
          state.range = { from, to };
          return execute();
        },
        limit(n: number) {
          state.limit = n;
          return builder;
        },
        maybeSingle() {
          isMaybeSingle = true;
          return execute();
        },
        then(resolve: any, reject: any) {
          return execute().then(resolve, reject);
        },
      };

      return builder;
    },
  };
}

function extractLocs(xml: string): string[] {
  return Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g), (m) => m[1]);
}

test('generateMainSitemap paginates current_affairs beyond 2,000 rows with stable ordering and exports all articles and ministries', async () => {
  const totalArticles = 2382;
  const articleRows = Array.from({ length: totalArticles }, (_, i) => {
    const idx = i + 1;
    const isLast = idx === totalArticles;
    return {
      id: `art-${String(idx).padStart(4, '0')}`,
      headline: `Policy Dispatch ${idx}`,
      published_at: '2026-04-01T00:00:00Z',
      created_at: '2026-04-01T00:00:00Z',
      source: 'PIB',
      ministry: isLast ? 'Ministry of Tribal Affairs' : 'Ministry of Finance',
      summary: { prelims: 'What the scheme covers and who runs it.' },
    };
  });

  const mock = createMockSupabase({
    current_affairs: { rows: articleRows },
    pib_digests: { rows: [] },
  });

  const xml = await generateMainSitemap({ supabase: mock, bypassCache: true });

  // Verify BOM-free UTF-8 XML and canonical domain
  assert.equal(xml.charCodeAt(0), 0x3c, 'XML must not start with UTF-8 BOM');
  assert.ok(!xml.startsWith('\uFEFF'), 'XML must be BOM-free');
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n'));

  const locs = extractLocs(xml);
  for (const loc of locs) {
    assert.ok(loc.startsWith('https://www.tark.live/'), `Expected canonical domain for ${loc}`);
  }

  // Verify all 2,382 articles and the ministry that only appears after row 2,000 are present
  const articleLocs = locs.filter((l) => l.startsWith('https://www.tark.live/intelligence/policy-dispatch-'));
  assert.equal(articleLocs.length, totalArticles);
  assert.ok(locs.includes('https://www.tark.live/intelligence/policy-dispatch-2382--art-2382'));
  assert.ok(locs.includes('https://www.tark.live/intelligence/ministry/ministry-of-tribal-affairs'));
  assert.ok(locs.includes('https://www.tark.live/intelligence/ministry/ministry-of-finance'));

  // Verify .range() pagination bounds and stable descending ordering (created_at desc, id desc)
  const caQueries = mock.queries.filter((q) => q.table === 'current_affairs');
  assert.equal(caQueries.length, 3);
  assert.deepEqual(
    caQueries.map((q) => q.range),
    [
      { from: 0, to: CURRENT_AFFAIRS_PAGE_SIZE - 1 },
      { from: CURRENT_AFFAIRS_PAGE_SIZE, to: CURRENT_AFFAIRS_PAGE_SIZE * 2 - 1 },
      { from: CURRENT_AFFAIRS_PAGE_SIZE * 2, to: CURRENT_AFFAIRS_PAGE_SIZE * 3 - 1 },
    ]
  );
  for (const q of caQueries) {
    assert.deepEqual(q.orders, [
      { column: 'created_at', ascending: false },
      { column: 'id', ascending: false },
    ]);
  }
});

test('generateMainSitemap paginates and deduplicates pib_digests across pages', async () => {
  // 120 distinct dates with 10 duplicate rows each = 1,200 rows (> 1,000 page size)
  const digestRows: Record<string, any>[] = [];
  const start = Date.UTC(2026, 3, 1);
  for (let d = 0; d < 120; d++) {
    const dt = new Date(start - d * 86400_000).toISOString().slice(0, 10);
    for (let dup = 0; dup < 10; dup++) {
      digestRows.push({
        date: dt,
        created_at: `${dt}T${String(18 - dup).padStart(2, '0')}:00:00Z`,
      });
    }
  }

  const mock = createMockSupabase({
    current_affairs: { rows: [] },
    pib_digests: { rows: digestRows },
  });

  const xml = await generateMainSitemap({ supabase: mock, bypassCache: true });
  const locs = extractLocs(xml);
  const editionLocs = locs.filter((l) => l.startsWith('https://www.tark.live/daily-edition/'));

  assert.equal(editionLocs.length, 120);
  assert.equal(new Set(editionLocs).size, 120);

  const digestQueries = mock.queries.filter((q) => q.table === 'pib_digests');
  assert.equal(digestQueries.length, 2);
  assert.deepEqual(
    digestQueries.map((q) => q.range),
    [
      { from: 0, to: PIB_DIGESTS_PAGE_SIZE - 1 },
      { from: PIB_DIGESTS_PAGE_SIZE, to: PIB_DIGESTS_PAGE_SIZE * 2 - 1 },
    ]
  );
  for (const q of digestQueries) {
    assert.deepEqual(q.orders, [
      { column: 'date', ascending: false },
      { column: 'created_at', ascending: false },
    ]);
  }
});

test('generateMainSitemap keeps collected URLs when a later Supabase page errors', async () => {
  const articleRows = Array.from({ length: 1500 }, (_, i) => ({
    id: `err-art-${i + 1}`,
    headline: `Resilient Brief ${i + 1}`,
    published_at: '2026-04-01T00:00:00Z',
    created_at: '2026-04-01T00:00:00Z',
    source: 'PIB',
    ministry: 'Ministry of Defence',
    summary: { prelims: 'A prelims note keeps the article out of the short list.' },
  }));

  const mock = createMockSupabase({
    current_affairs: { rows: articleRows, failOnPage: 1 },
    pib_digests: { rows: [{ date: '2026-04-01', created_at: '2026-04-01T12:00:00Z' }] },
  });

  const xml = await generateMainSitemap({ supabase: mock, bypassCache: true });
  const locs = extractLocs(xml);

  const articleLocs = locs.filter((l) => l.startsWith('https://www.tark.live/intelligence/resilient-brief-'));
  assert.equal(articleLocs.length, CURRENT_AFFAIRS_PAGE_SIZE);
  assert.ok(locs.includes('https://www.tark.live/intelligence/ministry/ministry-of-defence'));
  assert.ok(locs.includes('https://www.tark.live/daily-edition/2026-04-01'));
});

test('generateMainSitemap enforces the 45,000-URL cap', async () => {
  const articleRows = Array.from({ length: MAX_SITEMAP_URLS + 1500 }, (_, i) => ({
    id: `cap-${i + 1}`,
    headline: `Cap Article ${i + 1}`,
    published_at: '2026-04-01T00:00:00Z',
    created_at: '2026-04-01T00:00:00Z',
    source: 'PIB',
    ministry: null,
    summary: { prelims: 'A prelims note keeps the article out of the short list.' },
  }));

  const mock = createMockSupabase({
    current_affairs: { rows: articleRows },
    pib_digests: { rows: [{ date: '2026-04-01', created_at: '2026-04-01T12:00:00Z' }] },
  });

  const xml = await generateMainSitemap({ supabase: mock, bypassCache: true });
  const locs = extractLocs(xml);

  assert.equal(locs.length, MAX_SITEMAP_URLS);
  const caQueries = mock.queries.filter((q) => q.table === 'current_affairs');
  assert.ok(caQueries.length <= Math.ceil(MAX_SITEMAP_URLS / CURRENT_AFFAIRS_PAGE_SIZE));
});

test('bot-renderer restores all 14 distinct past edition archive links across paginated pib_digests rows', async () => {
  // 20 distinct dates with 20 rows each = 400 rows (requires 2 pages of 200 to reach 14 distinct dates)
  const digestRows: Record<string, any>[] = [];
  const start = Date.UTC(2026, 3, 20);
  for (let d = 0; d < 20; d++) {
    const dt = new Date(start - d * 86400_000).toISOString().slice(0, 10);
    for (let dup = 0; dup < 20; dup++) {
      digestRows.push({
        date: dt,
        title: `Edition ${dt}`,
        content: `Summary for ${dt}`,
        created_at: `${dt}T${String(23 - dup).padStart(2, '0')}:00:00Z`,
      });
    }
  }

  const mock = createMockSupabase({
    pib_digests: { rows: digestRows },
    current_affairs: { rows: [] },
    current_affairs_mcqs: { rows: [] },
  });

  const dates = await fetchRecentPastEditionDates(mock);
  assert.equal(dates.length, PAST_DIGESTS_TARGET_DATES);
  assert.equal(new Set(dates).size, PAST_DIGESTS_TARGET_DATES);
  assert.equal(dates[0], '2026-04-20');
  assert.equal(dates[13], '2026-04-07');

  const rangeQueries = mock.queries.filter((q) => q.table === 'pib_digests' && q.range);
  assert.equal(rangeQueries.length, 2);
  assert.deepEqual(
    rangeQueries.map((q) => q.range),
    [
      { from: 0, to: PAST_DIGESTS_PAGE_SIZE - 1 },
      { from: PAST_DIGESTS_PAGE_SIZE, to: PAST_DIGESTS_PAGE_SIZE * 2 - 1 },
    ]
  );

  // Also verify renderDailyEditionSeoHtml renders all 14 archive links
  const mockForHtml = createMockSupabase({
    pib_digests: { rows: digestRows },
    current_affairs: { rows: [] },
    current_affairs_mcqs: { rows: [] },
  });
  const html = await renderDailyEditionSeoHtml('2026-04-20', { supabase: mockForHtml, bypassCache: true });
  for (const d of dates) {
    assert.ok(html.includes(`href="/daily-edition/${d}"`), `Expected archive link for ${d}`);
  }
});

test('fetchRecentPastEditionDates stops after max 10 pages even when fewer than 14 distinct dates exist', async () => {
  // 2,500 rows all on the same 3 dates -> should stop after 10 pages (2,000 rows)
  const digestRows = Array.from({ length: 2500 }, (_, i) => ({
    date: `2026-04-${String(10 + (i % 3)).padStart(2, '0')}`,
    created_at: '2026-04-12T10:00:00Z',
  }));

  const mock = createMockSupabase({
    pib_digests: { rows: digestRows },
  });

  const dates = await fetchRecentPastEditionDates(mock);
  assert.equal(dates.length, 3);
  const rangeQueries = mock.queries.filter((q) => q.table === 'pib_digests' && q.range);
  assert.equal(rangeQueries.length, PAST_DIGESTS_MAX_PAGES);
});

test('public/llms.txt and public/llms-full.txt reflect live counts and canonical URL patterns', () => {
  const llmsTxt = fs.readFileSync(path.resolve(process.cwd(), 'public/llms.txt'), 'utf-8');
  const llmsFullTxt = fs.readFileSync(path.resolve(process.cwd(), 'public/llms-full.txt'), 'utf-8');

  assert.ok(!llmsTxt.startsWith('\uFEFF'), 'llms.txt must be BOM-free');
  assert.ok(!llmsFullTxt.startsWith('\uFEFF'), 'llms-full.txt must be BOM-free');

  assert.ok(llmsTxt.includes('2,300+ intelligence articles'), 'llms.txt should cite 2,300+ intelligence articles');
  assert.ok(llmsTxt.includes('daily PIB editions'), 'llms.txt should mention daily PIB editions');
  assert.ok(llmsTxt.includes('PRS dossiers'), 'llms.txt should mention PRS dossiers');
  assert.ok(!llmsTxt.includes('1,500+'), 'llms.txt must not contain stale 1,500+ count');

  assert.ok(llmsFullTxt.includes('/intelligence/:slug--:uuid'), 'llms-full.txt should use canonical /intelligence/:slug--:uuid pattern');
  assert.ok(!llmsFullTxt.includes('/intelligence/:slug?id=:uuid'), 'llms-full.txt must not contain deprecated query-param pattern');
});
