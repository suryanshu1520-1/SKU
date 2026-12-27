/**
 * Staged PYQ research batch schema types and pure validator for
 * `content/staging/pyq-research/`.
 *
 * Enforces the Zero-Hallucination Gate:
 *  - `verification_status` defaults to `"needs_human_key_check"`.
 *  - `"verified_human_signoff"` requires an explicit human signoff record
 *    and valid SHA-256 official key receipts.
 *  - No item with `key_receipt.authority === 'official-final'` may lack a
 *    key letter, `source_ref_sha256`, or `paper_series_join`.
 */
import {
  BOOKLET_SERIES,
  EXPLANATION_PROVENANCES,
  KEY_AUTHORITIES,
  OPTION_KEYS,
  REVIEW_STATES,
  type BookletSeries,
  type ExplanationProvenance,
  type KeyAuthority,
  type OptionKey,
  type ReviewState,
} from '../../../server-lib/qbank/types.js';

export const STAGING_SCHEMA_VERSION = '1.0.0' as const;

export const VERIFICATION_STATUSES = [
  'needs_human_key_check',
  'verified_human_signoff',
  'rejected',
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const DEFAULT_VERIFICATION_STATUS: VerificationStatus = 'needs_human_key_check';

const SHA256_RE = /^[0-9a-f]{64}$/;
const PAPER_SLUG_RE = /^20[12][0-9]-(GS-1|GS-2)$/;

export interface KeyVerificationReceipt {
  source_document_id: string;
  source_url: string;
  sha256: string;
  retrieved_at: string;
  booklet_series: BookletSeries;
  authority: Exclude<KeyAuthority, 'disputed' | 'not-applicable'>;
  paper_series_join: string;
}

export interface BatchSignoff {
  reviewer: string;
  reviewed_at: string;
  notes: string;
  pr_url?: string;
}

export interface StagedPyqItem {
  canonical_id: string;
  question_number: number;
  official_booklet_series: BookletSeries | null;
  official_question_number: number | null;
  verification_status: VerificationStatus;
  key_receipt: {
    authority: Exclude<KeyAuthority, 'not-applicable'>;
    key: OptionKey | null;
    accepted_keys?: OptionKey[] | null;
    source_ref_sha256?: string | null;
    paper_series_join?: string | null;
  };
  explanation: {
    provenance: ExplanationProvenance;
    review_state: ReviewState;
    reviewed_at?: string | null;
    text: string | null;
    distractor_explanations: Partial<Record<OptionKey, string | null>>;
    source_refs?: string[];
  };
}

export interface StagedPyqBatch {
  schema_version: typeof STAGING_SCHEMA_VERSION;
  paper_slug: string;
  exam: 'UPSC_CSE';
  stage: 'Prelims';
  year: number;
  paper: 'GS-1' | 'GS-2';
  verification_status: VerificationStatus;
  key_verification_receipts: KeyVerificationReceipt[];
  signoff?: BatchSignoff | null;
  items: StagedPyqItem[];
}

export interface StagedBatchValidationResult {
  ok: boolean;
  errors: Array<{ field: string; message: string }>;
}

export function createEmptyStagedBatch(year: number, paper: 'GS-1' | 'GS-2'): StagedPyqBatch {
  return {
    schema_version: STAGING_SCHEMA_VERSION,
    paper_slug: `${year}-${paper}`,
    exam: 'UPSC_CSE',
    stage: 'Prelims',
    year,
    paper,
    verification_status: DEFAULT_VERIFICATION_STATUS,
    key_verification_receipts: [],
    signoff: null,
    items: [],
  };
}

export function validateStagedBatch(batch: unknown): StagedBatchValidationResult {
  const errors: Array<{ field: string; message: string }> = [];
  const push = (field: string, message: string) => errors.push({ field, message });

  if (!batch || typeof batch !== 'object' || Array.isArray(batch)) {
    return { ok: false, errors: [{ field: 'root', message: 'Batch must be a JSON object' }] };
  }

  const b = batch as Record<string, any>;

  if (b.schema_version !== STAGING_SCHEMA_VERSION) {
    push('schema_version', `must be '${STAGING_SCHEMA_VERSION}'`);
  }
  if (typeof b.paper_slug !== 'string' || !PAPER_SLUG_RE.test(b.paper_slug)) {
    push('paper_slug', `invalid paper_slug: ${b.paper_slug}`);
  }
  if (b.exam !== 'UPSC_CSE') push('exam', `invalid exam: ${b.exam}`);
  if (b.stage !== 'Prelims') push('stage', `invalid stage: ${b.stage}`);
  if (!Number.isInteger(b.year) || b.year < 2011 || b.year > 2026) {
    push('year', `invalid year: ${b.year}`);
  }
  if (b.paper !== 'GS-1' && b.paper !== 'GS-2') {
    push('paper', `invalid paper: ${b.paper}`);
  }
  if (b.paper_slug && b.year && b.paper && b.paper_slug !== `${b.year}-${b.paper}`) {
    push('paper_slug', `must match year-paper (${b.year}-${b.paper})`);
  }
  if (
    typeof b.verification_status !== 'string' ||
    !(VERIFICATION_STATUSES as readonly string[]).includes(b.verification_status)
  ) {
    push('verification_status', `invalid verification_status: ${b.verification_status}`);
  }

  if (!Array.isArray(b.key_verification_receipts)) {
    push('key_verification_receipts', 'must be an array');
  } else {
    for (const [idx, rec] of b.key_verification_receipts.entries()) {
      const p = `key_verification_receipts[${idx}]`;
      if (!rec || typeof rec !== 'object') {
        push(p, 'must be an object');
        continue;
      }
      if (typeof rec.source_document_id !== 'string' || !rec.source_document_id.trim()) {
        push(`${p}.source_document_id`, 'required');
      }
      if (typeof rec.source_url !== 'string' || !rec.source_url.trim()) {
        push(`${p}.source_url`, 'required');
      }
      if (typeof rec.sha256 !== 'string' || !SHA256_RE.test(rec.sha256)) {
        push(`${p}.sha256`, 'must be a 64-character lowercase hex SHA-256');
      }
      if (
        typeof rec.booklet_series !== 'string' ||
        !(BOOKLET_SERIES as readonly string[]).includes(rec.booklet_series)
      ) {
        push(`${p}.booklet_series`, `invalid booklet_series: ${rec.booklet_series}`);
      }
      if (
        typeof rec.authority !== 'string' ||
        !(KEY_AUTHORITIES as readonly string[]).includes(rec.authority)
      ) {
        push(`${p}.authority`, `invalid authority: ${rec.authority}`);
      }
      if (typeof rec.paper_series_join !== 'string' || rec.paper_series_join.trim().length < 5) {
        push(`${p}.paper_series_join`, 'must be a descriptive note (>= 5 chars)');
      }
    }
  }

  if (b.verification_status === 'verified_human_signoff') {
    if (!b.signoff || typeof b.signoff !== 'object') {
      push('signoff', 'verified_human_signoff requires a signoff object');
    } else {
      if (typeof b.signoff.reviewer !== 'string' || b.signoff.reviewer.trim().length < 2) {
        push('signoff.reviewer', 'required for verified_human_signoff');
      }
      if (typeof b.signoff.reviewed_at !== 'string' || b.signoff.reviewed_at.trim().length < 10) {
        push('signoff.reviewed_at', 'required ISO timestamp for verified_human_signoff');
      }
      if (typeof b.signoff.notes !== 'string' || b.signoff.notes.trim().length < 10) {
        push('signoff.notes', 'required (>= 10 chars) for verified_human_signoff');
      }
    }
  }

  if (!Array.isArray(b.items)) {
    push('items', 'must be an array');
  } else {
    for (const [idx, item] of b.items.entries()) {
      const p = `items[${idx}]`;
      if (!item || typeof item !== 'object') {
        push(p, 'must be an object');
        continue;
      }
      if (typeof item.canonical_id !== 'string' || !item.canonical_id.trim()) {
        push(`${p}.canonical_id`, 'required');
      }
      if (!Number.isInteger(item.question_number) || item.question_number < 1) {
        push(`${p}.question_number`, 'must be a positive integer');
      }
      if (
        item.official_booklet_series != null &&
        !(BOOKLET_SERIES as readonly string[]).includes(item.official_booklet_series)
      ) {
        push(`${p}.official_booklet_series`, `invalid: ${item.official_booklet_series}`);
      }
      if (
        item.official_question_number != null &&
        (!Number.isInteger(item.official_question_number) || item.official_question_number < 1)
      ) {
        push(`${p}.official_question_number`, 'must be a positive integer or null');
      }
      if (
        typeof item.verification_status !== 'string' ||
        !(VERIFICATION_STATUSES as readonly string[]).includes(item.verification_status)
      ) {
        push(`${p}.verification_status`, `invalid: ${item.verification_status}`);
      }

      const kr = item.key_receipt;
      if (!kr || typeof kr !== 'object') {
        push(`${p}.key_receipt`, 'required');
      } else {
        if (
          typeof kr.authority !== 'string' ||
          !(KEY_AUTHORITIES as readonly string[]).includes(kr.authority)
        ) {
          push(`${p}.key_receipt.authority`, `invalid: ${kr.authority}`);
        }
        if (kr.key != null && !(OPTION_KEYS as readonly string[]).includes(kr.key)) {
          push(`${p}.key_receipt.key`, `invalid: ${kr.key}`);
        }
        if (kr.authority === 'official-final') {
          if (kr.key == null) {
            push(`${p}.key_receipt.key`, 'official-final requires a key letter');
          }
          if (typeof kr.source_ref_sha256 !== 'string' || !SHA256_RE.test(kr.source_ref_sha256)) {
            push(`${p}.key_receipt.source_ref_sha256`, 'official-final requires 64-hex sha256');
          }
          if (typeof kr.paper_series_join !== 'string' || kr.paper_series_join.trim().length < 5) {
            push(`${p}.key_receipt.paper_series_join`, 'official-final requires paper_series_join');
          }
        }
        if (kr.authority === 'unavailable' && kr.key != null) {
          push(`${p}.key_receipt.key`, 'unavailable key must be null');
        }
      }

      const ex = item.explanation;
      if (!ex || typeof ex !== 'object') {
        push(`${p}.explanation`, 'required');
      } else {
        if (
          typeof ex.provenance !== 'string' ||
          !(EXPLANATION_PROVENANCES as readonly string[]).includes(ex.provenance)
        ) {
          push(`${p}.explanation.provenance`, `invalid: ${ex.provenance}`);
        }
        if (
          typeof ex.review_state !== 'string' ||
          !(REVIEW_STATES as readonly string[]).includes(ex.review_state)
        ) {
          push(`${p}.explanation.review_state`, `invalid: ${ex.review_state}`);
        }
        if (
          ex.review_state === 'approved' &&
          item.verification_status === 'needs_human_key_check'
        ) {
          push(
            `${p}.explanation.review_state`,
            'cannot mark explanation approved while item verification_status is needs_human_key_check'
          );
        }
        if (
          !ex.distractor_explanations ||
          typeof ex.distractor_explanations !== 'object' ||
          Array.isArray(ex.distractor_explanations)
        ) {
          push(`${p}.explanation.distractor_explanations`, 'must be an object');
        }
      }
    }
  }

  return { ok: errors.length === 0, errors };
}
