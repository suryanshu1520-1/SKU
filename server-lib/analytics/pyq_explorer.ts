/**
 * server-lib/analytics/pyq_explorer.ts
 *
 * Canonical QBank query engine backed by `public.qbank_questions`, `public.qbank_keys`,
 * `public.qbank_discrepancies`, and `public.qbank_explanations` via `server-lib/qbank/adapter.ts`.
 *
 * Zero runtime reads from legacy PYQ tables or local JSON dumps.
 * Enforces Rule 1: unknown keys stay `key_unavailable` (`correctKey: null`) and
 * `reference_only` / `withdrawn` records are excluded from scored accuracy calculations.
 */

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
  key_status: CanonicalKeyStatus;
  key_authority: KeyAuthority;
  eligibility_tier: 'scored' | 'reference_only';
  cognitiveType: string;
  wordCount: number;
  trapAnalysis: string;
  qualifiers: {
    extreme: string[];
    contingent: string[];
  };
}

export interface PYQQueryParams {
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

const EXTREME_RE = /\b(only|all|never|none|always|solely|drastically|exclusively|entirely)\b/gi;
const CONTINGENT_RE = /\b(can be|may|some|generally|often|largely|usually|sometimes)\b/gi;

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
  return rec ? canonicalRecordToPYQItem(rec) : undefined;
}

export function filterPYQItems(corpus: PYQItem[], params: PYQQueryParams): PYQQueryResult {
  const searchQ = (params.q || '').trim().toLowerCase();
  const subjectFilter = (params.subject || 'All').trim().toLowerCase();
  const eraFilter = (params.era || '2011-2025').trim();
  const cognitiveFilter = (params.cognitiveType || 'All').trim().toLowerCase();
  const stageFilter = (params.stage || 'All').trim().toLowerCase();
  const qualityFilter = params.quality || 'verified';
  const scoredOnly = Boolean(params.scoredOnly);
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(params.limit) || 10));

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

    // Subject filter with intelligent keyword & cross-subject categorization
    if (subjectFilter !== 'all') {
      const itemSub = (item.subject || '').toLowerCase();
      if (subjectFilter === 'polity') {
        if (!itemSub.includes('polity') && !itemSub.includes('governance') && !itemSub.includes('constitution') && !itemSub.includes('law')) return false;
      } else if (subjectFilter === 'economy') {
        if (!itemSub.includes('economy') && !itemSub.includes('economics') && !itemSub.includes('finance') && !itemSub.includes('fiscal') && !itemSub.includes('monetary')) return false;
      } else if (subjectFilter === 'environment') {
        if (!itemSub.includes('environment') && !itemSub.includes('ecology') && !itemSub.includes('wildlife') && !itemSub.includes('biodiversity')) return false;
      } else if (subjectFilter === 'geography') {
        if (!itemSub.includes('geography') && !itemSub.includes('agriculture') && !itemSub.includes('climate')) return false;
      } else if (subjectFilter === 'history') {
        if (!itemSub.includes('history') && !itemSub.includes('culture') && !itemSub.includes('ancient') && !itemSub.includes('medieval') && !itemSub.includes('art')) return false;
      } else if (subjectFilter === 'science') {
        if (!itemSub.includes('science') && !itemSub.includes('tech') && !itemSub.includes('space') && !itemSub.includes('biotech')) return false;
      } else if (subjectFilter === 'csat') {
        if (!itemSub.includes('csat') && !itemSub.includes('reasoning') && !itemSub.includes('reading') && !itemSub.includes('quant') && !itemSub.includes('comprehension') && item.paper.toUpperCase() !== 'GS-2') return false;
      } else {
        if (!itemSub.includes(subjectFilter)) return false;
      }
    }

    // Explicit year parameter takes precedence
    if (params.year !== undefined && params.year !== '') {
      const parsedParamYear = Number(params.year);
      if (!Number.isNaN(parsedParamYear)) {
        if (item.year !== parsedParamYear) return false;
      }
    } else if (eraFilter !== 'All' && eraFilter !== 'all') {
      if (item.year == null) return false;
      if (eraFilter === '2011-2025' || eraFilter === 'recent15' || eraFilter === 'Last 15 Years') {
        if (item.year < 2011 || item.year > 2025) return false;
      } else if (eraFilter === '2020-2025' || eraFilter === 'recent5' || eraFilter === 'Latest 5 Years') {
        if (item.year < 2020 || item.year > 2025) return false;
      } else if (eraFilter === '2015-2019') {
        if (item.year < 2015 || item.year > 2019) return false;
      } else if (eraFilter === '2011-2014') {
        if (item.year < 2011 || item.year > 2014) return false;
      } else if (eraFilter === '2000-2010') {
        if (item.year > 2010) return false;
      } else {
        const parsedYear = parseInt(eraFilter, 10);
        if (!isNaN(parsedYear)) {
          if (item.year !== parsedYear) return false;
        } else if (item.era !== eraFilter) {
          return false;
        }
      }
    }

    // Stage filter
    if (stageFilter !== 'all') {
      if (item.stage.toLowerCase() !== stageFilter) {
        return false;
      }
    }

    // Cognitive Type filter
    if (cognitiveFilter !== 'all') {
      if (!item.cognitiveType.toLowerCase().includes(cognitiveFilter)) {
        return false;
      }
    }

    // Full text search query
    if (searchQ) {
      const inStem = item.stem.toLowerCase().includes(searchQ);
      const inTrap = item.trapAnalysis.toLowerCase().includes(searchQ);
      const inSubject = item.subject.toLowerCase().includes(searchQ);
      const inCog = item.cognitiveType.toLowerCase().includes(searchQ);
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

  // Slice for pagination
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
  const corpus = await loadCorpus(options);
  return filterPYQItems(corpus, params);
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
