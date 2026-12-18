/**
 * Whether a citation points only at a publisher's front page (or nowhere), so the figure it
 * backs cannot be checked from the link. The UI says so rather than implying a deep citation.
 */
export function isShallowCitation(url: string | undefined | null): boolean {
  if (!url) return true;
  if (/^https?:\/\/(dx\.)?doi\.org\//i.test(url)) return false;
  try {
    const u = new URL(url);
    return (u.pathname === '/' || u.pathname === '') && !u.search;
  } catch {
    return true;
  }
}

export const SHALLOW_CITATION_NOTE = 'Links to the publisher’s front page, not the page with this figure.';
