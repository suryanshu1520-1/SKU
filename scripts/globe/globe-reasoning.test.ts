import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { ALL_LESSONS, ALL_LESSON_TYPED_EDGES } from '../../src/data/earth-systems/lessons/index.ts';
import { SOURCES } from '../../src/data/earth-systems/sources.ts';
import { HISTORICAL_EVIDENCE_LAYERS, selectHistoricalEvidenceForYear } from '../../src/data/earth-systems/historicalEvidence.ts';
import { INDIA_CORE_SAMPLES, findNearestCoreSample } from '../../src/data/earth-systems/coreSampleIndia.ts';
import { INDIAN_RIVERS_META } from '../../src/data/earth-systems/indianRiversMeta.ts';
import {
  ALL_52_PLATES,
  CORE_60_LANDFORMS,
  INDIA_AND_GLOBAL_HAZARDS,
  INDIA_COASTLINE_STATS,
  RING_OF_FIRE_SEGMENTS,
  VERIFIED_CROPS_MATRIX,
} from '../../src/data/earth-systems/verifiedAtlasCatalog.ts';
import { BLOCS, BLOC_BY_KEY } from '../../src/components/globe/globeBlocs.ts';
import { explainPlace, loadPlates } from '../../src/components/globe/globeClimate.ts';
import { loadRivers } from '../../src/components/globe/globeRivers.ts';
import { loadAtlas, readPlace, type Atlas } from '../../src/components/globe/globeAtlas.ts';
import { conceptIndex, getConcept, setPlateNames } from '../../src/components/globe/globeConcepts.ts';
import { generateMonthlyClimatologyField } from '../../src/components/globe/windField.ts';
import {
  LGM_LAND_BRIDGES,
  breakTheEarth,
  evaluatePrediction,
  seaLevelThresholdNorm,
  validateTypedEdgesEvidence,
} from '../../src/components/globe/reasoningEngine.ts';
import type { GlobeGeodata, TypedCausalEdge } from '../../src/types/earthSystems.ts';

const PUBLIC = path.join(process.cwd(), 'public');
globalThis.fetch = (async (url: string) => {
  const p = path.join(PUBLIC, String(url).replace(/^\//, ''));
  return { ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(p, 'utf8')) } as Response;
}) as typeof fetch;

const geodata = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'assets/globe/globe_geodata.json'), 'utf8')) as GlobeGeodata;

test('Break the Earth: Farakka Barrage deterministic causal failure & disclaimer', () => {
  const farakka = ALL_LESSONS.find((l) => l.id === 'lesson_farakka')!;
  const res = breakTheEarth(['node_farakka_barrage'], farakka.edges);
  assert.ok(res.failedNodeIds.includes('node_feeder_canal'), 'Feeder canal must FAIL when barrage is off');
  assert.ok(res.failedNodeIds.includes('node_hooghly_kolkata_port'), 'Kolkata Port flushing must FAIL downstream');
  assert.ok(res.weakenedNodeIds.includes('node_nw1_shipping') || res.failedNodeIds.includes('node_nw1_shipping'), 'NW-1 shipping affected');
  assert.ok(res.weakenedNodeIds.includes('node_farakka_stps') || res.failedNodeIds.includes('node_farakka_stps'), 'Farakka STPS cooling affected');
  assert.ok(!res.failedNodeIds.includes('node_padma_bangladesh'), 'Padma downstream does not fail by removing barrage');
  assert.match(res.disclaimer, /Reasoning practice only/i);

  const contestedRes = breakTheEarth(['node_himalaya_orogeny'], farakka.edges, {
    activeContestedTheoryId: 'theory_plateau_thermal',
  });
  assert.ok(contestedRes.failedNodeIds.includes('node_sw_monsoon'));
});

test('Evidence Gate: all lesson typed edges cite SOURCES and fail if un-evidenced', () => {
  const errs = validateTypedEdgesEvidence(ALL_LESSON_TYPED_EDGES);
  assert.equal(errs.length, 0, `Unexpected evidence gate errors: ${errs.join('; ')}`);

  const badEdge: TypedCausalEdge = {
    id: 'bad_history_edge',
    source: 'a',
    relation: 'enables',
    target: 'b',
    kind: 'enables',
    from_discipline: 'history',
    to_discipline: 'economy',
    strength: 'necessary',
    confidence: 'established',
    evidence: [],
  };
  const caught = validateTypedEdgesEvidence([badEdge]);
  assert.ok(caught.some((m) => m.includes('without evidence[]')));
  assert.ok(caught.some((m) => m.includes('missing numeric astronomical valid_from')));
});

test('Predictions: evaluatePrediction scores Farakka hydrograph, JRC split, and Cauvery pin', () => {
  const farakka = ALL_LESSONS[0];
  const s2Prompt = farakka.scenes[1].prompt!;
  const perfect = evaluatePrediction(s2Prompt, { shadedMonths: [3, 4, 5] });
  assert.equal(perfect.scorePct, 100);
  assert.equal(perfect.correct, true);

  const wrong = evaluatePrediction(s2Prompt, { shadedMonths: [7, 8, 9] });
  assert.equal(wrong.correct, false);
  assert.equal(wrong.misconceptionConceptId, 'monsoon');

  const jrcPrompt = farakka.scenes[6].prompt!;
  assert.equal(evaluatePrediction(jrcPrompt, { allocations: { indiaPct: 50, bangladeshPct: 50 } }).correct, true);
  assert.equal(evaluatePrediction(jrcPrompt, { allocations: { indiaPct: 85, bangladeshPct: 15 } }).correct, false);

  const cauvery = ALL_LESSONS[1];
  const pinPrompt = cauvery.scenes[1].prompt!;
  assert.equal(evaluatePrediction(pinPrompt, { pickedPin: [12.3, 75.5] }).correct, true);
  // No pin dropped: nothing to score (the answer must never be the default)
  assert.equal(evaluatePrediction(pinPrompt, {}).correct, false);
  // An unknown answer key never awards a match
  const ghost = evaluatePrediction({ ...pinPrompt, answer_ref: 'ans_does_not_exist' }, { pickedPin: [12.3, 75.5] });
  assert.equal(ghost.correct, false);
  assert.equal(ghost.scorePct, 0);
});

test('Farakka schedule is the treaty’s Annexure II and obeys the Annexure I formula', () => {
  const farakka = ALL_LESSONS[0];
  const rows = farakka.hydrograph ?? [];
  assert.equal(rows.length, 15, 'fifteen 10-day periods, 1 Jan – 31 May');
  assert.ok(rows.every((r) => r.month >= 1 && r.month <= 5), 'the treaty shares only January–May');
  for (const r of rows) {
    assert.equal(r.india_share + r.bangladesh_share, r.inbound_cusecs, `${r.label}: shares must add up to the flow`);
    if (r.guaranteed_to) {
      const g = r.guaranteed_to === 'india' ? r.india_share : r.bangladesh_share;
      assert.equal(g, 35000, `${r.label}: guaranteed side gets 35,000`);
    } else if (r.inbound_cusecs >= 75000) {
      assert.equal(r.india_share, 40000, `${r.label}: at 75,000 or more India takes 40,000`);
    } else if (r.inbound_cusecs > 70000) {
      assert.equal(r.bangladesh_share, 35000, `${r.label}: 70,000–75,000 gives Bangladesh 35,000`);
    }
  }
  assert.deepEqual(
    rows.filter((r) => r.guaranteed_to).map((r) => r.label),
    ['11–20 Mar', '21–31 Mar', '1–10 Apr', '11–20 Apr', '21–30 Apr', '1–10 May'],
    'alternate guarantee runs 11 March – 10 May'
  );
  // The shade-months answer must follow from the schedule itself
  const below = [...new Set(rows.filter((r) => r.inbound_cusecs < 75000).map((r) => r.month))];
  assert.deepEqual(below, [3, 4, 5]);
});

test('Evidence-Shaded History & Ice Age -120 m LGM exposure rules', () => {
  const ashoka = selectHistoricalEvidenceForYear(-267);
  assert.equal(ashoka.id, 'hist_ev_mauryan_268bce');
  assert.equal(ashoka.precision, 'approximate');
  assert.ok(ashoka.soft_reach && ashoka.soft_reach.length >= 3);
  assert.ok(!ashoka.treaty_polylines?.length, 'Pre-modern empires must never draw fixed survey border lines');
  for (const s of ashoka.evidence_sites) assert.ok(SOURCES[s.source_id]);

  const radcliffe = selectHistoricalEvidenceForYear(1947);
  assert.equal(radcliffe.precision, 'fixed_by_law');
  assert.ok(radcliffe.treaty_polylines && radcliffe.treaty_polylines.length > 0);

  assert.ok(seaLevelThresholdNorm(-120) < 0);
  assert.ok(LGM_LAND_BRIDGES.some((b) => b.id === 'lgm_sundaland' && b.exposeAtM === -60));
  assert.ok(LGM_LAND_BRIDGES.some((b) => b.id === 'lgm_palk_bridge' && b.exposeAtM === -20));
  assert.ok(HISTORICAL_EVIDENCE_LAYERS.length >= 3);
});

test('Gap Closures: Köppen classifier, coastal clamping (Mumbai/Chennai/Singapore), 4 Indian rivers, 16 blocs, 52 plates, 26 crops, 60 landforms', async () => {
  const atlas = (await loadAtlas()) as Atlas;
  const plates = await loadPlates();
  const rivers = await loadRivers();
  setPlateNames(Object.fromEntries(plates.plates.map((p) => [p.code, p.name])));

  // Coastal clamping §7 Gap 3
  for (const [lat, lon, city] of [
    [13.08, 80.27, 'Chennai'],
    [19.08, 72.88, 'Mumbai'],
    [1.35, 103.82, 'Singapore'],
  ] as const) {
    const rep = readPlace(lat, lon, 7, atlas, geodata);
    assert.equal(rep.isOcean, false, `${city} must never read as ocean`);
    const ht = rep.sections.flatMap((s) => s.facts).find((f) => f.label === 'Height')?.text ?? '';
    assert.doesNotMatch(ht, /Shallow sea/, `${city} height read as shallow sea: ${ht}`);
    const ex = explainPlace(lat, lon, 7, { geodata, biomes: null, plates, rivers, onLandPolygon: true });
    assert.notEqual(ex.koppen.code, 'Marine');
  }

  // Chennai Coromandel As classification
  const chennaiEx = explainPlace(13.08, 80.27, 11, { geodata, biomes: null, plates, rivers, onLandPolygon: true });
  assert.equal(chennaiEx.koppen.code, 'As');

  // 4 previously missing rivers & all 14 Indian rivers metadata
  for (const rName of ['Damodar', 'Sabarmati', 'Luni', 'Barak']) {
    assert.ok(rivers.byName.get(rName)?.length, `Missing river in rivers.json: ${rName}`);
  }
  assert.equal(INDIAN_RIVERS_META.length, 14);
  assert.equal(INDIA_COASTLINE_STATS.landFrontierKm, 15106.7);
  assert.equal(INDIA_COASTLINE_STATS.modernCoastlineKm, 11098.81);

  // Expanded blocs (all 16 groupings + RCEP)
  assert.ok(BLOCS.length >= 16, `Expected >=16 blocs, got ${BLOCS.length}`);
  assert.equal(BLOC_BY_KEY.eu.members.length, 27);
  assert.equal(BLOC_BY_KEY.au.members.length, 55);
  assert.equal(BLOC_BY_KEY.commonwealth.members.length, 56);
  assert.equal(BLOC_BY_KEY['opec-plus'].members.length, 21);
  assert.equal(BLOC_BY_KEY.gcc.members.length, 6);
  assert.equal(BLOC_BY_KEY.ipef.members.length, 14);

  // Workstreams B.2 & C.1-C.4 counts & searchable concepts
  assert.equal(ALL_52_PLATES.length, 52);
  assert.equal(RING_OF_FIRE_SEGMENTS.length, 12);
  assert.equal(INDIA_AND_GLOBAL_HAZARDS.length, 6);
  assert.equal(CORE_60_LANDFORMS.length, 60);
  assert.equal(VERIFIED_CROPS_MATRIX.length, 26);
  assert.ok(conceptIndex().length > 180);
  assert.ok(getConcept('landform-1', geodata.tectonic_boundaries));
  assert.ok(getConcept('crop-rice', geodata.tectonic_boundaries));

  // Core Sample India Strata
  assert.ok(INDIA_CORE_SAMPLES.length >= 3);
  const cs = findNearestCoreSample(24.8, 87.9, 'IND');
  assert.equal(cs?.id, 'cs_farakka_bengal');
});

test('Climatological wind field covers the monsoon regimes', () => {
  const july = generateMonthlyClimatologyField(7, 'neutral');
  const jan = generateMonthlyClimatologyField(1, 'neutral');
  assert.ok(july.length >= 250);
  assert.ok(july.some((w) => w.regime === 'somali_jet'), 'July must include Somali Jet');
  assert.ok(jan.some((w) => w.regime === 'ne_monsoon'), 'Jan must include NE Monsoon');
  const elNino = generateMonthlyClimatologyField(7, 'el_nino');
  assert.ok(elNino.some((w) => w.regime === 'enso_walker_anomaly'), 'El Niño must modulate Pacific Walker trades');

});
