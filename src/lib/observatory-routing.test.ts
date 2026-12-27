import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OBSERVATORY_TABS,
  getObservatoryUrl,
  normalizeObservatorySubject,
  observatorySubjectToPaper,
  resolveObservatorySubject,
  resolveObservatoryTab,
  studySubjectToObservatorySubject,
} from './observatory-routing';

test('preserves all five legacy Observatory tab IDs and exposes unique Examiner Psyche tabs', () => {
  const ids = OBSERVATORY_TABS.map((item) => item.id);
  for (const legacyId of ['vault', 'matrix', 'traps', 'calculator', 'pacing'] as const) {
    assert.ok(ids.includes(legacyId), `missing legacy tab ${legacyId}`);
  }
  for (const psycheId of ['subjects', 'formats', 'csat', 'perspectives'] as const) {
    assert.ok(ids.includes(psycheId), `missing psyche tab ${psycheId}`);
  }
  assert.equal(new Set(ids).size, ids.length);
});

test('resolveObservatoryTab returns valid tab IDs and falls back to vault', () => {
  assert.equal(resolveObservatoryTab(new URLSearchParams('')), 'vault');
  assert.equal(resolveObservatoryTab(new URLSearchParams('tab=traps')), 'traps');
  assert.equal(resolveObservatoryTab(new URLSearchParams('tab=perspectives')), 'perspectives');
  assert.equal(resolveObservatoryTab(new URLSearchParams('tab=unknown')), 'vault');
});

test('subject normalization maps Observatory labels and Study Library subject IDs', () => {
  assert.equal(normalizeObservatorySubject('Polity'), 'Polity');
  assert.equal(normalizeObservatorySubject('gs2-polity'), 'Polity');
  assert.equal(normalizeObservatorySubject('gs1-history-culture'), 'History');
  assert.equal(normalizeObservatorySubject('Science & Tech'), 'Science');
  assert.equal(normalizeObservatorySubject('csat-analytical-core'), 'CSAT');
  assert.equal(normalizeObservatorySubject('invalid-subject'), 'All');
  assert.equal(resolveObservatorySubject(new URLSearchParams('subject=Economy')), 'Economy');
  assert.equal(resolveObservatorySubject(new URLSearchParams('')), 'All');
});

test('studySubjectToObservatorySubject maps Study Library pillars cleanly', () => {
  assert.equal(studySubjectToObservatorySubject('gs2-polity'), 'Polity');
  assert.equal(studySubjectToObservatorySubject('gs1-history-culture'), 'History');
  assert.equal(studySubjectToObservatorySubject('gs3-economy-infra'), 'Economy');
  assert.equal(studySubjectToObservatorySubject('csat-analytical-core'), 'CSAT');
  assert.equal(studySubjectToObservatorySubject('gs4-ethics-probity'), null);
  assert.equal(studySubjectToObservatorySubject('static-gk-vault'), null);
});

test('getObservatoryUrl omits default All subject and keeps explicit tab and subject', () => {
  assert.equal(getObservatoryUrl(), '/observatory');
  assert.equal(getObservatoryUrl({ subject: 'All' }), '/observatory');
  assert.equal(getObservatoryUrl({ subject: 'Polity' }), '/observatory?subject=Polity');
  assert.equal(getObservatoryUrl({ tab: 'traps', subject: 'Polity' }), '/observatory?tab=traps&subject=Polity');
  assert.equal(getObservatoryUrl({ tab: 'perspectives', subject: 'All' }), '/observatory?tab=perspectives');
  assert.equal(observatorySubjectToPaper('Polity'), 'GS2');
  assert.equal(observatorySubjectToPaper('All'), '');
});
