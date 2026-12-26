/**
 * Classification audit and opt-in backfill for `public.current_affairs`.
 *
 * Default (read-only): scans `current_affairs`, computes proposed `coverage_scope`
 * and flags rows whose `classification_version` differs from `CLASSIFICATION_VERSION`,
 * writing `artifacts/article-classification-report.json` without mutating the database.
 *
 * Opt-in `--apply`: updates `coverage_scope` and `classification_version` in bounded
 * batches for all stale rows using `SUPABASE_SERVICE_ROLE_KEY`.
 */
import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import {
  classifyArticle,
  CLASSIFICATION_VERSION,
  type ClassificationInput,
  type CoverageScope,
} from '../src/lib/article-classification.js';

export interface BackfillRow extends ClassificationInput {
  id: string;
  classification_version?: string | null;
}

export interface BackfillOptions {
  client: any;
  apply?: boolean;
  readBatchSize?: number;
  writeBatchSize?: number;
  writeReport?: boolean;
  reportPath?: string;
}

export async function runBackfillCoverageAndTags(options: BackfillOptions) {
  const {
    client,
    apply = false,
    readBatchSize = 500,
    writeBatchSize = 100,
    writeReport = true,
    reportPath = 'artifacts/article-classification-report.json',
  } = options;

  const rows: BackfillRow[] = [];
  for (let offset = 0; ; offset += readBatchSize) {
    const { data, error } = await client
      .from('current_affairs')
      .select('id,headline,source,ministry,summary,node_id,coverage_scope,classification_version')
      .neq('source', 'PIB_Digest')
      .order('id')
      .range(offset, offset + readBatchSize - 1);
    if (error) throw new Error(`Article read failed: ${error.message}`);
    rows.push(...(data || []));
    if (!data || data.length < readBatchSize) break;
  }

  const counts: Record<CoverageScope, number> = {
    india: 0,
    cross_border: 0,
    international: 0,
    unclassified: 0,
  };

  const articles = rows.map(row => {
    const proposed = classifyArticle(row);
    counts[proposed.coverage.scope]++;
    const scopeChanged = row.coverage_scope !== proposed.coverage.scope;
    const versionChanged = row.classification_version !== CLASSIFICATION_VERSION;
    return {
      id: row.id,
      headline: row.headline,
      source: row.source,
      input: { ministry: row.ministry, bullets: row.summary?.bullets?.slice(0, 2) },
      previous: {
        coverage: row.coverage_scope,
        classificationVersion: row.classification_version ?? null,
        tags: row.summary?.tags || [],
        node: row.node_id,
      },
      proposed,
      scopeChanged,
      versionChanged,
      needsUpdate: scopeChanged || versionChanged,
    };
  });

  const staleRows = articles.filter(row => row.needsUpdate);
  let appliedCount = 0;
  let batchesApplied = 0;

  if (apply && staleRows.length > 0) {
    const groupedByScope = new Map<CoverageScope, string[]>();
    for (const row of staleRows) {
      const targetScope = row.proposed.coverage.scope;
      const bucket = groupedByScope.get(targetScope) || [];
      bucket.push(row.id);
      groupedByScope.set(targetScope, bucket);
    }

    for (const [targetScope, ids] of groupedByScope.entries()) {
      for (let i = 0; i < ids.length; i += writeBatchSize) {
        const chunk = ids.slice(i, i + writeBatchSize);
        const { error } = await client
          .from('current_affairs')
          .update({
            coverage_scope: targetScope,
            classification_version: CLASSIFICATION_VERSION,
          })
          .in('id', chunk);
        if (error) {
          throw new Error(`Backfill batch update failed for scope=${targetScope}: ${error.message}`);
        }
        appliedCount += chunk.length;
        batchesApplied++;
      }
    }
  }

  const report = {
    version: CLASSIFICATION_VERSION,
    generatedAt: new Date().toISOString(),
    readOnly: !apply,
    total: rows.length,
    counts,
    scopeChanges: articles.filter(row => row.scopeChanged).length,
    staleVersionCount: articles.filter(row => row.versionChanged).length,
    pendingUpdates: staleRows.length,
    applied: appliedCount,
    batchesApplied,
    remainingStale: apply ? 0 : staleRows.length,
    needsReview: articles.filter(row => row.proposed.needsReview).length,
    articles,
  };

  if (writeReport) {
    await mkdir('artifacts', { recursive: true });
    await writeFile(reportPath, JSON.stringify(report, null, 2));
  }

  return report;
}

async function main() {
  config({ path: ['.env.local', '.env'], quiet: true });
  const apply = process.argv.includes('--apply');
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = apply
    ? process.env.SUPABASE_SERVICE_ROLE_KEY
    : process.env.VITE_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      apply
        ? 'Backfill --apply requires Supabase URL and SUPABASE_SERVICE_ROLE_KEY.'
        : 'Read-only audit requires Supabase URL and public anon key.'
    );
  }

  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const report = await runBackfillCoverageAndTags({ client, apply });
  console.log(
    JSON.stringify(
      { ...report, articles: undefined, report: 'artifacts/article-classification-report.json' },
      null,
      2
    )
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
