import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTrackerPracticeDrill,
  formatPracticeTopicLabel,
  normalizeMcqOptions,
  resolveBriefCanonicalNodeId,
} from '../../src/lib/policy-brief-practice.js';
import { resolveCanonicalNodeTarget } from '../../server-lib/questions.js';
import { classifyArticle } from '../../src/lib/article-classification.js';

test('resolveBriefCanonicalNodeId prefers valid stored node_id, falls back to primary classification, and rejects unknown nodes', () => {
  assert.equal(resolveBriefCanonicalNodeId({ node_id: 'GS3.ECO.BANKING' }, 'GS2.POL'), 'GS3.ECO.BANKING');
  assert.equal(resolveBriefCanonicalNodeId({ node_id: '' }, 'GS2.POL'), 'GS2.POL');
  assert.equal(resolveBriefCanonicalNodeId({ node_id: 'INVALID.NODE' }, 'GS3.SCI.SPACE'), 'GS3.SCI.SPACE');
  assert.equal(resolveBriefCanonicalNodeId({ node_id: 'INVALID.NODE' }, null), null);
  assert.equal(resolveBriefCanonicalNodeId({}, undefined), null);
});

test('normalizeMcqOptions normalizes both array and object option formats cleanly', () => {
  assert.deepEqual(
    normalizeMcqOptions(['First option', 'Second option', 'Third option', 'Fourth option']),
    [
      { key: 'A', value: 'First option' },
      { key: 'B', value: 'Second option' },
      { key: 'C', value: 'Third option' },
      { key: 'D', value: 'Fourth option' },
    ],
  );

  assert.deepEqual(
    normalizeMcqOptions({ A: 'Alpha', B: 'Beta', C: 'Gamma', D: 'Delta' }),
    [
      { key: 'A', value: 'Alpha' },
      { key: 'B', value: 'Beta' },
      { key: 'C', value: 'Gamma' },
      { key: 'D', value: 'Delta' },
    ],
  );

  assert.deepEqual(normalizeMcqOptions(null), []);
});

test('buildTrackerPracticeDrill preserves generic CURRENT_AFFAIRS daily_brief and launches topic_drill for syllabus nodeIds', () => {
  const genericDefault = buildTrackerPracticeDrill();
  assert.equal(genericDefault.config.mode, 'daily_brief');
  assert.equal(genericDefault.config.targetId, 'CURRENT_AFFAIRS');
  assert.equal(genericDefault.pillar.id, 'CURRENT_AFFAIRS');

  const genericExplicit = buildTrackerPracticeDrill('CURRENT_AFFAIRS');
  assert.equal(genericExplicit.config.mode, 'daily_brief');
  assert.equal(genericExplicit.config.targetId, 'CURRENT_AFFAIRS');

  const bankingDrill = buildTrackerPracticeDrill('GS3.ECO.BANKING');
  assert.equal(bankingDrill.config.mode, 'topic_drill');
  assert.equal(bankingDrill.config.targetId, 'GS3.ECO.BANKING');
  assert.equal(bankingDrill.config.title, 'Banking & regulation drill');
  assert.equal(bankingDrill.pillar.id, 'GS3.ECO.BANKING');
  assert.equal(bankingDrill.pillar.title, 'Banking & regulation');

  const polityDrill = buildTrackerPracticeDrill('GS2.POL');
  assert.equal(polityDrill.config.mode, 'topic_drill');
  assert.equal(polityDrill.config.targetId, 'GS2.POL');
  assert.equal(polityDrill.config.title, 'Polity & constitution drill');
});

test('formatPracticeTopicLabel resolves sub-nodes via longest canonical prefix', () => {
  assert.equal(formatPracticeTopicLabel('GS3.ECO.MONETARY'), 'Economy & public finance');
  assert.equal(formatPracticeTopicLabel('GS3.ENV.WETLANDS'), 'Environment & ecology');
  assert.equal(formatPracticeTopicLabel('Indian Polity'), 'Indian Polity');
});

test('resolveCanonicalNodeTarget normalizes canonical syllabus nodeIds to subject categories and CA MCQ keywords', () => {
  const banking = resolveCanonicalNodeTarget('GS3.ECO.BANKING', 'Banking & regulation drill');
  assert.ok(banking);
  assert.equal(banking.mappedPyqSubject, 'Economy');
  assert.ok(banking.staticCategories.includes('Indian Economy'));
  assert.ok(banking.caSubjectKeywords.includes('Banking'));

  const polity = resolveCanonicalNodeTarget('GS2.POL', 'Polity & constitution drill');
  assert.ok(polity);
  assert.equal(polity.mappedPyqSubject, 'Polity');
  assert.ok(polity.staticCategories.includes('Indian Polity'));
  assert.ok(polity.caSubjectKeywords.includes('Polity'));

  const space = resolveCanonicalNodeTarget('GS3.SCI.SPACE', '');
  assert.ok(space);
  assert.equal(space.mappedPyqSubject, 'Science');
  assert.ok(space.staticCategories.includes('Science & Technology'));

  const env = resolveCanonicalNodeTarget('', 'GS3.ENV.ENERGY_TRANS');
  assert.ok(env);
  assert.equal(env.mappedPyqSubject, 'Environment');
  assert.ok(env.staticCategories.includes('Environment & Ecology'));

  const culture = resolveCanonicalNodeTarget('GS1.CUL', '');
  assert.ok(culture);
  assert.equal(culture.mappedPyqSubject, 'Art and Culture');

  const ir = resolveCanonicalNodeTarget('GS2.IR.BILATERAL', '');
  assert.ok(ir);
  assert.equal(ir.mappedPyqSubject, 'International Relations');

  // Generic tags must not be treated as canonical nodeIds
  assert.equal(resolveCanonicalNodeTarget('CURRENT_AFFAIRS', 'Daily Current Affairs'), null);
  assert.equal(resolveCanonicalNodeTarget('GS2', 'Polity'), null);
});

test('end-to-end classification to topic handoff maps a banking brief to GS3.ECO.BANKING and Economy target', () => {
  const brief = {
    source: 'RBI',
    headline: 'RBI issues updated liquidity and banking regulation directions for cooperative banks',
    summary: { bullets: ['Reserve Bank of India revised repo and liquidity norms.'] },
  };
  const classified = classifyArticle(brief);
  const nodeId = resolveBriefCanonicalNodeId(brief, classified.primary?.nodeId);
  assert.equal(nodeId, 'GS3.ECO.BANKING');

  const drill = buildTrackerPracticeDrill(nodeId || undefined);
  assert.equal(drill.config.mode, 'topic_drill');
  assert.equal(drill.config.targetId, 'GS3.ECO.BANKING');

  const questionTarget = resolveCanonicalNodeTarget(drill.config.targetId, drill.config.title);
  assert.ok(questionTarget);
  assert.equal(questionTarget.mappedPyqSubject, 'Economy');
  assert.ok(questionTarget.staticCategories.includes('Indian Economy'));
});
