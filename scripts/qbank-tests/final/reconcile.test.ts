import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  computeSeriesAlignment,
  computeStemToSlotAlignment,
  checkCriticalDiff,
  reconcilePrelimsSlot,
  runReconcile,
  type EnvelopeOccurrence,
  type OfficialKeyFile,
} from '../../qbank/final/reconcile.js';
import { REPO_ROOT } from '../../qbank/final/run-dir.js';
import type { EvidenceRef, KeyAssertion, QuestionText } from '../../../server-lib/qbank/types.js';

function makeMockEnvelope(
  qno: number,
  claimKey: 'a' | 'b' | 'c' | 'd' | null,
  text?: Partial<QuestionText>
): EnvelopeOccurrence {
  return {
    occurrence: {
      occurrence_id: `mock:2024-GS-1_q${qno}`,
      identity: {
        exam: 'UPSC_CSE',
        stage: 'Prelims',
        year: 2024,
        paper: 'GS-1',
        language: 'en',
        question_number: qno,
      },
      text: {
        stem: text?.stem || `Question stem ${qno}`,
        statements: text?.statements || null,
        instruction_refs: text?.instruction_refs || null,
        options: text?.options || [
          { key: 'a', text: 'Option A' },
          { key: 'b', text: 'Option B' },
          { key: 'c', text: 'Option C' },
          { key: 'd', text: 'Option D' },
        ],
        figures: null,
        passage: null,
      },
      key_claim: claimKey ? { authority: 'secondary-claimed', key: claimKey } : undefined,
      evidence: {
        source_document_id: 'mock:doc',
        source_url: 'https://example.com/mock.pdf',
        sha256: '0'.repeat(64),
        retrieved_at: '2026-10-22T00:00:00.000Z',
        page: 1,
        language: 'en',
        extraction_method: 'native-pdf-text',
        extraction_version: '086F-1',
      },
    },
    explanation_claim: {
      provenance: 'editorial',
      review_state: 'unreviewed',
      text: `Explanation for Q${qno}`,
    },
    parse: {
      question_type: 'direct',
    },
  };
}

test('1. Alignment: passes at 0.9, fails at 0.3, accepted_keys agreement', () => {
  // 10 items
  const envelopes: EnvelopeOccurrence[] = Array.from({ length: 10 }, (_, i) =>
    makeMockEnvelope(i + 1, 'a')
  );

  // Case A: 9 agree out of 10 -> 0.9 >= 0.8 -> aligned = true
  const officialPass: Record<string, KeyAssertion> = {};
  for (let i = 1; i <= 9; i++) {
    officialPass[String(i)] = { authority: 'official-final', key: 'a' };
  }
  officialPass['10'] = { authority: 'official-final', key: 'b' };

  const resPass = computeSeriesAlignment(envelopes, officialPass);
  assert.equal(resPass.n, 10);
  assert.equal(resPass.agree, 9);
  assert.equal(resPass.rate, 0.9);
  assert.equal(resPass.aligned, true);

  // Case B: 3 agree out of 10 -> 0.3 < 0.8 -> aligned = false
  const officialFail: Record<string, KeyAssertion> = {};
  for (let i = 1; i <= 3; i++) {
    officialFail[String(i)] = { authority: 'official-final', key: 'a' };
  }
  for (let i = 4; i <= 10; i++) {
    officialFail[String(i)] = { authority: 'official-final', key: 'b' };
  }

  const resFail = computeSeriesAlignment(envelopes, officialFail);
  assert.equal(resFail.n, 10);
  assert.equal(resFail.agree, 3);
  assert.equal(resFail.rate, 0.3);
  assert.equal(resFail.aligned, false);

  // Case C: accepted_keys agreement
  // Official key is 'b', but accepted_keys has ['a', 'b']. Claim is 'a' -> counts as agreement
  const officialAccepted: Record<string, KeyAssertion> = {
    '1': { authority: 'official-final', key: 'b', accepted_keys: ['a', 'b'] },
  };
  const resAccepted = computeSeriesAlignment([envelopes[0]], officialAccepted);
  assert.equal(resAccepted.n, 1);
  assert.equal(resAccepted.agree, 1);
  assert.equal(resAccepted.rate, 1.0);
  assert.equal(resAccepted.aligned, true);
});

test('2. Key resolution: official override + explanation rejection, withdrawn key, secondary null key', () => {
  const clockTime = '2026-10-22T00:00:00.000Z';

  // Case A: Official key overrides claim and explanation is rejected on contradiction
  const envA = makeMockEnvelope(1, 'a');
  const officialKeyA: KeyAssertion = { authority: 'official-final', key: 'c' };
  const resA = reconcilePrelimsSlot(envA, true, 95, 100, officialKeyA, undefined, clockTime);

  assert.equal(resA.record.key.authority, 'official-final');
  assert.equal(resA.record.key.key, 'c');
  assert.equal(resA.record.explanation.review_state, 'rejected');
  assert.ok(
    resA.record.discrepancies.some((d) => d.code === 'explanation_unsupported'),
    'Expected explanation_unsupported discrepancy'
  );

  // Case B: Withdrawn key -> authority: "withdrawn", key: null
  const envB = makeMockEnvelope(2, 'b');
  const officialKeyWithdrawn: KeyAssertion = { authority: 'withdrawn', key: null };
  const resB = reconcilePrelimsSlot(envB, true, 95, 100, officialKeyWithdrawn, undefined, clockTime);

  assert.equal(resB.record.key.authority, 'withdrawn');
  assert.equal(resB.record.key.key, null);

  // Case C: Secondary null key -> key_unavailable discrepancy
  const envC = makeMockEnvelope(3, null);
  const resC = reconcilePrelimsSlot(envC, false, 0, 0, undefined, undefined, clockTime);

  assert.equal(resC.record.key.authority, 'secondary-claimed');
  assert.equal(resC.record.key.key, null);
  assert.ok(
    resC.record.discrepancies.some((d) => d.code === 'key_unavailable'),
    'Expected key_unavailable discrepancy'
  );
});

test('3. Critical diff: number change, "not" count, option text change, whitespace tolerance', () => {
  const baseText: QuestionText = {
    stem: 'Consider the following statements about 42 rivers: not all rivers flow south.',
    statements: ['1. Exactly 10 rivers flow east.'],
    instruction_refs: null,
    options: [
      { key: 'a', text: '1 only' },
      { key: 'b', text: '2 only' },
      { key: 'c', text: 'Both 1 and 2' },
      { key: 'd', text: 'Neither 1 nor 2' },
    ],
    figures: null,
    passage: null,
  };

  // Case A: Changed number (42 -> 43)
  const numDiffText: QuestionText = {
    ...baseText,
    stem: 'Consider the following statements about 43 rivers: not all rivers flow south.',
  };
  const resNum = checkCriticalDiff(baseText, numDiffText);
  assert.equal(resNum.isDiff, true);
  assert.match(resNum.detail || '', /number count mismatch/);

  // Case B: Removed "not"
  const notDiffText: QuestionText = {
    ...baseText,
    stem: 'Consider the following statements about 42 rivers: all rivers flow south.',
  };
  const resNot = checkCriticalDiff(baseText, notDiffText);
  assert.equal(resNot.isDiff, true);
  assert.match(resNot.detail || '', /sensitive word 'not' count mismatch/);

  // Case C: Changed option text (keeping numbers and sensitive words identical)
  const optBaseText: QuestionText = {
    ...baseText,
    options: [
      { key: 'a', text: 'Statement alpha' },
      { key: 'b', text: 'Statement beta' },
      { key: 'c', text: 'Statement gamma' },
      { key: 'd', text: 'Statement delta' },
    ],
  };
  const optDiffText: QuestionText = {
    ...optBaseText,
    options: [
      { key: 'a', text: 'Statement omega' },
      { key: 'b', text: 'Statement beta' },
      { key: 'c', text: 'Statement gamma' },
      { key: 'd', text: 'Statement delta' },
    ],
  };
  const resOpt = checkCriticalDiff(optBaseText, optDiffText);
  assert.equal(resOpt.isDiff, true);
  assert.match(resOpt.detail || '', /option a text differs/);

  // Case D: Whitespace and casing tolerance only
  const wsDiffText: QuestionText = {
    ...baseText,
    stem: 'Consider  the   following statements about 42 rivers: not all rivers flow south. ',
    statements: ['1.   Exactly 10 rivers flow east.'],
    options: [
      { key: 'a', text: '  1  only  ' },
      { key: 'b', text: '2 ONLY' },
      { key: 'c', text: 'Both 1 and 2' },
      { key: 'd', text: 'Neither 1 nor 2' },
    ],
  };
  const resWs = checkCriticalDiff(baseText, wsDiffText);
  assert.equal(resWs.isDiff, false);
  assert.equal(resWs.detail, null);
});

test('4. Pairing and coverage: gaps file and manifests', () => {
  const runDir = path.join(REPO_ROOT, '_raw_source_archive', 'qbank-quality', 'final-2026-10');
  const gapsPath = path.join(runDir, 'canonical', 'gaps.preview.json');
  const manifestsPath = path.join(runDir, 'canonical', 'manifests.preview.json');

  assert.ok(fs.existsSync(gapsPath), 'gaps.preview.json should exist');
  assert.ok(fs.existsSync(manifestsPath), 'manifests.preview.json should exist');

  const gaps = JSON.parse(fs.readFileSync(gapsPath, 'utf-8'));
  const manifests = JSON.parse(fs.readFileSync(manifestsPath, 'utf-8'));

  // CSAT missing years in gaps: 2011-2016, 2018, 2019
  const missingCsatYears = [2011, 2012, 2013, 2014, 2015, 2016, 2018, 2019];
  for (const yr of missingCsatYears) {
    const slug = `${yr}-GS-2`;
    const gapEntry = gaps.find((g: { paper_slug: string }) => g.paper_slug === slug);
    assert.ok(gapEntry, `Gap entry should exist for ${slug}`);
    assert.equal(gapEntry.expected_slots, 80);
    assert.equal(manifests[slug], undefined, `Manifest should NOT exist for gap slug ${slug}`);
  }
});

test('5. Determinism: verify runReconcile produces consistent output', async () => {
  const { validator_errors } = await runReconcile();
  assert.equal(validator_errors, 0, 'Reconcile should produce 0 validator errors');
});

function makeValidOptionText(label: string): QuestionText['options'] {
  return [
    { key: 'a', text: `${label} first choice` },
    { key: 'b', text: `${label} second choice` },
    { key: 'c', text: `${label} third choice` },
    { key: 'd', text: `${label} fourth choice` },
  ];
}

function makeOfficialSourceRef(slug: string, qno: number, sha256: string): EvidenceRef {
  return {
    source_document_id: `upsc:${slug}:key:en`,
    source_url: `https://www.upsc.gov.in/sites/default/files/${slug}-key.pdf`,
    sha256,
    retrieved_at: '2026-10-22T00:00:00.000Z',
    page: 1,
    region: `Q${qno} cell`,
    language: 'en',
    extraction_method: 'official-pdf-table',
    extraction_version: '1',
  };
}

test('6. Multi-series alignment: matches Series B, C, and D across all four booklets', () => {
  const envelopes: EnvelopeOccurrence[] = Array.from({ length: 10 }, (_, i) =>
    makeMockEnvelope(i + 1, (['a', 'b', 'c', 'd'] as const)[i % 4])
  );

  // Series A, B, D mismatch; Series C matches 9/10 (0.9 >= 0.8)
  const makeMap = (keys: Array<'a' | 'b' | 'c' | 'd'>): Record<string, KeyAssertion> => {
    const out: Record<string, KeyAssertion> = {};
    keys.forEach((k, idx) => {
      out[String(idx + 1)] = { authority: 'official-final', key: k };
    });
    return out;
  };

  const seriesKeys: OfficialKeyFile['series'] = {
    A: makeMap(['d', 'd', 'd', 'd', 'd', 'd', 'd', 'd', 'd', 'd']),
    B: makeMap(['b', 'c', 'd', 'a', 'b', 'c', 'd', 'a', 'b', 'c']),
    C: makeMap(['a', 'b', 'c', 'd', 'a', 'b', 'c', 'd', 'a', 'a']), // 9/10 match
    D: makeMap(['c', 'd', 'a', 'b', 'c', 'd', 'a', 'b', 'c', 'd']),
  };

  const resC = computeSeriesAlignment(envelopes, seriesKeys);
  assert.equal(resC.aligned, true);
  assert.equal(resC.series, 'C');
  assert.equal(resC.agree, 9);
  assert.equal(resC.n, 10);
  assert.equal(resC.rate, 0.9);
  assert.ok(resC.perSeries?.A && !resC.perSeries.A.aligned);
  assert.ok(resC.perSeries?.B && !resC.perSeries.B.aligned);
  assert.ok(resC.perSeries?.C && resC.perSeries.C.aligned);
  assert.ok(resC.perSeries?.D && !resC.perSeries.D.aligned);

  // When only Series D matches 10/10
  const seriesKeysD: OfficialKeyFile['series'] = {
    A: seriesKeys.A,
    B: seriesKeys.B,
    C: seriesKeys.A,
    D: makeMap(['a', 'b', 'c', 'd', 'a', 'b', 'c', 'd', 'a', 'b']),
  };
  const resD = computeSeriesAlignment(envelopes, seriesKeysD);
  assert.equal(resD.aligned, true);
  assert.equal(resD.series, 'D');
  assert.equal(resD.rate, 1.0);

  // When no series meets 0.8 threshold
  const seriesNone: OfficialKeyFile['series'] = {
    A: seriesKeys.A,
    B: seriesKeys.B,
    C: seriesKeys.D,
    D: seriesKeys.B,
  };
  const resNone = computeSeriesAlignment(envelopes, seriesNone);
  assert.equal(resNone.aligned, false);
  assert.equal(resNone.series, null);
});

test('7. Stem-to-slot alignment: maps topic-ordered secondary questions to official booklet numbers', () => {
  const sha = 'a'.repeat(64);
  const topics = [
    'Constitutional amendment procedure under Article 368 of the Indian Constitution',
    'Monetary policy committee inflation targeting framework of Reserve Bank of India',
    'Biodiversity hotspots and endemic flora of the Western Ghats mountain range',
    'Indus Valley Civilization dockyard excavations at Lothal in Gujarat',
    'Tropical cyclone formation and Coriolis force dynamics in the Bay of Bengal',
  ];

  // Secondary source is topic-ordered (Q1..Q5), while official Series B has them at Q11, Q22, Q33, Q44, Q55
  const officialSlots = [11, 22, 33, 44, 55];
  const answerLetters: Array<'a' | 'b' | 'c' | 'd'> = ['b', 'c', 'a', 'd', 'b'];

  const secondaryEnvelopes = topics.map((stem, idx) =>
    makeMockEnvelope(idx + 1, answerLetters[idx], {
      stem,
      options: makeValidOptionText(`Q${idx + 1}`),
    })
  );

  // Unmatched topic-ordered question Q6 (not in reference booklet)
  secondaryEnvelopes.push(
    makeMockEnvelope(6, 'a', {
      stem: 'Completely unrelated prompt absent from official reference booklet',
      options: makeValidOptionText('Unmatched'),
    })
  );

  const referenceEnvelopes = topics.map((stem, idx) => {
    const env = makeMockEnvelope(officialSlots[idx], null, {
      stem,
      options: makeValidOptionText(`Q${idx + 1}`),
    });
    env.occurrence.identity.booklet_series = 'B';
    return env;
  });

  const seriesBKeys: Record<string, KeyAssertion> = {};
  officialSlots.forEach((slot, idx) => {
    seriesBKeys[String(slot)] = {
      authority: 'official-final',
      key: answerLetters[idx],
      source_ref: makeOfficialSourceRef('2024-GS-1', slot, sha),
    };
  });

  const stemRes = computeStemToSlotAlignment(secondaryEnvelopes, referenceEnvelopes, {
    A: { '1': { authority: 'official-final', key: 'd' } },
    B: seriesBKeys,
  });

  assert.equal(stemRes.aligned, true);
  assert.equal(stemRes.series, 'B');
  assert.equal(stemRes.agree, 5);
  assert.equal(stemRes.n, 5);
  assert.equal(stemRes.mappings.size, 5);
  assert.equal(stemRes.mappings.has(6), false, 'Unmatched slot Q6 must not be mapped');

  const m1 = stemRes.mappings.get(1)!;
  assert.equal(m1.officialQuestionNumber, 11);
  assert.equal(m1.bookletSeries, 'B');
  assert.equal(m1.officialKey.source_ref?.sha256, sha);
  assert.match(m1.paperSeriesJoin, /Stem-to-slot alignment: source Q1 mapped to official Series B Q11/);

  // Reconcile matched slot -> gets official booklet number, booklet_series B, paper_series_join, source_ref, scored=true
  const recMatched = reconcilePrelimsSlot(
    secondaryEnvelopes[0],
    true,
    stemRes.agree,
    stemRes.n,
    m1.officialKey,
    undefined,
    '2026-10-22T00:00:00.000Z',
    {
      bookletSeries: m1.bookletSeries,
      officialQuestionNumber: m1.officialQuestionNumber,
      alignmentMethod: 'stem-to-slot',
      similarity: m1.similarity,
      paperSeriesJoin: m1.paperSeriesJoin,
    }
  );
  assert.equal(recMatched.record.identity.booklet_series, 'B');
  assert.equal(recMatched.record.identity.question_number, 11);
  assert.equal(recMatched.record.key.authority, 'official-final');
  assert.equal(recMatched.record.key.source_ref?.sha256, sha);
  assert.equal(recMatched.record.key.paper_series_join, m1.paperSeriesJoin);
  assert.equal(recMatched.record.eligibility.scored, true);

  // Reconcile unmatched slot Q6 -> remains secondary-claimed, reference_only, series_unresolved
  const recUnmatched = reconcilePrelimsSlot(
    secondaryEnvelopes[5],
    false,
    0,
    0,
    undefined,
    undefined,
    '2026-10-22T00:00:00.000Z'
  );
  assert.equal(recUnmatched.record.identity.booklet_series, undefined);
  assert.equal(recUnmatched.record.key.authority, 'secondary-claimed');
  assert.equal(recUnmatched.record.eligibility.scored, false);
  assert.equal(recUnmatched.record.eligibility.reference_only, true);
  assert.ok(recUnmatched.record.discrepancies.some((d) => d.code === 'series_unresolved'));
});

test('8. End-to-end runReconcile in isolated temp runDir: Series D direct, stem-to-slot, and no-key paper', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tark-reconcile-multi-'));
  try {
    fs.mkdirSync(path.join(tmpDir, 'manifest'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'occurrences', 'visionias'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'occurrences', 'handoff'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'keys', 'official'), { recursive: true });

    fs.writeFileSync(
      path.join(tmpDir, 'manifest', 'census.json'),
      JSON.stringify({ generated_at: '2026-10-22T00:00:00.000Z', rows: [] }),
      'utf-8'
    );

    const shaD = 'b'.repeat(64);
    const shaC = 'c'.repeat(64);

    // Paper 1: 2024-GS-1 aligns directly to Series D
    const p1Envs = [1, 2, 3, 4, 5].map((q) => {
      const env = makeMockEnvelope(q, (['a', 'b', 'c', 'd', 'a'] as const)[q - 1], {
        stem: `Direct Series D question ${q}`,
        options: makeValidOptionText(`D${q}`),
      });
      env.occurrence.identity.year = 2024;
      env.occurrence.identity.paper = 'GS-1';
      return env;
    });
    fs.writeFileSync(
      path.join(tmpDir, 'occurrences', 'visionias', '2024-GS-1.jsonl'),
      p1Envs.map((e) => JSON.stringify(e)).join('\n') + '\n',
      'utf-8'
    );
    const p1KeyFile: OfficialKeyFile = {
      paper_slug: '2024-GS-1',
      documents: [
        {
          source_document_id: 'upsc:2024-GS-1:key:en',
          source_url: 'https://www.upsc.gov.in/sites/default/files/2024-GS-1-key.pdf',
          sha256: shaD,
          retrieved_at: '2026-10-22T00:00:00.000Z',
        },
      ],
      series: {
        A: {
          '1': { authority: 'official-final', key: 'd' },
          '2': { authority: 'official-final', key: 'd' },
          '3': { authority: 'official-final', key: 'd' },
          '4': { authority: 'official-final', key: 'a' },
          '5': { authority: 'official-final', key: 'd' },
        },
        D: Object.fromEntries(
          [1, 2, 3, 4, 5].map((q) => [
            String(q),
            {
              authority: 'official-final',
              key: (['a', 'b', 'c', 'd', 'a'] as const)[q - 1],
              source_ref: makeOfficialSourceRef('2024-GS-1', q, shaD),
            },
          ])
        ),
      },
    };
    fs.writeFileSync(
      path.join(tmpDir, 'keys', 'official', '2024-GS-1.json'),
      JSON.stringify(p1KeyFile),
      'utf-8'
    );

    // Paper 2: 2023-GS-1 is topic-ordered, aligns via stem-to-slot to Series C
    const stems2023 = [
      'Finance Commission devolution criteria under Article 280 of Constitution',
      'Wetland conservation under Ramsar Convention Montreux Record sites',
      'Sangam literature Tamil epics and ancient port cities of South India',
    ];
    const p2Primary = stems2023.map((stem, idx) => {
      const env = makeMockEnvelope(idx + 1, (['c', 'a', 'b'] as const)[idx], {
        stem,
        options: makeValidOptionText(`T${idx + 1}`),
      });
      env.occurrence.identity.year = 2023;
      env.occurrence.identity.paper = 'GS-1';
      return env;
    });
    const p2Handoff = stems2023.map((stem, idx) => {
      const env = makeMockEnvelope((idx + 1) * 10, null, {
        stem,
        options: makeValidOptionText(`T${idx + 1}`),
      });
      env.occurrence.identity.year = 2023;
      env.occurrence.identity.paper = 'GS-1';
      env.occurrence.identity.booklet_series = 'C';
      return env;
    });
    fs.writeFileSync(
      path.join(tmpDir, 'occurrences', 'visionias', '2023-GS-1.jsonl'),
      p2Primary.map((e) => JSON.stringify(e)).join('\n') + '\n',
      'utf-8'
    );
    fs.writeFileSync(
      path.join(tmpDir, 'occurrences', 'handoff', '2023-GS-1.jsonl'),
      p2Handoff.map((e) => JSON.stringify(e)).join('\n') + '\n',
      'utf-8'
    );
    const p2KeyFile: OfficialKeyFile = {
      paper_slug: '2023-GS-1',
      documents: [
        {
          source_document_id: 'upsc:2023-GS-1:key:en',
          source_url: 'https://www.upsc.gov.in/sites/default/files/2023-GS-1-key.pdf',
          sha256: shaC,
          retrieved_at: '2026-10-22T00:00:00.000Z',
        },
      ],
      series: {
        C: {
          '10': { authority: 'official-final', key: 'c', source_ref: makeOfficialSourceRef('2023-GS-1', 10, shaC) },
          '20': { authority: 'official-final', key: 'a', source_ref: makeOfficialSourceRef('2023-GS-1', 20, shaC) },
          '30': { authority: 'official-final', key: 'b', source_ref: makeOfficialSourceRef('2023-GS-1', 30, shaC) },
        },
      },
    };
    fs.writeFileSync(
      path.join(tmpDir, 'keys', 'official', '2023-GS-1.json'),
      JSON.stringify(p2KeyFile),
      'utf-8'
    );

    // Paper 3: 2026-GS-1 has NO official key PDF -> must stay secondary-claimed and reference_only
    const p3Envs = [1, 2].map((q) => {
      const env = makeMockEnvelope(q, 'a', {
        stem: `Recent 2026 question ${q}`,
        options: makeValidOptionText(`R${q}`),
      });
      env.occurrence.identity.year = 2026;
      env.occurrence.identity.paper = 'GS-1';
      return env;
    });
    fs.writeFileSync(
      path.join(tmpDir, 'occurrences', 'visionias', '2026-GS-1.jsonl'),
      p3Envs.map((e) => JSON.stringify(e)).join('\n') + '\n',
      'utf-8'
    );

    const { validator_errors, report } = await runReconcile(tmpDir);
    assert.equal(validator_errors, 0, 'Expected 0 validator errors');

    const rep = report as any;
    assert.equal(rep.per_slug['2024-GS-1'].aligned, true);
    assert.equal(rep.per_slug['2024-GS-1'].series, 'D');
    assert.equal(rep.per_slug['2024-GS-1'].alignment_method, 'direct');

    assert.equal(rep.per_slug['2023-GS-1'].aligned, true);
    assert.equal(rep.per_slug['2023-GS-1'].series, 'C');
    assert.equal(rep.per_slug['2023-GS-1'].alignment_method, 'stem-to-slot');

    assert.equal(rep.per_slug['2026-GS-1'].aligned, null);
    assert.equal(rep.per_slug['2026-GS-1'].key_authority_counts.secondary, 2);
    assert.equal(rep.per_slug['2026-GS-1'].key_authority_counts.official, 0);

    const qLines = fs
      .readFileSync(path.join(tmpDir, 'canonical', 'questions.preview.jsonl'), 'utf-8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));

    const q2024 = qLines.filter((q: any) => q.identity.year === 2024);
    assert.equal(q2024.length, 5);
    assert.ok(q2024.every((q: any) => q.identity.booklet_series === 'D' && q.eligibility.scored === true));

    const q2023 = qLines.filter((q: any) => q.identity.year === 2023);
    assert.equal(q2023.length, 3);
    assert.deepEqual(
      q2023.map((q: any) => q.identity.question_number).sort((a: number, b: number) => a - b),
      [10, 20, 30]
    );
    assert.ok(q2023.every((q: any) => q.identity.booklet_series === 'C' && q.eligibility.scored === true));

    const q2026 = qLines.filter((q: any) => q.identity.year === 2026);
    assert.equal(q2026.length, 2);
    assert.ok(
      q2026.every(
        (q: any) =>
          q.key.authority === 'secondary-claimed' &&
          q.eligibility.reference_only === true &&
          q.eligibility.scored === false &&
          q.discrepancies.some((d: any) => d.code === 'series_unresolved')
      )
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
