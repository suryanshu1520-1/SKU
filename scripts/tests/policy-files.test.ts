import test from 'node:test';
import assert from 'node:assert/strict';
import { POLICY_FILES } from '../../src/data/policy-files.js';
import { howManyCorrect, policyFileFor } from '../../src/lib/policy-files.js';

const idFor = (headline: string, bullets: string[] = [], coverage_scope?: string) =>
  policyFileFor({ headline, coverage_scope, summary: { bullets } })?.id ?? null;

test('stories about a policy find its file', () => {
  assert.equal(idFor('Consent manager registration opens under the DPDP Rules'), 'dpdp-act');
  assert.equal(idFor('Portal for consent managers goes live', ['It follows the Digital Personal Data Protection Act.']), 'dpdp-act');
  assert.equal(idFor('India awards 4.5 lakh tonnes of green hydrogen capacity'), 'green-hydrogen');
  assert.equal(idFor('हरित हाइड्रोजन'), 'green-hydrogen');
  assert.equal(idFor('Cabinet approves ₹1.27 lakh crore for Semicon Mission 2.0'), 'semicon');
  assert.equal(idFor('केंद्रीय मंत्री श्री अश्विनी वैष्णव ने सेमीकॉन 2.0 पोर्टल लॉन्च किया'), 'semicon');
  assert.equal(idFor('India’s semiconductor push will create jobs: PM', ['He opened an Outsourced Semiconductor Assembly and Test facility.']), 'semicon');
});

test('stories that only share a word do not', () => {
  assert.equal(idFor('Hydrogen train flagged off in Haryana', ['It is a step towards green mobility.']), null);
  assert.equal(idFor('RBI keeps repo rate unchanged', ['Green hydrogen was mentioned once.']), null);
  assert.equal(idFor('European Data Protection Board fines a platform'), null);
  assert.equal(idFor('Consent manager added to health records app', ['Patients can share records.']), null);
  assert.equal(idFor('Global semiconductor shortage raises phone prices', ['Prices rose by a tenth.']), null);
  assert.equal(idFor('Potato chips to carry new food labels', ['The regulator issued the rule.']), null);
  assert.equal(idFor('Germany opens a green hydrogen plant', [], 'international'), null);
  assert.equal(policyFileFor({ headline: 'Green growth', summary: null }), null);
});

test('every file is complete, dated and sourced', () => {
  assert.equal(new Set(POLICY_FILES.map((file) => file.id)).size, POLICY_FILES.length);
  for (const file of POLICY_FILES) {
    assert.ok(file.steps.length >= 5 && file.steps.length <= 10, file.id);
    const dates = file.steps.map((step) => step.date);
    assert.deepEqual(dates, [...dates].sort(), `${file.id} steps are in order`);
    for (const step of file.steps) {
      assert.match(step.date, /^\d{4}-\d{2}(-\d{2})?$/);
      assert.ok(step.date <= file.checkedOn, `${file.id} ${step.date} is not in the future`);
    }
    for (const source of [...file.steps.map((step) => step.source), ...file.changed.flatMap((change) => change.sources)]) {
      assert.equal(new URL(source.url).protocol, 'https:');
      assert.ok(source.label);
    }
    const { statements, truth, reasons } = file.question;
    assert.equal(statements.length, 3);
    assert.equal(truth.length, 3);
    assert.equal(reasons.length, 3);
  }
});

test('the answer counts the correct statements', () => {
  assert.equal(howManyCorrect([false, true, true]), 'Only two');
  assert.equal(howManyCorrect([true, true, true]), 'All three');
  assert.equal(howManyCorrect([false, false, false]), 'None');
});
