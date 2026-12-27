import { useCallback, useEffect, useRef, useState } from 'react';
import { buildUrlWithTab, parseTabFromSearch, readTabFromSearch } from './url-tabs';

export interface UseUrlTabOptions<T extends string> {
  /** Valid tab identifiers. */
  tabs: readonly T[];
  /** Default tab when the URL query parameter is absent or unrecognized. */
  defaultTab: T;
  /** Query parameter name (defaults to `'tab'`). */
  param?: string;
  /** Optional pathname guard for `popstate` synchronization. */
  matchPath?: (pathname: string) => boolean;
  /** Optional fallback tab on initial mount when the URL has no explicit param. */
  initialTab?: T;
}

/**
 * Keeps an in-page tab synchronized with the browser URL via `history.pushState`
 * and `popstate`, so shared links, reloads, and browser Back all work cleanly.
 */
export function useUrlTab<T extends string>({
  tabs,
  defaultTab,
  param = 'tab',
  matchPath,
  initialTab,
}: UseUrlTabOptions<T>): [T, (next: T) => void] {
  const [tab, setTabState] = useState<T>(() => {
    if (typeof window === 'undefined') return initialTab ?? defaultTab;
    return parseTabFromSearch(window.location.search, param, tabs) ?? initialTab ?? defaultTab;
  });

  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;
  const matchPathRef = useRef(matchPath);
  matchPathRef.current = matchPath;
  const tabRef = useRef(tab);
  tabRef.current = tab;

  const setTab = useCallback(
    (next: T) => {
      if (next === tabRef.current) return;
      if (typeof window !== 'undefined') {
        const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        const nextUrl = buildUrlWithTab(
          window.location.pathname,
          window.location.search,
          window.location.hash,
          param,
          next,
          defaultTab,
        );
        if (nextUrl !== currentUrl) {
          window.history.pushState(null, '', nextUrl);
        }
      }
      tabRef.current = next;
      setTabState(next);
    },
    [param, defaultTab],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const guard = matchPathRef.current;
      if (guard && !guard(window.location.pathname)) return;
      const resolved = readTabFromSearch(window.location.search, param, tabsRef.current, defaultTab);
      tabRef.current = resolved;
      setTabState(resolved);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [param, defaultTab]);

  return [tab, setTab];
}
