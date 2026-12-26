import {
  CLASSIFICATION_VERSION,
  classifyArticle,
  type ClassificationInput,
  type CoverageScope,
} from './article-classification.js';

export type FeedScope = 'all' | 'india' | 'international' | 'cross_border';

export const INTERNATIONAL_COVERAGE_SCOPES: readonly CoverageScope[] = ['international', 'cross_border'];

export const CURRENT_AFFAIRS_FEED_COLUMNS =
  'id, source, ministry, headline, url, summary, coverage_scope, classification_version, content_version, source_published_at, story_id, node_id, chain_id, ring_depth, entity_slugs, created_at';

/** Maps a feed scope to the persisted `coverage_scope` values to push down into PostgreSQL. */
export function coverageScopesForFeed(scope: FeedScope): readonly CoverageScope[] | null {
  if (scope === 'all') return null;
  if (scope === 'international') return INTERNATIONAL_COVERAGE_SCOPES;
  return [scope];
}

/** Identifies rows whose stored classification_version differs from the active CLASSIFICATION_VERSION. */
export function detectStaleClassificationRows<T extends { id?: string; classification_version?: string | null }>(
  rows: readonly T[],
  expectedVersion: string = CLASSIFICATION_VERSION
): T[] {
  return rows.filter(row => row.classification_version !== expectedVersion);
}

/**
 * Fetches one page of international (`international` | `cross_border`) articles directly
 * from PostgreSQL using a single `limit + 1` range probe for `hasMore`.
 */
export async function fetchInternationalFeedPage<T>(options: {
  baseQuery: any;
  offset: number;
  limit: number;
}): Promise<{ items: T[]; hasMore: boolean }> {
  const { baseQuery, offset, limit } = options;
  const result = await baseQuery
    .in('coverage_scope', [...INTERNATIONAL_COVERAGE_SCOPES])
    .range(offset, offset + limit);
  if (result.error) throw result.error;
  const rows: T[] = result.data || [];
  const hasMore = rows.length > limit;
  return {
    items: hasMore ? rows.slice(0, limit) : rows,
    hasMore,
  };
}

export function matchesCoverageScope(article: ClassificationInput, scope: FeedScope): boolean {
  if (scope === 'all') return true;
  const actual = classifyArticle(article).coverage.scope;
  return scope === 'international' ? actual === 'international' || actual === 'cross_border' : actual === scope;
}

/** Classify before paginating: stale stored scopes must neither admit nor hide a story. */
export async function selectClassifiedPage<T extends ClassificationInput>(options: {
  fetchBatch: (offset: number, size: number) => Promise<T[]>;
  scope: FeedScope;
  offset: number;
  limit: number;
  countAll?: boolean;
  batchSize?: number;
}): Promise<{ items: T[]; hasMore: boolean; totalCount?: number }> {
  const { fetchBatch, scope, offset, limit, countAll = false, batchSize = 250 } = options;
  const matching: T[] = [];
  for (let cursor = 0; ; cursor += batchSize) {
    const batch = await fetchBatch(cursor, batchSize);
    matching.push(...batch.filter(article => matchesCoverageScope(article, scope)));
    const exhausted = batch.length < batchSize;
    if (exhausted || (!countAll && matching.length > offset + limit)) {
      return {
        items: matching.slice(offset, offset + limit), hasMore: matching.length > offset + limit,
        totalCount: exhausted ? matching.length : undefined,
      };
    }
  }
}
