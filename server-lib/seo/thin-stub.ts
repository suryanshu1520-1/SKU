/**
 * server-lib/seo/thin-stub.ts
 *
 * Shared deterministic predicate for identifying thin legacy article stubs
 * that lack both Prelims and Mains analytical blocks and have low summary depth.
 *
 * Used by both `bot-renderer.ts` (for `noindex, follow` gating) and
 * `sitemap.ts` (for sitemap exclusion and enrichment queue emission).
 */

export const THIN_STUB_MIN_SUMMARY_CHARS = 1200;

export interface ThinStubSummaryLike {
  bullets?: unknown;
  prelims?: unknown;
  mains?: unknown;
  static_linkages?: unknown;
  [key: string]: unknown;
}

export interface ThinStubArticleLike {
  summary?: ThinStubSummaryLike | null;
}

/**
 * Computes total trimmed textual character count across structured summary fields.
 */
export function getSummaryTextLength(summary: ThinStubSummaryLike | null | undefined): number {
  if (!summary || typeof summary !== 'object') return 0;

  const parts: string[] = [];

  if (Array.isArray(summary.bullets)) {
    for (const bullet of summary.bullets) {
      if (typeof bullet === 'string') {
        const trimmed = bullet.trim();
        if (trimmed) parts.push(trimmed);
      }
    }
  }

  if (typeof summary.prelims === 'string' && summary.prelims.trim()) {
    parts.push(summary.prelims.trim());
  }

  if (typeof summary.mains === 'string' && summary.mains.trim()) {
    parts.push(summary.mains.trim());
  }

  if (Array.isArray(summary.static_linkages)) {
    for (const linkage of summary.static_linkages) {
      if (linkage && typeof linkage === 'object') {
        const rec = linkage as Record<string, unknown>;
        if (typeof rec.concept === 'string' && rec.concept.trim()) {
          parts.push(rec.concept.trim());
        }
        if (typeof rec.textbook_context === 'string' && rec.textbook_context.trim()) {
          parts.push(rec.textbook_context.trim());
        }
      }
    }
  }

  return parts.join(' ').length;
}

/**
 * Returns true if an article is a thin stub:
 * - missing both `summary.prelims` and `summary.mains` (empty/null/undefined)
 * - AND total summary text length is strictly under 1,200 characters.
 */
export function isThinArticleStub(article: ThinStubArticleLike | null | undefined): boolean {
  const summary = article?.summary;
  const hasPrelims = typeof summary?.prelims === 'string' && summary.prelims.trim().length > 0;
  const hasMains = typeof summary?.mains === 'string' && summary.mains.trim().length > 0;

  if (hasPrelims || hasMains) {
    return false;
  }

  return getSummaryTextLength(summary) < THIN_STUB_MIN_SUMMARY_CHARS;
}
