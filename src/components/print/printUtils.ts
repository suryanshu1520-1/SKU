/**
 * Utilities for formatting print-to-PDF document titles and dates.
 */

const UNSAFE_FILENAME_CHARS = /[<>:"/\\|?*\x00-\x1f]+/g;

/**
 * Builds a clean, filesystem-safe suggested PDF filename (used as `document.title`
 * during `window.print()`).
 */
export function formatPrintFilename(
  parts: Array<string | null | undefined>,
  maxLength = 110,
): string {
  const cleaned = parts
    .map((part) => (part ?? '').replace(UNSAFE_FILENAME_CHARS, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  if (cleaned.length === 0) return 'Tark Revision Notes';

  const joined = cleaned.join(' - ');
  if (joined.length <= maxLength) return joined;

  const truncated = joined.slice(0, maxLength - 1).replace(/[\s\-–—]+$/, '');
  return `${truncated}…`;
}

/**
 * Formats an ISO date string or Date into a readable Indian-standard print date
 * (e.g. "26 Dec 2026"), returning an empty string for invalid inputs.
 */
export function formatPrintDate(value?: string | Date | null): string {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return typeof value === 'string' ? value : '';
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

/**
 * Formats an ISO date string or Date into YYYY-MM-DD in Asia/Kolkata for filenames.
 */
export function formatFilenameDate(value?: string | Date | null): string {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim();
  }
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  return year && month && day ? `${year}-${month}-${day}` : '';
}
