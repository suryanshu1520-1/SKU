/**
 * Canonical QBank read adapter (`server-lib/qbank/adapter.ts`).
 *
 * Single runtime read path for canonical UPSC PYQ data across:
 *   - public.qbank_questions
 *   - public.qbank_keys
 *   - public.qbank_discrepancies
 *   - public.qbank_explanations
 *
 * Enforces `server-lib/qbank/README.md` design rules:
 *   1. Unknown stays unknown: missing/unverified keys resolve to `key_unavailable`
 *      with `correct_option: null` (never a fallback letter like 'C'). Missing
 *      years stay `null` (never 2020 or a fallback year).
 *   2. Scored eligibility is strictly gated to `eligibility.scored === true`,
 *      `qbank_keys.authority === 'official-final'`, valid key in a..d, zero
 *      unresolved blocking discrepancies, and 4 complete non-placeholder options.
 *   3. `qbank_explanations` rows with `display_policy !== 'public'` (including
 *      `'internal_only'`) are never returned to public responses.
 */
import { createClient } from '@supabase/supabase-js';
import type {
  BookletSeries,
  Discrepancy,
  Eligibility,
  KeyAuthority,
  OptionKey,
  OptionText,
  PaperKind,
  QuestionRecord,
  ReasonCode,
  Stage,
} from './types.js';
import { OPTION_KEYS } from './types.js';
import {
  deriveEligibility,
  isEmptyOption,
  isPlaceholderOption,
} from './validators.js';

export type CanonicalKeyStatus = 'verified' | 'key_unavailable' | 'withdrawn';
export type UpperOptionKey = 'A' | 'B' | 'C' | 'D';

export interface QBankQuestionRow {
  release_id: string;
  canonical_id: string;
  year: number | null;
  stage: Stage | string | null;
  paper: PaperKind | string | null;
  booklet_series?: BookletSeries | string | null;
  question_number: number | null;
  stem: string;
  statements?: string[] | null;
  passage?: string | null;
  options: OptionText[] | string[] | Record<string, string>;
  figures?: string[] | null;
  instruction_refs?: string[] | null;
  format?: string | null;
  topic?: string | null;
  difficulty?: string | null;
  status?: 'complete' | 'incomplete' | string | null;
  eligibility?: Partial<Eligibility> | null;
  content_sha256?: string | null;
}

export interface QBankKeyRow {
  release_id: string;
  canonical_id: string;
  authority: KeyAuthority | string;
  key: OptionKey | string | null;
  accepted_keys?: (OptionKey | string)[] | null;
  source_ref?: Record<string, unknown> | null;
  paper_series_join?: string | null;
}

export interface QBankDiscrepancyRow {
  id?: number;
  release_id: string;
  canonical_id: string;
  code: ReasonCode | string;
  detail: string;
  resolved: boolean;
  evidence?: unknown;
}

export interface QBankExplanationRow {
  release_id: string;
  canonical_id: string;
  provenance?: string | null;
  review_state?: string | null;
  text?: string | null;
  source_refs?: unknown;
  display_policy: 'internal_only' | 'public' | string;
}

export interface CanonicalPYQRecord {
  release_id: string;
  canonical_id: string;
  year: number | null;
  stage: string;
  paper: string;
  booklet_series: BookletSeries | null;
  question_number: number | null;
  stem: string;
  statements: string[] | null;
  passage: string | null;
  options: OptionText[];
  figures: string[] | null;
  instruction_refs: string[] | null;
  format: string | null;
  topic: string | null;
  difficulty: string | null;
  status: 'complete' | 'incomplete';
  eligibility: Eligibility;
  eligibility_tier: 'scored' | 'reference_only';
  key_authority: KeyAuthority;
  key_status: CanonicalKeyStatus;
  /** Uppercase 'A'|'B'|'C'|'D' ONLY when official-final & scored; otherwise null. */
  correct_option: UpperOptionKey | null;
  /** Multiple officially accepted uppercase keys when applicable; otherwise null. */
  accepted_keys: UpperOptionKey[] | null;
  /** Present ONLY when qbank_explanations.display_policy === 'public'. */
  public_explanation: string | null;
  discrepancies: Discrepancy[];
}

export interface QBankQueryOptions {
  client?: any;
  releaseId?: string;
  scoredOnly?: boolean;
  paper?: string;
  year?: number;
  limit?: number;
  bypassCache?: boolean;
}

const VALID_LOWER_KEYS = new Set<string>(OPTION_KEYS);
const SCORED_BLOCKERS = new Set<string>([
  'missing_source',
  'missing_page',
  'missing_question',
  'missing_option',
  'missing_passage',
  'figure_unreadable',
  'series_unresolved',
  'key_unavailable',
  'key_conflict',
  'source_identity_conflict',
]);

const KNOWN_KEY_AUTHORITIES = new Set<string>([
  'official-final',
  'official-provisional',
  'secondary-claimed',
  'disputed',
  'withdrawn',
  'unavailable',
  'not-applicable',
]);

function cleanEnvValue(val: unknown): string {
  if (typeof val !== 'string') return '';
  let cleaned = val.trim();
  while (cleaned.startsWith('"') || cleaned.startsWith("'")) {
    cleaned = cleaned.substring(1);
  }
  while (cleaned.endsWith('"') || cleaned.endsWith("'")) {
    cleaned = cleaned.substring(0, cleaned.length - 1);
  }
  return cleaned.trim();
}

let _cachedClient: any = null;

export function getQBankSupabaseClient(): any {
  if (_cachedClient) return _cachedClient;
  const rawUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  // Service role key is required to read locked-down qbank_keys, qbank_discrepancies,
  // and qbank_explanations tables on the server.
  const rawKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY;
  if (!rawUrl || !rawKey) return null;
  _cachedClient = createClient(cleanEnvValue(rawUrl), cleanEnvValue(rawKey), {
    auth: { persistSession: false },
  });
  return _cachedClient;
}

export function normalizeCanonicalId(id: string): string {
  return String(id || '')
    .trim()
    .replace(/^pyq_/, '');
}

function normalizeLowerOptionKey(raw: unknown): OptionKey | null {
  if (typeof raw !== 'string') return null;
  const k = raw.trim().toLowerCase();
  return VALID_LOWER_KEYS.has(k) ? (k as OptionKey) : null;
}

function normalizeAuthority(raw: unknown): KeyAuthority {
  if (typeof raw === 'string' && KNOWN_KEY_AUTHORITIES.has(raw)) {
    return raw as KeyAuthority;
  }
  if (raw === 'consensus' || raw === 'adjudicated') {
    return 'secondary-claimed';
  }
  return 'unavailable';
}

export function normalizeQBankOptions(
  rawOptions: QBankQuestionRow['options']
): OptionText[] {
  const result: OptionText[] = [];
  if (Array.isArray(rawOptions)) {
    const keys: OptionKey[] = ['a', 'b', 'c', 'd'];
    for (let i = 0; i < rawOptions.length; i++) {
      const entry = rawOptions[i] as any;
      if (entry && typeof entry === 'object' && typeof entry.text === 'string') {
        const key = normalizeLowerOptionKey(entry.key) ?? keys[i];
        if (key) {
          result.push({ key, text: entry.text.trim() });
        }
      } else if (typeof entry === 'string') {
        const match = /^\(?([a-dA-D])\)?[.:\s-]+(.*)$/.exec(entry.trim());
        const key = (match ? normalizeLowerOptionKey(match[1]) : null) ?? keys[i];
        const text = (match ? match[2] : entry).trim();
        if (key) {
          result.push({ key, text });
        }
      }
    }
  } else if (rawOptions && typeof rawOptions === 'object') {
    for (const k of OPTION_KEYS) {
      const val = (rawOptions as Record<string, unknown>)[k] ??
        (rawOptions as Record<string, unknown>)[k.toUpperCase()];
      if (typeof val === 'string') {
        result.push({ key: k, text: val.trim() });
      }
    }
  }
  return result;
}

export function hasCompleteValidOptions(options: OptionText[]): boolean {
  if (options.length !== 4) return false;
  const seen = new Set<string>();
  for (const o of options) {
    if (!VALID_LOWER_KEYS.has(o.key) || seen.has(o.key)) return false;
    seen.add(o.key);
    if (isEmptyOption(o.text) || isPlaceholderOption(o.text)) return false;
  }
  return seen.size === 4;
}

/**
 * Pure assembly + eligibility verification for canonical QBank rows.
 * Cross-checks stored eligibility against `qbank_keys`, `qbank_discrepancies`,
 * and `deriveEligibility` so stale/incomplete rows can never slip into scored mode.
 */
export function assembleCanonicalRecords(
  questions: QBankQuestionRow[],
  keys: QBankKeyRow[],
  discrepancies: QBankDiscrepancyRow[],
  explanations: QBankExplanationRow[]
): CanonicalPYQRecord[] {
  const keyMap = new Map<string, QBankKeyRow>();
  for (const k of keys) {
    keyMap.set(`${k.release_id}|${k.canonical_id}`, k);
  }

  const discMap = new Map<string, Discrepancy[]>();
  for (const d of discrepancies) {
    const mapKey = `${d.release_id}|${d.canonical_id}`;
    const list = discMap.get(mapKey) ?? [];
    list.push({
      code: d.code as ReasonCode,
      detail: d.detail,
      resolved: Boolean(d.resolved),
    });
    discMap.set(mapKey, list);
  }

  const explMap = new Map<string, QBankExplanationRow>();
  for (const e of explanations) {
    explMap.set(`${e.release_id}|${e.canonical_id}`, e);
  }

  const assembled: CanonicalPYQRecord[] = [];

  for (const row of questions) {
    const compositeKey = `${row.release_id}|${row.canonical_id}`;
    const keyRow = keyMap.get(compositeKey);
    const rowDiscrepancies = discMap.get(compositeKey) ?? [];
    const explRow = explMap.get(compositeKey);

    const options = normalizeQBankOptions(row.options);
    const optionsValid = hasCompleteValidOptions(options);
    const authority = normalizeAuthority(keyRow?.authority);
    const lowerKey = normalizeLowerOptionKey(keyRow?.key);

    const storedElig = row.eligibility ?? {};
    const unresolvedBlockingFromRows = rowDiscrepancies
      .filter((d) => !d.resolved && SCORED_BLOCKERS.has(d.code))
      .map((d) => d.code as ReasonCode);
    const storedBlocking = Array.isArray(storedElig.blocking)
      ? storedElig.blocking.filter((c): c is ReasonCode => SCORED_BLOCKERS.has(String(c)))
      : [];
    const combinedBlocking = [...new Set([...unresolvedBlockingFromRows, ...storedBlocking])];

    // Cross-check via canonical deriveEligibility
    const syntheticRecord = {
      canonical_id: row.canonical_id,
      identity: {
        exam: 'UPSC_CSE' as const,
        stage: (row.stage === 'Mains' ? 'Mains' : 'Prelims') as Stage,
        year: typeof row.year === 'number' ? row.year : 0,
        paper: (row.paper || 'GS-1') as PaperKind,
        booklet_series: (row.booklet_series || undefined) as BookletSeries | undefined,
        language: 'en' as const,
        question_number: typeof row.question_number === 'number' ? row.question_number : 1,
      },
      text: {
        stem: row.stem || '',
        statements: row.statements ?? null,
        passage: row.passage ?? null,
        options,
        figures: row.figures ?? null,
        instruction_refs: row.instruction_refs ?? null,
      },
      key: {
        authority,
        key: authority === 'official-final' ? lowerKey : null,
      },
      explanation: {
        text: null,
        provenance: 'none' as const,
        review_state: 'unreviewed' as const,
      },
      classification: {
        topic: row.topic ?? null,
        format: row.format ?? null,
        difficulty: row.difficulty ?? null,
        review_state: 'unreviewed' as const,
      },
      // Authentic if stored eligibility says authentic (canonical qbank_questions rows are source-backed)
      evidence:
        storedElig.authentic === false
          ? []
          : [
              {
                source_document_id: row.release_id,
                source_url: 'canonical://qbank_questions',
                sha256: row.content_sha256 || '0'.repeat(64),
                retrieved_at: new Date(0).toISOString(),
                page: 1,
                language: 'en' as const,
                extraction_method: 'canonical-db',
                extraction_version: row.release_id,
              },
            ],
      status: row.status === 'complete' ? ('complete' as const) : ('incomplete' as const),
      discrepancies: combinedBlocking.map((code) => ({
        code,
        detail: code,
        resolved: false,
      })),
      eligibility: {
        authentic: storedElig.authentic !== false,
        text_complete: storedElig.text_complete !== false && optionsValid,
        key_verified: false,
        scored: false,
        reference_only: true,
        blocking: combinedBlocking,
      },
      version: 1,
      created_at: new Date(0).toISOString(),
      updated_at: new Date(0).toISOString(),
    } satisfies QuestionRecord;

    const derived = deriveEligibility(syntheticRecord);

    // Require BOTH stored eligibility.scored !== false AND derived.scored === true
    // AND complete non-placeholder options AND official-final key
    const scored =
      derived.scored &&
      storedElig.scored === true &&
      optionsValid &&
      authority === 'official-final' &&
      lowerKey !== null;

    const eligibility: Eligibility = {
      authentic: derived.authentic,
      text_complete: derived.text_complete && optionsValid,
      key_verified: derived.key_verified && authority === 'official-final' && lowerKey !== null,
      scored,
      reference_only: derived.authentic && !scored,
      blocking: derived.blocking,
    };

    let key_status: CanonicalKeyStatus;
    let correct_option: UpperOptionKey | null = null;
    let accepted_keys: UpperOptionKey[] | null = null;

    if (authority === 'withdrawn') {
      key_status = 'withdrawn';
      correct_option = null;
      accepted_keys = null;
    } else if (scored && authority === 'official-final' && lowerKey) {
      key_status = 'verified';
      correct_option = lowerKey.toUpperCase() as UpperOptionKey;
      if (Array.isArray(keyRow?.accepted_keys) && keyRow.accepted_keys.length >= 2) {
        const normalizedAccepted = keyRow.accepted_keys
          .map((k) => normalizeLowerOptionKey(k))
          .filter((k): k is OptionKey => k !== null)
          .map((k) => k.toUpperCase() as UpperOptionKey);
        if (normalizedAccepted.length >= 2) {
          accepted_keys = [...new Set(normalizedAccepted)];
        }
      }
    } else {
      key_status = 'key_unavailable';
      correct_option = null;
      accepted_keys = null;
    }

    // Display policy guardrail: internal_only explanations are strictly hidden
    const public_explanation =
      explRow &&
      explRow.display_policy === 'public' &&
      typeof explRow.text === 'string' &&
      explRow.text.trim().length > 0
        ? explRow.text.trim()
        : null;

    const year =
      typeof row.year === 'number' && Number.isInteger(row.year) && row.year >= 1900 && row.year <= 2100
        ? row.year
        : null;

    assembled.push({
      release_id: row.release_id,
      canonical_id: row.canonical_id,
      year,
      stage: row.stage || 'Prelims',
      paper: row.paper || 'GS-1',
      booklet_series: (row.booklet_series as BookletSeries) || null,
      question_number: typeof row.question_number === 'number' ? row.question_number : null,
      stem: (row.stem || '').trim(),
      statements: Array.isArray(row.statements) ? row.statements : null,
      passage: typeof row.passage === 'string' ? row.passage : null,
      options,
      figures: Array.isArray(row.figures) ? row.figures : null,
      instruction_refs: Array.isArray(row.instruction_refs) ? row.instruction_refs : null,
      format: row.format ?? null,
      topic: row.topic ?? null,
      difficulty: row.difficulty ?? null,
      status: row.status === 'complete' ? 'complete' : 'incomplete',
      eligibility,
      eligibility_tier: scored ? 'scored' : 'reference_only',
      key_authority: authority,
      key_status,
      correct_option,
      accepted_keys,
      public_explanation,
      discrepancies: rowDiscrepancies,
    });
  }

  return assembled;
}

// ---------------------------------------------------------------------------
// Short-lived in-memory cache for full release reads on warm serverless nodes
// ---------------------------------------------------------------------------
const CACHE_TTL_MS = 5 * 60 * 1000;
let _releaseCache: { releaseId: string; records: CanonicalPYQRecord[]; expiresAt: number } | null = null;

export function clearQBankCache(): void {
  _releaseCache = null;
}

export async function resolveActiveReleaseId(client: any, explicitReleaseId?: string): Promise<string> {
  if (explicitReleaseId) return explicitReleaseId;
  if (process.env.QBANK_RELEASE_ID) return cleanEnvValue(process.env.QBANK_RELEASE_ID);

  try {
    const { data, error } = await client
      .from('qbank_releases')
      .select('release_id')
      .order('created_at', { ascending: false })
      .limit(1);

    if (!error && Array.isArray(data) && data.length > 0 && data[0]?.release_id) {
      return String(data[0].release_id);
    }
  } catch (err) {
    console.warn('[qbank-adapter] Failed to resolve latest release_id:', err);
  }
  return 'final-2026-10';
}

async function fetchAllPaginated<T>(
  buildQuery: (from: number, to: number) => Promise<{ data: T[] | null; error: any }>,
  pageSize = 1000
): Promise<T[]> {
  const all: T[] = [];
  let from = 0;
  while (true) {
    const to = from + pageSize - 1;
    const { data, error } = await buildQuery(from, to);
    if (error) {
      throw new Error(error.message || 'QBank paginated query error');
    }
    const rows = data || [];
    all.push(...rows);
    if (rows.length < pageSize) break;
    from += pageSize;
  }
  return all;
}

async function fetchByIdsChunked<T>(
  ids: string[],
  fetchChunk: (chunk: string[]) => Promise<{ data: T[] | null; error: any }>,
  chunkSize = 200
): Promise<T[]> {
  const all: T[] = [];
  for (let i = 0; i < ids.length; i += chunkSize) {
    const chunk = ids.slice(i, i + chunkSize);
    const { data, error } = await fetchChunk(chunk);
    if (error) {
      console.warn('[qbank-adapter] Chunk query warning:', error.message || error);
      continue;
    }
    if (Array.isArray(data)) {
      all.push(...data);
    }
  }
  return all;
}

/**
 * Fetches canonical QBank records from Supabase (`qbank_questions`, `qbank_keys`,
 * `qbank_discrepancies`, `qbank_explanations`).
 */
export async function fetchCanonicalQBankRecords(
  options: QBankQueryOptions = {}
): Promise<CanonicalPYQRecord[]> {
  const client = options.client ?? getQBankSupabaseClient();
  if (!client) {
    return [];
  }

  const releaseId = await resolveActiveReleaseId(client, options.releaseId);
  const now = Date.now();
  const canUseCache =
    !options.client &&
    !options.bypassCache &&
    _releaseCache !== null &&
    _releaseCache.releaseId === releaseId &&
    _releaseCache.expiresAt > now;

  let records: CanonicalPYQRecord[];

  if (canUseCache) {
    records = _releaseCache!.records;
  } else {
    const questions = await fetchAllPaginated<QBankQuestionRow>((from, to) =>
      client
        .from('qbank_questions')
        .select(
          'release_id, canonical_id, year, stage, paper, booklet_series, question_number, stem, statements, passage, options, figures, instruction_refs, format, topic, difficulty, status, eligibility, content_sha256'
        )
        .eq('release_id', releaseId)
        .range(from, to)
    );

    if (questions.length === 0) {
      return [];
    }

    const [keys, discrepancies, explanations] = await Promise.all([
      fetchAllPaginated<QBankKeyRow>((from, to) =>
        client
          .from('qbank_keys')
          .select('release_id, canonical_id, authority, key, accepted_keys, source_ref, paper_series_join')
          .eq('release_id', releaseId)
          .range(from, to)
      ).catch((err) => {
        console.warn('[qbank-adapter] qbank_keys unavailable (defaulting to key_unavailable):', err?.message || err);
        return [] as QBankKeyRow[];
      }),
      fetchAllPaginated<QBankDiscrepancyRow>((from, to) =>
        client
          .from('qbank_discrepancies')
          .select('id, release_id, canonical_id, code, detail, resolved, evidence')
          .eq('release_id', releaseId)
          .range(from, to)
      ).catch((err) => {
        console.warn('[qbank-adapter] qbank_discrepancies unavailable:', err?.message || err);
        return [] as QBankDiscrepancyRow[];
      }),
      fetchAllPaginated<QBankExplanationRow>((from, to) =>
        client
          .from('qbank_explanations')
          .select('release_id, canonical_id, provenance, review_state, text, source_refs, display_policy')
          .eq('release_id', releaseId)
          .eq('display_policy', 'public')
          .range(from, to)
      ).catch((err) => {
        console.warn('[qbank-adapter] qbank_explanations unavailable:', err?.message || err);
        return [] as QBankExplanationRow[];
      }),
    ]);

    records = assembleCanonicalRecords(questions, keys, discrepancies, explanations);

    if (!options.client) {
      _releaseCache = {
        releaseId,
        records,
        expiresAt: now + CACHE_TTL_MS,
      };
    }
  }

  let filtered = records;
  if (options.scoredOnly) {
    filtered = filtered.filter(
      (r) =>
        r.eligibility.scored === true &&
        r.key_authority === 'official-final' &&
        r.key_status === 'verified' &&
        r.correct_option !== null
    );
  }
  if (options.paper) {
    const p = options.paper.trim().toUpperCase();
    filtered = filtered.filter((r) => r.paper.toUpperCase() === p);
  }
  if (typeof options.year === 'number') {
    filtered = filtered.filter((r) => r.year === options.year);
  }
  if (typeof options.limit === 'number' && options.limit > 0) {
    filtered = filtered.slice(0, options.limit);
  }
  return filtered;
}

/**
 * Batch lookup of canonical QBank records by canonical_id (accepts optional `pyq_` prefix).
 */
export async function fetchCanonicalQBankByIds(
  ids: string[],
  options: { client?: any; releaseId?: string } = {}
): Promise<Map<string, CanonicalPYQRecord>> {
  const result = new Map<string, CanonicalPYQRecord>();
  const normalizedIds = [...new Set(ids.map(normalizeCanonicalId).filter(Boolean))];
  if (normalizedIds.length === 0) return result;

  const client = options.client ?? getQBankSupabaseClient();
  if (!client) return result;

  const releaseId = await resolveActiveReleaseId(client, options.releaseId);

  const questions = await fetchByIdsChunked<QBankQuestionRow>(normalizedIds, (chunk) =>
    client
      .from('qbank_questions')
      .select(
        'release_id, canonical_id, year, stage, paper, booklet_series, question_number, stem, statements, passage, options, figures, instruction_refs, format, topic, difficulty, status, eligibility, content_sha256'
      )
      .eq('release_id', releaseId)
      .in('canonical_id', chunk)
  );

  if (questions.length === 0) return result;

  const foundIds = questions.map((q) => q.canonical_id);
  const [keys, discrepancies, explanations] = await Promise.all([
    fetchByIdsChunked<QBankKeyRow>(foundIds, (chunk) =>
      client
        .from('qbank_keys')
        .select('release_id, canonical_id, authority, key, accepted_keys, source_ref, paper_series_join')
        .eq('release_id', releaseId)
        .in('canonical_id', chunk)
    ),
    fetchByIdsChunked<QBankDiscrepancyRow>(foundIds, (chunk) =>
      client
        .from('qbank_discrepancies')
        .select('id, release_id, canonical_id, code, detail, resolved, evidence')
        .eq('release_id', releaseId)
        .in('canonical_id', chunk)
    ),
    fetchByIdsChunked<QBankExplanationRow>(foundIds, (chunk) =>
      client
        .from('qbank_explanations')
        .select('release_id, canonical_id, provenance, review_state, text, source_refs, display_policy')
        .eq('release_id', releaseId)
        .eq('display_policy', 'public')
        .in('canonical_id', chunk)
    ),
  ]);

  const assembled = assembleCanonicalRecords(questions, keys, discrepancies, explanations);
  for (const rec of assembled) {
    result.set(rec.canonical_id, rec);
  }
  return result;
}

/**
 * Single-item lookup by canonical_id (accepts optional `pyq_` prefix).
 */
export async function fetchCanonicalQBankById(
  id: string,
  options: { client?: any; releaseId?: string } = {}
): Promise<CanonicalPYQRecord | null> {
  const cleanId = normalizeCanonicalId(id);
  if (!cleanId) return null;
  const map = await fetchCanonicalQBankByIds([cleanId], options);
  return map.get(cleanId) ?? null;
}
