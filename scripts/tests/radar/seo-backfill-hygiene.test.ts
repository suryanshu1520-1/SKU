import test from "node:test";
import assert from "node:assert/strict";
import { XMLValidator } from "fast-xml-parser";
import { assignNode, isValidCanonicalTaxonomyNode } from "../../../server-lib/policy/node-assign.ts";
import { nodeById } from "../../../server-lib/cron/ingest/syllabus/nodes.ts";
import { CANONICAL_NODE_IDS } from "../../../src/lib/syllabus-mapping.ts";
import { sanitizeHeadline } from "../../../server-lib/cron/db.ts";
import { deriveMinistryDetailed } from "../../../server-lib/cron/ingest/classify.ts";
import {
  isThinArticleStub,
  getSummaryTextLength,
  THIN_STUB_MIN_SUMMARY_CHARS,
} from "../../../server-lib/seo/thin-stub.ts";
import { renderSeoHtml, type ArticleRecord } from "../../../server-lib/seo/bot-renderer.ts";
import {
  partitionSitemapArticles,
  buildMainSitemapXml,
  articleCanonicalPath,
  type SitemapArticleRow,
} from "../../../server-lib/seo/sitemap.ts";
import {
  resolveBackfillNodeId,
  runNodeBackfill,
  runHeadlineCleanupBackfill,
  type BackfillArticleRow,
} from "../../radar/backfill-node-id.ts";
import { runDefenceMinistryAudit } from "../../radar/backfill-ministry.ts";

// ---------------------------------------------------------------------------
// Helper: In-memory PostgREST-like mock supporting keyset pagination & updates
// ---------------------------------------------------------------------------
function createMockSupabase(initialRows: Array<Record<string, any>>) {
  const rows = initialRows.map((r) => ({ ...r }));
  const updatedIds: string[] = [];

  return {
    rows,
    updatedIds,
    client: {
      from(_table: string) {
        return {
          select(_cols: string) {
            const filters: Array<(r: Record<string, any>) => boolean> = [];
            let orderCol: string | null = null;
            let ascending = true;
            let limitVal = 1000;

            const builder: any = {
              is(col: string, val: null) {
                filters.push((r) => r[col] === val);
                return builder;
              },
              eq(col: string, val: any) {
                filters.push((r) => r[col] === val);
                return builder;
              },
              gt(col: string, val: any) {
                filters.push((r) => String(r[col]) > String(val));
                return builder;
              },
              order(col: string, opts?: { ascending?: boolean }) {
                orderCol = col;
                ascending = opts?.ascending ?? true;
                return builder;
              },
              limit(n: number) {
                limitVal = n;
                return builder;
              },
              then(resolve: (val: any) => void) {
                let matched = rows.filter((r) => filters.every((fn) => fn(r)));
                if (orderCol) {
                  matched = [...matched].sort((a, b) => {
                    const cmp = String(a[orderCol!]).localeCompare(String(b[orderCol!]));
                    return ascending ? cmp : -cmp;
                  });
                }
                const sliced = matched.slice(0, limitVal).map((r) => ({ ...r }));
                resolve({ data: sliced, error: null });
              },
            };
            return builder;
          },
          update(patch: Record<string, any>) {
            return {
              eq(col: string, val: any) {
                const target = rows.find((r) => r[col] === val);
                if (target) {
                  Object.assign(target, patch);
                  updatedIds.push(String(val));
                }
                return Promise.resolve({ error: null });
              },
            };
          },
        };
      },
    },
  };
}

// ---------------------------------------------------------------------------
// 1. Node assignment, dual taxonomy validation, and paginated backfill (>1000)
// ---------------------------------------------------------------------------
test("isValidCanonicalTaxonomyNode enforces both nodeById and CANONICAL_NODE_IDS", () => {
  assert.equal(isValidCanonicalTaxonomyNode("GS3.ECO.TRADE"), true);
  assert.equal(isValidCanonicalTaxonomyNode("GS2.POL.CONSTITUTION"), true);
  assert.equal(isValidCanonicalTaxonomyNode("GS2.POL.INSTITUTIONS"), false); // legacy alias, not canonical
  assert.equal(isValidCanonicalTaxonomyNode("NON_EXISTENT_NODE"), false);
  assert.equal(isValidCanonicalTaxonomyNode(""), false);
  assert.equal(isValidCanonicalTaxonomyNode(null), false);
});

test("assignNode incorporates syllabusPaper and syllabusTopic metadata", () => {
  const res = assignNode({
    headline: "Cabinet clears new national policy framework",
    bullets: ["Implementation begins next fiscal year."],
    tags: [],
    syllabusPaper: "GS3",
    syllabusTopic: "Monetary Policy Committee and Repo Rate inflation targeting",
  });
  assert.ok(res.nodeId !== null, "Expected syllabus metadata to resolve a canonical node");
  assert.ok(isValidCanonicalTaxonomyNode(res.nodeId));
  assert.equal(res.nodeId, "GS3.ECO.MONETARY");
});

test("resolveBackfillNodeId falls back to classifyArticle().primary.nodeId when assignNode returns null", () => {
  const row: BackfillArticleRow = {
    id: "00000000-0000-4000-8000-000000000001",
    source: "PIB",
    ministry: "Government of India",
    headline: "Classical musicians and literary artisans celebrated at annual festival",
    summary: {
      bullets: ["Regional singers and writers honored for literary works."],
      tags: [],
    },
  };

  // Verify assignNode alone returns null for this phrasing, triggering classifyArticle fallback
  const direct = assignNode({
    headline: row.headline!,
    bullets: row.summary!.bullets,
    tags: row.summary!.tags,
  });
  assert.equal(direct.nodeId, null);

  const resolved = resolveBackfillNodeId(row);
  assert.equal(resolved.strategy, "classifyArticle");
  assert.equal(resolved.nodeId, "GS1.CUL");
  assert.ok(nodeById(resolved.nodeId!));
  assert.ok(CANONICAL_NODE_IDS.has(resolved.nodeId!));
});

test("runNodeBackfill paginates across all 1,678 null node_id rows in dry-run and apply modes with zero FK violations", async () => {
  const totalNullRows = 1678;
  const seedRows: BackfillArticleRow[] = Array.from({ length: totalNullRows }, (_, idx) => {
    const id = `00000000-0000-4000-8000-${String(idx + 1).padStart(12, "0")}`;
    return {
      id,
      source: "PIB",
      ministry: "Ministry of Finance",
      headline: `Policy brief #${idx + 1}`,
      node_id: null,
      summary: {
        bullets: ["Structured policy update."],
        tags: [],
        syllabus_paper: idx % 2 === 0 ? "GS-III" : "GS-II",
        syllabus_topic:
          idx % 2 === 0
            ? "Monetary Policy Committee and Repo Rate"
            : "Supreme Court judicial review and Collegium system",
      },
    };
  });

  // Dry-run mode
  const dryMock = createMockSupabase(seedRows);
  const dryStats = await runNodeBackfill(false, { supabase: dryMock.client as any, pageSize: 500 });
  assert.equal(dryStats.scanned, totalNullRows);
  assert.equal(dryStats.pages_fetched, 4); // 500 + 500 + 500 + 178
  assert.equal(dryStats.assigned, totalNullRows);
  assert.equal(dryStats.unassigned, 0);
  assert.equal(dryMock.updatedIds.length, 0, "Dry-run must not write updates");
  for (const entry of dryStats.by_node) {
    assert.ok(nodeById(entry.node_id), `Node ${entry.node_id} must exist in nodeById`);
    assert.ok(CANONICAL_NODE_IDS.has(entry.node_id), `Node ${entry.node_id} must exist in CANONICAL_NODE_IDS`);
  }

  // Apply mode — mutates rows to non-null node_id during keyset pagination without skipping rows
  const applyMock = createMockSupabase(seedRows);
  const applyStats = await runNodeBackfill(true, { supabase: applyMock.client as any, pageSize: 500 });
  assert.equal(applyStats.scanned, totalNullRows);
  assert.equal(applyStats.assigned, totalNullRows);
  assert.equal(applyMock.updatedIds.length, totalNullRows);
  for (const row of applyMock.rows) {
    assert.ok(isValidCanonicalTaxonomyNode(row.node_id), `Row ${row.id} has invalid node_id: ${row.node_id}`);
  }
});

// ---------------------------------------------------------------------------
// 2. Headline sanitizer & one-off backfill cleanup
// ---------------------------------------------------------------------------
test("sanitizeHeadline strips zero-width characters and trailing publisher suffixes", () => {
  assert.equal(
    sanitizeHeadline("\u200B\uFEFFIndia signs bilateral trade pact | The Hindu"),
    "India signs bilateral trade pact"
  );
  assert.equal(
    sanitizeHeadline("\u200CRBI keeps repo rate unchanged - Mint"),
    "RBI keeps repo rate unchanged"
  );
  assert.equal(
    sanitizeHeadline("Supreme Court clarifies Article 21 scope - LiveMint\u200D"),
    "Supreme Court clarifies Article 21 scope"
  );
  assert.equal(
    sanitizeHeadline("New Semiconductor Fab Approved — The Indian Express"),
    "New Semiconductor Fab Approved"
  );
  assert.equal(
    sanitizeHeadline("India-EU FTA negotiations advance | Business Standard"),
    "India-EU FTA negotiations advance"
  );
  // Preserves legitimate hyphenated titles
  assert.equal(
    sanitizeHeadline("India-Japan Clean Energy Partnership: 2026 Roadmap"),
    "India-Japan Clean Energy Partnership: 2026 Roadmap"
  );
});

test("runHeadlineCleanupBackfill removes 10 zero-width prefixes and 19 publisher suffixes without altering UUIDs", async () => {
  const zeroWidthRows = Array.from({ length: 10 }, (_, i) => ({
    id: `10000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    headline: `\u200BZero-width headline ${i + 1}`,
  }));
  const suffixPublishers = ["| The Hindu", "- Mint", "- LiveMint", "| The Indian Express", "- Economic Times"];
  const suffixRows = Array.from({ length: 19 }, (_, i) => ({
    id: `20000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    headline: `Publisher suffix headline ${i + 1} ${suffixPublishers[i % suffixPublishers.length]}`,
  }));
  const cleanRow = {
    id: "30000000-0000-4000-8000-000000000001",
    headline: "Already clean UPSC brief headline",
  };

  const allRows = [...zeroWidthRows, ...suffixRows, cleanRow];
  const originalIds = allRows.map((r) => r.id);
  const mock = createMockSupabase(allRows);

  const stats = await runHeadlineCleanupBackfill(true, { supabase: mock.client as any, pageSize: 10 });
  assert.equal(stats.scanned, 30);
  assert.equal(stats.cleaned, 29);
  assert.equal(stats.unchanged, 1);
  assert.deepEqual(
    mock.rows.map((r) => r.id),
    originalIds,
    "Canonical article UUIDs must never change"
  );

  for (const row of mock.rows) {
    assert.equal(/[\u200B\u200C\u200D\uFEFF]/.test(row.headline), false, `Zero-width char remained in ${row.headline}`);
    assert.equal(/(?:\||-)\s*(?:The Hindu|Mint|LiveMint|The Indian Express|Economic Times)$/i.test(row.headline), false);
  }
});

// ---------------------------------------------------------------------------
// 3. Ministry alias tightening & Defence audit
// ---------------------------------------------------------------------------
test("deriveMinistryDetailed does not tag non-defence editorials under Ministry of Defence", () => {
  // Modeled on misclassified editorial e2117f8e-0ad6-4e62-a384-77b857ef4482
  const editorial =
    "Editorial: In defence of fiscal federalism and state borrowing autonomy. " +
    "The court noted it is essential to build a strong legal defense of constitutional rights.";
  const res = deriveMinistryDetailed(editorial, "Government of India", null);
  assert.notEqual(res.ministry, "Ministry of Defence");
  assert.notEqual(res.ministry, "Ministry of Electronics & IT"); // bare "it" must not trigger MEITY
  assert.equal(res.ministry, "Government of India");
  assert.equal(res.ministry_source, "fallback");

  // Genuine institutional Defence releases still attribute to Ministry of Defence
  const genuineDefence =
    "The Defence Ministry cleared capital acquisition proposals through the Defence Acquisition Council.";
  const defRes = deriveMinistryDetailed(genuineDefence, "Government of India", null);
  assert.equal(defRes.ministry, "Ministry of Defence");
  assert.equal(defRes.slug, "ENT_MOD");
});

test("runDefenceMinistryAudit flags misclassified row e2117f8e-0ad6-4e62-a384-77b857ef4482", async () => {
  const mock = createMockSupabase([
    {
      id: "e2117f8e-0ad6-4e62-a384-77b857ef4482",
      source: "THE_HINDU",
      ministry: "Ministry of Defence",
      headline: "In defence of constitutional morality and institutional independence",
      summary: { bullets: ["An editorial examining judicial safeguards and legal defense."] },
    },
    {
      id: "f9999999-0000-4000-8000-000000000001",
      source: "PIB",
      ministry: "Ministry of Defence",
      headline: "Ministry of Defence approves indigenous radar procurement",
      summary: { bullets: ["Defence Acquisition Council grants Acceptance of Necessity."] },
    },
  ]);

  const stats = await runDefenceMinistryAudit(true, { supabase: mock.client as any });
  assert.equal(stats.scanned, 2);
  assert.equal(stats.misclassified, 1);
  assert.deepEqual(stats.reclassified_ids, ["e2117f8e-0ad6-4e62-a384-77b857ef4482"]);

  const fixedRow = mock.rows.find((r) => r.id === "e2117f8e-0ad6-4e62-a384-77b857ef4482")!;
  assert.equal(fixedRow.ministry, "Government of India");
  const keptRow = mock.rows.find((r) => r.id === "f9999999-0000-4000-8000-000000000001")!;
  assert.equal(keptRow.ministry, "Ministry of Defence");
});

// ---------------------------------------------------------------------------
// 4. Shared isThinArticleStub predicate, SSR noindex, follow, and sitemap exclusion
// ---------------------------------------------------------------------------
test("isThinArticleStub flags missing prelims+mains under 1200 chars and passes rich briefs", () => {
  const thinStub = {
    summary: {
      bullets: ["Short legacy June 2026 bullet.", "Another brief sentence."],
    },
  };
  assert.ok(getSummaryTextLength(thinStub.summary) < THIN_STUB_MIN_SUMMARY_CHARS);
  assert.equal(isThinArticleStub(thinStub), true);

  const hasPrelims = {
    summary: {
      bullets: ["Short bullet."],
      prelims: "Key Prelims fact about Article 280.",
    },
  };
  assert.equal(isThinArticleStub(hasPrelims), false);

  const hasMains = {
    summary: {
      bullets: ["Short bullet."],
      mains: "Mains GS-2 cooperative federalism analysis.",
    },
  };
  assert.equal(isThinArticleStub(hasMains), false);

  const longBulletsOnly = {
    summary: {
      bullets: ["A".repeat(650), "B".repeat(650)],
    },
  };
  assert.ok(getSummaryTextLength(longBulletsOnly.summary) >= THIN_STUB_MIN_SUMMARY_CHARS);
  assert.equal(isThinArticleStub(longBulletsOnly), false);
});

test("renderSeoHtml injects noindex, follow on thin stubs while keeping canonical and omits it on complete briefs", () => {
  const juneStub: ArticleRecord = {
    id: "66666666-0000-4000-8000-000000000001",
    source: "PIB",
    ministry: "Ministry of Finance",
    headline: "June 2026 Legacy Policy Stub",
    url: "https://pib.gov.in/stub-june",
    published_at: "2026-06-15T10:00:00Z",
    summary: {
      bullets: ["Short legacy bullet without prelims or mains enrichment."],
    },
  };

  const stubHtml = renderSeoHtml(juneStub, "/intelligence/june-2026-legacy-policy-stub--66666666-0000-4000-8000-000000000001");
  const robotsMatches = stubHtml.match(/<meta\s+name=["']robots["'][^>]*>/gi) || [];
  assert.equal(robotsMatches.length, 1, "Thin stub must have exactly one robots meta tag");
  assert.match(robotsMatches[0], /content=["']noindex,\s*follow["']/i);
  assert.ok(
    stubHtml.includes(
      `<link rel="canonical" href="https://www.tark.live${articleCanonicalPath(juneStub)}" />`
    ),
    "Thin stub must preserve self-referencing canonical URL on https://www.tark.live"
  );
  assert.ok(stubHtml.includes("June 2026 Legacy Policy Stub"), "Thin stub remains human-accessible");

  const novBrief: ArticleRecord = {
    id: "77777777-0000-4000-8000-000000000002",
    source: "PIB",
    ministry: "Ministry of Finance",
    headline: "November 2026 Complete Policy Brief",
    url: "https://pib.gov.in/brief-nov",
    published_at: "2026-11-20T10:00:00Z",
    summary: {
      bullets: ["Comprehensive policy brief bullet 1.", "Comprehensive policy brief bullet 2."],
      prelims: "High-yield Prelims facts on statutory authority and constitutional articles.",
      mains: "GS-3 analytical implications for fiscal consolidation and public investment.",
    },
  };

  const briefHtml = renderSeoHtml(novBrief, "/intelligence/november-2026-complete-policy-brief--77777777-0000-4000-8000-000000000002");
  assert.equal(/noindex/i.test(briefHtml), false, "Complete brief must not contain noindex");
  assert.ok(
    briefHtml.includes(
      `<link rel="canonical" href="https://www.tark.live${articleCanonicalPath(novBrief)}" />`
    ),
    "Complete brief must preserve canonical URL on https://www.tark.live"
  );
});

test("partitionSitemapArticles excludes all 782 thin stubs and buildMainSitemapXml produces valid BOM-free XML", () => {
  const stubs: SitemapArticleRow[] = Array.from({ length: 782 }, (_, i) => ({
    id: `stub-${String(782 - i).padStart(4, "0")}`, // intentionally reverse order to verify deterministic sorting
    headline: `June July Stub ${i + 1}`,
    published_at: "2026-06-20T00:00:00Z",
    ministry: "Ministry of Finance",
    summary: { bullets: ["Brief legacy stub."] },
  }));

  const completeBriefs: SitemapArticleRow[] = [
    {
      id: "brief-0001",
      headline: "Complete December Brief on RBI Monetary Policy",
      published_at: "2026-12-10T00:00:00Z",
      ministry: "Reserve Bank of India",
      summary: {
        bullets: ["RBI maintained policy stance."],
        prelims: "MPC statutory basis under RBI Act 1934.",
        mains: "Inflation targeting and growth tradeoff.",
      },
    },
  ];

  const { included, excludedStubIds } = partitionSitemapArticles([...stubs, ...completeBriefs]);
  assert.equal(included.length, 1);
  assert.equal(included[0].id, "brief-0001");
  assert.equal(excludedStubIds.length, 782);
  assert.equal(excludedStubIds[0], "stub-0001");
  assert.equal(excludedStubIds[781], "stub-0782");

  const xml = buildMainSitemapXml(
    included.map((art) => ({
      loc: `https://www.tark.live${articleCanonicalPath(art)}`,
      lastmod: "2026-12-10",
      changefreq: "weekly",
      priority: "0.8",
    }))
  );

  assert.equal(xml.charCodeAt(0) === 0xfeff, false, "Sitemap XML must be BOM-free");
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.equal(XMLValidator.validate(xml), true, "Sitemap XML must pass XML validation");
  assert.ok(xml.includes("https://www.tark.live/intelligence/complete-december-brief-on-rbi-monetary-policy--brief-0001"));
  assert.equal(xml.includes("stub-0001"), false, "Excluded thin stubs must not appear in sitemap.xml");
});
