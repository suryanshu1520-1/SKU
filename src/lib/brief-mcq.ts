export interface BriefMcq {
  id: string;
  affair_url?: string;
  headline?: string;
  question: string;
  options: string[];
  subject?: string;
}

export interface BriefMcqMarking {
  correct_option: string;
  explanation?: string;
}

export type BriefMcqGradeResult =
  | { ok: true; marking: BriefMcqMarking }
  | { ok: false; reason: 'auth' | 'network' };

/** Explicitly omit correct_index from all client-side current_affairs_mcqs queries. */
export const BRIEF_MCQ_SELECT = 'id, affair_url, headline, question, options, subject';

export interface McqLookupClient {
  // Using `any` for the chained builder avoids TS2589 deep recursion against SupabaseClient<any>.
  from: (table: string) => any;
}

function normalizeBriefMcq(row: unknown): BriefMcq | null {
  if (!row || typeof row !== 'object') return null;
  const candidate = row as Record<string, unknown>;
  if (typeof candidate.id !== 'string' || !candidate.id.trim()) return null;
  if (typeof candidate.question !== 'string' || !candidate.question.trim()) return null;
  if (!Array.isArray(candidate.options)) return null;
  const options = candidate.options.filter((opt): opt is string => typeof opt === 'string' && opt.trim().length > 0);
  if (options.length < 2) return null;

  return {
    id: candidate.id,
    affair_url: typeof candidate.affair_url === 'string' ? candidate.affair_url : undefined,
    headline: typeof candidate.headline === 'string' ? candidate.headline : undefined,
    question: candidate.question,
    options,
    subject: typeof candidate.subject === 'string' ? candidate.subject : undefined,
  };
}

/**
 * Fetches the single MCQ linked to an article from `current_affairs_mcqs`.
 * Mirrors `server-lib/seo/bot-renderer.ts`: matches by `affair_url` first, then
 * falls back to `headline`, and never attaches an unrelated article's MCQ.
 */
export async function fetchArticleMcq(
  client: McqLookupClient,
  article: { url?: string | null; headline?: string | null },
): Promise<BriefMcq | null> {
  try {
    const url = article.url?.trim();
    if (url) {
      const { data, error } = await client
        .from('current_affairs_mcqs')
        .select(BRIEF_MCQ_SELECT)
        .eq('affair_url', url)
        .limit(1)
        .maybeSingle();
      if (!error) {
        const matched = normalizeBriefMcq(data);
        if (matched) return matched;
      }
    }

    const headline = article.headline?.trim();
    if (headline) {
      const { data, error } = await client
        .from('current_affairs_mcqs')
        .select(BRIEF_MCQ_SELECT)
        .eq('headline', headline)
        .limit(1)
        .maybeSingle();
      if (!error) {
        const matched = normalizeBriefMcq(data);
        if (matched) return matched;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export async function gradeBriefMcq(
  mcqId: string,
  fetchFn: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
): Promise<BriefMcqGradeResult> {
  try {
    const res = await fetchFn('/api/explanation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId: `ca_${mcqId}` }),
    });
    if (res.status === 401 || res.status === 403) {
      return { ok: false, reason: 'auth' };
    }
    if (!res.ok) {
      return { ok: false, reason: 'network' };
    }
    const data = await res.json();
    if (!data || typeof data.correct_option !== 'string' || !data.correct_option.trim()) {
      return { ok: false, reason: 'network' };
    }
    return {
      ok: true,
      marking: {
        correct_option: data.correct_option.trim().toUpperCase(),
        explanation: typeof data.explanation === 'string' ? data.explanation : undefined,
      },
    };
  } catch {
    return { ok: false, reason: 'network' };
  }
}
