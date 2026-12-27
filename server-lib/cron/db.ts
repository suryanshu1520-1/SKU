import { createClient } from "@supabase/supabase-js";
import { llmGenerate } from "../llm.js";
import { CLASSIFICATION_VERSION, classificationSummary } from '../../src/lib/article-classification.js';
import { isValidCanonicalTaxonomyNode } from "../policy/node-assign.js";

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;
const ZERO_WIDTH_REGEX = /[\u200B\u200C\u200D\uFEFF]/g;
const TRAILING_PUBLISHER_SUFFIX_REGEX =
  /\s*(?:\||[-–—])\s*(?:The\s+Hindu(?:\s+Business\s*Line)?|Business\s*Line|Live\s*Mint|Mint|The\s+Indian\s+Express|Indian\s+Express|The\s+Economic\s+Times|Economic\s+Times|The\s+Times\s+of\s+India|Times\s+of\s+India|Hindustan\s+Times|Business\s+Standard|Deccan\s+Herald|Financial\s+Express|Down\s+To\s+Earth|The\s+Print|ThePrint|The\s+Wire|Scroll\.in|NDTV|Reuters|Bloomberg|PTI|ANI|PIB|Press\s+Information\s+Bureau)\s*$/i;

/**
 * Deterministic headline sanitizer:
 * 1. Strips Unicode zero-width characters (\u200B, \u200C, \u200D, \uFEFF).
 * 2. Strips trailing raw publisher suffixes such as "| The Hindu", "- Mint", "- LiveMint".
 * 3. Collapses whitespace and preserves non-empty headlines.
 */
export function sanitizeHeadline(raw: string): string {
  if (typeof raw !== "string") return "";
  let cleaned = raw.replace(ZERO_WIDTH_REGEX, "").replace(/\s+/g, " ").trim();
  if (!cleaned) return "";

  let prev = "";
  while (cleaned !== prev) {
    prev = cleaned;
    const candidate = cleaned.replace(TRAILING_PUBLISHER_SUFFIX_REGEX, "").trim();
    if (candidate.length > 0) {
      cleaned = candidate;
    } else {
      break;
    }
  }

  return cleaned.replace(/\s+/g, " ").trim();
}

export async function upsertCurrentAffairs(params: {
  source: string;
  headline: string;
  url: string;
  ministry: string;
  summary: { bullets: string[]; prelims?: string; mains?: string; [k: string]: unknown };
  published_at?: string;
  primary_operator?: string;
  node_id?: string | null;
  source_published_at?: string | null;
  coverage_scope?: string;
  supabaseClient?: any;
}): Promise<{ ok: boolean; id?: string; errorMessage?: string }> {
  let { source, headline, url, ministry, summary, published_at, primary_operator, node_id, source_published_at, coverage_scope } = params;

  headline = sanitizeHeadline(headline);

  // Auto-translate Hindi headlines into rich contextual English
  if (headline && DEVANAGARI_REGEX.test(headline)) {
    try {
      const summaryContext = `${Array.isArray(summary?.bullets) ? summary.bullets.join(" ") : ""} ${summary?.prelims || ""}`.trim();
      const prompt = `Translate and synthesize this Hindi government/PIB headline into a single, complete, crisp, authoritative English policy headline (10 to 20 words):
Headline: "${headline}"
Context: "${summaryContext.slice(0, 1000)}"
Output ONLY the clean translated English headline string without quotes or prefixes.`;

      const res = await llmGenerate({ prompt, temperature: 0.2, maxTokens: 2048 });
      if (res && res.text) {
        let clean = sanitizeHeadline(
          res.text.trim().replace(/^["']|["']$/g, "").replace(/^(Headline|Translated Headline|English Headline):\s*/i, "").trim()
        );
        if (clean.length >= 10 && !DEVANAGARI_REGEX.test(clean)) {
          headline = clean;
        }
      }
    } catch {
      if (summary?.prelims) {
        const fallback = sanitizeHeadline(summary.prelims.split(".")[0].trim());
        if (fallback && !DEVANAGARI_REGEX.test(fallback)) {
          headline = fallback;
        }
      }
    }
  }

  let supabase = params.supabaseClient;
  if (!supabase) {
    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "";
    const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
    if (!supabaseUrl) throw new Error("CRITICAL_ENVIRONMENT_FAULT: Supabase URL missing");
    supabase = createClient(supabaseUrl, supabaseServiceRoleKey);
  }

  const nowIso = new Date().toISOString();

  // Thread source_published_at into summary metadata if provided
  if (source_published_at && !summary.source_published_at) {
    summary.source_published_at = source_published_at;
  }

  // Run after translation, using the same article text the reader will receive.
  const classifiedSummary = classificationSummary({ source, ministry, headline, summary, node_id });
  summary = { ...summary, ...classifiedSummary };
  coverage_scope = classifiedSummary.classification.coverage.scope;
  const classificationVersion = classifiedSummary.classification.version || CLASSIFICATION_VERSION;

  // Resolve and validate node_id against canonical taxonomy (nodeById + CANONICAL_NODE_IDS).
  // When incoming node_id is null or non-canonical, fall back to classifiedSummary.classification.primary.nodeId.
  let resolvedNodeId: string | null = isValidCanonicalTaxonomyNode(node_id) ? node_id.trim() : null;
  if (!resolvedNodeId) {
    const fallbackNodeId = classifiedSummary.classification.primary?.nodeId ?? null;
    if (isValidCanonicalTaxonomyNode(fallbackNodeId)) {
      resolvedNodeId = fallbackNodeId.trim();
    }
  }
  node_id = resolvedNodeId;

  // Preserve immutable created_at and original published_at on updates
  let createdAtToUse = nowIso;
  let publishedAtToUse = published_at || nowIso;

  try {
    const { data: existing } = await supabase
      .from("current_affairs")
      .select("id, created_at, published_at")
      .eq("url", url)
      .maybeSingle();

    if (existing) {
      if (existing.created_at) createdAtToUse = existing.created_at;
      if (existing.published_at && !published_at) publishedAtToUse = existing.published_at;
    }
  } catch (lookupErr: any) {
    console.warn(`[db][upsertCurrentAffairs] existing row lookup error for ${url}:`, lookupErr?.message ?? lookupErr);
  }

  const row: Record<string, any> = {
    source,
    headline,
    summary, // { bullets: string[] } — matches frontend contract
    url,
    ministry,
    published_at: publishedAtToUse,
    created_at: createdAtToUse,
    coverage_scope,
    classification_version: classificationVersion,
  };
  if (primary_operator) {
    row.primary_operator = primary_operator;
  }
  if (node_id) {
    row.node_id = node_id;
  }

  try {
    const { data, error } = await supabase
      .from("current_affairs")
      .upsert([row], { onConflict: "url" })
      .select("id")
      .single();

    if (error) return { ok: false, errorMessage: error.message };
    return { ok: true, id: data?.id };
  } catch (e: any) {
    return { ok: false, errorMessage: e?.message ?? String(e) };
  }
}

export async function upsertPibDigest(params: {
  title: string;
  date: string;
  content: string;
  url: string;
}): Promise<{ ok: boolean; errorMessage?: string }> {
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "";
  const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!supabaseUrl) return { ok: false, errorMessage: "CRITICAL_ENVIRONMENT_FAULT: Supabase URL missing" };

  const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

  const formattedDate = params.date.includes("T") ? params.date.split("T")[0] : params.date;

  const row = {
    title: params.title,
    date: formattedDate,
    content: params.content,
    url: params.url,
    created_at: new Date().toISOString(),
  };

  try {
    const { error } = await supabase
      .from("pib_digests")
      .upsert([row], { onConflict: "url" });

    if (error) return { ok: false, errorMessage: error.message };
    return { ok: true };
  } catch (e: any) {
    return { ok: false, errorMessage: e?.message ?? String(e) };
  }
}
