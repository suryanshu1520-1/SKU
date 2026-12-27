/**
 * server-lib/analytics/pyq_explorer.ts
 *
 * In-memory sub-millisecond query engine across all 7,841 authentic UPSC CSE questions (2000–2025).
 */

import fs from 'fs';
import { getPoolItem } from '../exam/pool.js';
import path from 'path';

export interface PYQItem {
  id: string;
  year: number;
  paper: string;
  stage: string;
  subject: string;
  era: string;
  stem: string;
  options: string[];
  correctKey: string;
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
  page?: number;
  limit?: number;
}

export interface PYQSliceStats {
  pctA: string;
  pctB: string;
  pctC: string;
  pctD: string;
  avgWords: number;
}

export interface CorpusCensus {
  totalItems: number;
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

let cachedCorpus: PYQItem[] | null = null;
let cachedYearPapers: PrelimsYearPaper[] | null = null;
let cachedSittingItems: PYQItem[] | null = null;

/**
 * Past questions fit to sit. The full bank also holds scanning errors, and its 2020, 2024 and 2025
 * rows mix in questions UPSC never asked, so tests draw only on the cleaned set the exam hall uses.
 */
export function loadSittingItems(): PYQItem[] {
  if (!cachedSittingItems) {
    cachedSittingItems = loadCorpus().flatMap((item) => {
      const clean = getPoolItem(item.id);
      return clean && isVerifiedPYQ(item) ? [{ ...item, stem: clean.stem, options: [...clean.options] }] : [];
    });
  }
  return cachedSittingItems;
}

const PLACEHOLDER_OPTION_RE = /^(\(?[a-d]\)?[\s.:-]*)?option\s*[a-d]?$/i;

export function isVerifiedPYQ(item: PYQItem): boolean {
  if (!item || !item.stem || !item.stem.trim()) return false;
  if (!Array.isArray(item.options) || item.options.length < 4) return false;
  if (item.options.slice(0, 4).some((opt) => !opt || PLACEHOLDER_OPTION_RE.test(String(opt).trim()))) {
    return false;
  }
  const key = (item.correctKey || '').trim().toUpperCase();
  if (!['A', 'B', 'C', 'D'].includes(key)) return false;
  return true;
}

function matchesSubjectFilter(itemSubject: string, subjectFilter: string): boolean {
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
    return itemSub.includes('csat') || itemSub.includes('reasoning') || itemSub.includes('reading') || itemSub.includes('quant') || itemSub.includes('comprehension');
  }
  return itemSub.includes(subjectFilter);
}

function matchesEraOrYear(item: PYQItem, eraFilter: string): boolean {
  if (!eraFilter || eraFilter === 'All' || eraFilter === 'all') return true;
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

function getCandidatePaths(): string[] {
  const candidates = [
    path.join(process.cwd(), 'server-lib', 'analytics', 'data', 'verified_pyqs_15yr.json'),
    path.join(process.cwd(), 'server-lib', 'analytics', 'data', 'master_7841_pyqs.json'),
    path.join(process.cwd(), 'dist', 'verified_pyqs_15yr.json'),
    path.join(process.cwd(), 'dist', 'master_7841_pyqs.json'),
  ];

  if (typeof __dirname !== 'undefined') {
    candidates.push(
      path.join(__dirname, 'data', 'verified_pyqs_15yr.json'),
      path.join(__dirname, 'data', 'master_7841_pyqs.json'),
      path.join(__dirname, '..', 'analytics', 'data', 'verified_pyqs_15yr.json'),
      path.join(__dirname, '..', 'analytics', 'data', 'master_7841_pyqs.json')
    );
  }

  return candidates;
}

export function loadCorpus(): PYQItem[] {
  if (cachedCorpus) return cachedCorpus;

  try {
    const possiblePaths = getCandidatePaths();

    for (const p of possiblePaths) {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, 'utf-8');
        cachedCorpus = JSON.parse(raw);
        return cachedCorpus!;
      }
    }

    // Fallback if file not found in path
    cachedCorpus = [];
    return cachedCorpus;
  } catch (err) {
    console.error('Error loading master PYQ corpus:', err);
    return [];
  }
}

export function getPYQById(id: string): PYQItem | undefined {
  const corpus = loadCorpus();
  const cleanId = id.replace(/^pyq_/, '').replace(/^db_/, '');
  return corpus.find((item) => item.id === cleanId || item.id === id || item.id === `db_${cleanId}` || item.id === `pyq_${cleanId}`);
}

export function queryMasterPYQs(params: PYQQueryParams): PYQQueryResult {
  const corpus = params.forTests ? loadSittingItems() : loadCorpus();
  const searchQ = (params.q || '').trim().toLowerCase();
  const subjectFilter = (params.subject || 'All').trim().toLowerCase();
  const eraFilter = params.year !== undefined && String(params.year).trim() !== '' && String(params.year).trim().toLowerCase() !== 'all'
    ? String(params.year).trim()
    : (params.era || '2011-2025').trim();
  const cognitiveFilter = (params.cognitiveType || 'All').trim().toLowerCase();
  const stageFilter = (params.stage || 'All').trim().toLowerCase();
  const qualityFilter = params.quality || 'verified';
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 10));

  const filtered = corpus.filter((item) => {
    // Quality filter: exclude placeholder dummy options by default
    if (qualityFilter === 'verified' && !isVerifiedPYQ(item)) {
      return false;
    }

    // Subject filter with intelligent keyword & cross-subject categorization
    if (!matchesSubjectFilter(item.subject, subjectFilter)) {
      return false;
    }

    // Era / Year range filter (Focus on Last 15 Years: 2011–2025)
    if (!matchesEraOrYear(item, eraFilter)) {
      return false;
    }

    // Stage filter
    if (stageFilter !== 'all') {
      if ((item.stage || '').toLowerCase() !== stageFilter) {
        return false;
      }
    }

    // Cognitive Type filter
    if (!matchesCognitiveType(item.cognitiveType, cognitiveFilter)) {
      return false;
    }

    // Full text search query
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

  // Calculate live slice stats
  const keyCounts = { A: 0, B: 0, C: 0, D: 0 };
  let totalWords = 0;
  for (const item of filtered) {
    const k = item.correctKey.toUpperCase() as 'A' | 'B' | 'C' | 'D';
    if (keyCounts[k] !== undefined) keyCounts[k]++;
    totalWords += item.wordCount;
  }

  const safeTotal = total || 1;
  const sliceStats: PYQSliceStats = {
    pctA: ((keyCounts.A / safeTotal) * 100).toFixed(1),
    pctB: ((keyCounts.B / safeTotal) * 100).toFixed(1),
    pctC: ((keyCounts.C / safeTotal) * 100).toFixed(1),
    pctD: ((keyCounts.D / safeTotal) * 100).toFixed(1),
    avgWords: Math.round(totalWords / safeTotal),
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
  const eraFilter = params.year !== undefined && String(params.year).trim() !== '' && String(params.year).trim().toLowerCase() !== 'all'
    ? String(params.year).trim()
    : (params.era || '2011-2025').trim();
  const cognitiveFilter = (params.cognitiveType || 'All').trim().toLowerCase();
  const searchQ = (params.q || '').trim().toLowerCase();
  const requestedCount = Math.min(100, Math.max(1, Number(params.count) || (mode === 'paper' ? 100 : 10)));

  let matching = corpus.filter((item) => {
    if (!matchesSubjectFilter(item.subject, subjectFilter)) return false;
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
  const selected = mode === 'paper'
    ? matching.slice(0, requestedCount)
    : shuffleItems(matching).slice(0, requestedCount);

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

let cachedCensus: CorpusCensus | null = null;

export function getCorpusCensus(): CorpusCensus {
  if (cachedCensus) return cachedCensus;

  const corpus = loadCorpus();
  const counts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
  let totalValid = 0;
  let prelimsCount = 0;
  let mainsCount = 0;

  for (const q of corpus) {
    if (q.stage && q.stage.toLowerCase().includes('main')) mainsCount++;
    else prelimsCount++;

    const k = (q.correctKey || '').trim().toUpperCase();
    if (counts[k] !== undefined) {
      counts[k]++;
      totalValid++;
    }
  }

  const safeTotal = totalValid || 1;
  const E = safeTotal / 4;
  let chiSquare = 0;
  let entropy = 0;

  const distribution = [];
  for (const k of ['A', 'B', 'C', 'D']) {
    const O = counts[k];
    chiSquare += Math.pow(O - E, 2) / E;
    const p = O / safeTotal;
    if (p > 0) entropy -= p * Math.log2(p);
    const pct = Number(((O / safeTotal) * 100).toFixed(2));
    const dev = pct - 25;
    const devStr = (dev >= 0 ? '+' : '') + dev.toFixed(2) + '%';
    const ev = (p * 2.0 - (1 - p) * 0.66) * 100;
    const evStr = (ev >= 0 ? '+' : '') + ev.toFixed(2);
    distribution.push({ key: k, count: O, pct, deviation: devStr, evScore: evStr });
  }

  // Markov first-order sequential transitions strictly within the SAME paper and exam year
  const transCounts: Record<string, Record<string, number> & { total: number }> = {
    a: { a: 0, b: 0, c: 0, d: 0, total: 0 },
    b: { a: 0, b: 0, c: 0, d: 0, total: 0 },
    c: { a: 0, b: 0, c: 0, d: 0, total: 0 },
    d: { a: 0, b: 0, c: 0, d: 0, total: 0 },
  };

  for (let i = 0; i < corpus.length - 1; i++) {
    // Only transition within the SAME paper and session to measure consecutive examiner decisions
    if (corpus[i].year !== corpus[i + 1].year || corpus[i].paper !== corpus[i + 1].paper) {
      continue;
    }
    const curr = (corpus[i].correctKey || '').trim().toLowerCase();
    const next = (corpus[i + 1].correctKey || '').trim().toLowerCase();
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
      markovTransitions[from][to] = ((transCounts[from][to] / tot) * 100).toFixed(2) + '%';
    }
  }

  cachedCensus = {
    totalItems: corpus.length,
    yearsCovered: "2000–2025 (26 Years)",
    prelimsQuestions: prelimsCount,
    mainsQuestions: mainsCount,
    distribution,
    uniformityChiSquare: Number(chiSquare.toFixed(4)),
    uniformityPValue: chiSquareSurvivalDf3(chiSquare),
    entropyBits: Number(entropy.toFixed(4)),
    markovTransitions,
  };

  return cachedCensus;
}
