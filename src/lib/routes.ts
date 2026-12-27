import type { NavTab } from './navItems';
import { ROUTE_META_DEFAULTS, type RouteMetaConfig } from './seo';
import {
  CANONICAL_ROUTES,
  CLIENT_ONLY_ROUTES,
  normalizePathname,
  resolveLegacyRedirect,
  type CanonicalRouteEntry,
} from './route-manifest';

export type LegalRoute = 'privacy' | 'terms' | 'refund';

export interface ResolvedRoute {
  view: 'landing' | 'app';
  tab: NavTab;
  legal: LegalRoute | null;
  manifesto: boolean;
  /** An exam hall scorecard opened from a link. */
  scorecardId: string | null;
  /** True when the pathname matched a known route in the shared route manifest. */
  matched: boolean;
  /** Null when the page sets its own title/canonical (e.g. a single brief) or is unmatched. */
  meta: RouteMetaConfig | null;
}

const EXACT_CANONICAL_MAP = new Map<string, CanonicalRouteEntry>(
  CANONICAL_ROUTES.map((entry) => [entry.path, entry])
);

const SUBPATH_CANONICAL_ROUTES = CANONICAL_ROUTES.filter((entry) => entry.client.allowSubpaths);

const CLIENT_ONLY_MAP = new Map(CLIENT_ONLY_ROUTES.map((entry) => [entry.path, entry]));

/** Turns an address into the screen it shows. First load and the Back button both use this. */
export function resolveRoute(pathname: string, search = ''): ResolvedRoute {
  const normalized = normalizePathname(pathname);
  const path = resolveLegacyRedirect(normalized) ?? normalized;
  const params = new URLSearchParams(search);
  const scorecardId = params.get('scorecard') || params.get('attemptId');

  const unmatched: ResolvedRoute = {
    view: 'landing',
    tab: 'arena',
    legal: null,
    manifesto: false,
    scorecardId,
    matched: false,
    meta: null,
  };

  if (scorecardId) {
    return { ...unmatched, matched: true, view: 'app', meta: ROUTE_META_DEFAULTS.arena };
  }

  const exactCanonical = EXACT_CANONICAL_MAP.get(path);
  if (exactCanonical) {
    const isQueryBrief =
      (exactCanonical.path === '/intelligence' || exactCanonical.path === '/prs' || exactCanonical.path === '/daily-edition') &&
      params.has('id');
    return {
      ...unmatched,
      matched: true,
      view: exactCanonical.client.view,
      tab: exactCanonical.client.tab ?? 'arena',
      legal: exactCanonical.client.legal ?? null,
      manifesto: Boolean(exactCanonical.client.manifesto),
      meta: isQueryBrief ? null : (ROUTE_META_DEFAULTS[exactCanonical.client.metaKey] ?? null),
    };
  }

  const clientOnly = CLIENT_ONLY_MAP.get(path);
  if (clientOnly) {
    return {
      ...unmatched,
      matched: true,
      view: 'app',
      tab: clientOnly.tab,
      meta: ROUTE_META_DEFAULTS[clientOnly.metaKey] ?? null,
    };
  }

  for (const parent of SUBPATH_CANONICAL_ROUTES) {
    if (path.startsWith(`${parent.path}/`)) {
      // Dynamic subroutes (/intelligence/:slug, /intelligence/ministry/:slug,
      // /daily-edition/:date, /prs/:id) preserve their SSR canonical & title
      // until the component updates them explicitly.
      return {
        ...unmatched,
        matched: true,
        view: parent.client.view,
        tab: parent.client.tab ?? 'tracker',
        meta: null,
      };
    }
  }

  return unmatched;
}
