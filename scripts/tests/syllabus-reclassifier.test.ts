import test from 'node:test';
import assert from 'node:assert/strict';
import {
  reclassifyBatch,
  reclassifyQuestion,
} from '../../server-lib/analytics/syllabus_reclassifier.js';

test('deterministic syllabus reclassifier routes non-Polity GS2.POL.CONSTITUTION rows to accurate canonical nodes', () => {
  const cases = [
    {
      id: 'bio-1',
      year: 2019,
      stem: 'Which of the following organelles like ribosome, mitochondria, and Golgi apparatus are involved in cellular respiration and DNA replication?',
      expectedPrefix: 'PRE.SCI',
    },
    {
      id: 'phys-1',
      year: 2018,
      stem: 'Total internal reflection of light in optical fibre and refraction through a convex lens.',
      expectedPrefix: 'PRE.SCI',
    },
    {
      id: 'hist-1',
      year: 2017,
      stem: 'With reference to the Indian National Movement, the Quit India Movement and Civil Disobedience Movement launched by Mahatma Gandhi.',
      expectedPrefix: 'GS1.HIS',
    },
    {
      id: 'geo-1',
      year: 2020,
      stem: 'Consider the following rivers: Brahmaputra, Godavari, and Krishna river drainage basin in the Indian monsoon system.',
      expectedPrefix: 'GS1.GEO',
    },
    {
      id: 'econ-1',
      year: 2021,
      stem: 'With reference to the Reserve Bank of India (RBI), repo rate, inflation targeting, and Monetary Policy Committee.',
      expectedPrefix: 'GS3.ECO',
    },
    {
      id: 'env-1',
      year: 2022,
      stem: 'Which of the following biosphere reserve, national park, and wildlife sanctuary habitats protect endangered IUCN red list tiger biodiversity?',
      expectedPrefix: 'GS3.ENV',
    },
    {
      id: 'pol-1',
      year: 2023,
      stem: 'Under Article 368 of the Constitution of India, a Constitutional Amendment Bill affecting Fundamental Rights and Basic Structure doctrine.',
      expectedPrefix: 'GS2.POL',
    },
  ];

  for (const item of cases) {
    const decision = reclassifyQuestion({
      id: item.id,
      year: item.year,
      stem: item.stem,
      node_id: 'GS2.POL.CONSTITUTION',
    });
    assert.equal(decision.decision, 'reclassified', `Expected ${item.id} to be reclassified, got ${decision.decision} (${decision.reason})`);
    assert.equal(decision.verification_status, 'verified');
    assert.ok(
      decision.nodeId?.startsWith(item.expectedPrefix),
      `Expected ${item.id} to start with ${item.expectedPrefix}, got ${decision.nodeId}`,
    );
  }
});

test('ambiguous or underspecified stems are routed to needs_human_key_check staging instead of forced into GS2.POL.CONSTITUTION', () => {
  const batch = reclassifyBatch([
    {
      id: 'ambig-1',
      year: 2015,
      stem: 'Consider the following statements: 1. X is true. 2. Y is false. Which of the statements given above is/are correct?',
      node_id: 'GS2.POL.CONSTITUTION',
    },
    {
      id: 'clear-econ',
      year: 2023,
      stem: 'With reference to Fiscal Deficit and Revenue Deficit in the Union Budget under the FRBM Act, consider the following statements.',
      node_id: 'GS2.POL.CONSTITUTION',
    },
  ]);

  assert.equal(batch.reclassified.length, 1);
  assert.equal(batch.staged.length, 1);
  assert.equal(batch.staged[0].id, 'ambig-1');
  assert.equal(batch.staged[0].verification_status, 'needs_human_key_check');
});
