import test from 'node:test';
import assert from 'node:assert/strict';
import { isRecentPrsPost } from '../../server-lib/cron/ingest/sources.js';

test('a PRS post is only news when it carries a recent date', () => {
  const now = new Date('2026-12-26T00:00:00Z');
  assert.equal(isRecentPrsPost('2026-12-20T09:00:00Z', now), true);
  assert.equal(isRecentPrsPost('2011-08-05', now), false);
  assert.equal(isRecentPrsPost('2026-01-10', now), false);
  assert.equal(isRecentPrsPost(undefined, now), false);
  assert.equal(isRecentPrsPost('', now), false);
  assert.equal(isRecentPrsPost('Posted by admin', now), false);
});
