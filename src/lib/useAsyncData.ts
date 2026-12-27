import { useCallback, useEffect, useRef, useState } from 'react';
import type { DependencyList } from 'react';

export const DEFAULT_ASYNC_TIMEOUT_MS = 8_000;

export type AsyncDataStatus = 'loading' | 'error' | 'success';

export type AsyncDataState<T> =
  | { status: 'loading'; data: null; error: null; retry: () => void }
  | { status: 'error'; data: null; error: Error; retry: () => void }
  | { status: 'success'; data: T; error: null; retry: () => void };

export interface UseAsyncDataOptions {
  /** When false, the fetcher does not run and any in-flight request is aborted. Defaults to true. */
  enabled?: boolean;
  /** Maximum milliseconds to wait before aborting and transitioning to error. Defaults to 8000ms. */
  timeoutMs?: number;
}

const SUPABASE_RESULT_KEYS = new Set(['data', 'error', 'count', 'status', 'statusText']);

export function toError(value: unknown, fallback = 'Request failed'): Error {
  if (value instanceof Error) return value;
  if (value && typeof value === 'object' && 'message' in value && typeof (value as { message?: unknown }).message === 'string') {
    const err = new Error((value as { message: string }).message);
    if ('name' in value && typeof (value as { name?: unknown }).name === 'string') {
      err.name = (value as { name: string }).name;
    }
    return err;
  }
  if (typeof value === 'string' && value.trim()) return new Error(value);
  return new Error(fallback);
}

/**
 * Unwraps Supabase-style `{ data, error }` responses while passing plain values through.
 * Throws an `Error` if a returned object carries a non-null `error` property.
 */
export function unwrapAsyncResult<T>(raw: unknown): T {
  if (raw && typeof raw === 'object' && 'error' in raw) {
    const record = raw as Record<string, unknown>;
    if (record.error !== null && record.error !== undefined) {
      throw toError(record.error);
    }
    if ('data' in record && Object.keys(record).every((key) => SUPABASE_RESULT_KEYS.has(key))) {
      return record.data as T;
    }
  }
  return raw as T;
}

/**
 * Runs an async task with a bounded timeout and an AbortSignal.
 * Even if the underlying client ignores abort (e.g. internal retry loops), the returned
 * promise rejects once `timeoutMs` elapses so callers never stay trapped in a loading state.
 */
export async function runWithTimeout<T>(
  task: (signal: AbortSignal) => PromiseLike<T>,
  options: { timeoutMs?: number; signal?: AbortSignal } = {}
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_ASYNC_TIMEOUT_MS;
  const controller = new AbortController();
  const externalSignal = options.signal;

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
      const abortErr = new Error('The operation was aborted');
      abortErr.name = 'AbortError';
      throw abortErr;
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        const timeoutErr = new Error('Request timed out');
        timeoutErr.name = 'TimeoutError';
        controller.abort(timeoutErr);
        reject(timeoutErr);
      }, timeoutMs);
    });

    const raw = await Promise.race([Promise.resolve().then(() => task(controller.signal)), timeoutPromise]);
    return unwrapAsyncResult<T>(raw);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

/**
 * Shared async data hook with discriminated `loading | error | success` state,
 * Supabase `{ error }` detection, stale-response / unmount guards, bounded timeout, and `retry`.
 */
export function useAsyncData<T>(
  fetcher: (signal: AbortSignal) => PromiseLike<T | { data: T | null; error: unknown }>,
  deps: DependencyList = [],
  options: UseAsyncDataOptions = {}
): AsyncDataState<T> {
  const { enabled = true, timeoutMs = DEFAULT_ASYNC_TIMEOUT_MS } = options;
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const requestIdRef = useRef(0);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<
    | { status: 'loading'; data: null; error: null }
    | { status: 'error'; data: null; error: Error }
    | { status: 'success'; data: T; error: null }
  >({ status: 'loading', data: null, error: null });

  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    if (!enabled) {
      setState({ status: 'loading', data: null, error: null });
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    setState({ status: 'loading', data: null, error: null });

    runWithTimeout<T>(
      (signal) => fetcherRef.current(signal) as PromiseLike<T>,
      { timeoutMs, signal: controller.signal }
    )
      .then((data) => {
        if (cancelled || requestId !== requestIdRef.current) return;
        setState({ status: 'success', data, error: null });
      })
      .catch((err) => {
        if (cancelled || requestId !== requestIdRef.current) return;
        setState({ status: 'error', data: null, error: toError(err) });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, timeoutMs, attempt, ...deps]);

  return { ...state, retry } as AsyncDataState<T>;
}
