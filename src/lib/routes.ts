import type { NavTab } from './navItems';
import { ROUTE_META_DEFAULTS, type RouteMetaConfig } from './seo';

export type LegalRoute = 'privacy' | 'terms' | 'refund';

export interface ResolvedRoute {
  view: 'landing' | 'app';
  tab: NavTab;
  legal: LegalRoute | null;
  manifesto: boolean;
  /** An exam hall scorecard opened from a link. */
  scorecardId: string | null;
  /** Deep-linked canonical syllabus micro-theme hub (`/syllabus/:nodeId`). */
  syllabusNodeId: string | null;
  /** Deep-linked verified PYQ detail page (`/observatory/pyq/:canonicalId`). */
  pyqCanonicalId: string | null;
  /** Null when the page sets its own title, such as a single brief, syllabus node, or PYQ page. */
  meta: RouteMetaConfig | null;
}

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

function safeDecodeSegment(seg: string): string {
  try {
    return decodeURIComponent(seg).trim();
  } catch {
    return seg.trim();
  }
}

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

/** Turns an address into the screen it shows. First load and the Back button both use this. */
export function resolveRoute(pathname: string, search = ''): ResolvedRoute {
  const trimmedPathname = pathname.replace(/\/+$/, '') || '/';
  const path = trimmedPathname.toLowerCase();
  const params = new URLSearchParams(search);
  const route: ResolvedRoute = {
    view: 'landing',
    tab: 'arena',
    legal: null,
    manifesto: false,
    scorecardId: params.get('scorecard') || params.get('attemptId'),
    syllabusNodeId: null,
    pyqCanonicalId: null,
    meta: ROUTE_META_DEFAULTS.home,
  };

  if (route.scorecardId) return { ...route, view: 'app', meta: ROUTE_META_DEFAULTS.arena };

  // Programmatic Syllabus Micro-Theme Hubs: /syllabus/:nodeId (and bare /syllabus)
  const syllabusMatch = trimmedPathname.match(/^\/syllabus\/([^/]+)$/i);
  if (syllabusMatch) {
    return {
      ...route,
      view: 'app',
      tab: 'observatory',
      syllabusNodeId: safeDecodeSegment(syllabusMatch[1]),
      meta: null,
    };
  }
  if (path === '/syllabus') {
    return {
      ...route,
      view: 'app',
      tab: 'observatory',
      meta: ROUTE_META_DEFAULTS.syllabus,
    };
  }

  // Verified Individual PYQ Pages: /observatory/pyq/:canonicalId
  const pyqMatch = trimmedPathname.match(/^\/observatory\/pyq\/([^/]+)$/i);
  if (pyqMatch) {
    return {
      ...route,
      view: 'app',
      tab: 'observatory',
      pyqCanonicalId: safeDecodeSegment(pyqMatch[1]),
      meta: null,
    };
  }

  if (BRIEF_PATHS.some((prefix) => path.startsWith(prefix))) {
    return { ...route, view: 'app', tab: 'tracker', meta: isSingleBrief(path, params) ? null : briefMeta(path) };
  }
  for (const [tab, prefixes] of TAB_PATHS) {
    if (prefixes.some((prefix) => path.startsWith(prefix))) {
      return { ...route, view: 'app', tab, meta: ROUTE_META_DEFAULTS[tab] };
    }
  }
  if (path.startsWith('/manifesto')) return { ...route, manifesto: true, meta: ROUTE_META_DEFAULTS.manifesto };
  for (const legal of ['privacy', 'terms', 'refund'] as const) {
    if (path.startsWith(`/${legal}`)) return { ...route, legal, meta: ROUTE_META_DEFAULTS[legal] };
  }
  return route;
}
