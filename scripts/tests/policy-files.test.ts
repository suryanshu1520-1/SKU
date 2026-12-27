import test from 'node:test';
import assert from 'node:assert/strict';
import { POLICY_FILES } from '../../src/data/policy-files.js';
import { formatStepDate, howManyCorrect, policyFileFor } from '../../src/lib/policy-files.js';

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

test('the newer policies are found by their own names', () => {
  assert.equal(idFor('India Passes Historic Women’s Reservation Bill, Securing One‑Third Seats'), 'womens-reservation');
  assert.equal(idFor('PM Celebrates Passage of Bills Expanding Women’s Representation', ['Parliament passed the Delimitation (Second) Bill, 2026.']), 'womens-reservation');
  assert.equal(idFor('District-Level Capacity Building Program on Labour Codes in Ghaziabad'), 'labour-codes');
  assert.equal(idFor('Government extends PMGSY-III to 2028'), 'pmgsy');
  assert.equal(idFor('Government Celebrates 30 Years of PESA Act'), 'pesa');
  assert.equal(idFor('TReDS Bolsters MSME Working Capital'), 'treds');
  assert.equal(idFor('Ministry Notifies Scheme to Promote Electric Passenger Cars', ['SPMEPCI asks for ₹4,150 crore.']), 'electric-cars');
  assert.equal(idFor('National ‘Namaste’ Scheme Formalizes Sanitation Workers'), 'namaste');
  assert.equal(idFor('CAQM Invokes Stage-III of GRAP Across Delhi-NCR'), 'caqm');
  assert.equal(idFor('VB-G RAM G: Karnataka wants existing MGNREGA issues resolved'), 'rural-jobs');
  assert.equal(idFor('Cabinet panel formed to study implications of VB - G RAM G'), 'rural-jobs');
});

test('passing mentions of the newer policies do not bring up a history', () => {
  assert.equal(idFor('“Viksit Bharat Yuva Samvad – Nari Shakti” launched', ['Students discuss women’s reservation.', 'A quiz covers the Women’s Reservation Bill.']), null);
  assert.equal(idFor('Prime Minister Attends Nari Samman Programme in Varanasi', ['He spoke of the Nari Shakti Vandan Adhiniyam.']), null);
  assert.equal(idFor('Minister greets visitors with a Namaste'), null);
  assert.equal(idFor('Swachhata Hi Seva drive honours sanitation workers', ['Health camps were held.']), null);
  assert.equal(idFor('Police seize one-gram gold rings'), null);
  assert.equal(idFor('Electric car sales rise in December', ['Buyers prefer small models.']), null);
  assert.equal(idFor('Labour ministry opens a job fair', ['The Code on Wages was mentioned.']), null);
  assert.equal(idFor('Air quality in Mumbai worsens', ['Officials advised masks.']), null);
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
    assert.ok(file.notSeenYet.length, file.id);
    assert.ok(file.steps.length >= 5 && file.steps.length <= 10, file.id);
    const dates = file.steps.map((step) => step.date);
    assert.deepEqual(dates, [...dates].sort(), `${file.id} steps are in order`);
    for (const step of file.steps) {
      assert.match(step.date, /^\d{4}(-\d{2}(-\d{2})?)?$/);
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

test('a step date shows only what is known', () => {
  assert.equal(formatStepDate('2013'), '2013');
  assert.equal(formatStepDate('2023-07'), 'Jul 2023');
  assert.equal(formatStepDate('2026-12-24'), '24 Dec 2026');
});
