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
  /** True when the address belongs to no page. */
  notFound: boolean;
  /** An exam hall scorecard opened from a link. */
  scorecardId: string | null;
  /** Null when the page sets its own title, such as a single brief. */
  meta: RouteMetaConfig | null;
}

const EXACT_CANONICAL_MAP = new Map<string, CanonicalRouteEntry>(
  CANONICAL_ROUTES.map((entry) => [entry.path, entry])
);

const SUBPATH_CANONICAL_ROUTES = CANONICAL_ROUTES.filter((entry) => entry.client.allowSubpaths);

const CLIENT_ONLY_MAP = new Map(CLIENT_ONLY_ROUTES.map((entry) => [entry.path, entry]));

/** Turns an address into the screen it shows. First load and the Back button both use this. */
export function resolveRoute(pathname: string, search = ''): ResolvedRoute {
  const normalized = pathname.toLowerCase() === '/index.html' ? '/' : normalizePathname(pathname);
  const path = resolveLegacyRedirect(normalized) ?? normalized;
  const params = new URLSearchParams(search);
  const scorecardId = params.get('scorecard') || params.get('attemptId');

  const page: ResolvedRoute = {
    view: 'landing',
    tab: 'arena',
    legal: null,
    manifesto: false,
    notFound: false,
    scorecardId,
    meta: null,
  };

  if (scorecardId) {
    return { ...page, view: 'app', meta: ROUTE_META_DEFAULTS.arena };
  }

  const exactCanonical = EXACT_CANONICAL_MAP.get(path);
  if (exactCanonical) {
    const namesOnePage =
      ((exactCanonical.path === '/intelligence' || exactCanonical.path === '/prs' || exactCanonical.path === '/daily-edition') &&
        params.has('id')) ||
      (exactCanonical.path === '/humanities' && params.has('thinker'));
    return {
      ...page,
      view: exactCanonical.client.view,
      tab: exactCanonical.client.tab ?? 'arena',
      legal: exactCanonical.client.legal ?? null,
      manifesto: Boolean(exactCanonical.client.manifesto),
      meta: namesOnePage ? null : (ROUTE_META_DEFAULTS[exactCanonical.client.metaKey] ?? null),
    };
  }

  const clientOnly = CLIENT_ONLY_MAP.get(path);
  if (clientOnly) {
    return {
      ...page,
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
        ...page,
        view: parent.client.view,
        tab: parent.client.tab ?? 'tracker',
        meta: null,
      };
    }
  }

  return { ...page, notFound: true, meta: ROUTE_META_DEFAULTS.notFound };
}
