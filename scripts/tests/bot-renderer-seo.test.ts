import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  applySeoHeadTags,
  buildDailyEditionDateFilter,
  DEFAULT_OG_IMAGE_URL,
  getBaseHtml,
  getUtcDayBounds,
  PUBLISHER_LOGO_URL,
  renderDailyEditionSeoHtml,
  renderGsHubSeoHtml,
  renderHubSeoHtml,
  renderLegalSeoHtml,
  renderMinistryBadgeHtml,
  renderMinistryHubSeoHtml,
  renderSeoHtml,
  type ArticleRecord,
} from '../../server-lib/seo/bot-renderer.js';

function extractMetaContent(html: string, attr: 'name' | 'property', key: string): string | null {
  const re = new RegExp(`<meta\\s+${attr}=["']${key}["']\\s+content=["']([^"']*)["']\\s*\\/?>`, 'i');
  const match = html.match(re);
  return match ? match[1] : null;
}

function extractCanonical(html: string): string | null {
  const match = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']*)["']\s*\/?>/i);
  return match ? match[1] : null;
}

function extractTitle(html: string): string | null {
  const match = html.match(/<title>(.*?)<\/title>/i);
  return match ? match[1] : null;
}

function extractJsonLdBlocks(html: string): any[] {
  const blocks: any[] = [];
  const re = /<script\s+type=["']application\/ld\+json["']>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    blocks.push(JSON.parse(match[1].trim()));
  }
  return blocks;
}

function findSchemaNode(html: string, typeName: string): any | null {
  const blocks = extractJsonLdBlocks(html);
  for (const block of blocks) {
    const graph = Array.isArray(block['@graph']) ? block['@graph'] : [block];
    for (const node of graph) {
      const nodeType = node?.['@type'];
      if (nodeType === typeName || (Array.isArray(nodeType) && nodeType.includes(typeName))) {
        return node;
      }
    }
  }
  return null;
}

test('UTC day bounds and PostgREST filter validate YYYY-MM-DD and handle rollovers', () => {
  const bounds = getUtcDayBounds('2026-12-31');
  assert.deepEqual(bounds, {
    dayStart: '2026-12-31T00:00:00.000Z',
    nextDayStart: '2027-01-01T00:00:00.000Z',
  });

  const filter = buildDailyEditionDateFilter('2026-04-15');
  assert.equal(
    filter,
    'and(created_at.gte.2026-04-15T00:00:00.000Z,created_at.lt.2026-04-16T00:00:00.000Z),and(published_at.gte.2026-04-15T00:00:00.000Z,published_at.lt.2026-04-16T00:00:00.000Z)'
  );
  assert.equal(filter?.includes('.like.'), false);

  // Reject malformed dates and impossible calendar dates
  assert.equal(getUtcDayBounds(''), null);
  assert.equal(getUtcDayBounds('2026-4-5'), null);
  assert.equal(getUtcDayBounds('2026-02-30'), null);
  assert.equal(getUtcDayBounds('2026-13-01'), null);
  assert.equal(getUtcDayBounds('2026-04-15; DROP TABLE current_affairs;'), null);
  assert.equal(buildDailyEditionDateFilter('not-a-date'), null);
});

test('applySeoHeadTags overrides title, description, canonical, OG, and Twitter tags safely', () => {
  const baseHtml = getBaseHtml();
  const html = applySeoHeadTags(baseHtml, {
    title: 'GS-2 Policy & $100B Bill | Tark',
    description: 'Verified analysis of <Constitutional> & Fiscal reforms.',
    canonicalUrl: 'https://www.tark.live/intelligence/gs-2',
    ogType: 'article',
  });

  assert.equal(extractTitle(html), 'GS-2 Policy &amp; $100B Bill | Tark');
  assert.equal(extractMetaContent(html, 'name', 'title'), 'GS-2 Policy &amp; $100B Bill | Tark');
  assert.equal(
    extractMetaContent(html, 'name', 'description'),
    'Verified analysis of &lt;Constitutional&gt; &amp; Fiscal reforms.'
  );
  assert.equal(extractCanonical(html), 'https://www.tark.live/intelligence/gs-2');
  assert.equal(extractMetaContent(html, 'property', 'og:title'), 'GS-2 Policy &amp; $100B Bill | Tark');
  assert.equal(
    extractMetaContent(html, 'property', 'og:description'),
    'Verified analysis of &lt;Constitutional&gt; &amp; Fiscal reforms.'
  );
  assert.equal(extractMetaContent(html, 'property', 'og:url'), 'https://www.tark.live/intelligence/gs-2');
  assert.equal(extractMetaContent(html, 'property', 'og:type'), 'article');
  assert.equal(extractMetaContent(html, 'property', 'twitter:title'), 'GS-2 Policy &amp; $100B Bill | Tark');
  assert.equal(
    extractMetaContent(html, 'property', 'twitter:description'),
    'Verified analysis of &lt;Constitutional&gt; &amp; Fiscal reforms.'
  );
  assert.equal(extractMetaContent(html, 'property', 'twitter:url'), 'https://www.tark.live/intelligence/gs-2');
});

test('Hub, legal, and daily edition SSR routes do not leak homepage OG or Twitter metadata', async () => {
  const gsHtml = await renderGsHubSeoHtml('gs-2');
  assert.equal(extractCanonical(gsHtml), 'https://www.tark.live/intelligence/gs-2');
  assert.equal(extractMetaContent(gsHtml, 'property', 'og:url'), 'https://www.tark.live/intelligence/gs-2');
  assert.equal(extractMetaContent(gsHtml, 'property', 'twitter:url'), 'https://www.tark.live/intelligence/gs-2');
  assert.equal(extractMetaContent(gsHtml, 'property', 'og:type'), 'website');
  assert.match(extractMetaContent(gsHtml, 'property', 'og:title') || '', /UPSC GS 2/);
  assert.match(extractMetaContent(gsHtml, 'property', 'twitter:title') || '', /UPSC GS 2/);

  const ministryHtml = await renderMinistryHubSeoHtml('ministry-of-finance');
  assert.equal(extractCanonical(ministryHtml), 'https://www.tark.live/intelligence/ministry/ministry-of-finance');
  assert.equal(
    extractMetaContent(ministryHtml, 'property', 'og:url'),
    'https://www.tark.live/intelligence/ministry/ministry-of-finance'
  );
  assert.equal(
    extractMetaContent(ministryHtml, 'property', 'twitter:url'),
    'https://www.tark.live/intelligence/ministry/ministry-of-finance'
  );
  assert.match(extractMetaContent(ministryHtml, 'property', 'og:title') || '', /Ministry Of Finance/);
  assert.match(extractMetaContent(ministryHtml, 'property', 'twitter:description') || '', /Ministry Of Finance/);

  const privacyHtml = renderLegalSeoHtml('privacy');
  assert.equal(extractCanonical(privacyHtml), 'https://www.tark.live/privacy');
  assert.equal(extractMetaContent(privacyHtml, 'property', 'og:url'), 'https://www.tark.live/privacy');
  assert.equal(extractMetaContent(privacyHtml, 'property', 'twitter:url'), 'https://www.tark.live/privacy');
  assert.match(extractMetaContent(privacyHtml, 'property', 'og:title') || '', /Privacy Policy/);
  assert.match(extractMetaContent(privacyHtml, 'property', 'twitter:title') || '', /Privacy Policy/);

  const hubHtml = await renderHubSeoHtml('syllabus');
  assert.equal(extractCanonical(hubHtml), 'https://www.tark.live/syllabus');
  assert.equal(extractMetaContent(hubHtml, 'property', 'og:url'), 'https://www.tark.live/syllabus');
  assert.equal(extractMetaContent(hubHtml, 'property', 'twitter:url'), 'https://www.tark.live/syllabus');

  const dailyRootHtml = await renderDailyEditionSeoHtml();
  assert.equal(extractCanonical(dailyRootHtml), 'https://www.tark.live/daily-edition');
  assert.equal(extractMetaContent(dailyRootHtml, 'property', 'og:url'), 'https://www.tark.live/daily-edition');
  assert.equal(extractMetaContent(dailyRootHtml, 'property', 'twitter:url'), 'https://www.tark.live/daily-edition');
  assert.equal(extractMetaContent(dailyRootHtml, 'property', 'og:type'), 'article');

  const dailyHtml = await renderDailyEditionSeoHtml('2026-04-15');
  assert.equal(extractCanonical(dailyHtml), 'https://www.tark.live/daily-edition/2026-04-15');
  assert.equal(extractMetaContent(dailyHtml, 'property', 'og:url'), 'https://www.tark.live/daily-edition/2026-04-15');
  assert.equal(
    extractMetaContent(dailyHtml, 'property', 'twitter:url'),
    'https://www.tark.live/daily-edition/2026-04-15'
  );
  assert.equal(extractMetaContent(dailyHtml, 'property', 'og:type'), 'article');
});

test('NewsArticle JSON-LD and index.html use PNG publisher logo and required fields', async () => {
  // Static PNG asset must exist and have a valid PNG magic header
  const logoPath = path.resolve(process.cwd(), 'public', 'logos', 'tark-publisher-logo.png');
  assert.equal(fs.existsSync(logoPath), true, 'public/logos/tark-publisher-logo.png must exist');
  const logoBytes = fs.readFileSync(logoPath);
  assert.deepEqual(
    Array.from(logoBytes.subarray(0, 8)),
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    'tark-publisher-logo.png must have a valid PNG signature'
  );

  // index.html Organization JSON-LD must reference the PNG logo
  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
  const orgNode = findSchemaNode(indexHtml, 'Organization');
  assert.ok(orgNode, 'index.html should contain an Organization JSON-LD node');
  assert.equal(orgNode.logo?.url, PUBLISHER_LOGO_URL);
  assert.equal(orgNode.logo?.width, 512);
  assert.equal(orgNode.logo?.height, 512);

  // Article NewsArticle JSON-LD
  const article: ArticleRecord = {
    id: 'test-jsonld-article-001',
    source: 'PIB',
    ministry: 'Ministry of Finance',
    headline: 'Cabinet Approves Sovereign Green Bond Framework',
    url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=12345',
    published_at: '2026-04-15T08:30:00.000Z',
    summary: {
      bullets: ['India expands sovereign green bond issuances for FY27.'],
    },
  };
  const articleHtml = renderSeoHtml(article, '/intelligence/cabinet-approves--test-jsonld-article-001');
  const articleSchema = findSchemaNode(articleHtml, 'NewsArticle');
  assert.ok(articleSchema, 'Article SSR HTML must emit NewsArticle JSON-LD');
  assert.equal(articleSchema.image, DEFAULT_OG_IMAGE_URL);
  assert.equal(articleSchema.publisher?.logo?.url, PUBLISHER_LOGO_URL);
  assert.equal(articleSchema.publisher?.logo?.width, 512);
  assert.equal(articleSchema.publisher?.logo?.height, 512);
  assert.equal(articleSchema.author?.name, 'Tark Intelligence Bureau');
  assert.ok(articleSchema.datePublished);
  assert.ok(articleSchema.dateModified);
  assert.equal(JSON.stringify(articleSchema).includes('favicon.svg'), false);

  // Daily Edition NewsArticle JSON-LD
  const dailyHtml = await renderDailyEditionSeoHtml('2026-04-16');
  const dailySchema = findSchemaNode(dailyHtml, 'NewsArticle');
  assert.ok(dailySchema, 'Daily edition SSR HTML must emit NewsArticle JSON-LD');
  assert.equal(dailySchema.image, DEFAULT_OG_IMAGE_URL);
  assert.equal(dailySchema.author?.name, 'Tark Intelligence Bureau');
  assert.equal(dailySchema.datePublished, '2026-04-16T06:00:00Z');
  assert.ok(dailySchema.dateModified);
  assert.equal(dailySchema.publisher?.logo?.url, PUBLISHER_LOGO_URL);
  assert.equal(dailySchema.publisher?.logo?.width, 512);
  assert.equal(dailySchema.publisher?.logo?.height, 512);

  // Invalid date param in daily edition route should not throw or emit invalid datePublished
  const invalidDailyHtml = await renderDailyEditionSeoHtml('invalid-date');
  const invalidDailySchema = findSchemaNode(invalidDailyHtml, 'NewsArticle');
  assert.ok(invalidDailySchema);
  assert.equal(Number.isNaN(Date.parse(invalidDailySchema.datePublished)), false);
});

test('renderMinistryBadgeHtml links specific ministries and keeps generic/short values as plain text', () => {
  assert.equal(
    renderMinistryBadgeHtml('Ministry of Finance'),
    '<a href="/intelligence/ministry/ministry-of-finance" class="hover:underline">Ministry of Finance</a>'
  );
  // Uses canonical alias from normalizeMinistrySlug
  assert.equal(
    renderMinistryBadgeHtml('Ministry of Commerce and Industry'),
    '<a href="/intelligence/ministry/ministry-of-commerce-industry" class="hover:underline">Ministry of Commerce and Industry</a>'
  );

  // Plain-text fallbacks
  assert.equal(renderMinistryBadgeHtml(undefined), '<span>General Policy</span>');
  assert.equal(renderMinistryBadgeHtml(''), '<span>General Policy</span>');
  assert.equal(renderMinistryBadgeHtml('RBI'), '<span>RBI</span>');
  assert.equal(renderMinistryBadgeHtml('GENERAL'), '<span>GENERAL</span>');
  assert.equal(renderMinistryBadgeHtml('General Policy'), '<span>General Policy</span>');
});

test('renderSeoHtml links ministry and renders rich escaped summary sections with exam_insights gating', () => {
  const richArticle: ArticleRecord = {
    id: 'test-rich-summary-001',
    source: 'PIB',
    ministry: 'Ministry of Finance',
    headline: 'Digital Public Infrastructure <Reform> & Fiscal Rules',
    url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=99999',
    published_at: '2026-04-15T10:00:00.000Z',
    summary: {
      bullets: ['New sovereign credit guarantee fund launched.'],
      prelims: 'Covered under Union Budget FY27 allocations.',
      mains: 'Strengthens MSME formalization and financial inclusion.',
      mains_analysis: {
        context: 'MSMEs face collateral gaps <historically>.',
        core_implications: 'Lowers borrowing spreads by 150 bps.',
        way_forward: 'Integrate account aggregator consent flows.',
      },
      prelims_trap_radar: 'Central Sector Scheme (100% Union funded), NOT Centrally Sponsored.',
      revision_targets: {
        data_metric: 'Rs 10,000 crore corpus',
        nodal_body: 'Department of Financial Services',
        statutory_legal: 'Credit Guarantee Fund Trust framework',
      },
      claims: [
        {
          text: 'Corpus set at Rs 10,000 crore for FY27.',
          quotes: ['The Cabinet approved a corpus of Rs 10,000 crore.'],
          verified: true,
        },
        {
          text: 'Unverified speculation should not render.',
          verified: false,
        },
      ],
      exam_insights: {
        status: 'ready',
        facts: [
          {
            id: 'f1',
            kind: 'metric',
            label: 'Corpus Size',
            statement: 'Rs 10,000 crore backed by Union government <guarantee>.',
          },
        ],
        distinction: {
          statement: 'Applies to scheduled commercial banks and NBFCs, not cooperative societies.',
        },
      },
    },
  };

  const html = renderSeoHtml(richArticle, '/intelligence/dpi-reform--test-rich-summary-001');

  // Ministry link present
  assert.match(html, /<a href="\/intelligence\/ministry\/ministry-of-finance"[^>]*>Ministry of Finance<\/a>/);

  // Rich summary sections rendered and escaped
  assert.match(html, /class="prelims-trap-radar/);
  assert.match(html, /Central Sector Scheme \(100% Union funded\), NOT Centrally Sponsored\./);
  assert.match(html, /class="revision-targets/);
  assert.match(html, /Rs 10,000 crore corpus/);
  assert.match(html, /Department of Financial Services/);
  assert.match(html, /Credit Guarantee Fund Trust framework/);
  assert.match(html, /class="mains-analysis/);
  assert.match(html, /MSMEs face collateral gaps &lt;historically&gt;\./);
  assert.match(html, /Lowers borrowing spreads by 150 bps\./);
  assert.match(html, /Integrate account aggregator consent flows\./);
  assert.match(html, /class="verified-claims/);
  assert.match(html, /The Cabinet approved a corpus of Rs 10,000 crore\./);
  assert.equal(html.includes('Unverified speculation should not render.'), false);
  assert.match(html, /class="exam-insights/);
  assert.match(html, /Rs 10,000 crore backed by Union government &lt;guarantee&gt;\./);
  assert.match(html, /Applies to scheduled commercial banks and NBFCs/);

  // exam_insights must be skipped when status is insufficient_evidence
  const insufficientArticle: ArticleRecord = {
    id: 'test-insufficient-insights-002',
    source: 'PIB',
    ministry: 'GENERAL',
    headline: 'Routine Ceremonial Visit',
    url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=88888',
    summary: {
      bullets: ['Minister inaugurated a regional office.'],
      exam_insights: {
        status: 'insufficient_evidence',
        facts: [
          {
            id: 'f_bad',
            statement: 'Should never be rendered when insufficient_evidence.',
          },
        ],
      },
    },
  };
  const insufficientHtml = renderSeoHtml(insufficientArticle, '/intelligence/routine--test-insufficient-insights-002');
  assert.equal(insufficientHtml.includes('class="exam-insights'), false);
  assert.equal(insufficientHtml.includes('Should never be rendered'), false);
  assert.equal(insufficientHtml.includes('/intelligence/ministry/general'), false);

  // exam_insights must be skipped when status is ready but facts is empty
  const emptyFactsArticle: ArticleRecord = {
    id: 'test-empty-insights-003',
    source: 'PIB',
    ministry: 'General Policy',
    headline: 'Routine Policy Circular',
    url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=77777',
    summary: {
      bullets: ['General circular issued.'],
      exam_insights: {
        status: 'ready',
        facts: [],
        distinction: {
          statement: 'Orphan distinction without facts should not render.',
        },
      },
    },
  };
  const emptyFactsHtml = renderSeoHtml(emptyFactsArticle, '/intelligence/circular--test-empty-insights-003');
  assert.equal(emptyFactsHtml.includes('class="exam-insights'), false);
  assert.equal(emptyFactsHtml.includes('Orphan distinction'), false);
  assert.equal(emptyFactsHtml.includes('/intelligence/ministry/general-policy'), false);
});
