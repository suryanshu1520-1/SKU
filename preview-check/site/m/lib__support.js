import './react.js';
/**
 * The one switch for contributions. Set it to false and the site stays free for everyone,
 * the support panel and its buttons disappear, and the server refuses to open a payment.
 */
export let SUPPORT_OPEN = false; export const setSupportOpen = v => { SUPPORT_OPEN = v; };
/** Whole rupees. The browser offers these limits and the server enforces them. */
export const SUPPORT_MIN = 10;
export const SUPPORT_MAX = 50_000;
export const SUPPORT_SUGGESTED = [99, 399, 999];
export const SUPPORT_DEFAULT = 399;
/** Marks a Razorpay order as a contribution, so it is never read as a seat purchase. */
export const SUPPORT_PURPOSE = 'support';
export const formatRupees = (amount) => `₹${amount.toLocaleString('en-IN')}`;
/** Returns whole rupees within the limits, or null for anything else. */
export function parseSupportAmount(value) {
    const amount = typeof value === 'number' ? value : typeof value === 'string' && /^\d{1,6}$/.test(value.trim()) ? Number(value.trim()) : NaN;
    return Number.isInteger(amount) && amount >= SUPPORT_MIN && amount <= SUPPORT_MAX ? amount : null;
}
