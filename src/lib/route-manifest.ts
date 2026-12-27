/**
 * Single source of truth for canonical routes, sitemap metadata, SSR footer links,
 * client view/tab ownership, and permanent 301 legacy alias redirects.
 *
 * Constraints:
 * - Zero Node.js runtime dependencies (must bundle cleanly in Vite client builds).
 * - Zero relative imports (must resolve cleanly in Vercel @vercel/node ESM builds).
 */

export const CANONICAL_ORIGIN = 'https://www.tark.live';

export type ManifestNavTab =
  | 'arena'
  | 'tracker'
  | 'library'
  | 'humanities'
  | 'observatory'
  | 'globe'
  | 'leaderboard'
  | 'profile';

export type ManifestLegalRoute = 'privacy' | 'terms' | 'refund';

export type ManifestHubSection =
  | 'observatory'
  | 'globe'
  | 'arena'
  | 'humanities'
  | 'manifesto'
  | 'leaderboard'
  | 'library';

export type ManifestSeoKind =
  | 'landing'
  | 'intelligence'
  | 'daily-edition'
  | 'prs'
  | 'gs-hub'
  | 'international'
  | 'legal'
  | 'hub';

export type SitemapChangeFreq =
  | 'always'
  | 'hourly'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'never';

export interface CanonicalRouteEntry {
  /** Exact canonical pathname starting with '/'. */
  path: string;
  /** Client router target. */
  client: {
    view: 'landing' | 'app';
    tab?: ManifestNavTab;
    legal?: ManifestLegalRoute;
    manifesto?: boolean;
    metaKey: string;
    /** Whether nested subpaths beneath this prefix are valid routes (e.g. /intelligence/:slug). */
    allowSubpaths?: boolean;
  };
  /** Server SEO rendering classification. */
  seo: {
    kind: ManifestSeoKind;
    hubSection?: ManifestHubSection;
  };
  /** Sitemap generation settings. */
  sitemap: {
    changefreq: SitemapChangeFreq;
    priority: string;
    /** Included in the DB-offline fallback sitemap skeleton. */
    inSkeleton?: boolean;
  };
  /** When set, rendered in the SSR hub footer navigation. */
  footerLabel?: string;
}

export interface ClientOnlyRouteEntry {
  path: string;
  tab: ManifestNavTab;
  metaKey: string;
}

export interface LegacyRedirectEntry {
  /** Legacy source path starting with '/'. */
  from: string;
  /** Canonical destination path starting with '/'. */
  to: string;
  /** Permanent HTTP status code. */
  status: 301;
  /**
   * When true, matches both exact `from` and `${from}/*`, rewriting the prefix to `to`.
   * When false/omitted, matches only the exact `from` path (ignoring trailing slashes).
   */
  preserveSubpath?: boolean;
}

export const CANONICAL_ROUTES: readonly CanonicalRouteEntry[] = [
  {
    path: '/',
    client: { view: 'landing', metaKey: 'home' },
    seo: { kind: 'landing' },
    sitemap: { changefreq: 'daily', priority: '1.0', inSkeleton: true },
    footerLabel: 'Home',
  },
  {
    path: '/intelligence',
    client: { view: 'app', tab: 'tracker', metaKey: 'tracker', allowSubpaths: true },
    seo: { kind: 'intelligence' },
    sitemap: { changefreq: 'hourly', priority: '0.95', inSkeleton: true },
    footerLabel: 'Daily Intelligence',
  },
  {
    path: '/daily-edition',
    client: { view: 'app', tab: 'tracker', metaKey: 'edition', allowSubpaths: true },
    seo: { kind: 'daily-edition' },
    sitemap: { changefreq: 'daily', priority: '0.9', inSkeleton: true },
    footerLabel: 'Daily PIB Edition',
  },
  {
    path: '/prs',
    client: { view: 'app', tab: 'tracker', metaKey: 'prs', allowSubpaths: true },
    seo: { kind: 'prs' },
    sitemap: { changefreq: 'weekly', priority: '0.85', inSkeleton: true },
    footerLabel: 'PRS Vault',
  },
  {
    path: '/arena',
    client: { view: 'app', tab: 'arena', metaKey: 'arena' },
    seo: { kind: 'hub', hubSection: 'arena' },
    sitemap: { changefreq: 'daily', priority: '0.9', inSkeleton: true },
    footerLabel: 'Practice Arena',
  },
  {
    path: '/observatory',
    client: { view: 'app', tab: 'observatory', metaKey: 'observatory' },
    seo: { kind: 'hub', hubSection: 'observatory' },
    sitemap: { changefreq: 'weekly', priority: '0.8', inSkeleton: true },
    footerLabel: 'PYQ Observatory',
  },
  {
    path: '/globe',
    client: { view: 'app', tab: 'globe', metaKey: 'globe', allowSubpaths: true },
    seo: { kind: 'hub', hubSection: 'globe' },
    sitemap: { changefreq: 'weekly', priority: '0.85', inSkeleton: true },
    footerLabel: 'Earth Systems',
  },
  {
    path: '/library',
    client: { view: 'app', tab: 'library', metaKey: 'library' },
    seo: { kind: 'hub', hubSection: 'library' },
    sitemap: { changefreq: 'weekly', priority: '0.85', inSkeleton: true },
    footerLabel: 'Study Library',
  },
  {
    path: '/humanities',
    client: { view: 'app', tab: 'humanities', metaKey: 'humanities', allowSubpaths: true },
    seo: { kind: 'hub', hubSection: 'humanities' },
    sitemap: { changefreq: 'monthly', priority: '0.75', inSkeleton: true },
    footerLabel: 'Humanities',
  },
  {
    path: '/leaderboard',
    client: { view: 'app', tab: 'leaderboard', metaKey: 'leaderboard' },
    seo: { kind: 'hub', hubSection: 'leaderboard' },
    sitemap: { changefreq: 'hourly', priority: '0.7' },
    footerLabel: 'Leaderboard',
  },
  {
    path: '/manifesto',
    client: { view: 'landing', manifesto: true, metaKey: 'manifesto' },
    seo: { kind: 'hub', hubSection: 'manifesto' },
    sitemap: { changefreq: 'monthly', priority: '0.6' },
    footerLabel: 'Manifesto',
  },
  {
    path: '/privacy',
    client: { view: 'landing', legal: 'privacy', metaKey: 'privacy' },
    seo: { kind: 'legal' },
    sitemap: { changefreq: 'monthly', priority: '0.6' },
    footerLabel: 'Privacy',
  },
  {
    path: '/terms',
    client: { view: 'landing', legal: 'terms', metaKey: 'terms' },
    seo: { kind: 'legal' },
    sitemap: { changefreq: 'monthly', priority: '0.6' },
    footerLabel: 'Terms',
  },
  {
    path: '/refund',
    client: { view: 'landing', legal: 'refund', metaKey: 'refund' },
    seo: { kind: 'legal' },
    sitemap: { changefreq: 'monthly', priority: '0.6' },
    footerLabel: 'Refund',
  },
  {
    path: '/intelligence/gs-1',
    client: { view: 'app', tab: 'tracker', metaKey: 'gs1' },
    seo: { kind: 'gs-hub' },
    sitemap: { changefreq: 'daily', priority: '0.9' },
  },
  {
    path: '/intelligence/gs-2',
    client: { view: 'app', tab: 'tracker', metaKey: 'gs2' },
    seo: { kind: 'gs-hub' },
    sitemap: { changefreq: 'daily', priority: '0.9' },
  },
  {
    path: '/intelligence/gs-3',
    client: { view: 'app', tab: 'tracker', metaKey: 'gs3' },
    seo: { kind: 'gs-hub' },
    sitemap: { changefreq: 'daily', priority: '0.9' },
  },
  {
    path: '/intelligence/gs-4',
    client: { view: 'app', tab: 'tracker', metaKey: 'gs4' },
    seo: { kind: 'gs-hub' },
    sitemap: { changefreq: 'daily', priority: '0.9' },
  },
  {
    path: '/intelligence/international',
    client: { view: 'app', tab: 'tracker', metaKey: 'international' },
    seo: { kind: 'international' },
    sitemap: { changefreq: 'daily', priority: '0.9' },
  },
] as const;

/** Authenticated / non-indexed client-only routes. */
export const CLIENT_ONLY_ROUTES: readonly ClientOnlyRouteEntry[] = [
  { path: '/profile', tab: 'profile', metaKey: 'profile' },
] as const;

/**
 * Legacy and duplicate hub aliases consolidated via permanent 301 redirects.
 * Unbuilt routes (/syllabus, /sources) redirect to their live canonical homes
 * until dedicated client views exist.
 */
export const LEGACY_REDIRECTS: readonly LegacyRedirectEntry[] = [
  { from: '/thinkers', to: '/humanities', status: 301, preserveSubpath: true },
  { from: '/earth-systems', to: '/globe', status: 301, preserveSubpath: true },
  { from: '/pillars', to: '/library', status: 301 },
  { from: '/tracker', to: '/intelligence', status: 301 },
  { from: '/brief', to: '/intelligence', status: 301 },
  { from: '/syllabus', to: '/library', status: 301 },
  { from: '/sources', to: '/manifesto', status: 301 },
  { from: '/current-affairs', to: '/intelligence', status: 301 },
  { from: '/news', to: '/intelligence', status: 301, preserveSubpath: true },
] as const;

export function normalizePathname(pathname: string): string {
  const raw = (pathname || '/').trim();
  if (!raw || raw === '/') return '/';
  const withLeadingSlash = raw.startsWith('/') ? raw : `/${raw}`;
  const stripped = withLeadingSlash.replace(/\/+$/, '');
  return (stripped || '/').toLowerCase();
}

export function canonicalUrlFor(routePath: string): string {
  const normalized = routePath === '/' ? '/' : normalizePathname(routePath);
  return `${CANONICAL_ORIGIN}${normalized}`;
}

/**
 * Resolves a legacy alias path to its canonical redirect target, preserving
 * safe query strings when `rawUrl` is provided. Returns `null` if no redirect applies.
 */
export function resolveLegacyRedirect(pathname: string, rawUrl?: string): string | null {
  const normalized = normalizePathname(pathname);
  let targetPath: string | null = null;

  for (const rule of LEGACY_REDIRECTS) {
    if (normalized === rule.from) {
      targetPath = rule.to;
      break;
    }
    if (rule.preserveSubpath && normalized.startsWith(`${rule.from}/`)) {
      // Preserve original casing of the subpath segment after the matched prefix
      const originalPath = (pathname || '/').replace(/\/+$/, '');
      const suffix = originalPath.slice(rule.from.length);
      targetPath = `${rule.to}${suffix}`;
      break;
    }
  }

  if (!targetPath || !targetPath.startsWith('/') || targetPath.startsWith('//')) {
    return null;
  }

  if (rawUrl) {
    const qIdx = rawUrl.indexOf('?');
    if (qIdx >= 0) {
      const qs = rawUrl.slice(qIdx).replace(/[\r\n]/g, '');
      return `${targetPath}${qs}`;
    }
  }

  return targetPath;
}

export function getCanonicalHubRoutes(): Array<{ path: string; hubSection: ManifestHubSection }> {
  return CANONICAL_ROUTES.filter(
    (route): route is CanonicalRouteEntry & { seo: { kind: 'hub'; hubSection: ManifestHubSection } } =>
      route.seo.kind === 'hub' && Boolean(route.seo.hubSection)
  ).map((route) => ({
    path: route.path,
    hubSection: route.seo.hubSection,
  }));
}

export function getSitemapStaticRoutes(): readonly CanonicalRouteEntry[] {
  return CANONICAL_ROUTES;
}

export function buildSitemapSkeletonXml(): string {
  const skeletonEntries = CANONICAL_ROUTES.filter((route) => route.sitemap.inSkeleton);
  const rows = skeletonEntries
    .map(
      (route) =>
        `  <url><loc>${canonicalUrlFor(route.path)}</loc><changefreq>${route.sitemap.changefreq}</changefreq><priority>${route.sitemap.priority}</priority></url>`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows}\n</urlset>`;
}

export function getSsrFooterLinks(): Array<{ path: string; label: string }> {
  return CANONICAL_ROUTES.filter((route) => Boolean(route.footerLabel)).map((route) => ({
    path: route.path,
    label: route.footerLabel as string,
  }));
}
