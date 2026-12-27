/**
 * server-lib/analytics/pyq_explorer.ts
 *
 * Canonical QBank query engine backed by `public.qbank_questions`, `public.qbank_keys`,
 * `public.qbank_discrepancies`, and `public.qbank_explanations` via `server-lib/qbank/adapter.ts`.
 *
 * Sitting helpers (`loadSittingItems`, `getPrelimsYearPapers`, `selectPYQSessionItems`)
 * draw from the cleaned in-memory exam pool (`server-lib/exam/pool.ts`).
 *
 * Zero runtime reads from legacy PYQ tables or local JSON dumps.
 * Enforces Rule 1: unknown keys stay `key_unavailable` (`correctKey: null`) and
 * `reference_only` / `withdrawn` records are excluded from scored accuracy calculations.
 */

import { getPool, getPoolItem } from '../exam/pool.js';
import type { PoolItem } from '../exam/types.js';
import {
  fetchCanonicalQBankById,
  fetchCanonicalQBankRecords,
  type CanonicalKeyStatus,
  type CanonicalPYQRecord,
  type QBankQueryOptions,
} from '../qbank/adapter.js';
import type { KeyAuthority } from '../qbank/types.js';
import { isEmptyOption, isPlaceholderOption } from '../qbank/validators.js';

export interface PYQItem {
  id: string;
  year: number | null;
  paper: string;
  stage: string;
  subject: string;
  era: string;
  stem: string;
  options: string[];
  /** Uppercase 'A'|'B'|'C'|'D' ONLY when official-final & scored; otherwise null. */
  correctKey: string | null;
  key_status?: CanonicalKeyStatus;
  key_authority?: KeyAuthority;
  eligibility_tier?: 'scored' | 'reference_only';
  cognitiveType: string;
  wordCount: number;
  trapAnalysis: string;
  qualifiers: {
    extreme: string[];
    contingent: string[];
  };
}

export interface PYQQueryParams {
  /** For tests: only questions from the cleaned set. Reading pages show the whole bank. */
  forTests?: boolean;
  q?: string;
  subject?: string;
  era?: string;
  year?: number | string;
  cognitiveType?: string;
  stage?: string;
  quality?: 'verified' | 'all';
  scoredOnly?: boolean;
  page?: number;
  limit?: number;
}

export interface PYQSliceStats {
  pctA: string;
  pctB: string;
  pctC: string;
  pctD: string;
  avgWords: number;
  scoredCount: number;
  referenceOnlyCount: number;
  withdrawnCount: number;
}

export interface CorpusCensus {
  totalItems: number;
  scoredItems: number;
  referenceOnlyItems: number;
  withdrawnItems: number;
  yearsCovered: string;
  prelimsQuestions: number;
  mainsQuestions: number;
  distribution: Array<{
    key: string;
    count: number;
    pct: number;
    deviation: string;
    evScore: string;
  }>;
  uniformityChiSquare: number;
  uniformityPValue: number;
  entropyBits: number;
  markovTransitions: Record<string, Record<string, string>>;
}

export interface PYQQueryResult {
  success: boolean;
  total: number;
  page: number;
  totalPages: number;
  sliceStats: PYQSliceStats;
  data: PYQItem[];
}

export interface PrelimsYearPaper {
  year: number;
  verifiedCount: number;
  gs1Count: number;
  paperCount: number;
  subjects: Record<string, number>;
}

export interface PYQSessionParams {
  mode?: 'drill' | 'paper';
  subject?: string;
  era?: string;
  year?: number | string;
  cognitiveType?: string;
  q?: string;
  count?: number;
}

export interface PYQSessionSelection {
  items: PYQItem[];
  totalMatching: number;
}

const EXTREME_RE = /\b(only|all|never|none|always|solely|drastically|exclusively|entirely)\b/gi;
const CONTINGENT_RE = /\b(can be|may|some|generally|often|largely|usually|sometimes)\b/gi;
const PLACEHOLDER_OPTION_RE = /^(\(?[a-d]\)?[\s.:-]*)?option\s*[a-d]?$/i;

let cachedYearPapers: PrelimsYearPaper[] | null = null;
let cachedSittingItems: PYQItem[] | null = null;

function extractQualifiers(text: string): { extreme: string[]; contingent: string[] } {
  const extreme = [...new Set((text.match(EXTREME_RE) || []).map((m) => m.toLowerCase()))];
  const contingent = [...new Set((text.match(CONTINGENT_RE) || []).map((m) => m.toLowerCase()))];
  return { extreme, contingent };
}

function deriveEra(year: number | null): string {
  if (year == null) return 'Unknown';
  if (year >= 2020) return '2020-2025';
  if (year >= 2015) return '2015-2019';
  if (year >= 2011) return '2011-2014';
  return '2000-2010';
}

function formatCognitiveType(format: string | null): string {
  if (!format) return 'Direct';
  const f = format.toLowerCase();
  if (f.includes('pair') || f.includes('howmany')) return 'Pair-Matching';
  if (f.includes('statement') || f.includes('assertion')) return 'Multi-Statement';
  if (f.includes('assumption') || f.includes('passage') || f.includes('comprehension')) return 'Assumption';
  return 'Direct';
}

export function isVerifiedPYQ(item: PYQItem): boolean {
  if (!item || !item.stem || !item.stem.trim()) return false;
  if (!Array.isArray(item.options) || item.options.length < 4) return false;
  if (
    item.options
      .slice(0, 4)
      .some((opt) => !opt || isEmptyOption(String(opt)) || isPlaceholderOption(String(opt)) || PLACEHOLDER_OPTION_RE.test(String(opt).trim()))
  ) {
    return false;
  }
  const key = (item.correctKey || '').trim().toUpperCase();
  if (!['A', 'B', 'C', 'D'].includes(key)) return false;
  return true;
}

function matchesSubjectFilter(itemSubject: string, subjectFilter: string, itemPaper = ''): boolean {
  if (!subjectFilter || subjectFilter === 'all') return true;
  const itemSub = (itemSubject || '').toLowerCase();
  if (subjectFilter === 'polity') {
    return itemSub.includes('polity') || itemSub.includes('governance') || itemSub.includes('constitution') || itemSub.includes('law');
  }
  if (subjectFilter === 'economy') {
    return itemSub.includes('economy') || itemSub.includes('economics') || itemSub.includes('finance') || itemSub.includes('fiscal') || itemSub.includes('monetary');
  }
  if (subjectFilter === 'environment') {
    return itemSub.includes('environment') || itemSub.includes('ecology') || itemSub.includes('wildlife') || itemSub.includes('biodiversity');
  }
  if (subjectFilter === 'geography') {
    return itemSub.includes('geography') || itemSub.includes('agriculture') || itemSub.includes('climate');
  }
  if (subjectFilter === 'history') {
    return itemSub.includes('history') || itemSub.includes('culture') || itemSub.includes('ancient') || itemSub.includes('medieval') || itemSub.includes('art');
  }
  if (subjectFilter === 'science') {
    return itemSub.includes('science') || itemSub.includes('tech') || itemSub.includes('space') || itemSub.includes('biotech');
  }
  if (subjectFilter === 'csat') {
    return itemSub.includes('csat') || itemSub.includes('reasoning') || itemSub.includes('reading') || itemSub.includes('quant') || itemSub.includes('comprehension') || itemPaper.toUpperCase() === 'GS-2';
  }
  return itemSub.includes(subjectFilter);
}

function matchesEraOrYear(item: PYQItem, eraFilter: string): boolean {
  if (!eraFilter || eraFilter === 'All' || eraFilter === 'all') return true;
  if (item.year == null) return false;
  if (eraFilter === '2011-2025' || eraFilter === 'recent15' || eraFilter === 'Last 15 Years') {
    return item.year >= 2011 && item.year <= 2025;
  }
  if (eraFilter === '2020-2025' || eraFilter === 'recent5' || eraFilter === 'Latest 5 Years') {
    return item.year >= 2020 && item.year <= 2025;
  }
  if (eraFilter === '2015-2019') {
    return item.year >= 2015 && item.year <= 2019;
  }
  if (eraFilter === '2011-2014') {
    return item.year >= 2011 && item.year <= 2014;
  }
  if (eraFilter === '2000-2010') {
    return item.year <= 2010;
  }
  const rangeMatch = /^(\d{4})\s*[-–]\s*(\d{4})$/.exec(eraFilter);
  if (rangeMatch) {
    const from = parseInt(rangeMatch[1], 10);
    const to = parseInt(rangeMatch[2], 10);
    return item.year >= from && item.year <= to;
  }
  const parsedYear = parseInt(eraFilter, 10);
  if (!isNaN(parsedYear)) {
    return item.year === parsedYear;
  }
  return item.era === eraFilter;
}

function matchesCognitiveType(itemType: string, cognitiveFilter: string): boolean {
  if (!cognitiveFilter || cognitiveFilter === 'all') return true;
  const normalizedItem = (itemType || '').toLowerCase();
  if (cognitiveFilter === 'pair-matching' || cognitiveFilter === 'paired matching' || cognitiveFilter === 'pair') {
    return normalizedItem.includes('pair');
  }
  return normalizedItem.includes(cognitiveFilter);
}

export function poolItemToPYQItem(clean: PoolItem): PYQItem {
  const words = clean.stem ? clean.stem.split(/\s+/).filter(Boolean).length : 0;
  return {
    id: clean.id,
    year: clean.year,
    paper: 'GS-1',
    stage: 'Prelims',
    subject: clean.subject || 'General Studies',
    era: deriveEra(clean.year),
    stem: clean.stem,
    options: [...clean.options],
    correctKey: clean.key,
    key_status: 'verified',
    key_authority: 'official-final',
    eligibility_tier: 'scored',
    cognitiveType: formatCognitiveType(clean.format),
    wordCount: words,
    trapAnalysis: clean.explanation || '',
    qualifiers: extractQualifiers(clean.stem),
  };
}

/**
 * Past questions fit to sit. Drawn directly from the cleaned exam hall pool
 * (zero legacy JSON dump reads).
 */
export function loadSittingItems(): PYQItem[] {
  if (!cachedSittingItems) {
    cachedSittingItems = getPool()
      .map(poolItemToPYQItem)
      .filter(isVerifiedPYQ);
  }
  return cachedSittingItems;
}

export function getSittingPYQById(id: string): PYQItem | undefined {
  const cleanId = String(id || '').replace(/^pyq_/, '');
  const clean = getPoolItem(cleanId);
  if (!clean) return undefined;
  const item = poolItemToPYQItem(clean);
  return isVerifiedPYQ(item) ? item : undefined;
}

export function canonicalRecordToPYQItem(rec: CanonicalPYQRecord): PYQItem {
  const formattedOptions = rec.options.map((o) => `(${o.key}) ${o.text}`);
  const fullStem = [
    rec.passage ? `${rec.passage}\n\n` : '',
    rec.stem,
    rec.statements && rec.statements.length > 0 ? `\n${rec.statements.join('\n')}` : '',
  ]
    .join('')
    .trim();

  const words = fullStem ? fullStem.split(/\s+/).filter(Boolean).length : 0;

  return {
    id: rec.canonical_id,
    year: rec.year,
    paper: rec.paper,
    stage: rec.stage,
    subject: rec.topic || 'General Studies',
    era: deriveEra(rec.year),
    stem: fullStem,
    options: formattedOptions,
    correctKey: rec.correct_option,
    key_status: rec.key_status,
    key_authority: rec.key_authority,
    eligibility_tier: rec.eligibility_tier,
    cognitiveType: formatCognitiveType(rec.format),
    wordCount: words,
    trapAnalysis: rec.public_explanation || '',
    qualifiers: extractQualifiers(fullStem),
  };
}

export async function loadCorpus(options: QBankQueryOptions = {}): Promise<PYQItem[]> {
  const records = await fetchCanonicalQBankRecords(options);
  return records.map(canonicalRecordToPYQItem);
}

export async function getPYQById(
  id: string,
  options: { client?: any; releaseId?: string } = {}
): Promise<PYQItem | undefined> {
  const rec = await fetchCanonicalQBankById(id, options);
  if (rec) return canonicalRecordToPYQItem(rec);
  if (!options.client) {
    return getSittingPYQById(id);
  }
  return undefined;
}

export function filterPYQItems(corpus: PYQItem[], params: PYQQueryParams): PYQQueryResult {
  const searchQ = (params.q || '').trim().toLowerCase();
  const subjectFilter = (params.subject || 'All').trim().toLowerCase();
  const eraFilter =
    params.year !== undefined &&
    String(params.year).trim() !== '' &&
    String(params.year).trim().toLowerCase() !== 'all'
      ? String(params.year).trim()
      : (params.era || '2011-2025').trim();
  const cognitiveFilter = (params.cognitiveType || 'All').trim().toLowerCase();
  const stageFilter = (params.stage || 'All').trim().toLowerCase();
  const qualityFilter = params.quality || 'verified';
  const scoredOnly = Boolean(params.scoredOnly);
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 10));

  const filtered = corpus.filter((item) => {
    if (scoredOnly) {
      if (item.eligibility_tier !== 'scored' || item.key_status !== 'verified' || !item.correctKey) {
        return false;
      }
    }

    // Quality filter: exclude incomplete/placeholder dummy options by default.
    // Note: reference_only items with complete text are still returned with explicit
    // key_status ('key_unavailable' | 'withdrawn') for explorer transparency, while
    // excluded from scored accuracy calculations below.
    if (qualityFilter === 'verified') {
      if (!Array.isArray(item.options) || item.options.length < 4) return false;
      if (item.options.some((opt) => isEmptyOption(opt) || isPlaceholderOption(opt))) return false;
    }

    if (!matchesSubjectFilter(item.subject, subjectFilter, item.paper)) {
      return false;
    }

    if (!matchesEraOrYear(item, eraFilter)) {
      return false;
    }

    if (stageFilter !== 'all') {
      if ((item.stage || '').toLowerCase() !== stageFilter) {
        return false;
      }
    }

    if (!matchesCognitiveType(item.cognitiveType, cognitiveFilter)) {
      return false;
    }

    if (searchQ) {
      const inStem = item.stem.toLowerCase().includes(searchQ);
      const inTrap = (item.trapAnalysis || '').toLowerCase().includes(searchQ);
      const inSubject = (item.subject || '').toLowerCase().includes(searchQ);
      const inCog = (item.cognitiveType || '').toLowerCase().includes(searchQ);
      const inOpts = item.options.some((opt) => opt.toLowerCase().includes(searchQ));
      if (!inStem && !inTrap && !inSubject && !inCog && !inOpts) {
        return false;
      }
    }

    return true;
  });

  const total = filtered.length;
  const totalPages = Math.ceil(total / limit) || 1;

  // Calculate live slice stats strictly from scored (official-final) items;
  // reference_only / key_unavailable / withdrawn items are excluded from key percentages.
  const keyCounts = { A: 0, B: 0, C: 0, D: 0 };
  let scoredCount = 0;
  let referenceOnlyCount = 0;
  let withdrawnCount = 0;
  let totalWords = 0;

  for (const item of filtered) {
    totalWords += item.wordCount;
    if (item.key_status === 'withdrawn') {
      withdrawnCount++;
      referenceOnlyCount++;
      continue;
    }
    if (item.eligibility_tier === 'scored' && item.key_status === 'verified' && item.correctKey) {
      const k = item.correctKey.toUpperCase() as 'A' | 'B' | 'C' | 'D';
      if (keyCounts[k] !== undefined) {
        keyCounts[k]++;
        scoredCount++;
      }
    } else {
      referenceOnlyCount++;
    }
  }

  const safeScored = scoredCount || 1;
  const safeTotal = total || 1;
  const sliceStats: PYQSliceStats = {
    pctA: scoredCount > 0 ? ((keyCounts.A / safeScored) * 100).toFixed(1) : '0.0',
    pctB: scoredCount > 0 ? ((keyCounts.B / safeScored) * 100).toFixed(1) : '0.0',
    pctC: scoredCount > 0 ? ((keyCounts.C / safeScored) * 100).toFixed(1) : '0.0',
    pctD: scoredCount > 0 ? ((keyCounts.D / safeScored) * 100).toFixed(1) : '0.0',
    avgWords: Math.round(totalWords / safeTotal),
    scoredCount,
    referenceOnlyCount,
    withdrawnCount,
  };

  const startIndex = (page - 1) * limit;
  const paginatedData = filtered.slice(startIndex, startIndex + limit);

  return {
    success: true,
    total,
    page,
    totalPages,
    sliceStats,
    data: paginatedData,
  };
}

export async function queryMasterPYQs(
  params: PYQQueryParams,
  options: QBankQueryOptions = {}
): Promise<PYQQueryResult> {
  if (params.forTests && !options.client) {
    return filterPYQItems(loadSittingItems(), params);
  }
  const corpus = await loadCorpus(options);
  return filterPYQItems(corpus, params);
}

export function getPrelimsYearPapers(minYear = 2011, maxYear = 2023): PrelimsYearPaper[] {
  if (!cachedYearPapers) {
    const corpus = loadSittingItems();
    const byYear = new Map<number, { verifiedCount: number; gs1Count: number; subjects: Record<string, number> }>();

    for (const item of corpus) {
      const yr = Number(item.year);
      if (!Number.isFinite(yr)) continue;

      let bucket = byYear.get(yr);
      if (!bucket) {
        bucket = { verifiedCount: 0, gs1Count: 0, subjects: {} };
        byYear.set(yr, bucket);
      }
      bucket.verifiedCount += 1;
      if ((item.paper || '').toUpperCase() === 'GS-1') {
        bucket.gs1Count += 1;
      }
      const subj = item.subject || 'General Studies';
      bucket.subjects[subj] = (bucket.subjects[subj] || 0) + 1;
    }

    cachedYearPapers = Array.from(byYear.entries())
      .map(([year, stats]) => ({
        year,
        verifiedCount: stats.verifiedCount,
        gs1Count: stats.gs1Count,
        paperCount: Math.min(100, stats.gs1Count > 0 ? stats.gs1Count : stats.verifiedCount),
        subjects: stats.subjects,
      }))
      .sort((a, b) => b.year - a.year);
  }

  return cachedYearPapers.filter((entry) => entry.year >= minYear && entry.year <= maxYear);
}

function shuffleItems<T>(list: T[]): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function selectPYQSessionItems(params: PYQSessionParams): PYQSessionSelection {
  const corpus = loadSittingItems();
  const mode = params.mode === 'paper' ? 'paper' : 'drill';
  const subjectFilter = (params.subject || 'All').trim().toLowerCase();
  const eraFilter =
    params.year !== undefined &&
    String(params.year).trim() !== '' &&
    String(params.year).trim().toLowerCase() !== 'all'
      ? String(params.year).trim()
      : (params.era || '2011-2025').trim();
  const cognitiveFilter = (params.cognitiveType || 'All').trim().toLowerCase();
  const searchQ = (params.q || '').trim().toLowerCase();
  const requestedCount = Math.min(100, Math.max(1, Number(params.count) || (mode === 'paper' ? 100 : 10)));

  let matching = corpus.filter((item) => {
    if (!matchesSubjectFilter(item.subject, subjectFilter, item.paper)) return false;
    if (!matchesEraOrYear(item, eraFilter)) return false;
    if (!matchesCognitiveType(item.cognitiveType, cognitiveFilter)) return false;
    if (searchQ) {
      const inStem = item.stem.toLowerCase().includes(searchQ);
      const inTrap = (item.trapAnalysis || '').toLowerCase().includes(searchQ);
      const inSubject = (item.subject || '').toLowerCase().includes(searchQ);
      const inCog = (item.cognitiveType || '').toLowerCase().includes(searchQ);
      const inOpts = item.options.some((opt) => opt.toLowerCase().includes(searchQ));
      if (!inStem && !inTrap && !inSubject && !inCog && !inOpts) return false;
    }
    return true;
  });

  // Deduplicate identical stems within the same year to avoid repeats in a single sitting.
  const seenStems = new Set<string>();
  matching = matching.filter((item) => {
    const key = `${item.year}:${item.stem.trim().toLowerCase().slice(0, 100)}`;
    if (seenStems.has(key)) return false;
    seenStems.add(key);
    return true;
  });

  if (mode === 'paper' && subjectFilter === 'all') {
    const gs1Only = matching.filter((item) => (item.paper || '').toUpperCase() === 'GS-1');
    if (gs1Only.length > 0) {
      matching = gs1Only;
    }
  }

  const totalMatching = matching.length;
  const selected =
    mode === 'paper' ? matching.slice(0, requestedCount) : shuffleItems(matching).slice(0, requestedCount);

  return {
    items: selected,
    totalMatching,
  };
}

/**
 * Exact Chi-Square upper-tail p-value for df = 3 using the regularized gamma / erf.
 * For df = 3, P(X >= x) = 2 * (1 - normalCdf(sqrt(x))) + sqrt(2/pi) * sqrt(x) * exp(-x/2).
 */
function chiSquareSurvivalDf3(x: number): number {
  if (x <= 0) return 1.0;
  const z = Math.sqrt(x);
  const p = 0.3275911;
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const t = 1.0 / (1.0 + p * (z / Math.SQRT2));
  const poly = ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t;
  const erfc = poly * Math.exp(-(z * z) / 2);
  const oneMinusCdf = 0.5 * erfc;

  const pdfTerm = Math.sqrt(2 / Math.PI) * z * Math.exp(-x / 2);
  const pVal = 2 * oneMinusCdf + pdfTerm;
  return Math.max(0, Math.min(1, Number(pVal.toFixed(6))));
}

export function computeCorpusCensus(corpus: PYQItem[]): CorpusCensus {
  const counts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
  let scoredItems = 0;
  let referenceOnlyItems = 0;
  let withdrawnItems = 0;
  let prelimsCount = 0;
  let mainsCount = 0;
  let minYear: number | null = null;
  let maxYear: number | null = null;

  for (const q of corpus) {
    if (q.stage && q.stage.toLowerCase().includes('main')) mainsCount++;
    else prelimsCount++;

    if (q.year != null) {
      if (minYear === null || q.year < minYear) minYear = q.year;
      if (maxYear === null || q.year > maxYear) maxYear = q.year;
    }

    if (q.key_status === 'withdrawn') {
      withdrawnItems++;
      referenceOnlyItems++;
      continue;
    }

    if (q.eligibility_tier === 'scored' && q.key_status === 'verified' && q.correctKey) {
      const k = q.correctKey.trim().toUpperCase();
      if (counts[k] !== undefined) {
        counts[k]++;
        scoredItems++;
      }
    } else {
      referenceOnlyItems++;
    }
  }

  const safeTotal = scoredItems || 1;
  const E = safeTotal / 4;
  let chiSquare = 0;
  let entropy = 0;

  const distribution = [];
  for (const k of ['A', 'B', 'C', 'D']) {
    const O = counts[k];
    if (scoredItems > 0) {
      chiSquare += Math.pow(O - E, 2) / E;
    }
    const p = scoredItems > 0 ? O / safeTotal : 0;
    if (p > 0) entropy -= p * Math.log2(p);
    const pct = scoredItems > 0 ? Number(((O / safeTotal) * 100).toFixed(2)) : 0;
    const dev = pct - 25;
    const devStr = (dev >= 0 ? '+' : '') + dev.toFixed(2) + '%';
    const ev = (p * 2.0 - (1 - p) * 0.66) * 100;
    const evStr = (ev >= 0 ? '+' : '') + ev.toFixed(2);
    distribution.push({ key: k, count: O, pct, deviation: devStr, evScore: evStr });
  }

  // Markov first-order sequential transitions strictly across scored items in the SAME paper & year
  const transCounts: Record<string, Record<string, number> & { total: number }> = {
    a: { a: 0, b: 0, c: 0, d: 0, total: 0 },
    b: { a: 0, b: 0, c: 0, d: 0, total: 0 },
    c: { a: 0, b: 0, c: 0, d: 0, total: 0 },
    d: { a: 0, b: 0, c: 0, d: 0, total: 0 },
  };

  for (let i = 0; i < corpus.length - 1; i++) {
    const a = corpus[i];
    const b = corpus[i + 1];
    if (
      a.year == null ||
      b.year == null ||
      a.year !== b.year ||
      a.paper !== b.paper ||
      a.eligibility_tier !== 'scored' ||
      b.eligibility_tier !== 'scored' ||
      !a.correctKey ||
      !b.correctKey
    ) {
      continue;
    }
    const curr = a.correctKey.trim().toLowerCase();
    const next = b.correctKey.trim().toLowerCase();
    if (transCounts[curr] && transCounts[curr][next] !== undefined) {
      transCounts[curr][next]++;
      transCounts[curr].total++;
    }
  }

  const markovTransitions: Record<string, Record<string, string>> = {};
  for (const from of ['a', 'b', 'c', 'd']) {
    markovTransitions[from] = {};
    const tot = transCounts[from].total || 1;
    for (const to of ['a', 'b', 'c', 'd']) {
      markovTransitions[from][to] =
        transCounts[from].total > 0 ? ((transCounts[from][to] / tot) * 100).toFixed(2) + '%' : '0.00%';
    }
  }

  const yearsCovered =
    minYear != null && maxYear != null
      ? `${minYear}–${maxYear} (${maxYear - minYear + 1} Years)`
      : 'Canonical QBank';

  return {
    totalItems: corpus.length,
    scoredItems,
    referenceOnlyItems,
    withdrawnItems,
    yearsCovered,
    prelimsQuestions: prelimsCount,
    mainsQuestions: mainsCount,
    distribution,
    uniformityChiSquare: Number(chiSquare.toFixed(4)),
    uniformityPValue: scoredItems > 0 ? chiSquareSurvivalDf3(chiSquare) : 1.0,
    entropyBits: Number(entropy.toFixed(4)),
    markovTransitions,
  };
}

export async function getCorpusCensus(options: QBankQueryOptions = {}): Promise<CorpusCensus> {
  const corpus = await loadCorpus(options);
  return computeCorpusCensus(corpus);
}
