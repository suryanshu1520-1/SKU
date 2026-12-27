import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { runWithTimeout, toError, unwrapAsyncResult } from './useAsyncData.js';
import { ErrorBanner, FetchState } from '../components/ui/index.js';

test('unwrapAsyncResult extracts Supabase data and throws on Supabase error', () => {
  const rows = [{ id: '1', name: 'Asha' }];
  assert.deepEqual(unwrapAsyncResult({ data: rows, error: null, status: 200 }), rows);

  assert.throws(
    () => unwrapAsyncResult({ data: null, error: { message: 'permission denied', code: '42501' } }),
    /permission denied/
  );

  // Plain values (like examApi responses) pass through untouched.
  const catalog = { sectionSubjects: [{ subject: 'Polity', available: 50 }] };
  assert.deepEqual(unwrapAsyncResult(catalog), catalog);
  assert.equal(unwrapAsyncResult(null), null);
});

test('toError normalizes Error instances, objects, strings, and unknowns', () => {
  const original = new Error('boom');
  assert.equal(toError(original), original);
  assert.equal(toError({ message: 'supabase down' }).message, 'supabase down');
  assert.equal(toError('network lost').message, 'network lost');
  assert.equal(toError(undefined, 'fallback msg').message, 'fallback msg');
});

test('runWithTimeout resolves fast tasks and rejects + aborts hanging tasks', async () => {
  const ok = await runWithTimeout(async () => ({ data: [1, 2, 3], error: null }), { timeoutMs: 200 });
  assert.deepEqual(ok, [1, 2, 3]);

  let aborted = false;
  await assert.rejects(
    () =>
      runWithTimeout(
        (signal) =>
          new Promise((_resolve) => {
            signal.addEventListener('abort', () => {
              aborted = true;
            });
          }),
        { timeoutMs: 30 }
      ),
    (err: unknown) => err instanceof Error && err.name === 'TimeoutError'
  );
  assert.equal(aborted, true, 'timeout must abort the request signal');
});

test('runWithTimeout propagates returned Supabase error objects as rejections', async () => {
  await assert.rejects(
    () => runWithTimeout(async () => ({ data: null, error: { message: 'relation missing' } }), { timeoutMs: 200 }),
    /relation missing/
  );
});

test('runWithTimeout rejects immediately when external signal is already aborted', async () => {
  const controller = new AbortController();
  controller.abort();
  let called = false;
  await assert.rejects(
    () =>
      runWithTimeout(
        async () => {
          called = true;
          return 'ok';
        },
        { signal: controller.signal, timeoutMs: 200 }
      ),
    (err: unknown) => err instanceof Error && err.name === 'AbortError'
  );
  assert.equal(called, false);
});

test('ErrorBanner renders role="alert" with message and Try again button', () => {
  const html = renderToStaticMarkup(
    <ErrorBanner message="The leaderboard didn't load." onRetry={() => {}} />
  );
  assert.match(html, /role="alert"/);
  assert.match(html, /The leaderboard didn&#x27;t load\./);
  assert.match(html, /<button[^>]*>Try again<\/button>/);
});

test('FetchState renders mutually exclusive loading, error, empty, and ready states', () => {
  const loadingHtml = renderToStaticMarkup(
    <FetchState
      status="loading"
      loading={<div>LOADING_SKELETON</div>}
      errorMessage="FAILED_MSG"
      onRetry={() => {}}
      isEmpty={true}
      empty={<div>EMPTY_MSG</div>}
    >
      <div>READY_CONTENT</div>
    </FetchState>
  );
  assert.match(loadingHtml, /LOADING_SKELETON/);
  assert.doesNotMatch(loadingHtml, /FAILED_MSG|EMPTY_MSG|READY_CONTENT/);

  const errorHtml = renderToStaticMarkup(
    <FetchState
      status="error"
      loading={<div>LOADING_SKELETON</div>}
      errorMessage="FAILED_MSG"
      onRetry={() => {}}
      isEmpty={true}
      empty={<div>EMPTY_MSG</div>}
    >
      <div>READY_CONTENT</div>
    </FetchState>
  );
  assert.match(errorHtml, /role="alert"/);
  assert.match(errorHtml, /FAILED_MSG/);
  assert.match(errorHtml, /Try again/);
  assert.doesNotMatch(errorHtml, /LOADING_SKELETON|EMPTY_MSG|READY_CONTENT/);

  const emptyHtml = renderToStaticMarkup(
    <FetchState
      status="success"
      loading={<div>LOADING_SKELETON</div>}
      errorMessage="FAILED_MSG"
      onRetry={() => {}}
      isEmpty={true}
      empty={<div>EMPTY_MSG</div>}
    >
      <div>READY_CONTENT</div>
    </FetchState>
  );
  assert.match(emptyHtml, /EMPTY_MSG/);
  assert.doesNotMatch(emptyHtml, /LOADING_SKELETON|FAILED_MSG|READY_CONTENT/);

  const readyHtml = renderToStaticMarkup(
    <FetchState
      status="success"
      loading={<div>LOADING_SKELETON</div>}
      errorMessage="FAILED_MSG"
      onRetry={() => {}}
      isEmpty={false}
      empty={<div>EMPTY_MSG</div>}
    >
      <div>READY_CONTENT</div>
    </FetchState>
  );
  assert.match(readyHtml, /READY_CONTENT/);
  assert.doesNotMatch(readyHtml, /LOADING_SKELETON|FAILED_MSG|EMPTY_MSG/);
});
