/**
 * scripts/tests/coverage-scope-pushdown.test.ts
 *
 * Regression & benchmark suite verifying:
 *   1. SQL migration adds `classification_version`, `idx_ca_scope_created_id`, and
 *      updates `publish_news_dispatch_atomic` without touching `pib_digests` or RLS policies.
 *   2. Write paths (`upsertCurrentAffairs` & `publishNewsDispatch`) persist both
 *      `coverage_scope` and `classification_version === CLASSIFICATION_VERSION`.
 *   3. `scripts/backfill-coverage-and-tags.ts` preserves read-only audit by default,
 *      backfills all stale rows in bounded batches with `--apply`, and is idempotent.
 *   4. Pushed-down scoped queries (`queryIntelligenceFeed`, `CurrentAffairs` international
 *      pagination via `fetchInternationalFeedPage`, and `renderHubSeoHtml('international')`)
 *      each issue exactly 1 query per page, return identical IDs to baseline `selectClassifiedPage`,
 *      and transfer zero `summary` JSONB bytes in `bot-renderer.ts`.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CLASSIFICATION_VERSION,
  classifyArticle,
  type CoverageScope,
} from '../../src/lib/article-classification.js';
import {
  CURRENT_AFFAIRS_FEED_COLUMNS,
  coverageScopesForFeed,
  detectStaleClassificationRows,
  fetchInternationalFeedPage,
  selectClassifiedPage,
} from '../../src/lib/article-feed-selection.js';
import { queryIntelligenceFeed } from '../../server-lib/news/read.js';
import { renderHubSeoHtml } from '../../server-lib/seo/bot-renderer.js';
import { upsertCurrentAffairs } from '../../server-lib/cron/db.js';
import { publishNewsDispatch } from '../../server-lib/news/publication.js';
import { runBackfillCoverageAndTags } from '../backfill-coverage-and-tags.js';

interface SeedRow {
  id: string;
  source: string;
  ministry: string;
  headline: string;
  url: string;
  summary: { bullets: string[]; padding: string; [k: string]: unknown };
  node_id: string | null;
  published_at: string;
  source_published_at: string | null;
  coverage_scope: CoverageScope;
  classification_version: string | null;
  content_version: number;
  story_id: string | null;
  chain_id: string | null;
  ring_depth: number | null;
  entity_slugs: string[];
  created_at: string;
}

interface QueryTelemetry {
  columns: string;
  countOption?: string;
  filters: Array<{ op: string; col: string; value: unknown }>;
  range?: [number, number];
  limit?: number;
  rowsReturned: number;
  bytesTransferred: number;
  summaryBytesTransferred: number;
}

function createSeedDataset(totalRows = 2500): SeedRow[] {
  const rows: SeedRow[] = [];
  const baseTime = Date.parse('2026-10-30T12:00:00.000Z');
  const summaryPadding = 'x'.repeat(2048);

  for (let i = 0; i < totalRows; i++) {
    const id = `00000000-0000-4000-8000-${String(totalRows - i).padStart(12, '0')}`;
    const createdAt = new Date(baseTime - i * 60_000).toISOString();
    let source = 'PIB';
    let ministry = 'Ministry of Finance';
    let headline = `India launches domestic policy initiative ${i} in Mumbai`;
    let bullets = [`Union government announced domestic reform ${i} in India.`];

    // 20% international (10% pure international, 10% cross_border)
    const mod = i % 10;
    if (mod === 0) {
      source = 'WTO';
      ministry = 'International Trade';
      headline = `WTO panel adopts trade ruling on European Union tariffs ${i}`;
      bullets = [`France and Germany reviewed multilateral tariff rules ${i}.`];
    } else if (mod === 1) {
      source = 'MEA';
      ministry = 'Ministry of External Affairs';
      headline = `India and France sign bilateral technology MoU ${i}`;
      bullets = [`India and France signed a bilateral agreement in Paris ${i}.`];
    } else if (mod === 9 && i % 50 === 49) {
      source = 'UNKNOWN';
      ministry = 'General';
      headline = `General bulletin ${i}`;
      bullets = ['Brief update with no geographic actor.'];
    }

    const classified = classifyArticle({ source, ministry, headline, summary: { bullets } });

    rows.push({
      id,
      source,
      ministry,
      headline,
      url: `https://example.org/article/${i}`,
      summary: { bullets, padding: summaryPadding },
      node_id: classified.primary?.nodeId ?? null,
      published_at: createdAt,
      source_published_at: createdAt,
      coverage_scope: classified.coverage.scope,
      classification_version: CLASSIFICATION_VERSION,
      content_version: 1,
      story_id: null,
      chain_id: null,
      ring_depth: null,
      entity_slugs: [],
      created_at: createdAt,
    });
  }

  // Add a few PIB_Digest rows that must always be excluded by the partial index predicate
  for (let d = 0; d < 5; d++) {
    const createdAt = new Date(baseTime + (d + 1) * 60_000).toISOString();
    rows.unshift({
      id: `11111111-1111-4000-8000-${String(d).padStart(12, '0')}`,
      source: 'PIB_Digest',
      ministry: 'PIB',
      headline: `PIB Daily Digest ${d}`,
      url: `https://example.org/digest/${d}`,
      summary: { bullets: ['Digest summary'], padding: summaryPadding },
      node_id: null,
      published_at: createdAt,
      source_published_at: createdAt,
      coverage_scope: 'international',
      classification_version: CLASSIFICATION_VERSION,
      content_version: 1,
      story_id: null,
      chain_id: null,
      ring_depth: null,
      entity_slugs: [],
      created_at: createdAt,
    });
  }

  return rows;
}

function createMockSupabase(initialRows: SeedRow[]) {
  const rows = initialRows.map(row => ({ ...row, summary: { ...row.summary } }));
  const queries: QueryTelemetry[] = [];
  const updates: Array<{ payload: Record<string, unknown>; ids: string[] }> = [];
  const upserts: Array<Record<string, unknown>> = [];
  const rpcCalls: Array<{ name: string; params: Record<string, unknown> }> = [];

  function projectRow(row: SeedRow, columns: string) {
    if (columns.trim() === '*') return { ...row };
    const cols = columns.split(',').map(c => c.trim()).filter(Boolean);
    const out: Record<string, unknown> = {};
    for (const col of cols) {
      out[col] = (row as any)[col];
    }
    return out;
  }

  function makeSelectBuilder(columns: string, selectOpts?: { count?: string }) {
    const filters: Array<{ op: string; col: string; value: unknown }> = [];
    const orders: Array<{ col: string; ascending: boolean }> = [];
    let rangeSpec: [number, number] | undefined;
    let limitSpec: number | undefined;
    let isMaybeSingle = false;

    const execute = async () => {
      let filtered = rows.slice();
      for (const f of filters) {
        if (f.op === 'eq') filtered = filtered.filter(r => (r as any)[f.col] === f.value);
        else if (f.op === 'neq') filtered = filtered.filter(r => (r as any)[f.col] !== f.value);
        else if (f.op === 'in') {
          const set = new Set(f.value as unknown[]);
          filtered = filtered.filter(r => set.has((r as any)[f.col]));
        } else if (f.op === 'gte') filtered = filtered.filter(r => String((r as any)[f.col]) >= String(f.value));
        else if (f.op === 'lt') filtered = filtered.filter(r => String((r as any)[f.col]) < String(f.value));
      }

      if (orders.length > 0) {
        filtered.sort((a, b) => {
          for (const o of orders) {
            const av = String((a as any)[o.col] ?? '');
            const bv = String((b as any)[o.col] ?? '');
            if (av !== bv) return o.ascending ? av.localeCompare(bv) : bv.localeCompare(av);
          }
          return 0;
        });
      }

      const totalCount = selectOpts?.count === 'exact' ? filtered.length : null;
      let sliced = filtered;
      if (rangeSpec) {
        sliced = filtered.slice(rangeSpec[0], rangeSpec[1] + 1);
      } else if (limitSpec !== undefined) {
        sliced = filtered.slice(0, limitSpec);
      }

      const projected = sliced.map(r => projectRow(r, columns));
      const bytesTransferred = Buffer.byteLength(JSON.stringify(projected), 'utf8');
      const summaryBytesTransferred = projected.reduce((acc, item) => {
        if ('summary' in item && item.summary !== undefined) {
          return acc + Buffer.byteLength(JSON.stringify(item.summary), 'utf8');
        }
        return acc;
      }, 0);

      queries.push({
        columns,
        countOption: selectOpts?.count,
        filters,
        range: rangeSpec,
        limit: limitSpec,
        rowsReturned: projected.length,
        bytesTransferred,
        summaryBytesTransferred,
      });

      if (isMaybeSingle) {
        return { data: projected[0] ?? null, error: null, count: totalCount };
      }
      return { data: projected, error: null, count: totalCount };
    };

    const builder: any = {
      eq(col: string, value: unknown) { filters.push({ op: 'eq', col, value }); return builder; },
      neq(col: string, value: unknown) { filters.push({ op: 'neq', col, value }); return builder; },
      in(col: string, value: unknown[]) { filters.push({ op: 'in', col, value }); return builder; },
      gte(col: string, value: unknown) { filters.push({ op: 'gte', col, value }); return builder; },
      lt(col: string, value: unknown) { filters.push({ op: 'lt', col, value }); return builder; },
      or(_expr: string) { return builder; },
      order(col: string, opts?: { ascending?: boolean }) {
        orders.push({ col, ascending: opts?.ascending ?? true });
        return builder;
      },
      range(from: number, to: number) { rangeSpec = [from, to]; return builder; },
      limit(n: number) { limitSpec = n; return builder; },
      maybeSingle() { isMaybeSingle = true; return execute(); },
      then(resolve: any, reject: any) { return execute().then(resolve, reject); },
    };
    return builder;
  }

  const client = {
    from(table: string) {
      assert.equal(table, 'current_affairs');
      return {
        select(columns: string, selectOpts?: { count?: string }) {
          return makeSelectBuilder(columns, selectOpts);
        },
        update(payload: Record<string, unknown>) {
          return {
            async in(col: string, ids: string[]) {
              assert.equal(col, 'id');
              const idSet = new Set(ids);
              for (const row of rows) {
                if (idSet.has(row.id)) {
                  Object.assign(row, payload);
                }
              }
              updates.push({ payload, ids: [...ids] });
              return { error: null };
            },
          };
        },
        upsert(batch: Array<Record<string, unknown>>) {
          upserts.push(...batch);
          return {
            select(_col: string) {
              return {
                async single() {
                  return { data: { id: 'upserted-id-1' }, error: null };
                },
              };
            },
          };
        },
      };
    },
    async rpc(name: string, params: Record<string, unknown>) {
      rpcCalls.push({ name, params });
      return {
        data: {
          status: 'published',
          story_id: 'story-1',
          revision_no: 1,
          revision_id: 'rev-1',
          article_id: 'art-1',
        },
        error: null,
      };
    },
  };

  return { client, rows, queries, updates, upserts, rpcCalls };
}

test('SQL migration adds classification_version, idx_ca_scope_created_id, and updates publish_news_dispatch_atomic safely', () => {
  const migrationPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261030120000_persist_coverage_scope_pushdown.sql'
  );
  const sql = fs.readFileSync(migrationPath, 'utf8');

  assert.match(sql, /ADD COLUMN IF NOT EXISTS classification_version TEXT/i);
  assert.match(
    sql,
    /CREATE INDEX IF NOT EXISTS idx_ca_scope_created_id\s+ON public\.current_affairs\s*\(\s*coverage_scope,\s*created_at DESC,\s*id DESC\s*\)\s+WHERE source <> 'PIB_Digest'/i
  );
  assert.match(sql, /p_classification_version TEXT DEFAULT NULL/i);
  assert.match(sql, /classification_version\s*=\s*p_classification_version/i);
  assert.match(sql, /SET search_path = public, pg_temp/i);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.publish_news_dispatch_atomic/i);

  // Guardrail: must not touch pib_digests or RLS policies
  assert.doesNotMatch(sql, /pib_digests/i);
  assert.doesNotMatch(sql, /CREATE POLICY|DROP POLICY|ALTER POLICY/i);
});

test('write paths persist coverage_scope and classification_version equal to classifyArticle and CLASSIFICATION_VERSION', async () => {
  const mock = createMockSupabase([]);

  const upsertRes = await upsertCurrentAffairs({
    source: 'PIB',
    ministry: 'Ministry of External Affairs',
    headline: 'India and France sign bilateral clean energy MoU',
    url: 'https://pib.gov.in/test-france-mou',
    summary: { bullets: ['India and France signed a bilateral agreement on green hydrogen.'] },
    supabaseClient: mock.client,
  });

  assert.equal(upsertRes.ok, true);
  assert.equal(mock.upserts.length, 1);
  assert.equal(mock.upserts[0].coverage_scope, 'cross_border');
  assert.equal(mock.upserts[0].classification_version, CLASSIFICATION_VERSION);

  const quote = 'India and Japan signed a bilateral semiconductor supply chain accord in Tokyo.';
  const publishRes = await publishNewsDispatch({
    candidateBucketKey: 'india-japan-semi-2026q4',
    acceptedMatchKey: 'india-japan-semi-accord-2026q4',
    actors: ['India', 'Japan'],
    institutionOrForum: null,
    actionDomain: 'trade',
    eventWindow: '2026-Q4',
    coverageScope: 'india', // Intentionally stale input; classifier must override to cross_border
    developmentId: 'dev-1',
    headline: 'India and Japan sign bilateral semiconductor supply chain accord',
    bullets: [quote],
    evidenceQuotes: [{ quote, spanId: 's1' }],
    sourceNormalizedText: quote,
    declaredPosture: 'party_signatory',
    idempotencyKey: 'idem-test-1',
    publicUrl: 'https://mea.gov.in/test-japan-accord',
    source: 'MEA',
    ministry: 'Ministry of External Affairs',
    supabaseClient: mock.client,
  });

  assert.equal(publishRes.ok, true);
  assert.equal(mock.rpcCalls.length, 1);
  assert.equal(mock.rpcCalls[0].name, 'publish_news_dispatch_atomic');
  assert.equal(mock.rpcCalls[0].params.p_coverage_scope, 'cross_border');
  assert.equal(mock.rpcCalls[0].params.p_classification_version, CLASSIFICATION_VERSION);
});

test('backfill script is read-only by default, updates stale rows in bounded batches with --apply, and is idempotent', async () => {
  const seed = createSeedDataset(120).filter(r => r.source !== 'PIB_Digest');
  // Corrupt half the rows to simulate legacy unversioned/misclassified records
  for (let i = 0; i < seed.length; i++) {
    if (i % 2 === 0) {
      seed[i].classification_version = null;
      seed[i].coverage_scope = 'unclassified';
    }
  }
  const mock = createMockSupabase(seed);

  // 1. Default read-only audit must perform zero writes
  const auditReport = await runBackfillCoverageAndTags({
    client: mock.client,
    apply: false,
    writeReport: false,
  });
  assert.equal(auditReport.readOnly, true);
  assert.equal(auditReport.staleVersionCount, 60);
  assert.equal(auditReport.applied, 0);
  assert.equal(mock.updates.length, 0);

  // 2. Opt-in --apply updates all stale rows in bounded batches (batch size 25)
  const applyReport = await runBackfillCoverageAndTags({
    client: mock.client,
    apply: true,
    writeBatchSize: 25,
    writeReport: false,
  });
  assert.equal(applyReport.readOnly, false);
  assert.equal(applyReport.applied, 60);
  assert.equal(applyReport.remainingStale, 0);
  assert.ok(mock.updates.length >= 3, 'Must execute bounded batches');
  for (const batch of mock.updates) {
    assert.ok(batch.ids.length <= 25, 'Batch size must stay bounded');
    assert.equal(batch.payload.classification_version, CLASSIFICATION_VERSION);
  }
  assert.equal(detectStaleClassificationRows(mock.rows).length, 0);

  // 3. Re-running --apply is idempotent (0 writes)
  const updatesBefore = mock.updates.length;
  const secondApply = await runBackfillCoverageAndTags({
    client: mock.client,
    apply: true,
    writeBatchSize: 25,
    writeReport: false,
  });
  assert.equal(secondApply.applied, 0);
  assert.equal(secondApply.staleVersionCount, 0);
  assert.equal(mock.updates.length, updatesBefore);
});

test('2,500-row benchmark & parity: all three callers issue 1 query per page and match baseline output identically', async () => {
  const dataset = createSeedDataset(2500);
  const mock = createMockSupabase(dataset);

  // Compute baseline IDs using legacy selectClassifiedPage on the same dataset
  const nonDigestOrdered = dataset
    .filter(r => r.source !== 'PIB_Digest')
    .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));

  const baselineApi = await selectClassifiedPage({
    scope: 'international',
    offset: 0,
    limit: 45,
    countAll: true,
    fetchBatch: async (offset, size) => nonDigestOrdered.slice(offset, offset + size),
  });

  // 1. queryIntelligenceFeed (international, india, cross_border, all)
  mock.queries.length = 0;
  const apiIntl = await queryIntelligenceFeed({
    scope: 'international',
    offset: 0,
    limit: 45,
    supabaseClient: mock.client,
  });
  assert.equal(mock.queries.length, 1, 'queryIntelligenceFeed(international) must execute exactly 1 query');
  assert.deepEqual(
    apiIntl.items.map(i => i.id),
    baselineApi.items.map(i => i.id),
    'Pushed-down international API IDs must match baseline identically'
  );
  assert.equal(apiIntl.totalCount, baselineApi.totalCount);
  assert.equal(apiIntl.hasMore, true);
  assert.ok(
    mock.queries[0].filters.some(f => f.op === 'in' && f.col === 'coverage_scope'),
    'Must push down IN filter on coverage_scope'
  );

  // Strict scope semantics: india and cross_border use .eq and never include unclassified
  mock.queries.length = 0;
  const apiIndia = await queryIntelligenceFeed({ scope: 'india', offset: 0, limit: 45, supabaseClient: mock.client });
  assert.equal(mock.queries.length, 1);
  assert.ok(apiIndia.items.every(i => i.coverage_scope === 'india'));
  assert.ok(mock.queries[0].filters.some(f => f.op === 'eq' && f.col === 'coverage_scope' && f.value === 'india'));

  mock.queries.length = 0;
  const apiCross = await queryIntelligenceFeed({ scope: 'cross_border', offset: 0, limit: 45, supabaseClient: mock.client });
  assert.equal(mock.queries.length, 1);
  assert.ok(apiCross.items.every(i => i.coverage_scope === 'cross_border'));
  assert.ok(mock.queries[0].filters.some(f => f.op === 'eq' && f.col === 'coverage_scope' && f.value === 'cross_border'));
  assert.deepEqual(coverageScopesForFeed('all'), null);

  // 2. CurrentAffairs international pagination across 5 sequential pages
  mock.queries.length = 0;
  const collectedIds: string[] = [];
  for (let page = 0; page < 5; page++) {
    const baseQuery = mock.client
      .from('current_affairs')
      .select(CURRENT_AFFAIRS_FEED_COLUMNS)
      .neq('source', 'PIB_Digest')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false });

    const res = await fetchInternationalFeedPage<SeedRow>({
      baseQuery,
      offset: page * 45,
      limit: 45,
    });
    assert.equal(res.items.length, 45);
    assert.equal(res.hasMore, true);
    collectedIds.push(...res.items.map(r => r.id));
  }
  assert.equal(mock.queries.length, 5, '5 pages of CurrentAffairs international pagination must issue exactly 5 queries (1 per page)');
  for (const q of mock.queries) {
    assert.ok(!q.columns.includes('*'), 'CurrentAffairs must use explicit column projection, never select("*")');
    assert.equal(q.rowsReturned, 46, 'Must use limit + 1 (46-row) probe for hasMore');
  }
  const baselineFivePages = await selectClassifiedPage({
    scope: 'international',
    offset: 0,
    limit: 225,
    fetchBatch: async (offset, size) => nonDigestOrdered.slice(offset, offset + size),
  });
  assert.deepEqual(collectedIds, baselineFivePages.items.map(r => r.id));

  // 3. renderHubSeoHtml('international')
  mock.queries.length = 0;
  const seoHtml = await renderHubSeoHtml('international', {
    supabaseClient: mock.client,
    bypassCache: true,
  });
  assert.equal(mock.queries.length, 1, 'renderHubSeoHtml("international") must execute exactly 1 query');
  assert.equal(mock.queries[0].columns, 'id, headline, source, ministry');
  assert.equal(mock.queries[0].limit, 50);
  assert.equal(mock.queries[0].summaryBytesTransferred, 0, 'SEO bot renderer must transfer zero summary JSONB bytes');
  assert.equal(mock.queries[0].rowsReturned, 50);

  const baselineSeo = await selectClassifiedPage({
    scope: 'international',
    offset: 0,
    limit: 50,
    fetchBatch: async (offset, size) => nonDigestOrdered.slice(offset, offset + size),
  });
  for (const row of baselineSeo.items) {
    assert.ok(seoHtml.includes(row.id), `SEO HTML must contain canonical link for ${row.id}`);
  }
});
