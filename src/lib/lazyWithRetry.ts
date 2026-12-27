import React, { createElement, lazy, type ComponentProps, type ComponentType, type LazyExoticComponent } from 'react';

export const CHUNK_RELOAD_STORAGE_PREFIX = 'tark_chunk_reload_';

export interface ImportRetryStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface ImportWithRetryOptions {
  storage?: ImportRetryStorage | null;
  reload?: () => void;
}

/**
 * Detects dynamic import / asset chunk load errors across Vite, Rollup, Chrome, Firefox, and Safari.
 */
export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const name = error instanceof Error ? error.name : '';
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '';
  const text = `${name} ${message}`;
  return /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i.test(
    text,
  );
}

function getDefaultStorage(): ImportRetryStorage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function getDefaultReload(): (() => void) | null {
  if (typeof window === 'undefined' || typeof window.location?.reload !== 'function') {
    return null;
  }
  return () => window.location.reload();
}

function clearReloadGuard(storage: ImportRetryStorage | null, storageKey: string): void {
  if (!storage) return;
  try {
    storage.removeItem(storageKey);
  } catch {
    /* ignore storage errors in restricted contexts */
  }
}

function tryMarkReloadGuard(storage: ImportRetryStorage | null, storageKey: string): boolean {
  if (!storage) return false;
  try {
    if (storage.getItem(storageKey) === '1') {
      return false;
    }
    storage.setItem(storageKey, '1');
    return true;
  } catch {
    // If sessionStorage cannot be written, never auto-reload to avoid an infinite reload loop.
    return false;
  }
}

/**
 * Executes a dynamic module import with one automatic retry.
 * If both attempts fail with a chunk load error, triggers at most one page reload per session
 * for that chunk key (guarded via sessionStorage) before rejecting so the error boundary can render.
 */
export async function importWithRetry<T>(
  importer: () => Promise<T>,
  chunkKey: string,
  options: ImportWithRetryOptions = {},
): Promise<T> {
  const storage = options.storage !== undefined ? options.storage : getDefaultStorage();
  const reload = options.reload ?? getDefaultReload();
  const storageKey = `${CHUNK_RELOAD_STORAGE_PREFIX}${chunkKey}`;

  try {
    const mod = await importer();
    clearReloadGuard(storage, storageKey);
    return mod;
  } catch (firstError) {
    console.error('[lazyWithRetry] Initial dynamic import failed, retrying once:', chunkKey, firstError);
    try {
      const mod = await importer();
      clearReloadGuard(storage, storageKey);
      return mod;
    } catch (retryError) {
      console.error('[lazyWithRetry] Dynamic import retry failed:', chunkKey, retryError);
      if (isChunkLoadError(retryError) && reload && tryMarkReloadGuard(storage, storageKey)) {
        reload();
      }
      throw retryError;
    }
  }
}

let lazyRetryGeneration = 0;

/**
 * Advances the lazy retry generation so previously rejected lazyWithRetry components
 * create a fresh React.lazy instance on their next mount (e.g., after clicking "Try again").
 */
export function bumpLazyRetryGeneration(): void {
  lazyRetryGeneration += 1;
}

/**
 * Wraps React.lazy with single-retry + sessionStorage-guarded reload on chunk failures.
 * Keeps the rejected React.lazy instance intact until bumpLazyRetryGeneration() is called
 * (so React Suspense delivers the error to the nearest ErrorBoundary cleanly), then creates
 * a fresh React.lazy instance on explicit retry or route/modal reset.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  chunkKey: string,
): ComponentType<ComponentProps<T>> {
  let cachedLazy: LazyExoticComponent<T> | null = null;
  let cachedGeneration = -1;
  let hasRejected = false;

  const getLazyComponent = (): LazyExoticComponent<T> => {
    if (!cachedLazy || (hasRejected && cachedGeneration !== lazyRetryGeneration)) {
      cachedGeneration = lazyRetryGeneration;
      hasRejected = false;
      cachedLazy = lazy(() =>
        importWithRetry(importer, chunkKey).catch((error) => {
          hasRejected = true;
          throw error;
        }),
      );
    }
    return cachedLazy;
  };

  function LazyRetryWrapper(props: ComponentProps<T>) {
    const Component = getLazyComponent();
    return createElement(Component, props);
  }

  LazyRetryWrapper.displayName = `LazyWithRetry(${chunkKey})`;
  return LazyRetryWrapper;
}
