import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { XMLParser } from 'fast-xml-parser';

import {
  isVerifiedScoredPrelims,
  extractPublicApprovedExplanation,
  isVerifiedMainsQuestion,
  mapNodeToMainsPaper,
  fetchVerifiedPyqByCanonicalId,
  fetchSyllabusNodeHubData,
  type QbankQuestionRow,
  type QbankKeyRow,
  type QbankMainsRow,
} from '../../server-lib/seo/pyq-data.js';
import {
  renderSyllabusNodeSeoHtml,
  renderPyqSeoHtml,
} from '../../server-lib/seo/bot-renderer.js';
import { generateMainSitemap, clearSitemapCache } from '../../server-lib/seo/sitemap.js';
import { seoRouter } from '../../server-lib/seo/routes.js';
import { resolveRoute } from '../../src/lib/routes.js';

/**
 * Minimal mock Supabase query builder for deterministic offline testing.
 */
function createMockSupabase(tables: Record<string, any[]>) {
  function makeBuilder(tableName: string) {
    let rows = [...(tables[tableName] || [])];
    const builder: any = {
      select() {
        return builder;
      },
      eq(col: string, val: any) {
        if (col === 'eligibility->>scored') {
          rows = rows.filter((r) => String(r.eligibility?.scored) === String(val));
        } else {
          rows = rows.filter((r) => r[col] === val);
        }
        return builder;
      },
      neq(col: string, val: any) {
        rows = rows.filter((r) => r[col] !== val);
        return builder;
      },
      not(col: string, op: string, val: any) {
        if (op === 'is' && val === null) {
          rows = rows.filter((r) => r[col] !== null && r[col] !== undefined);
        }
        return builder;
      },
      gte(col: string, val: any) {
        rows = rows.filter((r) => r[col] >= val);
        return builder;
      },
      lte(col: string, val: any) {
        rows = rows.filter((r) => r[col] <= val);
        return builder;
      },
      order(col: string, opts?: { ascending?: boolean }) {
        const asc = opts?.ascending !== false;
        rows.sort((a, b) => {
          if (a[col] === b[col]) return 0;
          return (a[col] > b[col] ? 1 : -1) * (asc ? 1 : -1);
        });
        return builder;
      },
      limit(n: number) {
        rows = rows.slice(0, n);
        return builder;
      },
      range(from: number, to: number) {
        rows = rows.slice(from, to + 1);
        return builder;
      },
      maybeSingle() {
        return Promise.resolve({ data: rows[0] ?? null, error: null });
      },
      then(resolve: any, reject: any) {
        return Promise.resolve({ data: rows, error: null, count: rows.length }).then(resolve, reject);
      },
    };
    return builder;
  }

  return {
    from(tableName: string) {
      return makeBuilder(tableName);
    },
  } as any;
}

const VERIFIED_PRELIMS_Q: QbankQuestionRow = {
  release_id: 'final-2026-10',
  canonical_id: 'UPSC_CSE_PRE_2024_GS1_Q001',
  year: 2024,
  stage: 'Prelims',
  paper: 'GS-1',
  booklet_series: 'A',
  question_number: 1,
  stem: 'Consider the following statements regarding the Constitution of India:',
  statements: ['Article 368 deals with constitutional amendments.', 'Money Bills can only be introduced in the Lok Sabha.'],
  options: [
    { key: 'a', text: '1 only' },
    { key: 'b', text: '2 only' },
    { key: 'c', text: 'Both 1 and 2' },
    { key: 'd', text: 'Neither 1 nor 2' },
  ],
  topic: 'GS2.POL.CONSTITUTION',
  status: 'complete',
  eligibility: { authentic: true, text_complete: true, key_verified: true, scored: true, reference_only: false },
};

const OFFICIAL_KEY: QbankKeyRow = {
  release_id: 'final-2026-10',
  canonical_id: 'UPSC_CSE_PRE_2024_GS1_Q001',
  authority: 'official-final',
  key: 'c',
  accepted_keys: ['c'],
};

const REFERENCE_ONLY_Q: QbankQuestionRow = {
  release_id: 'final-2026-10',
  canonical_id: 'UPSC_CSE_PRE_2018_GS1_Q042',
  year: 2018,
  stage: 'Prelims',
  paper: 'GS-1',
  question_number: 42,
  stem: 'Unverified coaching key question stem',
  options: [
    { key: 'a', text: 'Alpha' },
    { key: 'b', text: 'Beta' },
    { key: 'c', text: 'Gamma' },
    { key: 'd', text: 'Delta' },
  ],
  topic: 'GS2.POL.CONSTITUTION',
  status: 'complete',
  eligibility: { authentic: true, text_complete: true, key_verified: false, scored: false, reference_only: true },
};

const SECONDARY_KEY: QbankKeyRow = {
  release_id: 'final-2026-10',
  canonical_id: 'UPSC_CSE_PRE_2018_GS1_Q042',
  authority: 'secondary-claimed',
  key: 'b',
};

const VERIFIED_MAINS_Q: QbankMainsRow = {
  release_id: 'final-2026-10',
  canonical_id: 'UPSC_CSE_MAINS_2025_GS-M2_Q001',
  year: 2025,
  paper: 'GS-M2',
  question_number: 1,
  prompt: 'Examine the role of the Basic Structure doctrine in preserving constitutional supremacy in India.',
  word_limit: 150,
  marks_allotted: 10,
  status: 'complete',
  eligibility: { authentic: true, text_complete: true, scored: false, reference_only: true },
};

test('Zero-Hallucination Gate: Prelims & Mains verification predicates', () => {
  assert.strictEqual(isVerifiedScoredPrelims(VERIFIED_PRELIMS_Q, OFFICIAL_KEY), true);
  assert.strictEqual(isVerifiedScoredPrelims(REFERENCE_ONLY_Q, SECONDARY_KEY), false);
  assert.strictEqual(
    isVerifiedScoredPrelims(VERIFIED_PRELIMS_Q, { ...OFFICIAL_KEY, authority: 'secondary-claimed' }),
    false
  );
  assert.strictEqual(
    isVerifiedScoredPrelims(VERIFIED_PRELIMS_Q, { ...OFFICIAL_KEY, authority: 'withdrawn' }),
    false
  );

  // Never expose internal_only explanations
  assert.strictEqual(
    extractPublicApprovedExplanation({
      release_id: 'final-2026-10',
      canonical_id: 'UPSC_CSE_PRE_2024_GS1_Q001',
      display_policy: 'internal_only',
      review_state: 'approved',
      text: 'SECRET INTERNAL EXPLANATION',
    }),
    null
  );
  assert.strictEqual(
    extractPublicApprovedExplanation({
      release_id: 'final-2026-10',
      canonical_id: 'UPSC_CSE_PRE_2024_GS1_Q001',
      display_policy: 'public',
      review_state: 'approved',
      text: 'Verified public explanation.',
    }),
    'Verified public explanation.'
  );

  assert.strictEqual(isVerifiedMainsQuestion(VERIFIED_MAINS_Q), true);
  assert.strictEqual(isVerifiedMainsQuestion({ ...VERIFIED_MAINS_Q, year: 2020 }), false);
});

test('fetchVerifiedPyqByCanonicalId enforces Zero-Hallucination Gate against mock DB', async () => {
  const mockSb = createMockSupabase({
    qbank_questions: [VERIFIED_PRELIMS_Q, REFERENCE_ONLY_Q],
    qbank_keys: [OFFICIAL_KEY, SECONDARY_KEY],
    qbank_explanations: [
      {
        release_id: 'final-2026-10',
        canonical_id: VERIFIED_PRELIMS_Q.canonical_id,
        display_policy: 'internal_only',
        review_state: 'approved',
        text: 'DO NOT LEAK THIS INTERNAL EXPLANATION',
      },
    ],
    qbank_mains_questions: [VERIFIED_MAINS_Q],
  });

  const prelims = await fetchVerifiedPyqByCanonicalId(VERIFIED_PRELIMS_Q.canonical_id, mockSb);
  assert.ok(prelims && prelims.stage === 'prelims');
  assert.strictEqual(prelims.officialKey, 'c');
  assert.strictEqual(prelims.keyAuthority, 'official-final');
  assert.strictEqual(prelims.explanation, null);

  // Unverified reference_only question MUST return null without leaking secondary-claimed key
  const rejected = await fetchVerifiedPyqByCanonicalId(REFERENCE_ONLY_Q.canonical_id, mockSb);
  assert.strictEqual(rejected, null);

  // Verified 2025 Mains prompt MUST resolve cleanly
  const mains = await fetchVerifiedPyqByCanonicalId(VERIFIED_MAINS_Q.canonical_id, mockSb);
  assert.ok(mains && mains.stage === 'mains');
  assert.strictEqual(mains.year, 2025);
  assert.strictEqual(mains.paper, 'GS-M2');
});

test('SSR templates render valid canonical URLs, JSON-LD, and noindex for empty syllabus nodes', async () => {
  const mockSb = createMockSupabase({
    syllabus_nodes: [
      {
        id: 'GS2.POL.CONSTITUTION',
        paper: 'GS2',
        parent: 'GS2.POL',
        path: ['GS2', 'Polity', 'Constitution'],
        gloss: 'Indian Constitution historical underpinnings, evolution, features, amendments, and basic structure.',
      },
      {
        id: 'PRE.SCI.CHEM',
        paper: 'PRELIMS',
        parent: 'PRE.SCI',
        path: ['PRELIMS', 'Science', 'Chemistry'],
        gloss: 'Everyday chemistry fundamentals.',
      },
    ],
    qbank_questions: [VERIFIED_PRELIMS_Q],
    qbank_keys: [OFFICIAL_KEY],
    qbank_explanations: [],
    qbank_mains_questions: [VERIFIED_MAINS_Q],
    current_affairs: [
      {
        id: '11111111-1111-1111-1111-111111111111',
        headline: 'Supreme Court reiterates Basic Structure Doctrine',
        source: 'PIB',
        published_at: '2026-10-20T00:00:00Z',
        node_id: 'GS2.POL.CONSTITUTION',
      },
    ],
  });

  // 1. Valid non-empty syllabus node
  const hubData = await fetchSyllabusNodeHubData('GS2.POL.CONSTITUTION', mockSb);
  assert.ok(hubData);
  assert.strictEqual(hubData.hasVerifiedContent, true);
  const hubHtml = renderSyllabusNodeSeoHtml(hubData);
  assert.ok(hubHtml.includes('<link rel="canonical" href="https://www.tark.live/syllabus/GS2.POL.CONSTITUTION" />'));
  assert.ok(hubHtml.includes('GS2.POL.CONSTITUTION'));
  assert.ok(hubHtml.includes('Basic Structure'));
  assert.ok(hubHtml.includes('/observatory/pyq/UPSC_CSE_PRE_2024_GS1_Q001'));
  assert.ok(!hubHtml.includes('noindex, follow'));

  // 2. Valid empty syllabus node -> noindex
  const emptyHubData = await fetchSyllabusNodeHubData('PRE.SCI.CHEM', mockSb);
  assert.ok(emptyHubData);
  assert.strictEqual(emptyHubData.hasVerifiedContent, false);
  const emptyHubHtml = renderSyllabusNodeSeoHtml(emptyHubData);
  assert.ok(emptyHubHtml.includes('noindex, follow'));

  // 3. Verified Prelims PYQ page -> QAPage + Quiz JSON-LD + self-referencing canonical
  const prelims = await fetchVerifiedPyqByCanonicalId(VERIFIED_PRELIMS_Q.canonical_id, mockSb);
  assert.ok(prelims);
  const pyqHtml = renderPyqSeoHtml(prelims);
  assert.ok(
    pyqHtml.includes(
      '<link rel="canonical" href="https://www.tark.live/observatory/pyq/UPSC_CSE_PRE_2024_GS1_Q001" />'
    )
  );
  const extractAllJsonLdTypes = (html: string): string[] => {
    const matches = Array.from(html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g));
    assert.ok(matches.length > 0, 'Expected at least one JSON-LD script tag');
    const types: string[] = [];
    for (const m of matches) {
      const parsed = JSON.parse(m[1]);
      if (Array.isArray(parsed['@graph'])) {
        for (const node of parsed['@graph']) {
          if (node['@type']) types.push(String(node['@type']));
        }
      } else if (parsed['@type']) {
        types.push(String(parsed['@type']));
      }
    }
    return types;
  };

  const types = extractAllJsonLdTypes(pyqHtml);
  assert.ok(types.includes('QAPage'));
  assert.ok(types.includes('Quiz'));
  assert.ok(pyqHtml.includes('/syllabus/GS2.POL.CONSTITUTION'));
  assert.ok(!pyqHtml.includes('DO NOT LEAK'));

  // 4. Verified Mains PYQ page -> QAPage JSON-LD + self-referencing canonical
  const mains = await fetchVerifiedPyqByCanonicalId(VERIFIED_MAINS_Q.canonical_id, mockSb);
  assert.ok(mains);
  const mainsHtml = renderPyqSeoHtml(mains);
  assert.ok(
    mainsHtml.includes(
      '<link rel="canonical" href="https://www.tark.live/observatory/pyq/UPSC_CSE_MAINS_2025_GS-M2_Q001" />'
    )
  );
  const mainsTypes = extractAllJsonLdTypes(mainsHtml);
  assert.ok(mainsTypes.includes('QAPage'));
});

test('generateMainSitemap emits only verified PYQs and non-empty syllabus nodes in BOM-free UTF-8 XML', async () => {
  clearSitemapCache();
  const mockSb = createMockSupabase({
    current_affairs: [
      {
        id: '11111111-1111-1111-1111-111111111111',
        headline: 'RBI Monetary Policy Committee Statement',
        source: 'PIB',
        ministry: 'Ministry of Finance',
        published_at: '2026-10-20T00:00:00Z',
        created_at: '2026-10-20T00:00:00Z',
        node_id: 'GS3.ECO.MONETARY',
      },
    ],
    pib_digests: [],
    qbank_questions: [VERIFIED_PRELIMS_Q, REFERENCE_ONLY_Q],
    qbank_keys: [OFFICIAL_KEY, SECONDARY_KEY],
    qbank_mains_questions: [VERIFIED_MAINS_Q],
    syllabus_nodes: [
      { id: 'GS2.POL.CONSTITUTION', paper: 'GS2' },
      { id: 'GS3.ECO.MONETARY', paper: 'GS3' },
      { id: 'PRE.SCI.CHEM', paper: 'PRELIMS' }, // empty node -> must be filtered out
    ],
  });

  const xml = await generateMainSitemap({ supabase: mockSb, bypassCache: true });

  // Strict BOM-free UTF-8 XML check
  assert.strictEqual(xml.charCodeAt(0) === 0xfeff, false, 'Sitemap XML must not start with UTF-8 BOM');
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));

  // Parse XML to ensure well-formedness
  const parser = new XMLParser();
  const parsed = parser.parse(xml);
  const locs: string[] = (parsed.urlset.url || []).map((u: any) => String(u.loc));
  const locSet = new Set<string>(locs);

  assert.ok(locSet.has('https://www.tark.live/observatory/pyq/UPSC_CSE_PRE_2024_GS1_Q001'));
  assert.ok(locSet.has('https://www.tark.live/observatory/pyq/UPSC_CSE_MAINS_2025_GS-M2_Q001'));
  assert.ok(!locSet.has('https://www.tark.live/observatory/pyq/UPSC_CSE_PRE_2018_GS1_Q042'));

  assert.ok(locSet.has('https://www.tark.live/syllabus/GS2.POL.CONSTITUTION'));
  assert.ok(locSet.has('https://www.tark.live/syllabus/GS3.ECO.MONETARY'));
  assert.ok(!locSet.has('https://www.tark.live/syllabus/PRE.SCI.CHEM'));
});

test('SEO Express router returns 404 for unknown syllabus nodes and unverified PYQ IDs before catch-all HUB_ROUTES', async (t) => {
  const app = express();
  app.use(seoRouter);

  const server = app.listen(0);
  const port = (server.address() as any).port;
  const base = `http://127.0.0.1:${port}`;
  t.after(() => server.close());

  const unknownNodeRes = await fetch(`${base}/syllabus/INVALID.NODE.999?seo=true`);
  assert.strictEqual(unknownNodeRes.status, 404);
  const unknownNodeHtml = await unknownNodeRes.text();
  assert.ok(unknownNodeHtml.includes('noindex, follow'));

  const unknownPyqRes = await fetch(`${base}/observatory/pyq/NON_EXISTENT_PYQ?seo=true`);
  assert.strictEqual(unknownPyqRes.status, 404);
  const unknownPyqHtml = await unknownPyqRes.text();
  assert.ok(unknownPyqHtml.includes('noindex, follow'));

  const apiUnknownPyqRes = await fetch(`${base}/api/observatory/pyq/NON_EXISTENT_PYQ`);
  assert.strictEqual(apiUnknownPyqRes.status, 404);
  const apiBody = await apiUnknownPyqRes.json();
  assert.strictEqual(apiBody.success, false);
});

test('Client resolveRoute preserves /syllabus/:nodeId and /observatory/pyq/:canonicalId routes', () => {
  const nodeRoute = resolveRoute('/syllabus/GS2.POL.CONSTITUTION');
  assert.strictEqual(nodeRoute.view, 'app');
  assert.strictEqual(nodeRoute.tab, 'observatory');
  assert.strictEqual(nodeRoute.syllabusNodeId, 'GS2.POL.CONSTITUTION');
  assert.strictEqual(nodeRoute.pyqCanonicalId, null);
  assert.strictEqual(nodeRoute.meta, null);

  const pyqRoute = resolveRoute('/observatory/pyq/UPSC_CSE_PRE_2024_GS1_Q001');
  assert.strictEqual(pyqRoute.view, 'app');
  assert.strictEqual(pyqRoute.tab, 'observatory');
  assert.strictEqual(pyqRoute.pyqCanonicalId, 'UPSC_CSE_PRE_2024_GS1_Q001');
  assert.strictEqual(pyqRoute.syllabusNodeId, null);
  assert.strictEqual(pyqRoute.meta, null);

  const bareSyllabus = resolveRoute('/syllabus');
  assert.strictEqual(bareSyllabus.view, 'app');
  assert.strictEqual(bareSyllabus.tab, 'library');
  assert.strictEqual(bareSyllabus.meta?.canonicalPath, '/library');
});

test('Mains table cutover & TopicList live catalog invariants', () => {
  assert.strictEqual(mapNodeToMainsPaper('GS1.HIS.ANCIENT'), 'GS-M1');
  assert.strictEqual(mapNodeToMainsPaper('GS2.POL.CONSTITUTION'), 'GS-M2');
  assert.strictEqual(mapNodeToMainsPaper('GS3.ECO.MONETARY'), 'GS-M3');
  assert.strictEqual(mapNodeToMainsPaper('GS4.ETH.THINKERS'), 'GS-M4');
  assert.strictEqual(mapNodeToMainsPaper('ESSAY.ENV'), 'Essay');
  assert.strictEqual(mapNodeToMainsPaper('CSAT.RC'), null);

  const filesToCheck = [
    'server-lib/syllabus/routes.ts',
    'server-lib/analytics/examiner_psyche.ts',
    'server-lib/analytics/routes.ts',
  ];
  for (const rel of filesToCheck) {
    const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf-8');
    assert.strictEqual(content.includes('from("pyq_mains")'), false, `${rel} must not query legacy pyq_mains`);
    assert.ok(content.includes('qbank_mains_questions'), `${rel} must query qbank_mains_questions`);
  }

  const topicListContent = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/observatory/TopicList.tsx'),
    'utf-8'
  );
  assert.strictEqual(topicListContent.includes('HIGH_YIELD_TOPICS'), false);
  assert.ok(topicListContent.includes('/api/syllabus/catalog'));
  assert.ok(topicListContent.includes('/syllabus/'));
});
