export interface DailyChallengeQuestion {
  id: string;
  sourceType: 'current_affairs' | 'pyq';
  sourceLabel: string;
  headline: string;
  briefContext: string;
  agency: string | null;
  syllabus: {
    subject: string;
    paper?: string;
  };
  questionText: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  editionDate?: string;
  year?: number;
}

export interface DailyEditionResponse {
  editionDate: string;
  editionLabel: string;
  totalQuestions: number;
  secondsPerQuestion: number;
  counts: {
    currentAffairs: number;
    pyqFallback: number;
  };
  /** Present when the drill was opened from a brief. */
  brief?: { matched: boolean };
  questions: DailyChallengeQuestion[];
}

/** The brief a drill was opened from, so its own question can come first. */
export interface DailyChallengeBrief {
  articleId?: string;
  url?: string;
  headline: string;
}

export function dailyChallengeUrl(brief?: DailyChallengeBrief | null): string {
  const params = new URLSearchParams({ mode: 'daily' });
  if (brief?.articleId) params.set('articleId', brief.articleId);
  if (brief?.url) params.set('articleUrl', brief.url);
  if (brief?.headline) params.set('headline', brief.headline);
  return `/api/questions?${params}`;
}

export interface DailyCheckResponse {
  questionId: string;
  correctOption: 'A' | 'B' | 'C' | 'D';
  selectedOption: 'A' | 'B' | 'C' | 'D' | null;
  verdict: 'correct' | 'wrong' | 'unattempted';
  isCorrect: boolean;
  marksDelta: number;
  explanation: string;
  primaryOperator?: string | null;
}

export interface DailyCompletionRecord {
  editionDate: string;
  editionLabel: string;
  completedAt: string;
  totalQuestions: number;
  right: number;
  wrong: number;
  unattempted: number;
  netMarks: number;
  maxMarks: number;
  totalTimeSeconds: number;
  savedToServer: boolean;
  sessionId?: string | null;
  percentile?: number | null;
}

const COMPLETIONS_STORAGE_KEY = 'tark_daily_challenge_completions';
const MAX_STORED_DAYS = 14;

export function getTodayISTDate(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

function completionKey(userScope: string, editionDate: string): string {
  return `${userScope || 'guest'}:${editionDate}`;
}

function readCompletionMap(): Record<string, DailyCompletionRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(COMPLETIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, DailyCompletionRecord>;
  } catch {
    return {};
  }
}

export function getDailyCompletion(userScope: string, editionDate: string): DailyCompletionRecord | null {
  const map = readCompletionMap();
  const entry = map[completionKey(userScope, editionDate)];
  if (!entry || typeof entry.netMarks !== 'number' || typeof entry.totalQuestions !== 'number') {
    return null;
  }
  return entry;
}

export function saveDailyCompletion(userScope: string, record: DailyCompletionRecord): void {
  if (typeof window === 'undefined') return;
  try {
    const map = readCompletionMap();
    map[completionKey(userScope, record.editionDate)] = record;

    // Retain only the most recent entries to keep localStorage bounded
    const entries = Object.entries(map).sort((a, b) =>
      String(b[1]?.completedAt || '').localeCompare(String(a[1]?.completedAt || ''))
    );
    const trimmed = Object.fromEntries(entries.slice(0, MAX_STORED_DAYS));
    window.localStorage.setItem(COMPLETIONS_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export interface ParsedQuestionStem {
  lead: string;
  statements: string[];
  tail: string | null;
}

/**
 * Splits UPSC multi-statement stems (e.g. "Consider the following statements: 1. ... 2. ... Which of the statements...")
 * into lead, numbered statements, and closing prompt when structured, or returns a single lead paragraph.
 */
export function parseQuestionStem(questionText: string): ParsedQuestionStem {
  const normalized = (questionText || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return { lead: '', statements: [], tail: null };

  // Match lines or inline segments beginning with "1." and "2."
  const firstMarker = normalized.search(/(?:^|\n|\s)1\.\s+/);
  if (firstMarker === -1) {
    return { lead: normalized, statements: [], tail: null };
  }

  const lead = normalized.slice(0, firstMarker).trim();
  const rest = normalized.slice(firstMarker).trim();
  const matches = Array.from(rest.matchAll(/(?:^|\n|\s)(\d+)\.\s+/g));
  if (matches.length < 2) {
    return { lead: normalized, statements: [], tail: null };
  }

  const statements: string[] = [];
  let tail: string | null = null;

  for (let i = 0; i < matches.length; i++) {
    const start = (matches[i].index ?? 0) + matches[i][0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? rest.length) : rest.length;
    let chunk = rest.slice(start, end).trim();

    if (i === matches.length - 1) {
      const tailMatch = chunk.match(/(?:\n|\s+)(Which of the (?:statements|above)[^?]*\?|How many of the (?:statements|above)[^?]*\?|Select the correct answer[^?]*[:?]?)$/i);
      if (tailMatch && tailMatch.index !== undefined) {
        tail = tailMatch[1].trim();
        chunk = chunk.slice(0, tailMatch.index).trim();
      }
    }
    if (chunk) statements.push(chunk);
  }

  if (statements.length < 2) {
    return { lead: normalized, statements: [], tail: null };
  }

  return { lead, statements, tail };
}
