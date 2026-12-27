import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const CURRENT_AFFAIRS_PATH = path.join(ROOT, 'src/components/CurrentAffairs.tsx');
const ARENA_SESSION_PATH = path.join(ROOT, 'src/components/arena/useArenaSession.ts');

const currentAffairsSrc = fs.readFileSync(CURRENT_AFFAIRS_PATH, 'utf8');
const arenaSessionSrc = fs.readFileSync(ARENA_SESSION_PATH, 'utf8');

function sliceBetween(src: string, startMarker: string, endMarker: string): string {
  const start = src.indexOf(startMarker);
  assert.notEqual(start, -1, `Expected to find start marker: ${startMarker}`);
  const end = src.indexOf(endMarker, start);
  assert.notEqual(end, -1, `Expected to find end marker: ${endMarker}`);
  return src.slice(start, end);
}

test('CurrentAffairs toggleBookmark checks Supabase { error } on delete and insert and shows error toast on rollback', () => {
  const block = sliceBetween(currentAffairsSrc, 'const toggleBookmark = async', '// Filter & Search computation');

  // Both delete and insert destructure { error } and throw when present
  const deleteBranch = sliceBetween(block, 'if (isSaved) {', '} else {');
  assert.match(deleteBranch, /const\s*\{\s*error\s*\}\s*=\s*await\s+supabase[\s\S]*?\.delete\(\)/);
  assert.match(deleteBranch, /if\s*\(\s*error\s*\)\s*throw\s+error/);

  const insertBranch = sliceBetween(block, '} else {', '} catch');
  assert.match(insertBranch, /const\s*\{\s*error\s*\}\s*=\s*await\s+supabase[\s\S]*?\.insert\(/);
  assert.match(insertBranch, /if\s*\(\s*error\s*\)\s*throw\s+error/);
  assert.ok(
    insertBranch.indexOf('if (error) throw error') < insertBranch.indexOf("setToastMsg('Saved. Find it in your profile.')"),
    'Success toast must only run after checking Supabase insert error'
  );

  // Catch block rolls back optimistic state and sets an error toast
  const catchBlock = sliceBetween(block, '} catch (err) {', '} finally {');
  assert.match(catchBlock, /setSavedArticleIds\(/);
  assert.match(catchBlock, /setToastMsg\(/);
});

test('useArenaSession toggleBookmark checks res.ok on /api/bookmark and shows error toast on failure', () => {
  const block = sliceBetween(arenaSessionSrc, 'const toggleBookmark = async', 'const finishArena = async');

  const deleteBranch = sliceBetween(block, 'if (isSaved) {', '} else {');
  assert.match(deleteBranch, /const\s+res\s*=\s*await\s+fetchWithAuth\(\s*['"]\/api\/bookmark['"]/);
  assert.match(deleteBranch, /if\s*\(\s*!res\.ok\s*\)\s*throw\b/);
  assert.ok(
    deleteBranch.indexOf('!res.ok') < deleteBranch.indexOf('setSavedInsightIds'),
    'Delete branch must verify res.ok before mutating savedInsightIds'
  );

  const saveBranch = sliceBetween(block, '} else {', '} catch');
  assert.match(saveBranch, /const\s+res\s*=\s*await\s+fetchWithAuth\(\s*['"]\/api\/bookmark['"]/);
  assert.match(saveBranch, /if\s*\(\s*!res\.ok\s*\)\s*throw\b/);
  assert.ok(
    saveBranch.indexOf('!res.ok') < saveBranch.indexOf('setSavedInsightIds'),
    'Save branch must verify res.ok before mutating savedInsightIds'
  );

  const catchBlock = sliceBetween(block, '} catch (err) {', '} finally {');
  assert.match(catchBlock, /setToastMsg\(/);
});

test('CurrentAffairs pagination tracks loadingMore for pageIndex > 0, resets on page 0, and retries current page', () => {
  assert.match(currentAffairsSrc, /const\s*\[\s*loadingMore\s*,\s*setLoadingMore\s*\]\s*=\s*useState\(\s*false\s*\)/);

  const fetchBlock = sliceBetween(currentAffairsSrc, 'const fetchPolicyData = useCallback(async', '// Toggle Bookmark');
  assert.match(fetchBlock, /if\s*\(\s*pageIndex\s*===\s*0\s*\)\s*\{[\s\S]*?setLoadingMore\(false\)/);
  assert.match(fetchBlock, /setLoadingMore\(true\)/);
  assert.match(fetchBlock, /finally\s*\{[\s\S]*?setLoadingMore\(false\)/);

  // "Show older briefs" button receives loading={loadingMore}
  assert.match(
    currentAffairsSrc,
    /<Button\s+loading=\{loadingMore\}\s+onClick=\{\(\)\s*=>\s*setPage\(\(prev\)\s*=>\s*prev\s*\+\s*1\)\}>Show older briefs<\/Button>/
  );

  // Retry handler retries current `page` instead of hardcoded `0`, and is wired to FetchState and load-more ErrorBanner
  const retryBlock = sliceBetween(currentAffairsSrc, 'const retryFeed =', '// Toggle Bookmark');
  assert.match(
    retryBlock,
    /fetchPolicyData\(\s*true\s*,\s*startDate\s*\|\|\s*undefined\s*,\s*endDate\s*\|\|\s*undefined\s*,\s*page\s*,\s*selectedMinistry\s*,\s*selectedSource\s*\)/
  );
  assert.doesNotMatch(
    retryBlock,
    /fetchPolicyData\(\s*true\s*,\s*startDate\s*\|\|\s*undefined\s*,\s*endDate\s*\|\|\s*undefined\s*,\s*0\s*,/
  );
  const fetchStateBlock = sliceBetween(currentAffairsSrc, '<FetchState', '</FetchState>');
  assert.match(fetchStateBlock, /onRetry=\{retryFeed\}/);
  const loadMoreErrorBlock = sliceBetween(fetchStateBlock, '{loadMoreFailed && (', '{hasMore && !loadMoreFailed && (');
  assert.match(loadMoreErrorBlock, /<ErrorBanner[\s\S]*?onRetry=\{retryFeed\}/);
});

test('CurrentAffairs telemetry useEffect excludes guest users from user-autopsy endpoint', () => {
  const telemetryBlock = sliceBetween(
    currentAffairsSrc,
    '// Load candidate psyche autopsy for personal trap radar',
    'const hasSufficientTelemetry ='
  );
  assert.match(telemetryBlock, /userId\s*!==\s*['"]guest['"]/);
  assert.match(telemetryBlock, /userId\s*!==\s*['"]00000000-0000-0000-0000-000000000000['"]/);
});
