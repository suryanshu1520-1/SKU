import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  CANONICAL_NODE_IDS,
  LEGACY_TAG_TO_CANONICAL,
  isValidCanonicalNodeId,
} from '../../src/lib/syllabus-mapping.js';

export type MainsPaperCode = 'GS-M1' | 'GS-M2' | 'GS-M3' | 'GS-M4' | 'Essay';

export interface QbankEligibility {
  authentic?: boolean;
  text_complete?: boolean;
  key_verified?: boolean;
  scored?: boolean;
  reference_only?: boolean;
  blocking?: string[];
}

export interface QbankOption {
  key: string;
  text: string;
}

export interface QbankQuestionRow {
  release_id: string;
  canonical_id: string;
  year: number;
  stage?: string | null;
  paper: string;
  booklet_series?: string | null;
  question_number: number;
  stem: string;
  statements?: string[] | null;
  passage?: string | null;
  options: QbankOption[] | string[];
  figures?: string[] | null;
  instruction_refs?: string[] | null;
  format?: string | null;
  topic?: string | null;
  difficulty?: string | null;
  status?: string | null;
  eligibility?: QbankEligibility | null;
}

export interface QbankKeyRow {
  release_id: string;
  canonical_id: string;
  authority: string;
  key?: string | null;
  accepted_keys?: string[] | null;
  source_ref?: Record<string, any> | null;
  paper_series_join?: string | null;
}

export interface QbankExplanationRow {
  release_id: string;
  canonical_id: string;
  provenance?: string | null;
  review_state?: string | null;
  text?: string | null;
  display_policy?: string | null;
}

export interface QbankMainsRow {
  release_id: string;
  canonical_id: string;
  year: number;
  paper: string;
  question_number?: number | null;
  subpart?: string | null;
  prompt: string;
  case_study?: string | null;
  word_limit?: number | null;
  marks_allotted?: number | null;
  section?: string | null;
  status?: string | null;
  eligibility?: QbankEligibility | null;
  evidence?: any;
}

export interface VerifiedPrelimsPyq {
  stage: 'prelims';
  canonicalId: string;
  releaseId: string;
  year: number;
  paper: string;
  bookletSeries: string | null;
  questionNumber: number;
  stem: string;
  statements: string[];
  passage: string | null;
  options: QbankOption[];
  format: string | null;
  topic: string | null;
  nodeId: string | null;
  officialKey: string;
  acceptedKeys: string[];
  keyAuthority: 'official-final';
  explanation: string | null;
}

export interface VerifiedMainsPyq {
  stage: 'mains';
  canonicalId: string;
  releaseId: string;
  year: number;
  paper: string;
  questionNumber: number | null;
  subpart: string | null;
  prompt: string;
  caseStudy: string | null;
  wordLimit: number | null;
  marksAllotted: number | null;
  section: string | null;
  nodeId: string | null;
}

export type VerifiedPyqRecord = VerifiedPrelimsPyq | VerifiedMainsPyq;

export interface SyllabusNodeRecord {
  id: string;
  paper: string;
  parent?: string | null;
  path?: string[] | null;
  gloss: string;
  entities?: string[] | null;
}

export interface SyllabusNodeLinkedArticle {
  id: string;
  headline: string;
  source?: string | null;
  published_at?: string | null;
  created_at?: string | null;
  summary?: any;
}

export interface SyllabusNodeHubData {
  node: SyllabusNodeRecord;
  prelimsPyqs: VerifiedPrelimsPyq[];
  mainsPyqs: VerifiedMainsPyq[];
  articles: SyllabusNodeLinkedArticle[];
  hasVerifiedContent: boolean;
}

export interface VerifiedSitemapData {
  prelimsCanonicalIds: string[];
  mainsCanonicalIds: string[];
  activeSyllabusNodeIds: string[];
}

const VALID_OPTION_KEYS = new Set(['a', 'b', 'c', 'd']);

function cleanEnvValue(val: unknown): string {
  if (typeof val !== 'string') return '';
  let cleaned = val.trim();
  while (cleaned.startsWith('"') || cleaned.startsWith("'")) cleaned = cleaned.substring(1);
  while (cleaned.endsWith('"') || cleaned.endsWith("'")) cleaned = cleaned.substring(0, cleaned.length - 1);
  return cleaned.trim();
}

export function getSeoSupabaseClient(): SupabaseClient | null {
  const url = cleanEnvValue(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '');
  const key = cleanEnvValue(
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      ''
  );
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

/**
 * Maps a syllabus node ID (e.g. `GS2.POL.CONSTITUTION`) or syllabus paper (`GS2`, `ESSAY`)
 * to its corresponding `qbank_mains_questions.paper` value.
 */
export function mapNodeToMainsPaper(nodeIdOrPaper: string): MainsPaperCode | null {
  const upper = (nodeIdOrPaper || '').trim().toUpperCase();
  if (!upper) return null;
  if (upper === 'GS-M1' || upper === 'GS1' || upper.startsWith('GS1.')) return 'GS-M1';
  if (upper === 'GS-M2' || upper === 'GS2' || upper.startsWith('GS2.')) return 'GS-M2';
  if (upper === 'GS-M3' || upper === 'GS3' || upper.startsWith('GS3.')) return 'GS-M3';
  if (upper === 'GS-M4' || upper === 'GS4' || upper.startsWith('GS4.')) return 'GS-M4';
  if (upper === 'ESSAY' || upper.startsWith('ESSAY.')) return 'Essay';
  return null;
}

/**
 * Maps a Mains paper code (`GS-M1`..`GS-M4`, `Essay`) to a default root syllabus node ID
 * when a Mains prompt does not carry an explicit micro-theme node ID.
 */
export function defaultNodeIdForMainsPaper(paper: string): string | null {
  switch ((paper || '').trim()) {
    case 'GS-M1':
      return 'GS1.HIS';
    case 'GS-M2':
      return 'GS2.POL';
    case 'GS-M3':
      return 'GS3.ECO';
    case 'GS-M4':
      return 'GS4.ETH';
    case 'Essay':
      return 'ESSAY.SOC';
    default:
      return null;
  }
}

/**
 * Resolves a raw topic or node tag into a valid canonical syllabus node ID, or null.
 */
export function resolveCanonicalNodeId(raw?: string | null): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (isValidCanonicalNodeId(trimmed)) return trimmed;
  const upper = trimmed.toUpperCase();
  if (isValidCanonicalNodeId(upper)) return upper;
  const legacy = LEGACY_TAG_TO_CANONICAL[upper] || LEGACY_TAG_TO_CANONICAL[trimmed];
  if (legacy && legacy.length > 0 && isValidCanonicalNodeId(legacy[0])) {
    return legacy[0];
  }
  return null;
}

export function normalizeQbankOptions(raw: QbankOption[] | string[] | null | undefined): QbankOption[] {
  if (!Array.isArray(raw)) return [];
  const letters = ['a', 'b', 'c', 'd'];
  return raw
    .map((item, idx) => {
      if (typeof item === 'string') {
        return { key: letters[idx] || String(idx + 1), text: item.trim() };
      }
      if (item && typeof item === 'object') {
        return {
          key: String(item.key || letters[idx] || '').toLowerCase().trim(),
          text: String(item.text || '').trim(),
        };
      }
      return { key: '', text: '' };
    })
    .filter((o) => Boolean(o.key && o.text));
}

/**
 * Zero-Hallucination Gate for Prelims PYQs:
 * Requires `eligibility.scored === true`, NOT `reference_only`,
 * and a paired `qbank_keys` record with `authority === 'official-final'`
 * and a valid option letter (`a`..`d`).
 */
export function isVerifiedScoredPrelims(
  question: QbankQuestionRow | null | undefined,
  keyRow: QbankKeyRow | null | undefined
): boolean {
  if (!question || !keyRow) return false;
  if (!question.canonical_id || !question.stem?.trim()) return false;
  if (question.eligibility?.scored !== true) return false;
  if (question.eligibility?.reference_only === true) return false;
  if (keyRow.authority !== 'official-final') return false;

  const primaryKey = (keyRow.key || '').toLowerCase().trim();
  const accepted = Array.isArray(keyRow.accepted_keys)
    ? keyRow.accepted_keys.map((k) => String(k).toLowerCase().trim()).filter((k) => VALID_OPTION_KEYS.has(k))
    : [];

  if (!VALID_OPTION_KEYS.has(primaryKey) && accepted.length === 0) return false;
  return true;
}

/**
 * Zero-Hallucination Gate for explanations:
 * Never expose `internal_only` or unapproved explanations on public pages.
 */
export function extractPublicApprovedExplanation(
  expRow: QbankExplanationRow | null | undefined
): string | null {
  if (!expRow) return null;
  if (expRow.display_policy !== 'public') return null;
  if (expRow.review_state !== 'approved') return null;
  const text = (expRow.text || '').trim();
  return text.length > 0 ? text : null;
}

/**
 * Zero-Hallucination Gate for Mains PYQs:
 * Verified 2023-2025 `qbank_mains_questions` rows with non-empty prompt.
 */
export function isVerifiedMainsQuestion(row: QbankMainsRow | null | undefined): boolean {
  if (!row) return false;
  if (!row.canonical_id || !row.prompt?.trim()) return false;
  if (typeof row.year !== 'number' || row.year < 2023 || row.year > 2025) return false;
  if (row.eligibility && row.eligibility.authentic === false) return false;
  return true;
}

function toVerifiedPrelimsRecord(
  q: QbankQuestionRow,
  keyRow: QbankKeyRow,
  expRow?: QbankExplanationRow | null
): VerifiedPrelimsPyq {
  const primaryKey = (keyRow.key || '').toLowerCase().trim();
  const accepted = Array.isArray(keyRow.accepted_keys)
    ? keyRow.accepted_keys.map((k) => String(k).toLowerCase().trim()).filter((k) => VALID_OPTION_KEYS.has(k))
    : [];
  const officialKey = VALID_OPTION_KEYS.has(primaryKey) ? primaryKey : accepted[0] || '';
  const acceptedKeys = accepted.length > 0 ? accepted : officialKey ? [officialKey] : [];

  return {
    stage: 'prelims',
    canonicalId: q.canonical_id,
    releaseId: q.release_id,
    year: q.year,
    paper: q.paper,
    bookletSeries: q.booklet_series || null,
    questionNumber: q.question_number,
    stem: q.stem.trim(),
    statements: Array.isArray(q.statements) ? q.statements.filter((s) => typeof s === 'string' && s.trim()) : [],
    passage: q.passage?.trim() || null,
    options: normalizeQbankOptions(q.options),
    format: q.format || null,
    topic: q.topic || null,
    nodeId: resolveCanonicalNodeId(q.topic),
    officialKey,
    acceptedKeys,
    keyAuthority: 'official-final',
    explanation: extractPublicApprovedExplanation(expRow),
  };
}

function toVerifiedMainsRecord(m: QbankMainsRow): VerifiedMainsPyq {
  return {
    stage: 'mains',
    canonicalId: m.canonical_id,
    releaseId: m.release_id,
    year: m.year,
    paper: m.paper,
    questionNumber: m.question_number ?? null,
    subpart: m.subpart || null,
    prompt: m.prompt.trim(),
    caseStudy: m.case_study?.trim() || null,
    wordLimit: m.word_limit ?? null,
    marksAllotted: m.marks_allotted ?? null,
    section: m.section || null,
    nodeId: defaultNodeIdForMainsPaper(m.paper),
  };
}

/**
 * Fetches a single verified PYQ (Prelims or Mains) by `canonicalId`.
 * Returns `null` if unknown or if it fails the Zero-Hallucination Gate.
 */
export async function fetchVerifiedPyqByCanonicalId(
  canonicalId: string,
  client?: SupabaseClient | null
): Promise<VerifiedPyqRecord | null> {
  const cleanId = (canonicalId || '').trim();
  if (!cleanId) return null;

  const sb = client ?? getSeoSupabaseClient();
  if (!sb) return null;

  // 1. Check verified Prelims (`qbank_questions` + `qbank_keys` with authority = 'official-final')
  const { data: qRows, error: qErr } = await sb
    .from('qbank_questions')
    .select(
      'release_id, canonical_id, year, stage, paper, booklet_series, question_number, stem, statements, passage, options, format, topic, difficulty, status, eligibility'
    )
    .eq('canonical_id', cleanId)
    .order('release_id', { ascending: false })
    .limit(5);

  if (!qErr && Array.isArray(qRows) && qRows.length > 0) {
    const scoredRow = (qRows as QbankQuestionRow[]).find(
      (r) => r.eligibility?.scored === true && r.eligibility?.reference_only !== true
    );
    if (!scoredRow) {
      // Exists in qbank_questions as unverified / reference_only -> strictly reject
      return null;
    }

    const [keyRes, expRes] = await Promise.all([
      sb
        .from('qbank_keys')
        .select('release_id, canonical_id, authority, key, accepted_keys, source_ref, paper_series_join')
        .eq('release_id', scoredRow.release_id)
        .eq('canonical_id', scoredRow.canonical_id)
        .maybeSingle(),
      sb
        .from('qbank_explanations')
        .select('release_id, canonical_id, provenance, review_state, text, display_policy')
        .eq('release_id', scoredRow.release_id)
        .eq('canonical_id', scoredRow.canonical_id)
        .maybeSingle(),
    ]);

    const keyRow = (keyRes.data as QbankKeyRow | null) || null;
    const expRow = (expRes.data as QbankExplanationRow | null) || null;

    if (!isVerifiedScoredPrelims(scoredRow, keyRow)) {
      return null;
    }

    return toVerifiedPrelimsRecord(scoredRow, keyRow!, expRow);
  }

  // 2. Check verified Mains (`qbank_mains_questions`, 2023-2025)
  const { data: mRows, error: mErr } = await sb
    .from('qbank_mains_questions')
    .select(
      'release_id, canonical_id, year, paper, question_number, subpart, prompt, case_study, word_limit, marks_allotted, section, status, eligibility'
    )
    .eq('canonical_id', cleanId)
    .order('release_id', { ascending: false })
    .limit(5);

  if (!mErr && Array.isArray(mRows) && mRows.length > 0) {
    const verifiedMains = (mRows as QbankMainsRow[]).find(isVerifiedMainsQuestion);
    if (verifiedMains) {
      return toVerifiedMainsRecord(verifiedMains);
    }
  }

  return null;
}

/**
 * Fetches verified Prelims PYQs, verified Mains PYQs, and linked current affairs briefs
 * for a canonical syllabus node.
 */
export async function fetchSyllabusNodeHubData(
  nodeId: string,
  client?: SupabaseClient | null
): Promise<SyllabusNodeHubData | null> {
  const cleanNodeId = (nodeId || '').trim();
  if (!cleanNodeId || !isValidCanonicalNodeId(cleanNodeId)) return null;

  const sb = client ?? getSeoSupabaseClient();
  if (!sb) return null;

  const mainsPaper = mapNodeToMainsPaper(cleanNodeId);

  const [nodeRes, articlesRes, prelimsRes, keysRes, mainsRes] = await Promise.all([
    sb.from('syllabus_nodes').select('id, paper, parent, path, gloss, entities').eq('id', cleanNodeId).maybeSingle(),
    sb
      .from('current_affairs')
      .select('id, headline, source, published_at, created_at, summary')
      .eq('node_id', cleanNodeId)
      .order('published_at', { ascending: false })
      .limit(12),
    sb
      .from('qbank_questions')
      .select(
        'release_id, canonical_id, year, stage, paper, booklet_series, question_number, stem, statements, passage, options, format, topic, difficulty, status, eligibility'
      )
      .eq('topic', cleanNodeId)
      .eq('eligibility->>scored', 'true')
      .order('year', { ascending: false })
      .limit(20),
    sb
      .from('qbank_keys')
      .select('release_id, canonical_id, authority, key, accepted_keys')
      .eq('authority', 'official-final')
      .limit(1000),
    mainsPaper
      ? sb
          .from('qbank_mains_questions')
          .select(
            'release_id, canonical_id, year, paper, question_number, subpart, prompt, case_study, word_limit, marks_allotted, section, status, eligibility'
          )
          .eq('paper', mainsPaper)
          .gte('year', 2023)
          .lte('year', 2025)
          .order('year', { ascending: false })
          .limit(12)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (nodeRes.error || !nodeRes.data) return null;

  const keyByPair = new Map<string, QbankKeyRow>();
  for (const k of (keysRes.data || []) as QbankKeyRow[]) {
    if (k.authority === 'official-final') {
      keyByPair.set(`${k.release_id}|${k.canonical_id}`, k);
    }
  }

  const seenPrelims = new Set<string>();
  const prelimsPyqs: VerifiedPrelimsPyq[] = [];
  for (const q of (prelimsRes.data || []) as QbankQuestionRow[]) {
    if (seenPrelims.has(q.canonical_id)) continue;
    const k = keyByPair.get(`${q.release_id}|${q.canonical_id}`);
    if (isVerifiedScoredPrelims(q, k)) {
      seenPrelims.add(q.canonical_id);
      prelimsPyqs.push(toVerifiedPrelimsRecord(q, k!, null));
    }
  }

  const seenMains = new Set<string>();
  const mainsPyqs: VerifiedMainsPyq[] = [];
  for (const m of (mainsRes.data || []) as QbankMainsRow[]) {
    if (seenMains.has(m.canonical_id)) continue;
    if (isVerifiedMainsQuestion(m)) {
      seenMains.add(m.canonical_id);
      mainsPyqs.push(toVerifiedMainsRecord(m));
    }
  }

  const articles = ((articlesRes.data || []) as SyllabusNodeLinkedArticle[]).filter(
    (a) => Boolean(a.id && a.headline)
  );

  const hasVerifiedContent = prelimsPyqs.length > 0 || mainsPyqs.length > 0 || articles.length > 0;

  return {
    node: nodeRes.data as SyllabusNodeRecord,
    prelimsPyqs,
    mainsPyqs,
    articles,
    hasVerifiedContent,
  };
}

/**
 * Fetches verified PYQ canonical IDs and non-empty syllabus node IDs for sitemap emission.
 */
export async function fetchVerifiedSitemapEntries(
  client?: SupabaseClient | null
): Promise<VerifiedSitemapData> {
  const sb = client ?? getSeoSupabaseClient();
  if (!sb) {
    return { prelimsCanonicalIds: [], mainsCanonicalIds: [], activeSyllabusNodeIds: [] };
  }

  const [prelimsRes, keysRes, mainsRes, nodesRes, articleNodesRes] = await Promise.all([
    sb
      .from('qbank_questions')
      .select('release_id, canonical_id, year, paper, question_number, stem, options, topic, eligibility')
      .eq('eligibility->>scored', 'true')
      .limit(2000),
    sb
      .from('qbank_keys')
      .select('release_id, canonical_id, authority, key, accepted_keys')
      .eq('authority', 'official-final')
      .limit(2000),
    sb
      .from('qbank_mains_questions')
      .select('release_id, canonical_id, year, paper, prompt, eligibility')
      .gte('year', 2023)
      .lte('year', 2025)
      .limit(1000),
    sb.from('syllabus_nodes').select('id, paper').limit(500),
    sb.from('current_affairs').select('node_id').not('node_id', 'is', null).limit(2000),
  ]);

  const officialKeyMap = new Map<string, QbankKeyRow>();
  for (const k of (keysRes.data || []) as QbankKeyRow[]) {
    if (k.authority === 'official-final') {
      officialKeyMap.set(`${k.release_id}|${k.canonical_id}`, k);
    }
  }

  const prelimsIdSet = new Set<string>();
  const nodesWithVerifiedPyqs = new Set<string>();

  for (const q of (prelimsRes.data || []) as QbankQuestionRow[]) {
    const k = officialKeyMap.get(`${q.release_id}|${q.canonical_id}`);
    if (isVerifiedScoredPrelims(q, k)) {
      prelimsIdSet.add(q.canonical_id);
      const mappedNode = resolveCanonicalNodeId(q.topic);
      if (mappedNode) nodesWithVerifiedPyqs.add(mappedNode);
    }
  }

  const mainsIdSet = new Set<string>();
  const mainsPapersPresent = new Set<string>();
  for (const m of (mainsRes.data || []) as QbankMainsRow[]) {
    if (isVerifiedMainsQuestion(m)) {
      mainsIdSet.add(m.canonical_id);
      if (m.paper) mainsPapersPresent.add(m.paper);
    }
  }

  const nodesWithArticles = new Set<string>();
  for (const row of (articleNodesRes.data || []) as Array<{ node_id?: string | null }>) {
    const resolved = resolveCanonicalNodeId(row.node_id);
    if (resolved) nodesWithArticles.add(resolved);
  }

  const activeSyllabusNodeIds: string[] = [];
  const seenNodes = new Set<string>();
  for (const n of (nodesRes.data || []) as Array<{ id: string; paper: string }>) {
    if (!n.id || seenNodes.has(n.id) || !CANONICAL_NODE_IDS.has(n.id)) continue;
    const mainsPaper = mapNodeToMainsPaper(n.id);
    const hasLinkedArticle = nodesWithArticles.has(n.id);
    const hasLinkedPrelims = nodesWithVerifiedPyqs.has(n.id);
    const hasLinkedMains = Boolean(mainsPaper && mainsPapersPresent.has(mainsPaper));
    if (hasLinkedArticle || hasLinkedPrelims || hasLinkedMains) {
      seenNodes.add(n.id);
      activeSyllabusNodeIds.push(n.id);
    }
  }

  return {
    prelimsCanonicalIds: Array.from(prelimsIdSet).sort(),
    mainsCanonicalIds: Array.from(mainsIdSet).sort(),
    activeSyllabusNodeIds: activeSyllabusNodeIds.sort(),
  };
}
