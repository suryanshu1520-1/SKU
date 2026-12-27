/**
 * scripts/reclassify-syllabus-fallback.ts
 *
 * Deterministic CLI runner for Track B syllabus reclassification:
 * 1. Reads rows currently assigned to `GS2.POL.CONSTITUTION` from Supabase
 *    `pyq_prelims` (or an offline JSON snapshot via `--input <path>`).
 * 2. Classifies each row deterministically across the 137 canonical syllabus_nodes.
 * 3. Updates high-confidence reclassified rows in Supabase (unless `--dry-run`).
 * 4. Stages ambiguous/unverified rows to `content/staging/pyq-research/needs-human-key-check.json`
 *    with `verification_status: "needs_human_key_check"` (Zero-Hallucination Gate).
 * 5. Calls `public.recompute_pyq_node_analytics()` RPC to refresh `pyq_node_analytics`.
 *
 * Usage:
 *   npx tsx scripts/reclassify-syllabus-fallback.ts --dry-run
 *   npx tsx scripts/reclassify-syllabus-fallback.ts --input /path/to/snapshot.json --dry-run
 *   npx tsx scripts/reclassify-syllabus-fallback.ts
 */

import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import {
  reclassifyBatch,
  type ReclassifiableQuestion,
} from "../server-lib/analytics/syllabus_reclassifier.js";

dotenv.config();

const STAGING_DIR = path.resolve(process.cwd(), "content", "staging", "pyq-research");
const STAGING_FILE = path.join(STAGING_DIR, "needs-human-key-check.json");

interface CliOptions {
  dryRun: boolean;
  inputPath: string | null;
  limit: number;
}

function parseArgs(argv: string[]): CliOptions {
  const dryRun = argv.includes("--dry-run");
  const inputIdx = argv.indexOf("--input");
  const inputPath = inputIdx >= 0 && argv[inputIdx + 1] ? argv[inputIdx + 1] : null;
  const limitIdx = argv.indexOf("--limit");
  const limit = limitIdx >= 0 && argv[limitIdx + 1] ? parseInt(argv[limitIdx + 1], 10) : 5000;
  return { dryRun, inputPath, limit: Number.isFinite(limit) && limit > 0 ? limit : 5000 };
}

async function fetchFallbackQuestionsFromSupabase(limit: number): Promise<ReclassifiableQuestion[]> {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY. Use --input <file> for offline runs.");
  }

  const sb = createClient(url.trim(), key.trim(), { auth: { persistSession: false } });
  const rows: ReclassifiableQuestion[] = [];
  const pageSize = 500;
  let offset = 0;

  while (rows.length < limit) {
    const { data, error } = await sb
      .from("pyq_prelims")
      .select("id, year, paper, stem, options, node_id, official_key")
      .eq("node_id", "GS2.POL.CONSTITUTION")
      .order("year", { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (error) throw new Error(`Failed querying pyq_prelims: ${error.message}`);
    if (!data || data.length === 0) break;

    rows.push(...(data as ReclassifiableQuestion[]));
    if (data.length < pageSize) break;
    offset += pageSize;
  }

  return rows.slice(0, limit);
}

async function applyUpdatesToSupabase(
  updates: Array<{ questionId: string; nodeId: string }>
): Promise<void> {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is required to apply live database updates.");
  }

  const sb = createClient(url.trim(), serviceKey.trim(), { auth: { persistSession: false } });

  // Group updates by target node_id for efficient batched updates
  const byNode = new Map<string, string[]>();
  for (const u of updates) {
    if (u.nodeId === "GS2.POL.CONSTITUTION") continue;
    const list = byNode.get(u.nodeId) ?? [];
    list.push(u.questionId);
    byNode.set(u.nodeId, list);
  }

  for (const [nodeId, ids] of byNode.entries()) {
    for (let i = 0; i < ids.length; i += 100) {
      const chunk = ids.slice(i, i + 100);
      const { error } = await sb
        .from("pyq_prelims")
        .update({ node_id: nodeId })
        .in("id", chunk);
      if (error) {
        throw new Error(`Failed updating ${chunk.length} rows to ${nodeId}: ${error.message}`);
      }
    }
  }

  // Recompute pyq_node_analytics directly from classified rows
  const { error: rpcError } = await sb.rpc("recompute_pyq_node_analytics");
  if (rpcError) {
    throw new Error(`recompute_pyq_node_analytics RPC failed: ${rpcError.message}`);
  }
}

export async function runSyllabusReclassification(opts: CliOptions) {
  const questions: ReclassifiableQuestion[] = opts.inputPath
    ? JSON.parse(fs.readFileSync(path.resolve(opts.inputPath), "utf-8"))
    : await fetchFallbackQuestionsFromSupabase(opts.limit);

  const result = reclassifyBatch(questions);

  fs.mkdirSync(STAGING_DIR, { recursive: true });
  const stagingPayload = {
    generated_at: new Date().toISOString(),
    pipeline: "scripts/reclassify-syllabus-fallback.ts",
    verification_status: "needs_human_key_check",
    zero_hallucination_gate: true,
    summary: result.summary,
    items: result.staged,
  };
  fs.writeFileSync(STAGING_FILE, JSON.stringify(stagingPayload, null, 2) + "\n", "utf-8");

  if (!opts.dryRun && !opts.inputPath) {
    const updates = result.reclassified
      .filter((r): r is typeof r & { nodeId: string } => Boolean(r.nodeId))
      .map((r) => ({ questionId: r.questionId, nodeId: r.nodeId }));
    await applyUpdatesToSupabase(updates);
  }

  console.log(JSON.stringify({ dryRun: opts.dryRun, stagingFile: STAGING_FILE, summary: result.summary }, null, 2));
  return result;
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith("reclassify-syllabus-fallback.ts")
) {
  runSyllabusReclassification(parseArgs(process.argv.slice(2))).catch((err) => {
    console.error("[reclassify-syllabus-fallback] Fatal error:", err);
    process.exit(1);
  });
}
