import type { NavTab } from './navItems';
import { ROUTE_META_DEFAULTS, type RouteMetaConfig } from './seo';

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

/** The home page, its file name, and two old sections that still open it. */
const HOME_PATHS = ['/', '/index.html', '/syllabus', '/sources'];

const BRIEF_PATHS = ['/intelligence', '/news', '/tracker', '/brief', '/daily-edition', '/prs'];

const TAB_PATHS: Array<[NavTab, string[]]> = [
  ['arena', ['/arena']],
  ['observatory', ['/observatory']],
  ['globe', ['/globe', '/earth-systems']],
  ['humanities', ['/humanities', '/thinkers']],
  ['library', ['/library', '/pillars']],
  ['leaderboard', ['/leaderboard']],
  ['profile', ['/profile']],
];

const BRIEF_SECTIONS = ['gs-', 'ministry/', 'international'];

function isSingleBrief(path: string, params: URLSearchParams): boolean {
  if (params.has('id') || path.includes('/daily-edition/') || path.includes('/prs/')) return true;
  return ['/intelligence/', '/news/'].some(
    (prefix) => path.startsWith(prefix) && !BRIEF_SECTIONS.some((section) => path.startsWith(prefix + section))
  );
}

function briefMeta(path: string): RouteMetaConfig {
  if (path.startsWith('/daily-edition')) return ROUTE_META_DEFAULTS.edition;
  if (path.startsWith('/prs')) return ROUTE_META_DEFAULTS.prs;
  if (/^\/(intelligence|news)\/international/.test(path)) return ROUTE_META_DEFAULTS.international;
  const paper = path.match(/^\/intelligence\/gs-([1-4])/)?.[1];
  return paper ? ROUTE_META_DEFAULTS[`gs${paper}`] : ROUTE_META_DEFAULTS.tracker;
}

function matchesPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

/** Turns an address into the screen it shows. First load and the Back button both use this. */
export function resolveRoute(pathname: string, search = ''): ResolvedRoute {
  const trimmed = (pathname || '/').toLowerCase().replace(/\/+$/, '');
  const path = trimmed || '/';
  const params = new URLSearchParams(search);
  const route: ResolvedRoute = {
    view: 'landing',
    tab: 'arena',
    legal: null,
    manifesto: false,
    notFound: false,
    scorecardId: params.get('scorecard') || params.get('attemptId'),
    meta: ROUTE_META_DEFAULTS.home,
  };

  if (route.scorecardId) return { ...route, view: 'app', meta: ROUTE_META_DEFAULTS.arena };

  if (HOME_PATHS.includes(path)) return route;

  if (BRIEF_PATHS.some((prefix) => matchesPrefix(path, prefix))) {
    return { ...route, view: 'app', tab: 'tracker', meta: isSingleBrief(path, params) ? null : briefMeta(path) };
  }
  for (const [tab, prefixes] of TAB_PATHS) {
    if (prefixes.some((prefix) => matchesPrefix(path, prefix))) {
      return { ...route, view: 'app', tab, meta: ROUTE_META_DEFAULTS[tab] };
    }
  }
  if (matchesPrefix(path, '/manifesto')) return { ...route, manifesto: true, meta: ROUTE_META_DEFAULTS.manifesto };
  for (const legal of ['privacy', 'terms', 'refund'] as const) {
    if (matchesPrefix(path, `/${legal}`)) return { ...route, legal, meta: ROUTE_META_DEFAULTS[legal] };
  }
  return { ...route, notFound: true, meta: ROUTE_META_DEFAULTS.notFound };
}
