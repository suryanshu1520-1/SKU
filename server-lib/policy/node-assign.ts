/**
 * server-lib/policy/node-assign.ts
 *
 * Deterministic syllabus node classification for current affairs stories.
 * Evaluates headline, bullets, and tags against the syllabus taxonomy without LLM cost.
 */

import { keywordClassify } from "../cron/ingest/syllabus/keyword-classifier.js";
import { loadNodes, nodeById } from "../cron/ingest/syllabus/nodes.js";
import { CANONICAL_NODE_IDS } from "../../src/lib/syllabus-mapping.js";

export interface NodeAssignInput {
  headline: string;
  bullets?: string[];
  tags?: string[];
  syllabusPaper?: string | null;
  syllabusTopic?: string | null;
}

export interface NodeAssignResult {
  nodeId: string | null;
  score: number;
  runnerUp: string | null;
}

/**
 * Validates that a candidate node_id exists in both the backend taxonomy graph
 * (`nodeById`) and the canonical 137-node registry (`CANONICAL_NODE_IDS`).
 */
export function isValidCanonicalTaxonomyNode(nodeId: string | null | undefined): nodeId is string {
  if (typeof nodeId !== "string") return false;
  const trimmed = nodeId.trim();
  if (!trimmed) return false;
  return Boolean(nodeById(trimmed)) && CANONICAL_NODE_IDS.has(trimmed);
}

export function assignNode(input: NodeAssignInput): NodeAssignResult {
  const parts: string[] = [];
  if (input.headline) parts.push(input.headline);
  if (Array.isArray(input.bullets) && input.bullets.length > 0) {
    parts.push(input.bullets.join(" "));
  }
  if (Array.isArray(input.tags) && input.tags.length > 0) {
    parts.push(input.tags.join(" "));
  }
  if (typeof input.syllabusPaper === "string" && input.syllabusPaper.trim()) {
    parts.push(input.syllabusPaper.trim());
  }
  if (typeof input.syllabusTopic === "string" && input.syllabusTopic.trim()) {
    parts.push(input.syllabusTopic.trim());
  }

  const text = parts.join(" ").trim();
  if (!text) {
    return { nodeId: null, score: 0, runnerUp: null };
  }

  const nodes = loadNodes();
  const result = keywordClassify(text, nodes);

  if (!result.passed || result.matches.length === 0) {
    return { nodeId: null, score: 0, runnerUp: null };
  }

  const topMatch = result.matches[0];
  const runnerUp = result.matches[1]?.nodeId ?? null;

  // Taxonomy guard: candidate must exist in both nodeById and CANONICAL_NODE_IDS — never violate FK
  if (!isValidCanonicalTaxonomyNode(topMatch.nodeId)) {
    console.warn(`[node-assign] Node ${topMatch.nodeId} not found in canonical taxonomy, returning null`);
    return { nodeId: null, score: topMatch.score, runnerUp };
  }

  return {
    nodeId: topMatch.nodeId,
    score: topMatch.score,
    runnerUp,
  };
}
