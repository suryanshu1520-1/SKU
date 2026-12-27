/**
 * scripts/radar/backfill-node-id.ts
 *
 * Paginated backfill script for current_affairs records with node_id IS NULL,
 * plus a one-off deterministic headline cleanup mode.
 *
 * Uses deterministic keyword classification over headline, bullets, tags,
 * summary.syllabus_paper, and summary.syllabus_topic, falling back to
 * classifyArticle().primary.nodeId, and validates every candidate node_id
 * against both `nodeById` and `CANONICAL_NODE_IDS`.
 *
 * Usage:
 *   npx tsx scripts/radar/backfill-node-id.ts                    # Dry-run node_id backfill
 *   npx tsx scripts/radar/backfill-node-id.ts --apply            # Apply node_id backfill
 *   npx tsx scripts/radar/backfill-node-id.ts --clean-headlines  # Dry-run headline cleanup
 *   npx tsx scripts/radar/backfill-node-id.ts --clean-headlines --apply
 */

import "dotenv/config";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { assignNode, isValidCanonicalTaxonomyNode } from "../../server-lib/policy/node-assign.ts";
import { classifyArticle } from "../../src/lib/article-classification.ts";
import { sanitizeHeadline } from "../../server-lib/cron/db.ts";

export const DEFAULT_BACKFILL_PAGE_SIZE = 500;

export interface BackfillArticleRow {
  id: string;
  headline?: string | null;
  source?: string | null;
  ministry?: string | null;
  node_id?: string | null;
  summary?: {
    bullets?: string[];
    tags?: string[];
    syllabus_paper?: string | null;
    syllabus_topic?: string | null;
    [key: string]: unknown;
  } | null;
}

export interface NodeBackfillResolution {
  nodeId: string | null;
  strategy: "assignNode" | "classifyArticle" | "unassigned";
}

/**
 * Deterministic candidate node_id resolution for a current_affairs row:
 * 1. Pass headline, bullets, tags, summary.syllabus_paper, and summary.syllabus_topic to assignNode.
 * 2. Fall back to classifyArticle().primary.nodeId when assignNode returns null.
 * 3. Validate every candidate against both nodeById and CANONICAL_NODE_IDS.
 */
export function resolveBackfillNodeId(row: BackfillArticleRow): NodeBackfillResolution {
  const headline = typeof row.headline === "string" ? row.headline : "";
  const bullets = Array.isArray(row.summary?.bullets)
    ? row.summary.bullets.filter((b): b is string => typeof b === "string")
    : [];
  const tags = Array.isArray(row.summary?.tags)
    ? row.summary.tags.filter((t): t is string => typeof t === "string")
    : [];
  const syllabusPaper =
    typeof row.summary?.syllabus_paper === "string" ? row.summary.syllabus_paper : null;
  const syllabusTopic =
    typeof row.summary?.syllabus_topic === "string" ? row.summary.syllabus_topic : null;

  const assigned = assignNode({
    headline,
    bullets,
    tags,
    syllabusPaper,
    syllabusTopic,
  });

  if (isValidCanonicalTaxonomyNode(assigned.nodeId)) {
    return { nodeId: assigned.nodeId, strategy: "assignNode" };
  }

  const classified = classifyArticle({
    source: row.source ?? null,
    ministry: row.ministry ?? null,
    headline,
    summary: row.summary ?? null,
    node_id: row.node_id ?? null,
  });

  const fallbackNodeId = classified.primary?.nodeId ?? null;
  if (isValidCanonicalTaxonomyNode(fallbackNodeId)) {
    return { nodeId: fallbackNodeId, strategy: "classifyArticle" };
  }

  return { nodeId: null, strategy: "unassigned" };
}

function getDefaultSupabaseClient(): SupabaseClient {
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || "";

  if (!supabaseUrl) {
    throw new Error("SUPABASE_URL / VITE_SUPABASE_URL is required");
  }

  return createClient(supabaseUrl, serviceKey);
}

export async function runNodeBackfill(
  apply = false,
  options?: {
    supabase?: Pick<SupabaseClient, "from">;
    pageSize?: number;
  }
): Promise<{
  scanned: number;
  assigned: number;
  assigned_via_assign_node: number;
  assigned_via_classify_article: number;
  unassigned: number;
  pages_fetched: number;
  by_node: Array<{ node_id: string; count: number }>;
}> {
  const supabase = options?.supabase ?? getDefaultSupabaseClient();
  const pageSize = options?.pageSize ?? DEFAULT_BACKFILL_PAGE_SIZE;

  let scanned = 0;
  let assigned = 0;
  let assignedViaAssignNode = 0;
  let assignedViaClassifyArticle = 0;
  let unassigned = 0;
  let pagesFetched = 0;
  const counts: Record<string, number> = {};

  let lastId: string | null = null;

  while (true) {
    let query = supabase
      .from("current_affairs")
      .select("id, headline, summary, node_id, source, ministry")
      .is("node_id", null)
      .order("id", { ascending: true })
      .limit(pageSize);

    if (lastId !== null) {
      query = query.gt("id", lastId);
    }

    const { data: rows, error } = await query;

    if (error) {
      throw new Error(`Database query failed: ${error.message}`);
    }

    const batch = (rows || []) as BackfillArticleRow[];
    if (batch.length === 0) break;
    pagesFetched++;

    for (const row of batch) {
      lastId = row.id;
      if (row.source === "PIB_Digest") continue;

      scanned++;
      const res = resolveBackfillNodeId(row);

      if (res.nodeId && isValidCanonicalTaxonomyNode(res.nodeId)) {
        assigned++;
        if (res.strategy === "assignNode") {
          assignedViaAssignNode++;
        } else if (res.strategy === "classifyArticle") {
          assignedViaClassifyArticle++;
        }
        counts[res.nodeId] = (counts[res.nodeId] || 0) + 1;

        if (apply) {
          const { error: updateError } = await supabase
            .from("current_affairs")
            .update({ node_id: res.nodeId })
            .eq("id", row.id);
          if (updateError) {
            console.error(`Failed to update node_id for row ${row.id}: ${updateError.message}`);
          }
        }
      } else {
        unassigned++;
      }
    }

    if (batch.length < pageSize) break;
  }

  const sortedNodes = Object.entries(counts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10)
    .map(([node_id, count]) => ({ node_id, count }));

  return {
    scanned,
    assigned,
    assigned_via_assign_node: assignedViaAssignNode,
    assigned_via_classify_article: assignedViaClassifyArticle,
    unassigned,
    pages_fetched: pagesFetched,
    by_node: sortedNodes,
  };
}

/**
 * One-off paginated headline cleanup backfill that strips zero-width characters
 * and trailing publisher suffixes without altering canonical article UUIDs.
 */
export async function runHeadlineCleanupBackfill(
  apply = false,
  options?: {
    supabase?: Pick<SupabaseClient, "from">;
    pageSize?: number;
  }
): Promise<{
  scanned: number;
  cleaned: number;
  unchanged: number;
  pages_fetched: number;
  samples: Array<{ id: string; before: string; after: string }>;
}> {
  const supabase = options?.supabase ?? getDefaultSupabaseClient();
  const pageSize = options?.pageSize ?? DEFAULT_BACKFILL_PAGE_SIZE;

  let scanned = 0;
  let cleaned = 0;
  let unchanged = 0;
  let pagesFetched = 0;
  const samples: Array<{ id: string; before: string; after: string }> = [];

  let lastId: string | null = null;

  while (true) {
    let query = supabase
      .from("current_affairs")
      .select("id, headline")
      .order("id", { ascending: true })
      .limit(pageSize);

    if (lastId !== null) {
      query = query.gt("id", lastId);
    }

    const { data: rows, error } = await query;

    if (error) {
      throw new Error(`Database query failed: ${error.message}`);
    }

    const batch = (rows || []) as Array<{ id: string; headline?: string | null }>;
    if (batch.length === 0) break;
    pagesFetched++;

    for (const row of batch) {
      lastId = row.id;
      scanned++;
      const original = typeof row.headline === "string" ? row.headline : "";
      const sanitized = sanitizeHeadline(original);

      if (sanitized && sanitized !== original) {
        cleaned++;
        if (samples.length < 25) {
          samples.push({ id: row.id, before: original, after: sanitized });
        }
        if (apply) {
          const { error: updateError } = await supabase
            .from("current_affairs")
            .update({ headline: sanitized })
            .eq("id", row.id);
          if (updateError) {
            console.error(`Failed to update headline for row ${row.id}: ${updateError.message}`);
          }
        }
      } else {
        unchanged++;
      }
    }

    if (batch.length < pageSize) break;
  }

  return {
    scanned,
    cleaned,
    unchanged,
    pages_fetched: pagesFetched,
    samples,
  };
}

if (process.argv[1]?.endsWith("backfill-node-id.ts") || process.argv[1]?.endsWith("backfill-node-id.js")) {
  const isApply = process.argv.includes("--apply");
  const isCleanHeadlines = process.argv.includes("--clean-headlines");

  if (isCleanHeadlines) {
    console.log(`[backfill-node-id] Running HEADLINE CLEANUP in ${isApply ? "APPLY" : "DRY-RUN"} mode...`);
    runHeadlineCleanupBackfill(isApply)
      .then((stats) => {
        console.log(JSON.stringify(stats, null, 2));
        process.exit(0);
      })
      .catch((err) => {
        console.error("[backfill-node-id] Fatal error:", err);
        process.exit(1);
      });
  } else {
    console.log(`[backfill-node-id] Running NODE_ID BACKFILL in ${isApply ? "APPLY" : "DRY-RUN"} mode...`);
    runNodeBackfill(isApply)
      .then((stats) => {
        console.log(JSON.stringify(stats, null, 2));
        process.exit(0);
      })
      .catch((err) => {
        console.error("[backfill-node-id] Fatal error:", err);
        process.exit(1);
      });
  }
}
