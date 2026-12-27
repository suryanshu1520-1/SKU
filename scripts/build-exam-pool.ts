/**
 * Rebuilds `server-lib/exam/data/gs1ExamPool.ts` strictly from canonical QBank
 * records (`qbank_questions` + `qbank_keys` + `qbank_discrepancies` + `qbank_explanations`)
 * that pass `deriveEligibility` with `scored = true` and `key.authority = 'official-final'`.
 *
 * Usage:
 *   npx tsx scripts/build-exam-pool.ts
 *   npx tsx scripts/build-exam-pool.ts --input /path/to/canonical/questions.jsonl
 */
import '../server-lib/load-env.js';
import fs from 'node:fs';
import path from 'node:path';
import {
  EXAM_SUBJECTS,
  type ExamSubject,
  type ItemFormat,
  type OptionKey,
  type PoolItem,
} from '../server-lib/exam/types.js';
import {
  fetchCanonicalQBankRecords,
  hasCompleteValidOptions,
  type CanonicalPYQRecord,
} from '../server-lib/qbank/adapter.js';
import type { QuestionRecord } from '../server-lib/qbank/types.js';
import { deriveEligibility } from '../server-lib/qbank/validators.js';

const VALID_KEYS = new Set<string>(['A', 'B', 'C', 'D']);

export function mapTopicToExamSubject(topic: string | null | undefined): ExamSubject {
  const raw = (topic || '').trim();
  if ((EXAM_SUBJECTS as readonly string[]).includes(raw)) {
    return raw as ExamSubject;
  }
  const lower = raw.toLowerCase();
  if (lower.includes('econom') || lower.includes('finance') || lower.includes('fiscal') || lower.includes('monetary')) {
    return 'Economy';
  }
  if (lower.includes('environ') || lower.includes('ecolog') || lower.includes('wildlife') || lower.includes('biodiversity')) {
    return 'Environment';
  }
  if (lower.includes('geograph') || lower.includes('agricultur') || lower.includes('climate')) {
    return 'Geography';
  }
  if (lower.includes('histor') || lower.includes('culture') || lower.includes('ancient') || lower.includes('medieval') || lower.includes('art')) {
    return 'History';
  }
  if (lower.includes('polity') || lower.includes('governance') || lower.includes('constitution') || lower.includes('international')) {
    return 'Polity';
  }
  return 'General Studies';
}

export function detectPoolFormat(normStem: string, normOptions: [string, string, string, string]): ItemFormat {
  if (
    /\bhow many of the\b/i.test(normStem) ||
    /^(only one|only two|only three|all three|all four|none of the)\b/i.test(normOptions[0])
  ) {
    return 'howmany';
  }
  if (/\bStatement[- ]?I\b/.test(normStem) && /\bStatement[- ]?II\b/.test(normStem)) {
    return 'assertion';
  }
  if (/^\s*\|.*\|\s*$/m.test(normStem) || /\bfollowing pairs\b/i.test(normStem)) {
    return 'pairs';
  }
  if ((normStem.match(/^\s*\d{1,2}[.)]\s+\S/gm) ?? []).length >= 2) {
    return 'statements';
  }
  return 'single';
}

/**
 * Pure builder: filters canonical QBank records to GS-1 Prelims items that pass
 * `deriveEligibility` with `scored === true`, `key_authority === 'official-final'`,
 * zero `withdrawn` rows, 4 complete non-placeholder options, and public explanations only.
 */
export function buildCanonicalGs1Pool(records: CanonicalPYQRecord[]): PoolItem[] {
  const seenDedupeKeys = new Set<string>();
  const keptItems: PoolItem[] = [];

  for (const rec of records) {
    // Strictly Prelims GS-1
    if (rec.stage !== 'Prelims' || rec.paper !== 'GS-1') continue;

    // Strictly scored + official-final + never withdrawn
    if (rec.eligibility.scored !== true) continue;
    if (rec.key_authority !== 'official-final') continue;
    if (rec.key_status !== 'verified' || rec.correct_option === null) continue;
    if (!VALID_KEYS.has(rec.correct_option)) continue;

    // Rule 1: unknown year must never default to a fallback year
    if (rec.year == null || !Number.isInteger(rec.year)) continue;

    // Must have 4 complete, non-placeholder options
    if (!hasCompleteValidOptions(rec.options)) continue;

    const fullStem = [
      rec.passage ? `${rec.passage}\n\n` : '',
      rec.stem,
      rec.statements && rec.statements.length > 0 ? `\n\n${rec.statements.join('\n')}` : '',
    ]
      .join('')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/[ \t]+$/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    if (fullStem.length < 20) continue;

    // Order options a, b, c, d deterministically
    const optByKey = new Map(rec.options.map((o) => [o.key, o.text.trim()]));
    const normOptions: [string, string, string, string] = [
      optByKey.get('a') || '',
      optByKey.get('b') || '',
      optByKey.get('c') || '',
      optByKey.get('d') || '',
    ];
    if (normOptions.some((o) => o.length === 0)) continue;

    // Dedupe by normalized stem prefix
    const dedupeKey = fullStem.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 120);
    if (seenDedupeKeys.has(dedupeKey)) continue;
    seenDedupeKeys.add(dedupeKey);

    const subject = mapTopicToExamSubject(rec.topic);
    const format = detectPoolFormat(fullStem, normOptions);
    // Only public explanations are included; internal_only rows stay empty
    const explanation = (rec.public_explanation || '').trim();

    keptItems.push({
      id: rec.canonical_id,
      year: rec.year,
      subject,
      format,
      stem: fullStem,
      options: normOptions,
      key: rec.correct_option as OptionKey,
      explanation,
    });
  }

  keptItems.sort((a, b) => {
    if (a.year !== b.year) return a.year - b.year;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  return keptItems;
}

/**
 * Converts a canonical QuestionRecord JSONL line into a CanonicalPYQRecord after
 * running `deriveEligibility` directly.
 */
export function questionRecordToCanonical(q: QuestionRecord): CanonicalPYQRecord {
  const eligibility = deriveEligibility(q);
  const authority = q.key.authority;
  const keyUpper =
    eligibility.scored && authority === 'official-final' && q.key.key
      ? (q.key.key.toUpperCase() as OptionKey)
      : null;

  return {
    release_id: 'jsonl-import',
    canonical_id: q.canonical_id,
    year: Number.isInteger(q.identity.year) ? q.identity.year : null,
    stage: q.identity.stage,
    paper: q.identity.paper,
    booklet_series: q.identity.booklet_series ?? null,
    question_number: q.identity.question_number,
    stem: q.text.stem,
    statements: q.text.statements ?? null,
    passage: q.text.passage ?? null,
    options: q.text.options,
    figures: q.text.figures ?? null,
    instruction_refs: q.text.instruction_refs ?? null,
    format: q.classification.format ?? null,
    topic: q.classification.topic ?? null,
    difficulty: q.classification.difficulty ?? null,
    status: q.status,
    eligibility,
    eligibility_tier: eligibility.scored ? 'scored' : 'reference_only',
    key_authority: authority,
    key_status:
      authority === 'withdrawn'
        ? 'withdrawn'
        : eligibility.scored && keyUpper
          ? 'verified'
          : 'key_unavailable',
    correct_option: keyUpper,
    accepted_keys:
      eligibility.scored && Array.isArray(q.key.accepted_keys) && q.key.accepted_keys.length >= 2
        ? (q.key.accepted_keys.map((k) => k.toUpperCase()) as OptionKey[])
        : null,
    // JSONL explanations are internal_only unless editorial review approved them
    public_explanation:
      q.explanation.review_state === 'approved' && q.explanation.text
        ? q.explanation.text.trim()
        : null,
    discrepancies: q.discrepancies,
  };
}

async function runCli(): Promise<void> {
  const inputIdx = process.argv.indexOf('--input');
  const inputFile = inputIdx >= 0 ? process.argv[inputIdx + 1] : undefined;
  const outputPath = path.join(process.cwd(), 'server-lib', 'exam', 'data', 'gs1ExamPool.ts');

  let records: CanonicalPYQRecord[];
  if (inputFile) {
    const lines = fs.readFileSync(inputFile, 'utf8').split('\n').filter((l) => l.trim());
    records = lines.map((l) => questionRecordToCanonical(JSON.parse(l) as QuestionRecord));
  } else {
    records = await fetchCanonicalQBankRecords({
      scoredOnly: true,
      paper: 'GS-1',
      bypassCache: true,
    });
  }

  const keptItems = buildCanonicalGs1Pool(records);
  if (keptItems.length === 0) {
    console.error(
      'No scored canonical GS-1 records found. Ensure SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY are set or pass --input <canonical-questions.jsonl>.'
    );
    process.exit(1);
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const outputContent = `// GENERATED by scripts/build-exam-pool.ts from canonical qbank_* records. Do not edit by hand.
// Re-generate: npx tsx scripts/build-exam-pool.ts
import type { PoolItem } from '../types.js';

export const GS1_EXAM_POOL: readonly PoolItem[] = ${JSON.stringify(keptItems, null, 2)};
`;
  fs.writeFileSync(outputPath, outputContent, 'utf8');

  const bySubject: Record<string, number> = {};
  const byYear: Record<string, number> = {};
  const byFormat: Record<string, number> = {};
  const byKey: Record<string, number> = {};
  for (const item of keptItems) {
    bySubject[item.subject] = (bySubject[item.subject] ?? 0) + 1;
    byYear[String(item.year)] = (byYear[String(item.year)] ?? 0) + 1;
    byFormat[item.format] = (byFormat[item.format] ?? 0) + 1;
    byKey[item.key] = (byKey[item.key] ?? 0) + 1;
  }

  const sortObj = (obj: Record<string, number>) => {
    const sorted: Record<string, number> = {};
    for (const k of Object.keys(obj).sort()) sorted[k] = obj[k];
    return sorted;
  };

  console.log(
    JSON.stringify({
      source: inputFile ? `jsonl:${inputFile}` : 'supabase:qbank_*',
      total: keptItems.length,
      bySubject: sortObj(bySubject),
      byYear: sortObj(byYear),
      byFormat: sortObj(byFormat),
      byKey: sortObj(byKey),
      firstId: keptItems[0]?.id ?? null,
      lastId: keptItems[keptItems.length - 1]?.id ?? null,
    })
  );
}

const isMainModule =
  process.argv[1] &&
  (process.argv[1].endsWith('build-exam-pool.ts') || process.argv[1].endsWith('build-exam-pool.js'));

if (isMainModule) {
  runCli().catch((err) => {
    console.error('build-exam-pool failed:', err);
    process.exit(1);
  });
}
