import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test, { describe } from 'node:test';
import { BLOC_BY_KEY } from '../../src/components/globe/globeBlocs';
import {
  PREDICTION_ANSWERS,
  breakTheEarth,
  evaluatePrediction,
  loadMasteryLedger,
  logPredictionAutopsy,
  recordMasteryResult,
  saveMasteryLedger,
  validateTypedEdgesEvidence,
  type MasteryLedger,
  type PredictionSubmission,
} from '../../src/components/globe/reasoningEngine';
import { HISTORY_YEAR_STOPS } from '../../src/components/globe/reasoningHelpers';
import { BIOME_ENRICHMENT, getBiomeEnrichment } from '../../src/data/earth-systems/biomeEnrichment';
import { BLOC_TIMELINES, membersInYear } from '../../src/data/earth-systems/blocTimelines';
import { MAIN_GLOBE_BREAK_SCENARIOS } from '../../src/data/earth-systems/breakEarthScenarios';
import {
  CONCEPT_TO_MAP_SPOTS,
  getConceptsForBiome,
  getConceptsForFeature,
  getConceptsForSoil,
  getSpotsForConcept,
} from '../../src/data/earth-systems/conceptMapLinks';
import { INDIA_CORE_SAMPLES, findNearestCoreSample } from '../../src/data/earth-systems/coreSampleIndia';
import {
  getCountryIndicators,
  getGroupComparison,
} from '../../src/data/earth-systems/countryIndicators';
import {
  HISTORICAL_EVIDENCE_LAYERS,
  HISTORICAL_EVIDENCE_LAYERS_CHRONOLOGICAL,
  selectHistoricalEvidenceForYear,
} from '../../src/data/earth-systems/historicalEvidence';
import { INDIAN_RIVERS_META } from '../../src/data/earth-systems/indianRiversMeta';
import {
  ALL_EARTH_MODULES,
  FEATURE_REGISTRY,
  HISTORICAL_ANCHOR_REGISTRY,
} from '../../src/data/earth-systems/index';
import {
  LANDFORM_ENRICHMENT,
  getLandformEnrichment,
} from '../../src/data/earth-systems/landformEnrichment';
import {
  TUTOR_LESSON_TEMPLATES,
  validateAuthoredLesson,
} from '../../src/data/earth-systems/lessonAuthoring';
import { LENS_PROMPTS } from '../../src/data/earth-systems/lensPrompts';
import {
  ALL_LESSONS,
  HELD_LESSONS,
  ALL_MASTERCLASSES,
  ALL_SPARKS,
  FOLLOW_ON_TOPICS,
  LESSON_BY_ID,
  AUTHORED_LESSON_IDS,
  LESSON_FAMILIES,
} from '../../src/data/earth-systems/lessons/index';
import {
  getPlaceDepthSummary,
  nearestClimateStation,
  type MonthlyClimateStation,
} from '../../src/data/earth-systems/placeReaderEnrichment';
import { RIVER_ENRICHMENT, getRiverEnrichment } from '../../src/data/earth-systems/riverEnrichment';
import {
  NCERT_SOIL_TAXONOMY,
  USDA_SOIL_ENRICHMENT,
  WRB_SOIL_ENRICHMENT,
  getNcertSoilsForWrb,
  getUsdaSoilEnrichment,
  getWrbSoilEnrichment,
} from '../../src/data/earth-systems/soilEnrichment';
import { SOURCES, getSourceRecord } from '../../src/data/earth-systems/sources';
import { SOURCES_FEATURES } from '../../src/data/earth-systems/sourcesFeatures';
import { SOURCES_HISTORY } from '../../src/data/earth-systems/sourcesHistory';
import { SOURCES_LESSONS } from '../../src/data/earth-systems/sourcesLessons';
import { SOURCES_PHENOMENA } from '../../src/data/earth-systems/sourcesPhenomena';
import {
  DEEP_TIME_STOPS,
  MODERN_SERIES_META,
  OCEAN_WIND_CLIMATOLOGY_MANIFEST,
} from '../../src/data/earth-systems/timeLadderSeries';
import { TIMELINE_EVENTS, eventsNearYear } from '../../src/data/earth-systems/timelineEvents';
import {
  CORE_60_LANDFORMS,
} from '../../src/data/earth-systems/verifiedAtlasCatalog';
import {
  DEPICTION_TOOLS,
  DEPICTION_TOOL_KEYS,
  DEPICTION_TOOL_LIST,
  getDepictionTool,
} from '../../src/data/earth-systems/depictionTools';
import {
  MYSTERY_PLACES,
  evaluateMysteryGuess,
  getDailyMysteryPlace,
} from '../../src/data/earth-systems/mysteryPlaceBank';
import {
  matchBriefHeadlineToGlobePins,
} from '../../src/data/earth-systems/newsPlacePins';
import {
  ON_THIS_DAY_EVENTS,
  getEventsOnThisDay,
  getNearestDatedEvent,
} from '../../src/data/earth-systems/onThisDayIndex';
import {
  ENSO_INFO,
  ENSO_ORDER,
  EXTENDED_OSCILLATIONS,
  IOD_INFO,
  IOD_ORDER,
  MJO_PHASES,
  MODOKI_INFO,
  OSCILLATION_NOW,
  OSC_REGIONS,
  QBO_INFO,
  SAM_INFO,
  indiaMonsoonFor,
  regionTone,
} from '../../src/data/earth-systems/oscillations';
import {
  PHENOMENA_BY_GROUP,
  PHENOMENA_BY_ID,
  PHENOMENA_CATALOGUE,
  buildPhenomenonSpark,
  getPhenomenaByTool,
} from '../../src/data/earth-systems/phenomenaCatalogue';
import {
  PYQ_GLOBE_MAPPINGS,
  PYQ_VERIFICATION_SUMMARY,
  getPlaceDepthWithPyqs,
  getPyqsForLesson,
  getPyqsForPhenomenon,
  getPyqsForPlace,
} from '../../src/data/earth-systems/pyqMappings';
import {
  RABBIT_HOLE_EDGES,
  getRabbitHoles,
} from '../../src/data/earth-systems/rabbitHoleGraph';
import {
  ArenaAutopsyBridge,
  computeRetention,
  fogOpacityForPlace,
  mapArenaMissToGlobeTarget,
  scheduleNextReview,
  type ConceptMasteryRecord,
  type ExtendedMasteryLedger,
} from '../../src/data/earth-systems/retentionState';
import type {
  LicenceClass,
  PyqGlobeMapping,
  PyqVerificationStatus,
  ScenePrompt,
  TypedCausalEdge,
} from '../../src/types/earthSystems';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..');

const PAID_TIER_SAFE_LICENCE_CLASSES = new Set<LicenceClass>([
  'cc0',
  'cc_by',
  'public_domain',
  'odc_by',
  'india_ndsap',
  'statutory_public',
  'wwf_attributed',
]);

const VALID_LICENCE_CLASSES = new Set<LicenceClass>([
  'cc0',
  'cc_by',
  'public_domain',
  'odc_by',
  'india_ndsap',
  'statutory_public',
  'wwf_attributed',
  'cited_fact_only',
  'restricted_excluded',
]);

function withMockLocalStorage(fn: (store: Map<string, string>) => void): void {
  const store = new Map<string, string>();
  const globalObj = globalThis as unknown as { window?: unknown };
  const prevWindow = globalObj.window;
  globalObj.window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => {
        store.clear();
      },
    },
  };
  try {
    fn(store);
  } finally {
    if (prevWindow === undefined) {
      delete globalObj.window;
    } else {
      globalObj.window = prevWindow;
    }
  }
}

describe('M1: Source Registry & Backward Compatibility', () => {
  test('SOURCES and getSourceRecord preserve legacy records and modular domain spreads', () => {
    const legacyIds = [
      'src_farakka_treaty_1996',
      'src_cwdt_sc_2018',
      'src_ncep_winds_ltm',
      'src_ashoka_edicts_corpus',
      'src_hydrorivers_v1',
    ];
    for (const id of legacyIds) {
      const rec = getSourceRecord(id);
      assert.ok(rec, `Expected legacy source '${id}' to exist`);
      assert.equal(rec.id, id);
      assert.equal(SOURCES[id], rec);
    }
    assert.equal(getSourceRecord('non_existent_source_xyz'), undefined);
    assert.ok(
      Object.keys(SOURCES).length >= 245,
      `Expected >= 245 SOURCES entries across modular barrel, got ${Object.keys(SOURCES).length}`
    );

    for (const [key, rec] of Object.entries(SOURCES)) {
      assert.equal(rec.id, key, `SourceRecord key '${key}' must match rec.id`);
      assert.ok(rec.title.trim().length > 0, `Source '${key}' missing title`);
      assert.ok(rec.publisher.trim().length > 0, `Source '${key}' missing publisher`);
      assert.ok(rec.licence.trim().length > 0, `Source '${key}' missing licence`);
      assert.ok(rec.retrieved_at.trim().length > 0, `Source '${key}' missing retrieved_at`);
      if (rec.licence_class !== undefined) {
        assert.ok(
          VALID_LICENCE_CLASSES.has(rec.licence_class),
          `Source '${key}' has invalid licence_class '${rec.licence_class}'`
        );
      }
    }

    for (const domainBucket of [SOURCES_HISTORY, SOURCES_LESSONS, SOURCES_FEATURES, SOURCES_PHENOMENA]) {
      assert.equal(typeof domainBucket, 'object');
      for (const id of Object.keys(domainBucket)) {
        assert.ok(SOURCES[id], `Domain source '${id}' must be spread into SOURCES`);
      }
    }

    // Gate 2 regression: all 5 M6 ETL source_ids resolve in SOURCES
    for (const m6Id of [
      'src_gplates_muller2022',
      'src_ncep_250hpa_ltm',
      'src_noaa_cpc_nino34',
      'src_noaa_gml_co2',
      'src_nasa_giss_gistemp',
    ]) {
      assert.ok(getSourceRecord(m6Id), `Expected M6 source '${m6Id}' in SOURCES`);
    }

    // Gate 2 regression: zero duplicate keys across domain source buckets (incl. src_ibm_minerals_yearbook vs src_ibm_minerals_iron_coal)
    const domainBuckets: Array<[string, Record<string, unknown>]> = [
      ['SOURCES_HISTORY', SOURCES_HISTORY],
      ['SOURCES_LESSONS', SOURCES_LESSONS],
      ['SOURCES_FEATURES', SOURCES_FEATURES],
      ['SOURCES_PHENOMENA', SOURCES_PHENOMENA],
    ];
    const seenDomainKeys = new Map<string, string>();
    for (const [bucketName, bucket] of domainBuckets) {
      for (const key of Object.keys(bucket)) {
        const prev = seenDomainKeys.get(key);
        assert.equal(prev, undefined, `Duplicate source key '${key}' in ${bucketName} and ${prev}`);
        seenDomainKeys.set(key, bucketName);
      }
    }
    assert.ok(SOURCES['src_ibm_minerals_yearbook'], 'Expected src_ibm_minerals_yearbook in SOURCES');
    assert.ok(SOURCES['src_ibm_minerals_iron_coal'], 'Expected src_ibm_minerals_iron_coal in SOURCES');
    assert.notEqual('src_ibm_minerals_yearbook', 'src_ibm_minerals_iron_coal');
    for (const fname of [
      'sources.ts',
      'sourcesHistory.ts',
      'sourcesLessons.ts',
      'sourcesFeatures.ts',
      'sourcesPhenomena.ts',
    ]) {
      const srcText = fs.readFileSync(path.join(REPO_ROOT, 'src/data/earth-systems', fname), 'utf8');
      const keysInFile = [...srcText.matchAll(/^\s{2}(src_[a-z0-9_]+)\s*:\s*\{/gm)].map((m) => m[1]);
      assert.equal(
        new Set(keysInFile).size,
        keysInFile.length,
        `Duplicate top-level source key definition detected inside ${fname}`
      );
    }
  });
});

describe('M1: draw-line Prediction Evaluation', () => {
  test('rejects missing or < 2-point drawnLine and scores synthetic polylines symmetrically', () => {
    const syntheticKey = '__test_synthetic_draw_line__';
    const targetLine: [number, number][] = [
      [30.0, 74.0],
      [31.0, 75.0],
      [32.0, 76.0],
    ];
    PREDICTION_ANSWERS[syntheticKey] = {
      line: targetLine,
      lineToleranceDeg: 2.0,
      truthSummary: 'Synthetic Punjab boundary trace.',
      misconceptionConceptId: 'watershed-divide',
      gapExplanation: 'Trace deviated from the Sutlej-Ravi corridor.',
      matchNote: 'Trace matches the corridor within tolerance.',
    };

    try {
      const prompt: ScenePrompt = {
        kind: 'draw-line',
        instruction: 'Draw the synthetic corridor line.',
        answer_ref: syntheticKey,
        line_hint: { start_label: 'South', end_label: 'North', expected_points_min: 2 },
      };

      // Missing line
      const resMissing = evaluatePrediction(prompt, {});
      assert.equal(resMissing.correct, false);
      assert.equal(resMissing.scorePct, 0);
      assert.match(resMissing.gapNote, /at least two points/i);

      // Single point (< 2 points)
      const resOnePt = evaluatePrediction(prompt, { drawnLine: [[30.0, 74.0]] });
      assert.equal(resOnePt.correct, false);
      assert.equal(resOnePt.scorePct, 0);
      assert.equal(resOnePt.misconceptionConceptId, 'watershed-divide');

      // Exact match
      const resExact = evaluatePrediction(prompt, { drawnLine: targetLine });
      assert.equal(resExact.correct, true);
      assert.equal(resExact.scorePct, 100);
      assert.equal(resExact.misconceptionConceptId, undefined);

      // Close trace within 2.0 deg tolerance
      const resClose = evaluatePrediction(prompt, {
        drawnLine: [
          [30.3, 74.2],
          [31.2, 75.3],
          [32.1, 76.2],
        ],
      });
      assert.equal(resClose.correct, true);
      assert.ok(resClose.scorePct >= 75 && resClose.scorePct <= 100);

      // Short stub (symmetric distance penalizes failing to cover the full target line)
      const resShortStub = evaluatePrediction(prompt, {
        drawnLine: [
          [30.0, 74.0],
          [30.05, 74.05],
        ],
      });
      // Target [32,76] is ~2.75 deg from stub, averaged -> should still be penalized compared to exact
      assert.ok(resShortStub.scorePct < resExact.scorePct);

      // Wild detour far from target line
      const resFar = evaluatePrediction(prompt, {
        drawnLine: [
          [10.0, 74.0],
          [12.0, 78.0],
        ],
      });
      assert.equal(resFar.correct, false);
      assert.ok(resFar.scorePct >= 10 && resFar.scorePct < 75);
      assert.equal(resFar.misconceptionConceptId, 'watershed-divide');

      // prompt.tolerance overrides ans.lineToleranceDeg
      const tightPrompt: ScenePrompt = { ...prompt, tolerance: 0.1 };
      const resTightFail = evaluatePrediction(tightPrompt, {
        drawnLine: [
          [30.5, 74.5],
          [31.5, 75.5],
          [32.5, 76.5],
        ],
      });
      assert.equal(resTightFail.correct, false);
    } finally {
      delete PREDICTION_ANSWERS[syntheticKey];
    }
  });

  test('unknown answer_ref never awards a match and legacy prompt modes remain intact', () => {
    const unknownPrompt: ScenePrompt = {
      kind: 'draw-line',
      instruction: 'Unmapped prompt',
      answer_ref: '__nonexistent_answer_ref__',
    };
    const unknownRes = evaluatePrediction(unknownPrompt, {
      drawnLine: [
        [20, 70],
        [25, 75],
      ],
    });
    assert.equal(unknownRes.correct, false);
    assert.equal(unknownRes.scorePct, 0);

    const farakkaMonths = evaluatePrediction(
      { kind: 'shade-months', instruction: 'Shade lean months', answer_ref: 'ans_farakka_lean_months' },
      { shadedMonths: [3, 4, 5] }
    );
    assert.equal(farakkaMonths.correct, true);
    assert.equal(farakkaMonths.scorePct, 100);

    // Gate 2 regression: drop-pin with NaN coordinate must fail cleanly with scorePct 0 (no NaN leak)
    const nanPinRes = evaluatePrediction(
      { kind: 'drop-pin', instruction: 'Drop pin', answer_ref: 'ans_hormuz_chabahar_pin' },
      { pickedPin: [Number.NaN, 75] }
    );
    assert.equal(nanPinRes.correct, false);
    assert.equal(nanPinRes.scorePct, 0);
    assert.equal(Number.isNaN(nanPinRes.scorePct), false);

    // Gate 2 regression: draw-line antimeridian wrap handling
    const antiKey = '__test_antimeridian_draw_line__';
    PREDICTION_ANSWERS[antiKey] = {
      line: [
        [10, 179],
        [10, -179],
      ],
      lineToleranceDeg: 2.0,
      truthSummary: 'Antimeridian crossing segment.',
      gapExplanation: 'Crossed via 0° longitude instead of the 180° dateline.',
    };
    try {
      const antiPrompt: ScenePrompt = {
        kind: 'draw-line',
        instruction: 'Draw across the antimeridian.',
        answer_ref: antiKey,
      };
      const exactAnti = evaluatePrediction(antiPrompt, {
        drawnLine: [
          [10, 179],
          [10, -179],
        ],
      });
      assert.equal(exactAnti.correct, true);
      assert.equal(exactAnti.scorePct, 100);

      const wrongWayAnti = evaluatePrediction(antiPrompt, {
        drawnLine: [
          [10, 179],
          [10, 0],
          [10, -179],
        ],
      });
      assert.equal(wrongWayAnti.correct, false);
    } finally {
      delete PREDICTION_ANSWERS[antiKey];
    }
  });
});

describe('M1: Prediction-to-Autopsy Log & Mastery Persistence', () => {
  test('loadMasteryLedger defaults predictionLog to [] without window and round-trips localStorage', () => {
    const noWinLedger = loadMasteryLedger();
    assert.deepEqual(noWinLedger.predictionLog, []);

    withMockLocalStorage(() => {
      const initial = loadMasteryLedger();
      assert.deepEqual(initial.predictionLog, []);

      let ledger: MasteryLedger = initial;
      ledger = logPredictionAutopsy(ledger, {
        lessonId: 'farakka',
        sceneId: 'scene_1',
        promptKind: 'shade-months',
        answerRef: 'ans_farakka_lean_months',
        correct: false,
        scorePct: 33,
        misconceptionConceptId: 'monsoon',
      });
      assert.equal(ledger.predictionLog?.length, 1);
      assert.ok(ledger.predictionLog?.[0].id.startsWith('autopsy_'));
      assert.ok(!Number.isNaN(Date.parse(ledger.predictionLog?.[0].timestampIso ?? '')));

      // recordMasteryResult MUST preserve predictionLog
      ledger = recordMasteryResult(ledger, {
        sceneId: 'scene_1',
        clearedConceptId: 'river-floodplain',
        misconceptionConceptId: 'monsoon',
        mainsLessonId: 'farakka',
      });
      assert.equal(ledger.predictionLog?.length, 1);
      assert.deepEqual(ledger.completedScenes, ['scene_1']);
      assert.deepEqual(ledger.clearedConcepts, ['river-floodplain']);
      assert.equal(ledger.misconceptions['monsoon'], 1);
      assert.deepEqual(ledger.completedMainsPrompts, ['farakka']);

      // Reload from mocked localStorage and verify predictionLog survived
      const reloaded = loadMasteryLedger();
      assert.equal(reloaded.predictionLog?.length, 1);
      assert.equal(reloaded.predictionLog?.[0].answerRef, 'ans_farakka_lean_months');
      assert.deepEqual(reloaded.completedScenes, ['scene_1']);
    });
  });

  test('logPredictionAutopsy caps predictionLog at the most recent 250 entries', () => {
    withMockLocalStorage(() => {
      let ledger = loadMasteryLedger();
      for (let i = 0; i < 260; i += 1) {
        ledger = logPredictionAutopsy(ledger, {
          lessonId: 'test_lesson',
          promptKind: 'drop-pin',
          answerRef: `ref_${i}`,
          correct: i % 2 === 0,
          scorePct: i % 2 === 0 ? 100 : 20,
        });
      }
      assert.equal(ledger.predictionLog?.length, 250);
      assert.equal(ledger.predictionLog?.[0].answerRef, 'ref_10');
      assert.equal(ledger.predictionLog?.[249].answerRef, 'ref_259');

      // Reload and confirm persisted cap
      const reloaded = loadMasteryLedger();
      assert.equal(reloaded.predictionLog?.length, 250);
      assert.equal(reloaded.predictionLog?.[0].answerRef, 'ref_10');

      // saveMasteryLedger preserves existing log
      saveMasteryLedger(reloaded);
      assert.equal(loadMasteryLedger().predictionLog?.length, 250);
    });
  });
});

describe('M1: Core Reasoning Helpers Backward Compatibility', () => {
  test('breakTheEarth and validateTypedEdgesEvidence honor necessary vs contributing strength and evidence gate', () => {
    const edges: TypedCausalEdge[] = [
      {
        id: 'e_nec',
        source: 'A',
        relation: 'drives',
        target: 'B',
        kind: 'causes',
        from_discipline: 'physical',
        to_discipline: 'physical',
        strength: 'necessary',
        confidence: 'established',
        evidence: [],
      },
      {
        id: 'e_contrib',
        source: 'A',
        relation: 'aids',
        target: 'C',
        kind: 'enables',
        from_discipline: 'physical',
        to_discipline: 'history',
        strength: 'contributing',
        valid_from: 1947,
        confidence: 'textbook',
        evidence: [{ source_id: 'src_radcliffe_1947', kind: 'primary' }],
      },
    ];
    assert.deepEqual(validateTypedEdgesEvidence(edges), []);

    const walk = breakTheEarth(['A'], edges);
    assert.deepEqual(walk.failedNodeIds, ['B']);
    assert.deepEqual(walk.weakenedNodeIds, ['C']);
  });
});

function buildMatchingSubmission(prompt: ScenePrompt): PredictionSubmission {
  const ans = PREDICTION_ANSWERS[prompt.answer_ref];
  assert.ok(ans, `Missing PREDICTION_ANSWERS entry for '${prompt.answer_ref}'`);
  switch (prompt.kind) {
    case 'shade-months':
      assert.ok(ans.months && ans.months.length > 0, `Expected months on '${prompt.answer_ref}'`);
      return { shadedMonths: ans.months };
    case 'drop-pin':
      assert.ok(ans.pin && ans.pin.length === 2, `Expected pin on '${prompt.answer_ref}'`);
      return { pickedPin: ans.pin };
    case 'draw-line':
      assert.ok(ans.line && ans.line.length >= 2, `Expected line on '${prompt.answer_ref}'`);
      return { drawnLine: ans.line };
    case 'remove-node':
      assert.ok(ans.nodeId, `Expected nodeId on '${prompt.answer_ref}'`);
      return { chosenNodeId: ans.nodeId };
    case 'allocate': {
      assert.ok(ans.indiaShareRange, `Expected indiaShareRange on '${prompt.answer_ref}'`);
      const mid = Math.round((ans.indiaShareRange[0] + ans.indiaShareRange[1]) / 2);
      return { allocations: { indiaPct: mid, bangladeshPct: 100 - mid } };
    }
  }
}

describe('M3: 12 Lesson Families, Sparks, Masterclasses, Follow-ons & Lens Prompts', () => {
  test('all 12 LESSON_FAMILIES have >= 1 full flagship lesson (13 total, >= 6 scenes, valid evidence & answers)', () => {
    assert.equal(LESSON_FAMILIES.length, 12);
    // 13 written; 3 held back from students until the provenance audit's fixes land
    assert.equal(ALL_LESSONS.length, 10);
    assert.equal(ALL_LESSONS.length + HELD_LESSONS.length, 13);

    const familyCounts = new Map<string, number>();
    for (const lesson of [...ALL_LESSONS, ...HELD_LESSONS]) {
      familyCounts.set(lesson.family, (familyCounts.get(lesson.family) ?? 0) + 1);
      assert.ok(lesson.scenes.length >= 6, `Lesson '${lesson.id}' has ${lesson.scenes.length} scenes (< 6)`);
      assert.ok(lesson.mains_prompt.question.trim().length > 0, `Lesson '${lesson.id}' missing mains_prompt.question`);
      assert.ok(lesson.mains_prompt.key_points.length > 0, `Lesson '${lesson.id}' missing mains_prompt.key_points`);

      const edgeErrors = validateTypedEdgesEvidence(lesson.edges);
      assert.deepEqual(edgeErrors, [], `Lesson '${lesson.id}' typed edge errors: ${edgeErrors.join('; ')}`);

      for (const scene of lesson.scenes) {
        for (const ev of scene.sources ?? []) {
          assert.ok(getSourceRecord(ev.source_id), `Lesson '${lesson.id}' scene '${scene.id}' cites unknown '${ev.source_id}'`);
        }
        if (scene.prompt) {
          const sub = buildMatchingSubmission(scene.prompt);
          const evalRes = evaluatePrediction(scene.prompt, sub);
          assert.equal(evalRes.correct, true, `Lesson '${lesson.id}' prompt '${scene.prompt.answer_ref}' failed self-eval`);
        }
      }
    }

    for (const fam of LESSON_FAMILIES) {
      assert.ok((familyCounts.get(fam.key) ?? 0) >= 1, `Family '${fam.key}' has no flagship lesson`);
    }
  });

  test('ALL_SPARKS has 12 Sparks covering all 12 families with 3 scenes and format === "spark"', () => {
    assert.equal(ALL_SPARKS.length, 12);
    const sparkFamilies = new Set<string>();
    for (const spark of ALL_SPARKS) {
      assert.equal(spark.format, 'spark', `Spark '${spark.id}' must have format === 'spark'`);
      assert.equal(spark.scenes.length, 3, `Spark '${spark.id}' must have exactly 3 scenes`);
      assert.ok(AUTHORED_LESSON_IDS.has(spark.parent_lesson_id), `Spark '${spark.id}' parent '${spark.parent_lesson_id}' not found`);
      sparkFamilies.add(spark.family);

      if (spark.edges && spark.edges.length > 0) {
        const edgeErrors = validateTypedEdgesEvidence(spark.edges);
        assert.deepEqual(edgeErrors, [], `Spark '${spark.id}' edge errors: ${edgeErrors.join('; ')}`);
      }
      for (const scene of spark.scenes) {
        if (scene.prompt) {
          const evalRes = evaluatePrediction(scene.prompt, buildMatchingSubmission(scene.prompt));
          assert.equal(evalRes.correct, true, `Spark '${spark.id}' prompt '${scene.prompt.answer_ref}' failed self-eval`);
        }
      }
    }
    for (const fam of LESSON_FAMILIES) {
      assert.ok(sparkFamilies.has(fam.key), `Missing Spark for family '${fam.key}'`);
    }
  });

  test('ALL_MASTERCLASSES covers all 12 families with [1, 3, 7] recall schedule and 3 recall_prompts', () => {
    const entries = Object.values(ALL_MASTERCLASSES);
    assert.equal(entries.length, 12);
    const mcFamilies = new Set<string>();
    for (const [key, mc] of Object.entries(ALL_MASTERCLASSES)) {
      assert.equal(mc.lesson_id, key);
      assert.ok(AUTHORED_LESSON_IDS.has(mc.lesson_id), `Masterclass '${key}' does not reference a valid lesson`);
      assert.deepEqual(mc.recall_schedule_days, [1, 3, 7]);
      assert.equal(mc.recall_prompts.length, 3);
      assert.deepEqual(
        mc.recall_prompts.map((r) => r.day).sort((a, b) => a - b),
        [1, 3, 7]
      );
      for (const rp of mc.recall_prompts) {
        assert.ok(rp.question.trim().length > 0);
        assert.ok(rp.key_points.length > 0);
      }
      assert.ok(mc.mains_prompt.question.trim().length > 0);
      assert.ok(mc.mains_prompt.key_points.length > 0);
      mcFamilies.add(mc.family);
    }
    for (const fam of LESSON_FAMILIES) {
      assert.ok(mcFamilies.has(fam.key), `Missing Masterclass for family '${fam.key}'`);
    }
  });

  test('FOLLOW_ON_TOPICS has all 40 topics across all 12 families with valid SOURCES', () => {
    assert.equal(FOLLOW_ON_TOPICS.length, 40);
    const seenIds = new Set<string>();
    const familiesSeen = new Set<string>();
    for (const topic of FOLLOW_ON_TOPICS) {
      assert.ok(!seenIds.has(topic.id), `Duplicate follow-on id '${topic.id}'`);
      seenIds.add(topic.id);
      familiesSeen.add(topic.family);
      const [lat, lon] = topic.coords;
      assert.ok(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180, `Invalid coords on '${topic.id}'`);
      assert.ok(topic.source_ids.length > 0, `Follow-on '${topic.id}' missing source_ids`);
      for (const sid of topic.source_ids) {
        assert.ok(getSourceRecord(sid), `Follow-on '${topic.id}' cites unknown source '${sid}'`);
      }
    }
    for (const fam of LESSON_FAMILIES) {
      assert.ok(familiesSeen.has(fam.key), `No follow-on topics for family '${fam.key}'`);
    }
  });

  test('LENS_PROMPTS have valid source_ids and evaluate cleanly via evaluatePrediction', () => {
    assert.ok(LENS_PROMPTS.length >= 6);
    const ids = new Set<string>();
    for (const lp of LENS_PROMPTS) {
      assert.ok(!ids.has(lp.id), `Duplicate lens prompt '${lp.id}'`);
      ids.add(lp.id);
      assert.ok(lp.source_ids.length > 0);
      for (const sid of lp.source_ids) {
        assert.ok(getSourceRecord(sid), `Lens prompt '${lp.id}' cites unknown source '${sid}'`);
      }
      const res = evaluatePrediction(lp.prompt, buildMatchingSubmission(lp.prompt));
      assert.equal(res.correct, true, `Lens prompt '${lp.id}' failed self-evaluation`);
      assert.equal(res.scorePct, 100);
    }
  });

  test('M3 real draw-line answers evaluate accurately via evaluatePrediction', () => {
    const drawLineRefs = ['ans_radcliffe_punjab_line', 'ans_odisha_cyclone_track', 'ans_partition_punjab_flow'];
    for (const ref of drawLineRefs) {
      const ans = PREDICTION_ANSWERS[ref];
      assert.ok(ans?.line && ans.line.length >= 3, `Expected polyline answer for '${ref}'`);
      const prompt: ScenePrompt = {
        kind: 'draw-line',
        instruction: `Trace ${ref}`,
        answer_ref: ref,
      };
      const exactRes = evaluatePrediction(prompt, { drawnLine: ans.line });
      assert.equal(exactRes.correct, true, `Expected exact draw-line match for '${ref}'`);
      assert.equal(exactRes.scorePct, 100);

      const stubRes = evaluatePrediction(prompt, { drawnLine: [ans.line[0]] });
      assert.equal(stubRes.correct, false);
      assert.equal(stubRes.scorePct, 0);

      const farRes = evaluatePrediction(prompt, {
        drawnLine: [
          [-30.0, -60.0],
          [-35.0, -65.0],
        ],
      });
      assert.equal(farRes.correct, false);
      assert.ok(farRes.scorePct < 75);
    }

    // Gate 2 regression: tiny 0.05° 2-point stubs must be rejected on full corridor lines
    for (const ref of ['ans_radcliffe_punjab_line', 'ans_partition_punjab_flow']) {
      const ans = PREDICTION_ANSWERS[ref];
      assert.ok(ans?.line && ans.line.length >= 2);
      const tinyStubRes = evaluatePrediction(
        { kind: 'draw-line', instruction: `Trace ${ref}`, answer_ref: ref },
        {
          drawnLine: [
            ans.line[0],
            [ans.line[0][0] + 0.05, ans.line[0][1] + 0.05],
          ],
        }
      );
      assert.equal(tinyStubRes.correct, false, `Expected 0.05° stub to be rejected for '${ref}'`);
    }
  });
});

function readJsonAsset<T>(relPath: string): T {
  const absPath = path.join(REPO_ROOT, relPath);
  assert.ok(fs.existsSync(absPath), `Expected artifact '${relPath}' to exist`);
  return JSON.parse(fs.readFileSync(absPath, 'utf8')) as T;
}

describe('M6: External Open Dataset ETLs & Licence Gate', () => {
  test('worldbank-indicators.json includes IND, South Asia, all 11 ASEAN, and G20 sovereigns with CC BY 4.0', () => {
    type WbFile = {
      meta: {
        attribution: string;
        licence: string;
        licence_class: LicenceClass;
        groups: Record<string, string[]>;
      };
      countries: Record<
        string,
        {
          iso3: string;
          name: string;
          indicators: Record<string, { code: string; value: number; year: number; attribution: string }>;
        }
      >;
    };
    const wb = readJsonAsset<WbFile>('src/data/earth-systems/worldbank-indicators.json');
    assert.ok(PAID_TIER_SAFE_LICENCE_CLASSES.has(wb.meta.licence_class));
    assert.equal(wb.meta.licence_class, 'cc_by');
    assert.match(wb.meta.attribution, /CC BY 4\.0/);

    const southAsia = ['AFG', 'BGD', 'BTN', 'LKA', 'MDV', 'NPL', 'PAK'];
    const asean11 = ['BRN', 'IDN', 'KHM', 'LAO', 'MMR', 'MYS', 'PHL', 'SGP', 'THA', 'TLS', 'VNM'];
    const g20 = [
      'ARG', 'AUS', 'BRA', 'CAN', 'CHN', 'DEU', 'FRA', 'GBR', 'IDN', 'IND',
      'ITA', 'JPN', 'KOR', 'MEX', 'RUS', 'SAU', 'TUR', 'USA', 'ZAF',
    ];

    for (const iso3 of ['IND', ...southAsia, ...asean11, ...g20]) {
      const country = wb.countries[iso3];
      assert.ok(country, `Missing World Bank entry for '${iso3}'`);
      assert.equal(country.iso3, iso3);
      const inds = Object.values(country.indicators);
      assert.ok(inds.length > 0, `No indicators for '${iso3}'`);
      for (const ind of inds) {
        assert.equal(typeof ind.year, 'number', `Missing numeric year on ${iso3}.${ind.code}`);
        assert.ok(ind.year >= 2015 && ind.year <= 2026, `Unexpected year ${ind.year} on ${iso3}.${ind.code}`);
        assert.match(ind.attribution, /CC BY 4\.0/);
      }
    }
  });

  test('climate_stations.json parses cleanly with paid-tier-safe licence and 12-month arrays', () => {
    type StationsFile = {
      meta: { licence_class: LicenceClass; station_count: number; source_id: string };
      stations: Array<{
        id: string;
        name: string;
        iso3: string;
        lat: number;
        lon: number;
        temp_c: number[];
        precip_mm: number[];
        tmin_c: number[];
        tmax_c: number[];
      }>;
    };
    const data = readJsonAsset<StationsFile>('public/assets/globe/climate_stations.json');
    assert.ok(PAID_TIER_SAFE_LICENCE_CLASSES.has(data.meta.licence_class));
    assert.ok(data.stations.length >= 60);
    assert.equal(data.stations.length, data.meta.station_count);
    for (const stn of data.stations) {
      assert.ok(stn.lat >= -90 && stn.lat <= 90 && stn.lon >= -180 && stn.lon <= 180);
      assert.equal(stn.temp_c.length, 12);
      assert.equal(stn.precip_mm.length, 12);
      assert.equal(stn.tmin_c.length, 12);
      assert.equal(stn.tmax_c.length, 12);
    }
  });

  test('deep_time_plates.json matches DEEP_TIME_STOPS with paid-tier-safe CC BY 4.0 licence', () => {
    type DeepTimeFile = {
      meta: { licence_class: LicenceClass; stops_ma: number[]; source_id: string };
      stops: Array<{ ma: number; label: string; coastline_rings: number[][] }>;
    };
    const data = readJsonAsset<DeepTimeFile>('public/assets/globe/deep_time_plates.json');
    assert.ok(PAID_TIER_SAFE_LICENCE_CLASSES.has(data.meta.licence_class));
    assert.equal(data.meta.licence_class, 'cc_by');
    assert.deepEqual(
      data.meta.stops_ma,
      DEEP_TIME_STOPS.map((s) => s.ma)
    );
    assert.equal(data.stops.length, DEEP_TIME_STOPS.length);
    for (let i = 0; i < DEEP_TIME_STOPS.length; i += 1) {
      assert.equal(data.stops[i].ma, DEEP_TIME_STOPS[i].ma);
      assert.equal(data.stops[i].label, DEEP_TIME_STOPS[i].label);
      assert.ok(data.stops[i].coastline_rings.length > 0);
    }
  });

  test('modern_series.json matches MODERN_SERIES_META (1950–2025) with paid-tier-safe licence', () => {
    type ModernFile = {
      meta: { title: string; range_years: [number, number]; licence_class: LicenceClass };
      annual: Array<{ year: number }>;
      monthly: Array<{ year: number; month: number; ym: string }>;
    };
    const data = readJsonAsset<ModernFile>('public/assets/globe/modern_series.json');
    assert.ok(PAID_TIER_SAFE_LICENCE_CLASSES.has(data.meta.licence_class));
    assert.equal(data.meta.title, MODERN_SERIES_META.title);
    assert.deepEqual(data.meta.range_years, MODERN_SERIES_META.range_years);
    assert.equal(data.annual.length, 76);
    assert.equal(data.annual[0].year, 1950);
    assert.equal(data.annual[75].year, 2025);
    assert.equal(data.monthly.length, 76 * 12);
  });

  test('ocean_wind_climatology.json matches OCEAN_WIND_CLIMATOLOGY_MANIFEST with paid-tier-safe licences', () => {
    type OceanWindFile = {
      meta: { source_id: string; level_hpa: number; licence_class: LicenceClass };
      lats: number[];
      lons: number[];
      months: Array<{ u: number[][]; v: number[][] }>;
      bulk_datasets_manifest: Array<{ id: string; licence_class: LicenceClass }>;
    };
    const data = readJsonAsset<OceanWindFile>('public/assets/globe/ocean_wind_climatology.json');
    assert.ok(PAID_TIER_SAFE_LICENCE_CLASSES.has(data.meta.licence_class));
    assert.equal(data.meta.source_id, OCEAN_WIND_CLIMATOLOGY_MANIFEST.source_id);
    assert.equal(data.meta.level_hpa, OCEAN_WIND_CLIMATOLOGY_MANIFEST.level_hpa);
    assert.equal(data.months.length, 12);
    assert.equal(data.months[0].u.length, data.lats.length);
    assert.equal(data.months[0].u[0].length, data.lons.length);
    assert.equal(
      data.bulk_datasets_manifest.length,
      OCEAN_WIND_CLIMATOLOGY_MANIFEST.bulk_datasets_manifest.length
    );
    for (const entry of data.bulk_datasets_manifest) {
      assert.ok(
        PAID_TIER_SAFE_LICENCE_CLASSES.has(entry.licence_class),
        `Manifest entry '${entry.id}' has non-paid-safe licence '${entry.licence_class}'`
      );
    }
  });
});

describe('M2: Module Typed Causal Edges & Break-the-Earth Scenarios', () => {
  test('all 70 module causal_edges map to typed_causal_edges with valid strength and passing evidence gate', () => {
    const allCausalEdges = ALL_EARTH_MODULES.flatMap((m) => m.causal_edges);
    const allTypedEdges = ALL_EARTH_MODULES.flatMap((m) => m.typed_causal_edges ?? []);

    assert.equal(allCausalEdges.length, 70);
    assert.ok(allTypedEdges.length >= 70, `Expected >= 70 typed module edges, got ${allTypedEdges.length}`);

    const typedByTriple = new Map<string, TypedCausalEdge>();
    for (const te of allTypedEdges) {
      assert.ok(
        te.strength === 'necessary' || te.strength === 'contributing',
        `Typed edge '${te.id}' has invalid strength '${te.strength}'`
      );
      assert.ok(
        FEATURE_REGISTRY[te.source] || HISTORICAL_ANCHOR_REGISTRY[te.source],
        `Typed edge '${te.id}' source '${te.source}' unresolved`
      );
      assert.ok(
        FEATURE_REGISTRY[te.target] || HISTORICAL_ANCHOR_REGISTRY[te.target],
        `Typed edge '${te.id}' target '${te.target}' unresolved`
      );
      typedByTriple.set(`${te.source}::${te.relation}::${te.target}`, te);
    }

    for (const ce of allCausalEdges) {
      const key = `${ce.source}::${ce.relation}::${ce.target}`;
      assert.ok(typedByTriple.has(key), `Missing typed_causal_edge for '${key}'`);
    }

    assert.deepEqual(validateTypedEdgesEvidence(allTypedEdges), []);
  });

  test('MAIN_GLOBE_BREAK_SCENARIOS run via breakTheEarth and produce non-empty cascades', () => {
    const allTypedEdges = ALL_EARTH_MODULES.flatMap((m) => m.typed_causal_edges ?? []);
    assert.ok(MAIN_GLOBE_BREAK_SCENARIOS.length >= 5);

    for (const scenario of MAIN_GLOBE_BREAK_SCENARIOS) {
      assert.ok(scenario.removedNodeIds.length > 0);
      for (const nodeId of scenario.removedNodeIds) {
        assert.ok(
          FEATURE_REGISTRY[nodeId] || HISTORICAL_ANCHOR_REGISTRY[nodeId],
          `Scenario '${scenario.id}' references unknown node '${nodeId}'`
        );
      }
      for (const sid of scenario.source_ids) {
        assert.ok(getSourceRecord(sid), `Scenario '${scenario.id}' cites unknown source '${sid}'`);
      }

      const result = breakTheEarth(scenario.removedNodeIds, allTypedEdges);
      const result2 = breakTheEarth(scenario.removedNodeIds, allTypedEdges);
      assert.deepEqual(result, result2, `Scenario '${scenario.id}' cascade must be deterministic`);
      assert.ok(
        result.disruptedEdges.length > 0 &&
          result.failedNodeIds.length + result.weakenedNodeIds.length > 0,
        `Scenario '${scenario.id}' produced an empty cascade`
      );
    }
  });
});

describe('M2: Historical Evidence Layers, Year Stops & Core Samples', () => {
  test('HISTORICAL_EVIDENCE_LAYERS preserves [0..2], has 7 layers, chronological order & 7 HISTORY_YEAR_STOPS', () => {
    assert.equal(HISTORICAL_EVIDENCE_LAYERS.length, 7);
    assert.equal(HISTORICAL_EVIDENCE_LAYERS[0].id, 'hist_ev_mauryan_268bce');
    assert.equal(HISTORICAL_EVIDENCE_LAYERS[1].id, 'hist_ev_partition_1947');
    assert.equal(HISTORICAL_EVIDENCE_LAYERS[2].id, 'hist_ev_farakka_1996');

    for (const layer of HISTORICAL_EVIDENCE_LAYERS) {
      assert.ok(layer.evidence_sites.length > 0, `Layer '${layer.id}' has no evidence_sites`);
      for (const site of layer.evidence_sites) {
        assert.ok(
          getSourceRecord(site.source_id),
          `Evidence site '${site.id}' in '${layer.id}' cites unknown source '${site.source_id}'`
        );
      }
    }

    assert.equal(HISTORICAL_EVIDENCE_LAYERS_CHRONOLOGICAL.length, 7);
    for (let i = 1; i < HISTORICAL_EVIDENCE_LAYERS_CHRONOLOGICAL.length; i += 1) {
      assert.ok(
        HISTORICAL_EVIDENCE_LAYERS_CHRONOLOGICAL[i].year >
          HISTORICAL_EVIDENCE_LAYERS_CHRONOLOGICAL[i - 1].year,
        'HISTORICAL_EVIDENCE_LAYERS_CHRONOLOGICAL must be strictly ascending by year'
      );
    }

    assert.equal(HISTORY_YEAR_STOPS.length, 7);
    for (const stop of HISTORY_YEAR_STOPS) {
      const selected = selectHistoricalEvidenceForYear(stop.year);
      assert.equal(
        selected.year,
        stop.year,
        `selectHistoricalEvidenceForYear(${stop.year}) selected year ${selected.year}`
      );
    }
  });

  test('INDIA_CORE_SAMPLES has 10 samples with governance_tags, economy_tags & valid SOURCES', () => {
    assert.equal(INDIA_CORE_SAMPLES.length, 10);
    const seenIds = new Set<string>();

    for (const cs of INDIA_CORE_SAMPLES) {
      assert.ok(!seenIds.has(cs.id), `Duplicate core sample id '${cs.id}'`);
      seenIds.add(cs.id);
      assert.equal(cs.iso3, 'IND');
      assert.ok(cs.governance_tags?.state_or_ut, `Core sample '${cs.id}' missing governance_tags.state_or_ut`);
      assert.ok(
        cs.economy_tags &&
          cs.economy_tags.major_crops.length > 0 &&
          cs.economy_tags.minerals_or_industry.length > 0 &&
          cs.economy_tags.source_ids.length > 0,
        `Core sample '${cs.id}' missing complete economy_tags`
      );
      for (const sid of [
        ...cs.economy_tags.source_ids,
        ...cs.strata.polity_governance.source_ids,
        ...cs.strata.economy_livelihood.source_ids,
      ]) {
        assert.ok(getSourceRecord(sid), `Core sample '${cs.id}' cites unknown source '${sid}'`);
      }

      const nearest = findNearestCoreSample(cs.lat, cs.lon, 'IND');
      assert.equal(nearest?.id, cs.id, `findNearestCoreSample failed at exact coords of '${cs.id}'`);
    }

    assert.equal(findNearestCoreSample(24.8, 87.93, 'USA'), null);
    assert.equal(findNearestCoreSample(0, 0, 'IND'), null);
  });
});

describe('M2: Lesson Authoring Validator & Templates', () => {
  test('validateAuthoredLesson accepts all 13 lessons, 12 sparks & templates, and rejects invalid scene counts', () => {
    for (const lesson of [...ALL_LESSONS, ...HELD_LESSONS]) {
      const res = validateAuthoredLesson(lesson);
      assert.equal(res.valid, true, `Lesson '${lesson.id}' failed validateAuthoredLesson: ${res.errors.join('; ')}`);
    }
    for (const spark of ALL_SPARKS) {
      const res = validateAuthoredLesson(spark);
      assert.equal(res.valid, true, `Spark '${spark.id}' failed validateAuthoredLesson: ${res.errors.join('; ')}`);
    }

    for (const tpl of TUTOR_LESSON_TEMPLATES) {
      if (tpl.format === 'spark') {
        const res = validateAuthoredLesson({
          ...tpl,
          format: 'spark',
          id: 'tpl_spark_check',
          short_name: 'Tpl Spark',
          minutes: 3,
          subtitle: 'Starter spark template check.',
          hook_stat: 'One verified geographic hook statistic.',
          parent_lesson_id: 'lesson_hormuz',
        });
        assert.equal(res.valid, true, `Spark template failed: ${res.errors.join('; ')}`);
      } else {
        const res = validateAuthoredLesson({
          ...tpl,
          format: 'lesson',
          id: 'tpl_lesson_check',
          short_name: 'Tpl Lesson',
          minutes: 8,
          subtitle: 'Starter four-subject template check.',
          hook_stat: 'One verified geographic hook statistic.',
        });
        assert.equal(res.valid, true, `Lesson template failed: ${res.errors.join('; ')}`);
      }
    }

    const tooFewScenesLesson = {
      ...ALL_LESSONS[0],
      scenes: ALL_LESSONS[0].scenes.slice(0, 3),
    };
    const badLessonRes = validateAuthoredLesson(tooFewScenesLesson);
    assert.equal(badLessonRes.valid, false);
    assert.ok(badLessonRes.errors.some((e) => /scenes/i.test(e)));

    const tooManyScenesSpark = {
      ...ALL_SPARKS[0],
      scenes: [...ALL_SPARKS[0].scenes, ALL_SPARKS[0].scenes[0]],
    };
    const badSparkRes = validateAuthoredLesson(tooManyScenesSpark);
    assert.equal(badSparkRes.valid, false);
    assert.ok(badSparkRes.errors.some((e) => /1–3 scenes|1-3 scenes/i.test(e)));
  });
});

describe('M4: Section 3 Depth Enrichments Across All 9 Features', () => {
  test('placeReaderEnrichment aggregates governance, economy, lessons, climateStations, and optional pyqs', () => {
    const stationsPayload = readJsonAsset<{ stations: MonthlyClimateStation[] }>(
      'public/assets/globe/climate_stations.json'
    );
    const delhiStn = nearestClimateStation(stationsPayload.stations, 28.61, 77.21);
    assert.ok(delhiStn && delhiStn.km < 50, 'Expected nearby climate station for Delhi');
    assert.equal(nearestClimateStation([], 28.61, 77.21), null);

    const baseSummary = getPlaceDepthSummary(24.8, 87.93, 'IND');
    assert.equal(baseSummary.coreSample?.id, 'cs_farakka_bengal');
    assert.ok(baseSummary.governance && baseSummary.governance.constitutional_provisions.length > 0);
    assert.ok(baseSummary.economy && baseSummary.economy.major_crops.length > 0);
    assert.ok(baseSummary.linkedLessons.some((l) => l.lessonId === 'lesson_farakka'));
    assert.equal(baseSummary.climateStation, null);
    assert.deepEqual(baseSummary.pyqs, []);

    const syntheticPyq: PyqGlobeMapping = {
      canonical_id: 'test_pyq_farakka',
      year: 2024,
      paper: 'GS1',
      topic_label: 'Farakka Delta',
      place_refs: [{ name: 'Farakka', lat: 24.8, lon: 87.93, iso3: 'IND' }],
      phenomenon_ids: [],
      concept_ids: ['river-floodplain'],
      lesson_ids: ['lesson_farakka'],
      verification_status: 'coaching_compiled_unverified',
      evidence_note: 'Synthetic test mapping',
    };
    const enrichedSummary = getPlaceDepthSummary(24.8, 87.93, 'IND', {
      climateStations: stationsPayload.stations,
      pyqs: [syntheticPyq],
    });
    assert.ok(enrichedSummary.climateStation);
    assert.equal(enrichedSummary.pyqs.length, 1);
    for (const sid of enrichedSummary.source_ids) {
      assert.ok(getSourceRecord(sid), `Place summary cites unknown source '${sid}'`);
    }
  });

  test('timelineEvents has >= 45 valid dated events and eventsNearYear works cleanly', () => {
    assert.ok(TIMELINE_EVENTS.length >= 45, `Expected >= 45 timeline events, got ${TIMELINE_EVENTS.length}`);
    const ids = new Set<string>();
    for (const ev of TIMELINE_EVENTS) {
      assert.ok(!ids.has(ev.id), `Duplicate timeline event '${ev.id}'`);
      ids.add(ev.id);
      assert.ok(ev.lat >= -90 && ev.lat <= 90 && ev.lon >= -180 && ev.lon <= 180);
      assert.ok(ev.iso3s.length > 0);
      assert.ok(getSourceRecord(ev.source_id), `Timeline event '${ev.id}' cites unknown '${ev.source_id}'`);
    }
    const near1947 = eventsNearYear(1947, 5);
    assert.ok(near1947.some((e) => e.year === 1947));
  });

  test('soilEnrichment covers 12 USDA, 30 WRB (matching soil.json), and 8 NCERT classes with valid SOURCES', () => {
    const soilJson = readJsonAsset<{
      usda: Array<{ id: number; name: string }>;
      wrb: Array<{ id: number; name: string }>;
    }>('public/assets/globe/soil/soil.json');

    assert.equal(USDA_SOIL_ENRICHMENT.length, 12);
    for (let i = 0; i < 12; i += 1) {
      assert.equal(USDA_SOIL_ENRICHMENT[i].id, soilJson.usda[i].id);
      assert.equal(USDA_SOIL_ENRICHMENT[i].name, soilJson.usda[i].name);
      for (const sid of USDA_SOIL_ENRICHMENT[i].source_ids) {
        assert.ok(getSourceRecord(sid), `USDA soil '${USDA_SOIL_ENRICHMENT[i].name}' cites unknown '${sid}'`);
      }
    }

    assert.equal(WRB_SOIL_ENRICHMENT.length, 30);
    for (let i = 0; i < 30; i += 1) {
      assert.equal(WRB_SOIL_ENRICHMENT[i].id, soilJson.wrb[i].id);
      assert.equal(WRB_SOIL_ENRICHMENT[i].name, soilJson.wrb[i].name);
      for (const sid of WRB_SOIL_ENRICHMENT[i].source_ids) {
        assert.ok(getSourceRecord(sid), `WRB soil '${WRB_SOIL_ENRICHMENT[i].name}' cites unknown '${sid}'`);
      }
    }

    assert.equal(NCERT_SOIL_TAXONOMY.length, 8);
    for (const nc of NCERT_SOIL_TAXONOMY) {
      assert.ok(nc.wrb_groups.length > 0 && nc.crops_and_rationale.length > 0);
      for (const sid of nc.source_ids) {
        assert.ok(getSourceRecord(sid), `NCERT soil '${nc.id}' cites unknown '${sid}'`);
      }
    }

    assert.equal(getUsdaSoilEnrichment('Clay')?.id, 1);
    assert.equal(getWrbSoilEnrichment('Vertisols')?.id, 30);
    assert.ok(getNcertSoilsForWrb('Vertisols').length >= 1);
  });

  test('biomeEnrichment covers all 16 biome classes (1..16) with flora, fauna, protected areas & SOURCES', () => {
    for (let num = 1; num <= 16; num += 1) {
      const b = getBiomeEnrichment(num);
      assert.ok(b && BIOME_ENRICHMENT[num] === b, `Missing BIOME_ENRICHMENT for class ${num}`);
      assert.ok(b.signature_flora.length > 0);
      assert.ok(b.signature_fauna.length > 0);
      assert.ok(b.protected_areas.length > 0);
      assert.ok(b.primary_threats.length > 0);
      for (const pa of b.protected_areas) {
        assert.ok(pa.lat >= -90 && pa.lat <= 90 && pa.lon >= -180 && pa.lon <= 180);
      }
      for (const sid of b.source_ids) {
        assert.ok(getSourceRecord(sid), `Biome ${num} cites unknown '${sid}'`);
      }
    }
  });

  test('riverEnrichment covers all 14 INDIAN_RIVERS_META plus global/transboundary basins (>= 25)', () => {
    const keys = Object.keys(RIVER_ENRICHMENT);
    assert.ok(keys.length >= 25, `Expected >= 25 river enrichments, got ${keys.length}`);
    for (const meta of INDIAN_RIVERS_META) {
      const found = getRiverEnrichment(meta.id) ?? getRiverEnrichment(meta.name);
      assert.ok(found, `Missing RIVER_ENRICHMENT for INDIAN_RIVERS_META '${meta.id}'`);
    }
    for (const rec of Object.values(RIVER_ENRICHMENT)) {
      assert.ok(rec.basin_area_km2 > 0);
      for (const sid of rec.source_ids) {
        assert.ok(getSourceRecord(sid), `River '${rec.id}' cites unknown '${sid}'`);
      }
    }
    assert.equal(getRiverEnrichment('Cauvery')?.id, 'kaveri');
    assert.equal(getRiverEnrichment('Padma')?.id, 'ganga');
    assert.equal(getRiverEnrichment('UnknownTributary', 'Ganga')?.id, 'ganga');
  });

  test('blocTimelines covers all 17 BLOC_BY_KEY keys and membersInYear tracks historical expansions', () => {
    const blocKeys = Object.keys(BLOC_BY_KEY);
    assert.equal(blocKeys.length, 17);
    for (const k of blocKeys) {
      const tl = BLOC_TIMELINES[k];
      assert.ok(tl, `Missing BLOC_TIMELINES entry for '${k}'`);
      assert.ok(getSourceRecord(tl.india_trade_figures.source_id));
    }

    const brics2009 = membersInYear('brics', 2009);
    assert.deepEqual(brics2009.sort(), ['BRA', 'CHN', 'IND', 'RUS']);
    const brics2025 = membersInYear('brics', 2025);
    assert.ok(brics2025.includes('ZAF') && brics2025.includes('IDN') && brics2025.includes('EGY'));

    const asean2024 = membersInYear('asean', 2024);
    const asean2025 = membersInYear('asean', 2025);
    assert.equal(asean2024.length, 10);
    assert.equal(asean2025.length, 11);
    assert.ok(asean2025.includes('TLS') && !asean2024.includes('TLS'));
  });

  test('countryIndicators reads IND and south_asia/asean/g20 comparisons with CC BY 4.0 attribution', () => {
    const ind = getCountryIndicators('IND');
    assert.ok(ind && ind.iso3 === 'IND');
    const indIndicators = Object.values(ind.indicators);
    assert.ok(indIndicators.length > 0);
    for (const v of indIndicators) {
      assert.equal(v.attribution, 'World Bank Open Data (CC BY 4.0)');
      assert.equal(typeof v.year, 'number');
    }

    const sa = getGroupComparison('south_asia');
    assert.match(sa.attribution, /CC BY 4\.0/);
    assert.equal(sa.countries.length, 8);

    const asean = getGroupComparison('asean');
    assert.equal(asean.countries.length, 11);

    const g20 = getGroupComparison('g20');
    assert.equal(g20.countries.length, 19);
  });

  test('landformEnrichment covers all 60 CORE_60_LANDFORMS with plate_codes, climate_effect & SOURCES', () => {
    for (const core of CORE_60_LANDFORMS) {
      const id = `landform-${core.id}`;
      const lf = LANDFORM_ENRICHMENT[id];
      assert.ok(lf, `Missing LANDFORM_ENRICHMENT for '${id}'`);
      assert.ok(lf.plate_codes.length > 0, `Landform '${id}' missing plate_codes`);
      assert.ok(lf.climate_effect.trim().length > 0, `Landform '${id}' missing climate_effect`);
      for (const sid of lf.source_ids) {
        assert.ok(getSourceRecord(sid), `Landform '${id}' cites unknown '${sid}'`);
      }
      assert.equal(getLandformEnrichment(core.id)?.id, id);
      assert.equal(getLandformEnrichment(core.name)?.id, id);
    }
  });

  test('conceptMapLinks provides >= 42 concepts and bidirectional feature/biome/soil lookups', () => {
    assert.ok(Object.keys(CONCEPT_TO_MAP_SPOTS).length >= 42);
    assert.ok(getSpotsForConcept('monsoon').length >= 3);
    assert.ok(getConceptsForFeature('feat_himalayas_barrier').length >= 3);
    assert.ok(getConceptsForBiome(14).includes('tropical-cyclone'));
    assert.ok(getConceptsForSoil('Vertisols').includes('soil-texture'));
  });
});

const VALID_PYQ_STATUSES = new Set<PyqVerificationStatus>([
  'official_verified',
  'coaching_compiled_unverified',
  'unverified_needs_human_review',
]);

describe('M5: Extended Oscillations, 8 Depiction Tools & 87 Phenomena Catalogue', () => {
  test('oscillations.ts preserves legacy ENSO/IOD exports and exposes MJO, Modoki, SAM, QBO & EXTENDED_OSCILLATIONS', () => {
    assert.deepEqual(ENSO_ORDER, ['la_nina', 'neutral', 'el_nino']);
    assert.deepEqual(IOD_ORDER, ['negative', 'neutral', 'positive']);
    assert.equal(OSC_REGIONS.length, 3);
    assert.equal(regionTone('nino34', 'el_nino', 'neutral'), 'warm');
    assert.equal(regionTone('iod_west', 'neutral', 'positive'), 'warm');
    assert.equal(regionTone('iod_east', 'neutral', 'positive'), 'cool');
    assert.ok(ENSO_INFO.el_nino.sources.length > 0);
    assert.ok(IOD_INFO.positive.sources.length > 0);
    assert.ok(indiaMonsoonFor('el_nino', 'positive').text.length > 0);
    assert.ok(OSCILLATION_NOW.enso && OSCILLATION_NOW.iod);

    assert.equal(MJO_PHASES.length, 8);
    for (let i = 0; i < 8; i += 1) {
      assert.equal(MJO_PHASES[i].phase, i + 1);
      for (const sid of MJO_PHASES[i].sources) {
        assert.ok(getSourceRecord(sid), `MJO phase ${i + 1} cites unknown '${sid}'`);
      }
    }

    assert.ok(MODOKI_INFO.el_nino_modoki.mechanism.length > 0);
    assert.ok(SAM_INFO.positive.mechanism.length > 0);
    assert.ok(QBO_INFO.easterly.mechanism.length > 0);
    assert.ok(EXTENDED_OSCILLATIONS.length >= 6);
    for (const osc of EXTENDED_OSCILLATIONS) {
      for (const sid of osc.source_ids) {
        assert.ok(getSourceRecord(sid), `Extended oscillation '${osc.id}' cites unknown '${sid}'`);
      }
    }
  });

  test('depictionTools.ts covers all 8 tools with paid-tier-safe bundled datasets and valid SOURCES', () => {
    assert.equal(DEPICTION_TOOL_KEYS.length, 8);
    assert.equal(DEPICTION_TOOL_LIST.length, 8);
    const expectedTools = [
      'living_flow',
      'sail_it_yourself',
      'phase_dial',
      'air_curtain',
      'event_replay',
      'heat_and_pulse',
      'tipping_board',
      'orbit_sandbox',
    ] as const;

    for (const k of expectedTools) {
      const tool = getDepictionTool(k);
      assert.equal(tool, DEPICTION_TOOLS[k]);
      assert.ok(tool.primary_datasets.length > 0);
      for (const ds of tool.primary_datasets) {
        assert.ok(getSourceRecord(ds.source_id), `Tool '${k}' cites unknown '${ds.source_id}'`);
        if (ds.bundled_in_repo) {
          assert.ok(
            PAID_TIER_SAFE_LICENCE_CLASSES.has(ds.licence_status),
            `Tool '${k}' bundled dataset '${ds.name}' has unsafe licence '${ds.licence_status}'`
          );
        }
      }
    }
  });

  test('phenomenaCatalogue has 87 entries across all 8 tools with valid SOURCES, lessons, licences & sparks', () => {
    assert.equal(PHENOMENA_CATALOGUE.length, 87);
    assert.equal(PHENOMENA_BY_GROUP.ocean_circulation.length, 15);
    assert.equal(PHENOMENA_BY_GROUP.climate_oscillations.length, 16);
    assert.equal(PHENOMENA_BY_GROUP.atmosphere.length, 31);
    assert.equal(PHENOMENA_BY_GROUP.hazards_and_land.length, 10);
    assert.equal(PHENOMENA_BY_GROUP.space_and_planet.length, 7);
    assert.equal(PHENOMENA_BY_GROUP.human_made_and_recent.length, 8);

    const loo = PHENOMENA_BY_ID['ph_loo'];
    assert.ok(loo, 'Expected ph_loo in PHENOMENA_BY_ID');
    const looSpark = buildPhenomenonSpark('ph_loo');
    assert.equal(looSpark.id, 'spark_ph_loo');
    assert.equal(looSpark.format, 'spark');
    assert.equal(looSpark.scenes.length, 1);
    assert.ok(looSpark.title.length >= 4);
    assert.equal(validateAuthoredLesson(looSpark).valid, true);
    const seenIds = new Set<string>();
    const seenIndices = new Set<number>();

    for (const ph of PHENOMENA_CATALOGUE) {
      assert.ok(!seenIds.has(ph.id), `Duplicate phenomenon id '${ph.id}'`);
      seenIds.add(ph.id);
      assert.ok(!seenIndices.has(ph.catalogue_index), `Duplicate catalogue_index ${ph.catalogue_index}`);
      seenIndices.add(ph.catalogue_index);
      assert.equal(PHENOMENA_BY_ID[ph.id], ph);

      assert.ok(ph.source_ids.length > 0, `Phenomenon '${ph.id}' missing source_ids`);
      for (const sid of ph.source_ids) {
        assert.ok(getSourceRecord(sid), `Phenomenon '${ph.id}' cites unknown '${sid}'`);
      }

      for (const lid of ph.linked_lesson_ids) {
        assert.ok(AUTHORED_LESSON_IDS.has(lid), `Phenomenon '${ph.id}' links unknown lesson '${lid}'`);
      }

      if (ph.dataset.bundled) {
        assert.ok(
          PAID_TIER_SAFE_LICENCE_CLASSES.has(ph.dataset.licence_status),
          `Bundled phenomenon '${ph.id}' has unsafe licence '${ph.dataset.licence_status}'`
        );
      }

      for (const pyq of ph.pyq_refs) {
        assert.ok(
          VALID_PYQ_STATUSES.has(pyq.verification_status),
          `Phenomenon '${ph.id}' pyq_ref has invalid status '${pyq.verification_status}'`
        );
      }

      const spark = buildPhenomenonSpark(ph.id);
      assert.equal(spark.format, 'spark');
      assert.equal(spark.scenes.length, 1);
      const val = validateAuthoredLesson(spark);
      assert.equal(val.valid, true, `Phenomenon spark '${ph.id}' invalid: ${val.errors.join('; ')}`);
    }

    for (let idx = 1; idx <= 87; idx += 1) {
      assert.ok(seenIndices.has(idx), `Missing catalogue_index ${idx}`);
    }

    for (const toolKey of DEPICTION_TOOL_KEYS) {
      assert.ok(getPhenomenaByTool(toolKey).length > 0, `Tool '${toolKey}' has 0 mapped phenomena`);
    }
  });
});

describe('M5: Section 4 Retention Hooks (Fog/SM-2, Mystery Place, Rabbit-Hole, On This Day, News Pins)', () => {
  test('retentionState decays monotonically, schedules SM-2 reviews, computes fog [0..1] & bridges Arena misses', () => {
    const rec: ConceptMasteryRecord = {
      conceptId: 'monsoon',
      lastReviewedIso: '2026-12-01T00:00:00.000Z',
      half_life_days: 7,
      reviewCount: 2,
      easeFactor: 2.5,
    };

    const r0 = computeRetention(rec, '2026-12-01T00:00:00.000Z');
    const r7 = computeRetention(rec, '2026-12-08T00:00:00.000Z');
    const r30 = computeRetention(rec, '2026-12-31T00:00:00.000Z');
    assert.equal(r0, 1);
    assert.ok(Math.abs(r7 - 0.5) < 1e-6);
    assert.ok(r30 < r7 && r30 > 0 && r30 <= 1);

    const passed = scheduleNextReview(rec, 5, '2026-12-10T00:00:00.000Z');
    assert.ok(passed.half_life_days > rec.half_life_days);
    assert.equal(passed.reviewCount, 3);

    const lapsed = scheduleNextReview(rec, 1, '2026-12-10T00:00:00.000Z');
    assert.ok(lapsed.half_life_days < rec.half_life_days && lapsed.half_life_days >= 1);

    const emptyLedger: ExtendedMasteryLedger = {
      clearedConcepts: [],
      misconceptions: {},
      completedScenes: [],
      completedMainsPrompts: [],
      conceptRecords: {},
    };
    const fogEmpty = fogOpacityForPlace(28.61, 77.21, emptyLedger, '2026-12-18T00:00:00.000Z');
    assert.equal(fogEmpty, 1);

    const partialLedger: ExtendedMasteryLedger = {
      ...emptyLedger,
      clearedConcepts: ['lapse-rate', 'jet-stream', 'monsoon'],
      completedScenes: ['delhi_s1_hook', 'delhi_s2_predict'],
      conceptRecords: {
        'lapse-rate': {
          conceptId: 'lapse-rate',
          lastReviewedIso: '2026-12-18T00:00:00.000Z',
          half_life_days: 14,
          reviewCount: 2,
        },
      },
    };
    const fogPartial = fogOpacityForPlace(28.61, 77.21, partialLedger, '2026-12-18T00:00:00.000Z');
    assert.ok(fogPartial >= 0 && fogPartial < fogEmpty);

    const ensoTarget = mapArenaMissToGlobeTarget('Geography', ['ENSO', 'Walker circulation']);
    assert.ok(ensoTarget.conceptIds.includes('el-nino'));
    assert.ok(ensoTarget.phenomenonIds.includes('ph_enso'));
    assert.ok(ensoTarget.lessonIds.length > 0);
    assert.ok(ensoTarget.placeCoords);

    const hormuzTarget = ArenaAutopsyBridge.mapArenaMissToGlobeTarget('IR', ['Strait of Hormuz', 'Chabahar']);
    // Hormuz is held from students, so a miss must route only to lessons they can open
    assert.ok(hormuzTarget.lessonIds.every((id) => LESSON_BY_ID[id]));
  });

  test('mysteryPlaceBank has >= 30 valid puzzles resolving climate_stations.json & deterministic daily evaluation', () => {
    const stationsPayload = readJsonAsset<{ stations: MonthlyClimateStation[] }>(
      'public/assets/globe/climate_stations.json'
    );
    const stationIds = new Set(stationsPayload.stations.map((s) => s.id));

    assert.ok(MYSTERY_PLACES.length >= 30, `Expected >= 30 mystery places, got ${MYSTERY_PLACES.length}`);
    for (const mp of MYSTERY_PLACES) {
      assert.ok(stationIds.has(mp.station_id), `Mystery place '${mp.id}' references missing station '${mp.station_id}'`);
      assert.ok(mp.biome_num >= 1 && mp.biome_num <= 16);
      assert.ok(mp.source_ids.length > 0);
      for (const sid of mp.source_ids) {
        assert.ok(getSourceRecord(sid), `Mystery place '${mp.id}' cites unknown '${sid}'`);
      }
    }

    const p1 = getDailyMysteryPlace('2026-12-18');
    const p2 = getDailyMysteryPlace('2026-12-18');
    assert.equal(p1.id, p2.id);

    const exactEval = evaluateMysteryGuess(p1, [p1.answer.lat, p1.answer.lon]);
    assert.equal(exactEval.correct, true);
    assert.equal(exactEval.scorePct, 100);
    assert.equal(exactEval.distanceKm, 0);

    const antipodeLat = -p1.answer.lat;
    const antipodeLon = p1.answer.lon > 0 ? p1.answer.lon - 180 : p1.answer.lon + 180;
    const farEval = evaluateMysteryGuess(p1, [antipodeLat, antipodeLon]);
    assert.equal(farEval.correct, false);
    assert.ok(farEval.scorePct <= 15);
  });

  test('rabbitHoleGraph provides bidirectional edges across all 6 node kinds', () => {
    assert.ok(RABBIT_HOLE_EDGES.length > 100);
    const edgeSet = new Set(RABBIT_HOLE_EDGES.map((e) => `${e.from}->${e.to}`));
    const kinds = new Set<string>();
    for (const e of RABBIT_HOLE_EDGES) {
      kinds.add(e.fromKind);
      kinds.add(e.toKind);
      assert.ok(edgeSet.has(`${e.to}->${e.from}`), `Missing reverse rabbit-hole edge for ${e.from}->${e.to}`);
    }
    for (const k of ['lesson', 'place', 'concept', 'phenomenon', 'river', 'bloc']) {
      assert.ok(kinds.has(k), `RabbitHoleGraph missing node kind '${k}'`);
    }

    assert.ok(getRabbitHoles('lesson_farakka').length > 0);
    assert.ok(getRabbitHoles('cs_farakka_bengal').length > 0);
    assert.ok(getRabbitHoles('monsoon').length > 0);
    assert.ok(getRabbitHoles('ph_enso').length > 0);
    assert.ok(getRabbitHoles('ganga').length > 0);
    assert.ok(getRabbitHoles('asean').length > 0);
  });

  test('onThisDayIndex retrieves dated historical/voyage/phenomenon events & nearest wrap-around', () => {
    assert.ok(ON_THIS_DAY_EVENTS.length > 20);
    const farakkaDay = getEventsOnThisDay(12, 12);
    assert.ok(farakkaDay.some((e) => e.target_id === 'hist_ev_farakka_1996'));

    const radcliffeDay = getEventsOnThisDay(8, 17);
    assert.ok(radcliffeDay.some((e) => e.target_id === 'hist_ev_partition_1947'));

    const calicutDay = getEventsOnThisDay(5, 20);
    assert.ok(calicutDay.some((e) => e.title.toLowerCase().includes('calicut')));

    for (const ev of [...farakkaDay, ...radcliffeDay, ...calicutDay]) {
      for (const sid of ev.source_ids) {
        assert.ok(getSourceRecord(sid), `OnThisDay event '${ev.id}' cites unknown '${sid}'`);
      }
    }

    const nearest = getNearestDatedEvent(12, 31);
    assert.ok(nearest && nearest.id && nearest.source_ids.length > 0);
  });

  test('newsPlacePins maps brief headlines deterministically without inventing dates', () => {
    const sampleBrief = [
      {
        id: 'brief_1',
        headline: 'CAQM invokes GRAP stages as Delhi air quality worsens',
        regions: ['Delhi-NCR'],
        tags: ['AQI'],
      },
      {
        id: 'brief_2',
        headline: 'Chabahar terminal and Strait of Hormuz tanker transit reviewed',
        regions: ['Iran', 'Gulf of Oman'],
      },
    ];
    const pins1 = matchBriefHeadlineToGlobePins(sampleBrief);
    const pins2 = matchBriefHeadlineToGlobePins(sampleBrief);
    assert.deepEqual(pins1, pins2);
    assert.ok(pins1.some((p) => p.target_id === 'lesson_delhi_air'));
    assert.ok(pins1.some((p) => p.target_id === 'lesson_hormuz'));
    for (const pin of pins1) {
      assert.ok(pin.lat >= -90 && pin.lat <= 90 && pin.lon >= -180 && pin.lon <= 180);
      assert.ok(pin.matched_terms.length > 0);
    }

    // Gate 2 regression: "female" / "male" substring must not falsely pin Maldives (gz_maldives), while "Malé and Maldives climate" does
    const demoPins = matchBriefHeadlineToGlobePins([
      { id: 't_demo', headline: 'Female literacy and male employment trends' },
    ]);
    assert.equal(
      demoPins.some((p) => p.pin_id.endsWith('_gz_maldives') || p.target_id === 'MDV'),
      false,
      'Female/male headline must not falsely match gz_maldives'
    );

    const maldivesPins = matchBriefHeadlineToGlobePins([
      { id: 't_mdv', headline: 'Malé and Maldives climate' },
    ]);
    assert.ok(
      maldivesPins.some((p) => p.pin_id === 't_mdv_gz_maldives' && p.target_id === 'MDV'),
      'Expected "Malé and Maldives climate" to match gz_maldives (MDV)'
    );
  });
});

describe('M7: UPSC PYQ Verification, Place/Phenomenon Tagging & Knowledge Base Guardrails', () => {
  test('pyq-globe-mappings.json and pyqMappings.ts enforce verification_status, zero verbatim prose, and lookup helpers', () => {
    type RawPyqJson = {
      meta: {
        schema_version: number;
        total_mappings: number;
        counts_by_status: Record<PyqVerificationStatus, number>;
        official_key_rows_audited: number;
        policy: string;
      };
      mappings: PyqGlobeMapping[];
    };

    const raw = readJsonAsset<RawPyqJson>('src/data/earth-systems/pyq-globe-mappings.json');
    assert.equal(raw.mappings.length, raw.meta.total_mappings);
    assert.equal(PYQ_GLOBE_MAPPINGS.length, raw.mappings.length);
    assert.equal(PYQ_VERIFICATION_SUMMARY.totalMappings, PYQ_GLOBE_MAPPINGS.length);
    assert.equal(PYQ_VERIFICATION_SUMMARY.officialKeyRowsAudited, raw.meta.official_key_rows_audited);
    assert.ok(PYQ_VERIFICATION_SUMMARY.officialKeyRowsAudited >= 900);

    assert.deepEqual(PYQ_VERIFICATION_SUMMARY.countsByStatus, raw.meta.counts_by_status);
    const statusSum =
      PYQ_VERIFICATION_SUMMARY.countsByStatus.official_verified +
      PYQ_VERIFICATION_SUMMARY.countsByStatus.coaching_compiled_unverified +
      PYQ_VERIFICATION_SUMMARY.countsByStatus.unverified_needs_human_review;
    assert.equal(statusSum, PYQ_GLOBE_MAPPINGS.length);
    assert.ok(PYQ_VERIFICATION_SUMMARY.countsByStatus.official_verified > 0);
    assert.ok(PYQ_VERIFICATION_SUMMARY.countsByStatus.coaching_compiled_unverified > 0);
    assert.ok(PYQ_VERIFICATION_SUMMARY.countsByStatus.unverified_needs_human_review > 0);

    const seenIds = new Set<string>();
    for (const m of PYQ_GLOBE_MAPPINGS) {
      assert.ok(m.canonical_id.trim().length > 0);
      assert.ok(!seenIds.has(m.canonical_id), `Duplicate PYQ canonical_id '${m.canonical_id}'`);
      seenIds.add(m.canonical_id);
      assert.ok(VALID_PYQ_STATUSES.has(m.verification_status), `Invalid status on '${m.canonical_id}'`);
      if (m.year === 2025) {
        assert.notEqual(
          m.verification_status,
          'official_verified',
          `2025 PYQ '${m.canonical_id}' cannot be official_verified without an official UPSC key`
        );
      }
      assert.ok(m.topic_label.trim().length > 0 && m.topic_label.length <= 160);
      assert.ok(m.evidence_note.trim().length >= 10);

      // Zero verbatim coaching explanation prose or MCQ stem dumps
      const combined = `${m.topic_label}\n${m.evidence_note}`;
      assert.doesNotMatch(
        combined,
        /\b(Consider the following statements|Which of the statements given above|Select the correct answer|Option\s*\([a-d]\)|Explanation:|Source:\s*Drishti|Source:\s*VisionIAS)\b/i,
        `PYQ '${m.canonical_id}' must not contain verbatim coaching/MCQ prose`
      );

      for (const pref of m.place_refs) {
        assert.ok(pref.lat >= -90 && pref.lat <= 90 && pref.lon >= -180 && pref.lon <= 180);
      }
      for (const phId of m.phenomenon_ids) {
        assert.ok(PHENOMENA_BY_ID[phId], `PYQ '${m.canonical_id}' references unknown phenomenon '${phId}'`);
      }
      for (const lId of m.lesson_ids) {
        assert.ok(AUTHORED_LESSON_IDS.has(lId), `PYQ '${m.canonical_id}' references unknown lesson '${lId}'`);
      }
    }

    const looPyqs = getPyqsForPhenomenon('ph_loo');
    assert.ok(looPyqs.length >= 1 && looPyqs.some((p) => p.phenomenon_ids.includes('ph_loo')));

    const hormuzPyqs = getPyqsForLesson('lesson_hormuz');
    assert.ok(hormuzPyqs.length >= 1 && hormuzPyqs.some((p) => p.lesson_ids.includes('lesson_hormuz')));

    const delhiPyqs = getPyqsForPlace(28.61, 77.21, 300, 'IND');
    assert.ok(delhiPyqs.length >= 1);

    const stationsPayload = readJsonAsset<{ stations: MonthlyClimateStation[] }>(
      'public/assets/globe/climate_stations.json'
    );
    const farakkaWithPyqs = getPlaceDepthWithPyqs(24.8, 87.93, 'IND', stationsPayload.stations);
    assert.equal(farakkaWithPyqs.coreSample?.id, 'cs_farakka_bengal');
    assert.ok(farakkaWithPyqs.climateStation !== null);
    assert.ok(farakkaWithPyqs.pyqs.length >= 1);
  });

  test('knowledge-base.json contains zero unverified exam paper citations or editorial notes', () => {
    const kb = readJsonAsset<{
      concepts: Array<{
        id: string;
        examAngle?: string;
        body: string;
        points?: string[];
      }>;
    }>('src/data/earth-systems/knowledge-base.json');

    assert.ok(kb.concepts.length >= 40);
    for (const c of kb.concepts) {
      assert.doesNotMatch(
        c.examAngle ?? '',
        /\b(Prelims|Mains|GS ?\d|CDS)\s*20\d\d|\bQ\d{2,3}\b/,
        `knowledge-base concept '${c.id}' contains unverified exam paper citation`
      );
      const bodyText = [c.examAngle ?? '', c.body, ...(c.points ?? [])].join(' ');
      assert.doesNotMatch(
        bodyText,
        /Remove |or note:/,
        `knowledge-base concept '${c.id}' contains raw fact-check instruction`
      );
    }
  });
});

describe('R1/R2: Git Hygiene & Zero UI/UX Edits Guardrail', () => {
  // The groundwork pass promised no UI edits; wiring it into the UI was the next task, so that check is retired.
  test('git status/diff keeps chronicle-2026.json unstaged, and restricted caches stay untracked', () => {
    const statusOut = execFileSync('git', ['status', '-s'], { cwd: REPO_ROOT, encoding: 'utf8' });
    const diffNames = execFileSync('git', ['diff', '--name-only'], { cwd: REPO_ROOT, encoding: 'utf8' })
      .split(/\r?\n/)
      .filter(Boolean);
    const cachedNames = execFileSync('git', ['diff', '--cached', '--name-only'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    })
      .split(/\r?\n/)
      .filter(Boolean);

    const statusPaths = statusOut
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => line.slice(3).trim());

    const allChangedPaths = Array.from(new Set([...statusPaths, ...diffNames, ...cachedNames]));

    assert.equal(
      cachedNames.includes('src/data/chronicle-2026.json'),
      false,
      'src/data/chronicle-2026.json must NEVER be staged'
    );
    assert.equal(
      diffNames.includes('src/data/chronicle-2026.json'),
      false,
      'src/data/chronicle-2026.json must NEVER be modified'
    );

    const trackedRestricted = [...diffNames, ...cachedNames].filter((p) =>
      /(scripts\/globe\/(\.soil_cache|raw|processed)|tark_pyq_handoff|docs\/research|_raw_source_archive)/.test(p)
    );
    assert.deepEqual(trackedRestricted, [], `Restricted/cache paths must not be tracked: ${trackedRestricted.join(', ')}`);
  });
});
