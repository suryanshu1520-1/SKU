import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAILY_BRIEF_VIEW_PATH,
  buildUrlWithTab,
  computeScrollFades,
  parseTabFromSearch,
  readTabFromSearch,
  viewFromBriefLocation,
} from '../../src/lib/url-tabs.js';

test('parseTabFromSearch and readTabFromSearch validate tab query parameters', () => {
  const modes = ['exam', 'pyq', 'drill', 'practice'] as const;
  assert.equal(parseTabFromSearch('?mode=practice', 'mode', modes), 'practice');
  assert.equal(parseTabFromSearch('?mode=unknown', 'mode', modes), null);
  assert.equal(parseTabFromSearch('', 'mode', modes), null);
  assert.equal(readTabFromSearch('?mode=drill', 'mode', modes, 'exam'), 'drill');
  assert.equal(readTabFromSearch('?mode=invalid', 'mode', modes, 'exam'), 'exam');
  assert.equal(readTabFromSearch('', 'mode', modes, 'exam'), 'exam');
});

test('buildUrlWithTab omits default tab and preserves unrelated query params and hash', () => {
  assert.equal(
    buildUrlWithTab('/observatory', '', '', 'tab', 'calculator', 'vault'),
    '/observatory?tab=calculator',
  );
  assert.equal(
    buildUrlWithTab('/observatory', '?tab=calculator', '', 'tab', 'vault', 'vault'),
    '/observatory',
  );
  assert.equal(
    buildUrlWithTab('/arena', '?ref=brief&mode=drill', '#setup', 'mode', 'practice', 'exam'),
    '/arena?ref=brief&mode=practice#setup',
  );
  assert.equal(
    buildUrlWithTab('/arena', '?ref=brief&mode=practice', '#setup', 'mode', 'exam', 'exam'),
    '/arena?ref=brief#setup',
  );
});

test('DAILY_BRIEF_VIEW_PATH assigns distinct URLs to every Daily Brief view and round-trips cleanly', () => {
  const entries = Object.entries(DAILY_BRIEF_VIEW_PATH) as Array<[keyof typeof DAILY_BRIEF_VIEW_PATH, string]>;
  const urls = entries.map(([, url]) => url);
  assert.equal(new Set(urls).size, urls.length, 'every Daily Brief view must have a distinct URL');

  // Preserve published routes
  assert.equal(DAILY_BRIEF_VIEW_PATH.edition, '/daily-edition');
  assert.equal(DAILY_BRIEF_VIEW_PATH.prs, '/prs');
  assert.equal(DAILY_BRIEF_VIEW_PATH.international, '/intelligence/international');

  // Every view URL resolves back to the exact same view
  for (const [view, url] of entries) {
    const parsed = new URL(url, 'https://www.tark.live');
    assert.equal(viewFromBriefLocation(parsed.pathname, parsed.search), view, `round-trip failed for ${view} (${url})`);
  }

  // Legacy /news aliases still resolve cleanly
  assert.equal(viewFromBriefLocation('/news/international', ''), 'international');
  assert.equal(viewFromBriefLocation('/news', '?view=saved'), 'saved');
  assert.equal(viewFromBriefLocation('/observatory', ''), null);
});

test('computeScrollFades hides both fades when tabs fit and shows directional fades when overflowing', () => {
  // All tabs fit
  assert.deepEqual(computeScrollFades(0, 320, 320), { left: false, right: false });
  assert.deepEqual(computeScrollFades(0, 321, 320), { left: false, right: false }); // within 2px epsilon

  // Overflowing at start -> right fade only
  assert.deepEqual(computeScrollFades(0, 600, 358), { left: false, right: true });

  // Scrolled into middle -> both fades
  assert.deepEqual(computeScrollFades(120, 600, 358), { left: true, right: true });

  // Scrolled to end -> left fade only
  assert.deepEqual(computeScrollFades(242, 600, 358), { left: true, right: false });
  assert.deepEqual(computeScrollFades(241, 600, 358), { left: true, right: false }); // within 2px epsilon
});
