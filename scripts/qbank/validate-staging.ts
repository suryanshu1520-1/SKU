/**
 * Staging gate validator for `content/staging/pyq-research/`.
 *
 * Enforces:
 *   1. `content/staging/pyq-research/README.md` and `schema.json` exist.
 *   2. Every staged `.json` / `.jsonl` file in `content/staging/pyq-research/`
 *      (excluding `schema.json`) carries `verification_status: "needs_human_key_check"`
 *      at the batch level and on every item, never claims `key_authority: "official-final"`,
 *      and has valid required fields.
 *   3. Zero leakage of `content/staging/pyq-research/` into `dist/`, `public/`,
 *      `vercel.json` `includeFiles`, or `server-lib/seo/sitemap.ts`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { STAGING_SCHEMA_VERSION, validateStagedBatch } from './final/staging.js';

export interface StagingValidationResult {
  ok: boolean;
  checkedFiles: number;
  errors: string[];
}

const REQUIRED_STATUS = 'needs_human_key_check';
const FORBIDDEN_STAGED_AUTHORITIES = new Set(['official-final']);
const ALLOWED_STAGED_AUTHORITIES = new Set([
  'unavailable',
  'secondary-claimed',
  'official-provisional',
  'disputed',
  'not-applicable',
]);
const ALLOWED_PAPERS = new Set(['GS-1', 'GS-2', 'GS-M1', 'GS-M2', 'GS-M3', 'GS-M4', 'Essay']);

function walkFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

export function validateStagedBatchObject(
  data: any,
  relPath: string
): string[] {
  const errors: string[] = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return [`${relPath}: root must be a JSON object`];
  }

  if (data.verification_status !== REQUIRED_STATUS) {
    errors.push(
      `${relPath}: verification_status must be "${REQUIRED_STATUS}", got ${JSON.stringify(data.verification_status)}`
    );
  }
  if (typeof data.batch_id !== 'string' || data.batch_id.trim().length < 3) {
    errors.push(`${relPath}: missing or invalid batch_id`);
  }
  if (typeof data.created_at !== 'string' || Number.isNaN(Date.parse(data.created_at))) {
    errors.push(`${relPath}: missing or invalid ISO created_at timestamp`);
  }
  if (typeof data.source_notes !== 'string' || data.source_notes.trim().length < 5) {
    errors.push(`${relPath}: missing or too short source_notes`);
  }
  if (!Array.isArray(data.items)) {
    errors.push(`${relPath}: items must be an array`);
    return errors;
  }

  for (let i = 0; i < data.items.length; i++) {
    const item = data.items[i];
    const prefix = `${relPath}: items[${i}]`;
    if (!item || typeof item !== 'object') {
      errors.push(`${prefix} must be an object`);
      continue;
    }
    if (item.verification_status !== REQUIRED_STATUS) {
      errors.push(
        `${prefix}.verification_status must be "${REQUIRED_STATUS}", got ${JSON.stringify(item.verification_status)}`
      );
    }
    if (typeof item.draft_id !== 'string' || item.draft_id.trim().length < 3) {
      errors.push(`${prefix}.draft_id is missing or invalid`);
    }
    if (item.exam !== 'UPSC_CSE') {
      errors.push(`${prefix}.exam must be "UPSC_CSE"`);
    }
    if (item.stage !== 'Prelims' && item.stage !== 'Mains') {
      errors.push(`${prefix}.stage must be "Prelims" or "Mains"`);
    }
    if (!ALLOWED_PAPERS.has(item.paper)) {
      errors.push(`${prefix}.paper invalid: ${JSON.stringify(item.paper)}`);
    }
    if (typeof item.stem !== 'string' || item.stem.trim().length < 10) {
      errors.push(`${prefix}.stem must be at least 10 characters`);
    }
    if (!Array.isArray(item.options)) {
      errors.push(`${prefix}.options must be an array`);
    }
    if (FORBIDDEN_STAGED_AUTHORITIES.has(item.key_authority)) {
      errors.push(`${prefix}.key_authority cannot be "official-final" inside staging`);
    } else if (!ALLOWED_STAGED_AUTHORITIES.has(item.key_authority)) {
      errors.push(`${prefix}.key_authority invalid: ${JSON.stringify(item.key_authority)}`);
    }
    if (
      item.claimed_key !== null &&
      !['a', 'b', 'c', 'd'].includes(String(item.claimed_key))
    ) {
      errors.push(`${prefix}.claimed_key must be 'a'|'b'|'c'|'d' or null`);
    }
  }

  return errors;
}

export function validateStagingDirectory(options: {
  rootDir?: string;
  stagingDir?: string;
  distDir?: string;
} = {}): StagingValidationResult {
  const rootDir = options.rootDir ?? process.cwd();
  const stagingDir =
    options.stagingDir ?? path.join(rootDir, 'content', 'staging', 'pyq-research');
  const distDir = options.distDir ?? path.join(rootDir, 'dist');
  const errors: string[] = [];

  if (!fs.existsSync(stagingDir)) {
    return {
      ok: false,
      checkedFiles: 0,
      errors: [`Missing staging directory: ${stagingDir}`],
    };
  }

  const readmePath = path.join(stagingDir, 'README.md');
  const schemaPath = path.join(stagingDir, 'schema.json');
  if (!fs.existsSync(readmePath)) {
    errors.push(`Missing required file: ${path.relative(rootDir, readmePath)}`);
  }
  if (!fs.existsSync(schemaPath)) {
    errors.push(`Missing required file: ${path.relative(rootDir, schemaPath)}`);
  } else {
    try {
      const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
      const statusProp = schema?.properties?.verification_status;
      const enforcesRequiredStatus =
        statusProp?.const === REQUIRED_STATUS || statusProp?.default === REQUIRED_STATUS;
      if (!enforcesRequiredStatus) {
        errors.push(`schema.json must enforce verification_status default/const = "${REQUIRED_STATUS}"`);
      }
    } catch (e: any) {
      errors.push(`schema.json is not valid JSON: ${e?.message || e}`);
    }
  }

  const files = walkFiles(stagingDir);
  const stagedBatchIds: string[] = [];
  let checkedFiles = 0;

  for (const fullPath of files) {
    const base = path.basename(fullPath);
    if (base === 'README.md' || base === 'schema.json') continue;

    const relPath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
    if (fullPath.endsWith('.json')) {
      checkedFiles++;
      try {
        const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
        if (parsed && typeof parsed === 'object' && parsed.schema_version === STAGING_SCHEMA_VERSION) {
          const res = validateStagedBatch(parsed);
          if (!res.ok) {
            for (const err of res.errors) {
              errors.push(`${relPath}: ${err.field}: ${err.message}`);
            }
          }
          if (typeof parsed.paper_slug === 'string') stagedBatchIds.push(parsed.paper_slug);
        } else {
          errors.push(...validateStagedBatchObject(parsed, relPath));
          if (typeof parsed?.batch_id === 'string') stagedBatchIds.push(parsed.batch_id);
        }
      } catch (e: any) {
        errors.push(`${relPath}: invalid JSON (${e?.message || e})`);
      }
    } else if (fullPath.endsWith('.jsonl')) {
      checkedFiles++;
      const lines = fs.readFileSync(fullPath, 'utf8').split('\n');
      for (let idx = 0; idx < lines.length; idx++) {
        const line = lines[idx].trim();
        if (!line) continue;
        try {
          const parsed = JSON.parse(line);
          if (parsed.verification_status !== REQUIRED_STATUS) {
            errors.push(
              `${relPath}:${idx + 1}: verification_status must be "${REQUIRED_STATUS}", got ${JSON.stringify(parsed.verification_status)}`
            );
          }
          if (FORBIDDEN_STAGED_AUTHORITIES.has(parsed.key_authority)) {
            errors.push(`${relPath}:${idx + 1}: key_authority cannot be "official-final" in staging`);
          }
        } catch (e: any) {
          errors.push(`${relPath}:${idx + 1}: invalid JSONL (${e?.message || e})`);
        }
      }
    }
  }

  // Verify zero leakage into dist/
  if (fs.existsSync(distDir)) {
    const distFiles = walkFiles(distDir);
    for (const df of distFiles) {
      const rel = path.relative(distDir, df).replace(/\\/g, '/');
      if (rel.includes('pyq-research') || rel.includes('staging')) {
        errors.push(`Staging artifact leaked into dist/: ${rel}`);
      }
      if (df.endsWith('.cjs') || df.endsWith('.js') || df.endsWith('.html')) {
        const content = fs.readFileSync(df, 'utf8');
        if (content.includes('content/staging/pyq-research')) {
          errors.push(`dist/${rel} references content/staging/pyq-research`);
        }
        for (const bid of stagedBatchIds) {
          if (bid && content.includes(bid)) {
            errors.push(`Staged batch "${bid}" leaked into dist/${rel}`);
          }
        }
      }
    }
  }

  // Verify zero leakage into public/
  const publicDir = path.join(rootDir, 'public');
  if (fs.existsSync(publicDir)) {
    for (const pf of walkFiles(publicDir)) {
      const rel = path.relative(publicDir, pf).replace(/\\/g, '/');
      if (rel.includes('pyq-research') || rel.includes('staging')) {
        errors.push(`Staging artifact leaked into public/: ${rel}`);
      }
    }
  }

  // Verify vercel.json includeFiles does not include content/staging
  const vercelPath = path.join(rootDir, 'vercel.json');
  if (fs.existsSync(vercelPath)) {
    const vercelRaw = fs.readFileSync(vercelPath, 'utf8');
    if (vercelRaw.includes('content/staging') || vercelRaw.includes('pyq-research')) {
      errors.push('vercel.json must not include content/staging/pyq-research');
    }
  }

  // Verify sitemap generator does not reference content/staging
  const sitemapPath = path.join(rootDir, 'server-lib', 'seo', 'sitemap.ts');
  if (fs.existsSync(sitemapPath)) {
    const sitemapRaw = fs.readFileSync(sitemapPath, 'utf8');
    if (sitemapRaw.includes('content/staging') || sitemapRaw.includes('pyq-research')) {
      errors.push('server-lib/seo/sitemap.ts must not reference content/staging/pyq-research');
    }
  }

  return {
    ok: errors.length === 0,
    checkedFiles,
    errors,
  };
}

const isMainModule =
  process.argv[1] &&
  (process.argv[1].endsWith('validate-staging.ts') || process.argv[1].endsWith('validate-staging.js'));

if (isMainModule) {
  const res = validateStagingDirectory();
  if (!res.ok) {
    console.error('[pyq-staging] Validation FAILED:');
    for (const err of res.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }
  console.log(`[pyq-staging] Validation PASSED (${res.checkedFiles} staged file(s) checked, 0 leaks).`);
}
