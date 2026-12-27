/**
 * The one switch for contributions. Set it to false and the site stays free for everyone,
 * the support panel and its buttons disappear, and the server refuses to open a payment.
 */
export const SUPPORT_OPEN: boolean = false;

/** Whole rupees. The browser offers these limits and the server enforces them. */
export const SUPPORT_MIN = 10;
export const SUPPORT_MAX = 50_000;
export const SUPPORT_SUGGESTED = [99, 399, 999] as const;
export const SUPPORT_DEFAULT = 399;

/** Marks a Razorpay order as a contribution, so it is never read as a seat purchase. */
export const SUPPORT_PURPOSE = 'support';

export const SUPPORT_EMAIL = 'support@tark.live';
export const SUPPORT_RECEIPT_STORAGE_KEY = 'tark_last_support_receipt';
export const SUPPORT_REFUND_WINDOW_DAYS = 7;
const SUPPORT_REFUND_WINDOW_MS = SUPPORT_REFUND_WINDOW_DAYS * 24 * 60 * 60 * 1000;

export interface SupportReceipt {
  payment_id: string;
  amount: number;
  timestamp: number;
}

export const formatRupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

/** Returns whole rupees within the limits, or null for anything else. */
export function parseSupportAmount(value: unknown): number | null {
  const amount = typeof value === 'number' ? value : typeof value === 'string' && /^\d{1,6}$/.test(value.trim()) ? Number(value.trim()) : NaN;
  return Number.isInteger(amount) && amount >= SUPPORT_MIN && amount <= SUPPORT_MAX ? amount : null;
}

/** Saves the latest verified contribution receipt so contributors can recover their payment ID within 7 days. */
export function saveSupportReceipt(receipt: SupportReceipt): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(SUPPORT_RECEIPT_STORAGE_KEY, JSON.stringify(receipt));
    return true;
  } catch {
    return false;
  }
}

/** Reads the latest verified receipt if it was saved within the 7-day refund window. */
export function readSupportReceipt(now = Date.now()): SupportReceipt | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SUPPORT_RECEIPT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SupportReceipt> | null;
    if (
      !parsed ||
      typeof parsed.payment_id !== 'string' ||
      !parsed.payment_id.trim() ||
      typeof parsed.amount !== 'number' ||
      !Number.isFinite(parsed.amount) ||
      typeof parsed.timestamp !== 'number' ||
      !Number.isFinite(parsed.timestamp)
    ) {
      return null;
    }
    if (now - parsed.timestamp > SUPPORT_REFUND_WINDOW_MS) return null;
    return {
      payment_id: parsed.payment_id.trim(),
      amount: parsed.amount,
      timestamp: parsed.timestamp,
    };
  } catch {
    return null;
  }
}

/** Copies text to the clipboard when available, returning false without throwing in restricted contexts. */
export async function copyTextSafely(text: string): Promise<boolean> {
  try {
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard || typeof clipboard.writeText !== 'function') return false;
    await clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export interface QuestionReportInput {
  questionId: string | number;
  subjectCategory?: string | null;
  examOriginTag?: string | null;
}

export interface QuestionReportDetails {
  subject: string;
  body: string;
  text: string;
  mailtoHref: string;
}

/** Builds pre-filled email and clipboard details for reporting a question issue. */
export function buildQuestionReport({ questionId, subjectCategory, examOriginTag }: QuestionReportInput): QuestionReportDetails {
  const id = String(questionId).trim();
  const category = subjectCategory?.trim() || 'Unspecified';
  const origin = examOriginTag?.trim() || 'Unspecified';
  const subject = `Question issue: ${id}`;
  const lines = [
    `Question ID: ${id}`,
    `Subject category: ${category}`,
    `Exam origin: ${origin}`,
    '',
    'Describe the issue (wrong key, typo, outdated fact, or formatting):',
  ];
  const body = lines.join('\n');
  const text = `Email: ${SUPPORT_EMAIL}\nSubject: ${subject}\n${lines.slice(0, 3).join('\n')}`;
  const mailtoHref = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, body, text, mailtoHref };
}
