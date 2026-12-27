import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHUNK_RELOAD_STORAGE_PREFIX,
  importWithRetry,
  isChunkLoadError,
  type ImportRetryStorage,
} from './lazyWithRetry.js';

function createMemoryStorage(): ImportRetryStorage & { dump: () => Record<string, string> } {
  const map = new Map<string, string>();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

test('isChunkLoadError recognizes dynamic import errors across browsers and bundlers', () => {
  assert.equal(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: /assets/Arena.js')), true);
  assert.equal(isChunkLoadError(new Error('Importing a module script failed.')), true);
  assert.equal(isChunkLoadError(new Error('error loading dynamically imported module: /assets/Arena.js')), true);
  const chunkErr = new Error('Loading chunk 42 failed.');
  chunkErr.name = 'ChunkLoadError';
  assert.equal(isChunkLoadError(chunkErr), true);
  assert.equal(isChunkLoadError(new Error('Unable to preload CSS for /assets/exam.css')), true);

  assert.equal(isChunkLoadError(new Error('Cannot read properties of undefined')), false);
  assert.equal(isChunkLoadError(null), false);
  assert.equal(isChunkLoadError(undefined), false);
});

test('importWithRetry resolves on first attempt and clears stale reload guard', async () => {
  const storage = createMemoryStorage();
  const key = `${CHUNK_RELOAD_STORAGE_PREFIX}arena`;
  storage.setItem(key, '1');

  let attempts = 0;
  let reloadCalls = 0;
  const result = await importWithRetry(
    async () => {
      attempts += 1;
      return { default: 'ArenaComponent' };
    },
    'arena',
    { storage, reload: () => { reloadCalls += 1; } },
  );

  assert.deepEqual(result, { default: 'ArenaComponent' });
  assert.equal(attempts, 1);
  assert.equal(reloadCalls, 0);
  assert.equal(storage.getItem(key), null);
});

test('importWithRetry retries once on transient failure and recovers without reloading', async () => {
  const storage = createMemoryStorage();
  let attempts = 0;
  let reloadCalls = 0;

  const originalError = console.error;
  console.error = () => {};
  try {
    const result = await importWithRetry(
      async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new TypeError('Failed to fetch dynamically imported module');
        }
        return { default: 'RecoveredComponent' };
      },
      'tracker',
      { storage, reload: () => { reloadCalls += 1; } },
    );

    assert.deepEqual(result, { default: 'RecoveredComponent' });
    assert.equal(attempts, 2);
    assert.equal(reloadCalls, 0);
    assert.equal(storage.getItem(`${CHUNK_RELOAD_STORAGE_PREFIX}tracker`), null);
  } finally {
    console.error = originalError;
  }
});

test('importWithRetry triggers at most one guarded reload per session for the same failing chunk', async () => {
  const storage = createMemoryStorage();
  let attempts = 0;
  let reloadCalls = 0;

  const failingImporter = async () => {
    attempts += 1;
    throw new TypeError('Failed to fetch dynamically imported module: /assets/Observatory-old.js');
  };

  const originalError = console.error;
  console.error = () => {};
  try {
    // First failure in session: retries once (2 attempts), marks sessionStorage, triggers 1 reload, rejects.
    await assert.rejects(
      () => importWithRetry(failingImporter, 'observatory', { storage, reload: () => { reloadCalls += 1; } }),
      /Failed to fetch dynamically imported module/,
    );
    assert.equal(attempts, 2);
    assert.equal(reloadCalls, 1);
    assert.equal(storage.getItem(`${CHUNK_RELOAD_STORAGE_PREFIX}observatory`), '1');

    // Second failure in same session: retries once (2 more attempts), does NOT reload again (no reload loop).
    await assert.rejects(
      () => importWithRetry(failingImporter, 'observatory', { storage, reload: () => { reloadCalls += 1; } }),
      /Failed to fetch dynamically imported module/,
    );
    assert.equal(attempts, 4);
    assert.equal(reloadCalls, 1);
  } finally {
    console.error = originalError;
  }
});

test('importWithRetry does not reload on non-chunk errors or when sessionStorage is unavailable', async () => {
  const storage = createMemoryStorage();
  let reloadCalls = 0;

  const originalError = console.error;
  console.error = () => {};
  try {
    await assert.rejects(
      () =>
        importWithRetry(
          async () => {
            throw new Error('Unexpected syntax failure');
          },
          'library',
          { storage, reload: () => { reloadCalls += 1; } },
        ),
      /Unexpected syntax failure/,
    );
    assert.equal(reloadCalls, 0);

    // Broken storage (e.g. strict private browsing) must never trigger an unguarded reload.
    const throwingStorage: ImportRetryStorage = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('SecurityError');
      },
      removeItem() {
        throw new Error('SecurityError');
      },
    };
    await assert.rejects(
      () =>
        importWithRetry(
          async () => {
            throw new TypeError('Failed to fetch dynamically imported module');
          },
          'exam-hall',
          { storage: throwingStorage, reload: () => { reloadCalls += 1; } },
        ),
      /Failed to fetch dynamically imported module/,
    );
    assert.equal(reloadCalls, 0);
  } finally {
    console.error = originalError;
  }
});
