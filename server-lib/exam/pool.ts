import { GS1_EXAM_POOL } from './data/gs1ExamPool.js';
import { loadCorpus, type PYQItem } from '../analytics/pyq_explorer.js';
import { yearPaperDurationSeconds } from './papers.js';
import { EXAM_SUBJECTS } from './types.js';
import type { ExamSubject, ItemFormat, OptionKey, PoolItem, YearPaperSummary } from './types.js';

const PLACEHOLDER_OPTION_RE = /^(\(?[a-d]\)?[\s.:-]*)?option\s*[a-d]?$/i;
const LEADING_OPTION_PREFIX_RE = /^\(?[a-d]\)?[.)\s:-]+\s*/i;
const MIN_YEAR_PAPER_YEAR = 2011;
const MIN_YEAR_PAPER_QUESTIONS = 10;

function normalizeExamSubject(raw: string | undefined): ExamSubject {
  const lower = (raw ?? '').trim().toLowerCase();
  if (lower.includes('econom')) return 'Economy';
  if (lower.includes('environ') || lower.includes('ecolog')) return 'Environment';
  if (lower.includes('geog')) return 'Geography';
  if (lower.includes('hist') || lower.includes('culture')) return 'History';
  if (lower.includes('polit') || lower.includes('constit') || lower.includes('govern')) return 'Polity';
  return 'General Studies';
}

function normalizeItemFormat(cognitiveType: string | undefined, stem: string): ItemFormat {
  const lower = (cognitiveType ?? '').toLowerCase();
  if (lower.includes('pair')) return 'pairs';
  if (lower.includes('how many')) return 'howmany';
  if (lower.includes('statement')) return 'statements';
  if (lower.includes('assertion')) return 'assertion';
  if (/\bhow many of the above\b|\bonly (one|two|three) pair/i.test(stem)) return 'howmany';
  if (/\bconsider the following statements?\b/i.test(stem)) return 'statements';
  return 'single';
}

function toNormalizedPoolItem(pyq: PYQItem): PoolItem | null {
  if (pyq.stage !== 'Prelims') return null;
  if (pyq.paper === 'GS-2' || pyq.paper === 'CSAT' || pyq.paper === 'COMPENDIUM') return null;
  if ((pyq.subject ?? '').toUpperCase() === 'CSAT') return null;
  if (!Number.isInteger(pyq.year) || pyq.year < MIN_YEAR_PAPER_YEAR) return null;

  const key = (pyq.correctKey ?? '').trim().toUpperCase();
  if (key !== 'A' && key !== 'B' && key !== 'C' && key !== 'D') return null;

  if (!Array.isArray(pyq.options) || pyq.options.length !== 4) return null;
  const cleanedOptions = pyq.options.map((opt) =>
    typeof opt === 'string' ? opt.trim().replace(LEADING_OPTION_PREFIX_RE, '').trim() : ''
  );
  if (cleanedOptions.some((opt) => !opt || PLACEHOLDER_OPTION_RE.test(opt))) return null;

  const stem = (pyq.stem ?? '').trim();
  if (!stem) return null;

  return {
    id: pyq.id,
    year: pyq.year,
    subject: normalizeExamSubject(pyq.subject),
    format: normalizeItemFormat(pyq.cognitiveType, stem),
    stem,
    options: cleanedOptions as [string, string, string, string],
    key: key as OptionKey,
    explanation: (pyq.trapAnalysis ?? '').trim(),
  };
}

let _yearPaperPool: readonly PoolItem[] | null = null;
let _byId: Map<string, PoolItem> | null = null;
let _yearPaperCatalog: YearPaperSummary[] | null = null;

function ensureInitialized(): void {
  if (_yearPaperPool && _byId && _yearPaperCatalog) return;

  const byId = new Map<string, PoolItem>();
  const combined: PoolItem[] = [];

  for (const item of GS1_EXAM_POOL) {
    byId.set(item.id, item);
    combined.push(item);
  }

  const corpus = loadCorpus();
  for (const pyq of corpus) {
    if (byId.has(pyq.id)) continue;
    const normalized = toNormalizedPoolItem(pyq);
    if (!normalized) continue;
    byId.set(normalized.id, normalized);
    combined.push(normalized);
  }

  const countsByYear = new Map<number, number>();
  for (const item of combined) {
    countsByYear.set(item.year, (countsByYear.get(item.year) ?? 0) + 1);
  }

  const catalog: YearPaperSummary[] = Array.from(countsByYear.entries())
    .filter(([, count]) => count >= MIN_YEAR_PAPER_QUESTIONS)
    .sort((a, b) => b[0] - a[0])
    .map(([year, count]) => {
      const questionCount = Math.min(100, count);
      return {
        year,
        questionCount,
        durationSeconds: yearPaperDurationSeconds(questionCount),
      };
    });

  _yearPaperPool = combined;
  _byId = byId;
  _yearPaperCatalog = catalog;
}

export function getPool(): readonly PoolItem[] {
  return GS1_EXAM_POOL;
}

export function getYearPaperPool(): readonly PoolItem[] {
  ensureInitialized();
  return _yearPaperPool!;
}

export function getYearPaperCatalog(): YearPaperSummary[] {
  ensureInitialized();
  return _yearPaperCatalog!.slice();
}

export function getPoolItem(id: string): PoolItem | undefined {
  ensureInitialized();
  return _byId!.get(id);
}

export function poolCountsBySubject(): Record<ExamSubject, number> {
  const counts = Object.fromEntries(EXAM_SUBJECTS.map((s) => [s, 0])) as Record<ExamSubject, number>;
  for (const item of GS1_EXAM_POOL) counts[item.subject] += 1;
  return counts;
}
