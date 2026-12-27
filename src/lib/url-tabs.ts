export type DailyBriefView = 'latest' | 'track' | 'edition' | 'international' | 'prs' | 'saved';

export const DAILY_BRIEF_VIEW_PATH: Record<DailyBriefView, string> = {
  latest: '/intelligence',
  track: '/intelligence?view=track',
  saved: '/intelligence?view=saved',
  edition: '/daily-edition',
  international: '/intelligence/international',
  prs: '/prs',
};

/** Reads a tab ID from a URL query string, returning `null` when absent or unrecognized. */
export function parseTabFromSearch<T extends string>(
  search: string,
  param: string,
  validTabs: readonly T[],
): T | null {
  const raw = new URLSearchParams(search).get(param);
  if (!raw) return null;
  return validTabs.find((tab) => tab === raw) ?? null;
}

/** Reads a tab ID from a URL query string with a guaranteed fallback. */
export function readTabFromSearch<T extends string>(
  search: string,
  param: string,
  validTabs: readonly T[],
  defaultTab: T,
): T {
  return parseTabFromSearch(search, param, validTabs) ?? defaultTab;
}

/**
 * Builds a relative URL (`pathname + search + hash`) with `param` updated to `nextTab`.
 * Omits `param` when `nextTab === defaultTab` so canonical hub URLs stay clean,
 * while preserving unrelated query parameters and hash fragments.
 */
export function buildUrlWithTab<T extends string>(
  pathname: string,
  search: string,
  hash: string,
  param: string,
  nextTab: T,
  defaultTab: T,
): string {
  const params = new URLSearchParams(search);
  if (nextTab === defaultTab) {
    params.delete(param);
  } else {
    params.set(param, nextTab);
  }
  const query = params.toString();
  return `${pathname}${query ? `?${query}` : ''}${hash}`;
}

/** Resolves the Daily Brief view from `pathname` and `search`, preserving published routes. */
export function viewFromBriefLocation(pathname: string, search = ''): DailyBriefView | null {
  if (pathname.startsWith('/daily-edition')) return 'edition';
  if (pathname.startsWith('/prs')) return 'prs';
  if (/^\/(intelligence|news)\/international(\/|$)/.test(pathname)) return 'international';
  if (/^\/(intelligence|news)(\/|$)/.test(pathname)) {
    const viewParam = new URLSearchParams(search).get('view');
    if (viewParam === 'track' || viewParam === 'saved' || viewParam === 'latest') {
      return viewParam;
    }
    return 'latest';
  }
  return null;
}

const SCROLL_FADE_EPSILON = 2;

/** Determines whether horizontal scroll edge fades should appear on the left and right. */
export function computeScrollFades(
  scrollLeft: number,
  scrollWidth: number,
  clientWidth: number,
): { left: boolean; right: boolean } {
  const maxScroll = scrollWidth - clientWidth;
  if (maxScroll <= SCROLL_FADE_EPSILON) {
    return { left: false, right: false };
  }
  return {
    left: scrollLeft > SCROLL_FADE_EPSILON,
    right: scrollLeft < maxScroll - SCROLL_FADE_EPSILON,
  };
}
