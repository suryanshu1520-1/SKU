import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import express from 'express';

import {
  BASE_1X_DELTA,
  LAYER_OFFSETS,
  MAX_25X_DELTA,
  generateCoupledCurvePoints,
  generateWindFieldSamples,
  getCoupledRadius,
  getItczLatitude,
  getMonsoonPhase,
  getMorphInfluence,
  getTerrainDelta,
  latLonToVector3,
  sampleElevNorm,
  vector3ToLatLon,
  type GlobeGeodata,
} from '../../src/components/globe/geoMath.ts';
import {
  ALL_EARTH_MODULES,
  CAUSAL_EDGE_LIST,
  COUNTRY_DOSSIER_REGISTRY,
  FEATURE_REGISTRY,
  HISTORICAL_ANCHOR_REGISTRY,
  PHASE0_PHYSICS_MODULE,
  getBasinRivers,
  getCausalSubgraph,
  getRiverTributaries,
} from '../../src/data/earth-systems/index.ts';
import { renderHubSeoHtml } from '../../server-lib/seo/bot-renderer.ts';
import { seoRouter } from '../../server-lib/seo/routes.ts';
import { generateMainSitemap } from '../../server-lib/seo/sitemap.ts';
import { RIVER_TRACE_CONFIG } from '../../src/components/globe/GlobeControlDock.tsx';

const ROOT = process.cwd();
const GEODATA_PATH = path.join(ROOT, 'public', 'assets', 'globe', 'globe_geodata.json');
const geodata: GlobeGeodata = JSON.parse(fs.readFileSync(GEODATA_PATH, 'utf-8'));

test('geoMath: latLonToVector3 follows Blender-to-Three.js Y-up axis contract', () => {
  const [x0, y0, z0] = latLonToVector3(0, 0, 1.0);
  assert.ok(Math.abs(x0 - 1) < 1e-12);
  assert.ok(Math.abs(y0) < 1e-12);
  assert.ok(Math.abs(z0) < 1e-12);

  // +90E -> -Z
  const [xE, yE, zE] = latLonToVector3(0, 90, 1.0);
  assert.ok(Math.abs(xE) < 1e-12);
  assert.ok(Math.abs(yE) < 1e-12);
  assert.ok(Math.abs(zE + 1) < 1e-12);

  // +90N -> +Y
  const [xN, yN, zN] = latLonToVector3(90, 0, 1.0);
  assert.ok(Math.abs(xN) < 1e-12);
  assert.ok(Math.abs(yN - 1) < 1e-12);
  assert.ok(Math.abs(zN) < 1e-12);
});

test('geoMath: latLonToVector3 <-> vector3ToLatLon round-trip across extremes and poles', () => {
  const coords: Array<[number, number, number]> = [
    [0, 0, 1.0],
    [28.0, 87.0, 1.04],       // Himalayas
    [11.3, 142.2, 0.96],      // Mariana Trench
    [14.5, 74.2, 1.01],       // Western Ghats
    [-23.5, -70.6, 1.03],     // Andes
    [15.0, 180.0, 1.0],       // Antimeridian +180
    [15.0, -180.0, 1.0],      // Antimeridian -180
  ];
  for (const [lat, lon, r] of coords) {
    const [x, y, z] = latLonToVector3(lat, lon, r);
    const rt = vector3ToLatLon(x, y, z);
    assert.ok(Math.abs(rt.lat - lat) < 1e-9, `lat mismatch for (${lat}, ${lon})`);
    let lonDiff = Math.abs(rt.lon - lon);
    if (lonDiff > 180) lonDiff = 360 - lonDiff;
    assert.ok(lonDiff < 1e-9, `lon mismatch for (${lat}, ${lon}): got ${rt.lon}`);
  }

  // Pole clamping & zero-vector guard
  const [px, py, pz] = latLonToVector3(90, 45, 1.0);
  const poleN = vector3ToLatLon(px, py, pz);
  assert.ok(Math.abs(poleN.lat - 90) < 1e-9);
  const [sx, sy, sz] = latLonToVector3(-90, -120, 1.0);
  const poleS = vector3ToLatLon(sx, sy, sz);
  assert.ok(Math.abs(poleS.lat + 90) < 1e-9);

  const zero = vector3ToLatLon(0, 0, 0);
  assert.equal(Number.isFinite(zero.lat), true);
  assert.equal(Number.isFinite(zero.lon), true);
});

test('geoMath: getMorphInfluence clamps Z_Exaggeration strictly to [0, 1]', () => {
  assert.equal(getMorphInfluence(-5), 0);
  assert.equal(getMorphInfluence(1), 0);
  assert.ok(Math.abs(getMorphInfluence(6) - 5 / 24) < 1e-12);
  assert.equal(getMorphInfluence(25), 1);
  assert.equal(getMorphInfluence(100), 1);
});

test('geoMath + globe_geodata: sampleElevNorm handles antimeridian wrap, pole clamping, and null grid', () => {
  assert.equal(sampleElevNorm(28, 87, null), 0);
  assert.equal(sampleElevNorm(28, 87, undefined), 0);

  const ePlus180 = sampleElevNorm(20, 180, geodata.elev_grid);
  const eMinus180 = sampleElevNorm(20, -180, geodata.elev_grid);
  const eWrap540 = sampleElevNorm(20, 540, geodata.elev_grid);
  assert.ok(Math.abs(ePlus180 - eMinus180) < 1e-12);
  assert.ok(Math.abs(ePlus180 - eWrap540) < 1e-12);

  assert.equal(sampleElevNorm(95, 45, geodata.elev_grid), sampleElevNorm(89.5, 45, geodata.elev_grid));
  assert.equal(sampleElevNorm(-95, 45, geodata.elev_grid), sampleElevNorm(-89.5, 45, geodata.elev_grid));
});

test('geoMath + globe_geodata: deterministic relief & radial coupling at canonical landmarks', () => {
  const himalayaElev = sampleElevNorm(28.0, 87.0, geodata.elev_grid);
  const andesElev = sampleElevNorm(-23.5, -67.5, geodata.elev_grid);
  const marianaElev = sampleElevNorm(11.3, 142.2, geodata.elev_grid);
  const pacificElev = sampleElevNorm(0.0, -140.0, geodata.elev_grid);

  assert.ok(himalayaElev > 0.5, `Expected Himalaya elev_norm > 0.5, got ${himalayaElev}`);
  assert.ok(andesElev > 0.5, `Expected Andes elev_norm > 0.5, got ${andesElev}`);
  assert.ok(marianaElev < -0.8, `Expected Mariana elev_norm < -0.8, got ${marianaElev}`);
  assert.ok(pacificElev < -0.5, `Expected Pacific ocean elev_norm < -0.5, got ${pacificElev}`);

  // Radial coupling stays strictly above terrainDelta at both 1x and 25x
  for (const offset of [
    LAYER_OFFSETS.tectonics,
    LAYER_OFFSETS.rivers_basins,
    LAYER_OFFSETS.orographic,
    LAYER_OFFSETS.historical_chokepoints,
    LAYER_OFFSETS.ocean_currents,
    LAYER_OFFSETS.wind_belts,
  ]) {
    for (const morph of [0, getMorphInfluence(6), 1]) {
      const rHim = getCoupledRadius(28.0, 87.0, morph, offset, geodata.elev_grid);
      const tHim = 1.0 + Math.max(0, getTerrainDelta(28.0, 87.0, morph, geodata.elev_grid));
      assert.ok(rHim - tHim >= offset - 1e-12);

      // Bathymetric trenches never pull surface/sea-level overlays below 1.0 + offset
      const rMar = getCoupledRadius(11.3, 142.2, morph, offset, geodata.elev_grid);
      assert.ok(Math.abs(rMar - (1.0 + offset)) < 1e-12);
    }
  }
});

test('geoMath: generateCoupledCurvePoints handles antimeridian shortest path, single/empty points, and arcLift', () => {
  assert.deepEqual(generateCoupledCurvePoints([], 0, 0.01, geodata.elev_grid), []);
  const single = generateCoupledCurvePoints([[0, 0]], 0, 0.01, geodata.elev_grid);
  assert.equal(single.length, 1);

  const crossing = generateCoupledCurvePoints([[40, 170], [42, -170]], 1, LAYER_OFFSETS.ocean_currents, geodata.elev_grid, 8);
  assert.equal(crossing.length, 9);
  for (const pt of crossing) {
    const { lon } = vector3ToLatLon(pt[0], pt[1], pt[2]);
    assert.ok(Math.abs(lon) >= 169.9, `Expected shortest-path antimeridian crossing near +-180, got lon=${lon}`);
  }

  const lifted = generateCoupledCurvePoints([[0, 0], [0, 20]], 0, 0.01, null, 4, 0.05);
  const midR = Math.hypot(...lifted[2]);
  assert.ok(Math.abs(midR - (1.01 + 0.05)) < 1e-9);
});

test('geoMath: seasonal ITCZ & Asian Monsoon wind reversal (Month 1 vs Month 7)', () => {
  assert.equal(getMonsoonPhase(1), 'NE Winter Monsoon');
  assert.equal(getMonsoonPhase(7), 'SW Summer Monsoon');
  assert.equal(getMonsoonPhase(4), 'Transition');

  const itczJan = getItczLatitude(80, 1);
  const itczJul = getItczLatitude(80, 7);
  assert.ok(itczJan < 0, `Expected Jan ITCZ over 80E south of equator, got ${itczJan}`);
  assert.ok(itczJul > 22, `Expected Jul ITCZ over South Asia > 22N, got ${itczJul}`);

  const janMonsoon = generateWindFieldSamples(1).filter((w) => w.belt === 'monsoon_ne');
  const julMonsoon = generateWindFieldSamples(7).filter((w) => w.belt === 'monsoon_sw');
  assert.ok(janMonsoon.length > 0 && janMonsoon.every((w) => w.bearingDeg === 225));
  assert.ok(julMonsoon.length > 0 && julMonsoon.every((w) => w.bearingDeg === 45));
});

test('globe_geodata.json: grid structure, coupling constants, and orographic profiles are valid', () => {
  assert.equal(geodata.meta.base_1x_delta, BASE_1X_DELTA);
  assert.equal(geodata.meta.max_25x_delta, MAX_25X_DELTA);
  assert.equal(geodata.elev_grid.width, 360);
  assert.equal(geodata.elev_grid.height, 180);
  assert.equal(geodata.elev_grid.lat_order, 'south_to_north');
  assert.equal(geodata.elev_grid.lon_order, 'west_to_east');
  assert.equal(geodata.elev_grid.values.length, 360 * 180);
  for (const v of geodata.elev_grid.values) {
    assert.ok(Number.isFinite(v) && v >= -1 && v <= 1);
  }

  for (const key of ['himalayas', 'western_ghats', 'andes', 'cascades']) {
    const prof = geodata.orographic_profiles[key];
    assert.ok(prof && prof.samples.length >= 20, `Missing samples for ${key}`);
    assert.ok(prof.samples.some((s) => s.zone === 'windward'));
    assert.ok(prof.samples.some((s) => s.zone === 'crest'));
    assert.ok(prof.samples.some((s) => s.zone === 'leeward'));
    const maxElev = Math.max(...prof.samples.map((s) => s.elev_m));
    assert.ok(maxElev > 800, `Expected crest > 800m for ${key}, got ${maxElev}`);
  }
});

test('manifests & causal graph: referential integrity, river ordering, and getCausalSubgraph boundaries', () => {
  assert.equal(ALL_EARTH_MODULES.length, 5);
  assert.equal(Object.keys(COUNTRY_DOSSIER_REGISTRY).length, 10);

  const nodeIds = new Set([
    ...Object.keys(FEATURE_REGISTRY),
    ...Object.keys(HISTORICAL_ANCHOR_REGISTRY),
  ]);

  // No unresolved edges and no self-loops
  for (const edge of CAUSAL_EDGE_LIST) {
    assert.ok(nodeIds.has(edge.source), `Unresolved edge source: ${edge.source}`);
    assert.ok(nodeIds.has(edge.target), `Unresolved edge target: ${edge.target}`);
    assert.notEqual(edge.source, edge.target, `Self-loop detected on ${edge.source}`);
  }

  // No orphan linked_feature_ids, parent_river_id, or linked_anchor_id
  for (const anchor of Object.values(HISTORICAL_ANCHOR_REGISTRY)) {
    for (const fid of anchor.linked_feature_ids) {
      assert.ok(FEATURE_REGISTRY[fid], `Anchor ${anchor.id} has orphan linked_feature_id ${fid}`);
    }
  }
  for (const feat of Object.values(FEATURE_REGISTRY)) {
    if (feat.physical_metrics?.parent_river_id) {
      assert.ok(
        FEATURE_REGISTRY[feat.physical_metrics.parent_river_id],
        `Feature ${feat.id} has orphan parent_river_id ${feat.physical_metrics.parent_river_id}`
      );
    }
  }
  for (const dossier of Object.values(COUNTRY_DOSSIER_REGISTRY)) {
    for (const fid of dossier.linked_feature_ids) {
      assert.ok(FEATURE_REGISTRY[fid], `Country ${dossier.iso3} has orphan linked_feature_id ${fid}`);
    }
    for (const mem of dossier.historical_memory_anchors) {
      if (mem.linked_anchor_id) {
        assert.ok(
          HISTORICAL_ANCHOR_REGISTRY[mem.linked_anchor_id],
          `Country ${dossier.iso3} has orphan linked_anchor_id ${mem.linked_anchor_id}`
        );
      }
    }
  }

  // Tributary hierarchy checks
  assert.equal(getRiverTributaries('feat_river_indus').length, 5);
  assert.equal(getRiverTributaries('feat_river_ganga').length, 5);
  assert.equal(getRiverTributaries('feat_river_nile').length, 2);
  assert.equal(getRiverTributaries('feat_river_amazon').length, 4);

  // Every manifest river's anchor_coords must run mouth -> source (start elev <= end elev)
  const riverFeatures = Object.values(FEATURE_REGISTRY).filter((f) => f.layer === 'rivers_basins');
  assert.ok(riverFeatures.length >= 25);
  for (const rf of riverFeatures) {
    const start = rf.anchor_coords[0];
    const end = rf.anchor_coords[rf.anchor_coords.length - 1];
    const eStart = sampleElevNorm(start[0], start[1], geodata.elev_grid);
    const eEnd = sampleElevNorm(end[0], end[1], geodata.elev_grid);
    assert.ok(
      eStart <= eEnd + 0.01,
      `River ${rf.id} appears ordered source->mouth instead of mouth->source (${eStart.toFixed(3)} > ${eEnd.toFixed(3)})`
    );
  }

  // getCausalSubgraph boundary & cycle safety
  const emptySub = getCausalSubgraph('nonexistent_node_xyz', 2);
  assert.deepEqual(emptySub.nodeIds, ['nonexistent_node_xyz']);
  assert.deepEqual(emptySub.edges, []);

  const zeroHop = getCausalSubgraph('feat_itcz', 0);
  assert.deepEqual(zeroHop.nodeIds, ['feat_itcz']);
  assert.deepEqual(zeroHop.edges, []);

  const hugeHop = getCausalSubgraph('feat_itcz', 100);
  assert.equal(new Set(hugeHop.nodeIds).size, hugeHop.nodeIds.length);
  assert.ok(hugeHop.edges.length > 0);
});

test('SEO/SSR: renderHubSeoHtml("globe") and seoRouter serve /globe and /earth-systems cleanly', async () => {
  const html = await renderHubSeoHtml('globe');
  assert.ok(html.includes('Unified Earth-Systems 3D Globe'));
  assert.ok(html.includes('https://www.tark.live/globe'));
  assert.ok(html.includes('PHASE0_PLANETARY_PHYSICS'));
  assert.ok(html.includes('LOD3_SOUTH_ASIA_DOSSIERS'));

  const app = express();
  app.use(seoRouter);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    for (const route of ['/globe?seo=true', '/earth-systems?seo=true']) {
      const resp = await fetch(`${baseUrl}${route}`);
      assert.equal(resp.status, 200);
      const body = await resp.text();
      assert.ok(body.includes('Unified Earth-Systems 3D Globe'));
      assert.ok(body.includes('https://www.tark.live/globe'));
    }
  } finally {
    server.close();
  }
});

test('geoMath: all 12 months wind fields, monsoon reversal, and ITCZ +-180 continuity', () => {
  for (let month = 1; month <= 12; month++) {
    const samples = generateWindFieldSamples(month);
    assert.ok(samples.length > 100, `Expected >100 wind samples for month ${month}`);
    for (const s of samples) {
      assert.ok(
        Number.isFinite(s.lat) &&
          Number.isFinite(s.lon) &&
          Number.isFinite(s.bearingDeg) &&
          Number.isFinite(s.strength),
        `Non-finite wind sample in month ${month}`
      );
    }

    const phase = getMonsoonPhase(month);
    const swCount = samples.filter((s) => s.belt === 'monsoon_sw').length;
    const neCount = samples.filter((s) => s.belt === 'monsoon_ne').length;
    if (phase === 'SW Summer Monsoon') {
      assert.ok(swCount > 0 && neCount === 0, `Month ${month} SW monsoon mismatch`);
    } else if (phase === 'NE Winter Monsoon') {
      assert.ok(neCount > 0 && swCount === 0, `Month ${month} NE monsoon mismatch`);
    } else {
      assert.equal(swCount, 0);
      assert.equal(neCount, 0);
    }

    // ITCZ continuity across antimeridian (+-180) and 1-degree steps
    const itczWest = getItczLatitude(-180, month);
    const itczEast = getItczLatitude(180, month);
    assert.ok(Math.abs(itczEast - itczWest) < 1e-9, `ITCZ antimeridian discontinuity in month ${month}`);
    for (let lon = -180; lon < 180; lon++) {
      const stepDiff = Math.abs(getItczLatitude(lon + 1, month) - getItczLatitude(lon, month));
      assert.ok(stepDiff < 1.0, `ITCZ jump >= 1 deg at lon=${lon}, month=${month}`);
    }
  }
});

test('globe_geodata.json: orographic distance monotonicity, zone transitions, and RIVER_TRACE_CONFIG parity', () => {
  for (const key of ['himalayas', 'western_ghats', 'andes', 'cascades']) {
    const prof = geodata.orographic_profiles[key];
    for (let i = 1; i < prof.samples.length; i++) {
      assert.ok(
        prof.samples[i].dist_km > prof.samples[i - 1].dist_km,
        `Non-monotonic dist_km in ${key} at index ${i}`
      );
    }
    const zones = prof.samples.map((s) => s.zone);
    const dedup = zones.filter((z, idx) => idx === 0 || z !== zones[idx - 1]);
    assert.deepEqual(dedup, ['windward', 'crest', 'leeward'], `Unexpected zone order for ${key}`);
  }

  for (const [key, cfg] of Object.entries(RIVER_TRACE_CONFIG)) {
    assert.ok(FEATURE_REGISTRY[cfg.featureId], `Missing feature for river trace '${key}': ${cfg.featureId}`);
    const matches = geodata.rivers.filter(
      (r) =>
        r.id === cfg.featureId ||
        r.basin_id.toLowerCase().includes(key) ||
        r.name.toLowerCase().includes(key) ||
        (key === 'ganga' &&
          (r.name.toLowerCase().includes('ganges') || r.name.toLowerCase().includes('brahmaputra')))
    );
    assert.ok(matches.length > 0, `No geodata rivers matched trace '${key}'`);
    for (const r of matches) {
      assert.ok(
        Array.isArray(r.coords_mouth_to_source) && r.coords_mouth_to_source.length >= 2,
        `Invalid coords_mouth_to_source on ${r.id}`
      );
    }
  }
});

test('local-first assets, zero external CDNs, vercel.json & sitemap routing', async () => {
  const dracoDir = path.join(ROOT, 'public', 'assets', 'draco');
  for (const file of ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js']) {
    const fp = path.join(dracoDir, file);
    assert.ok(fs.existsSync(fp) && fs.statSync(fp).size > 0, `Missing local Draco file: ${file}`);
  }

  const runtimeFiles = [
    path.join(ROOT, 'src', 'components', 'EarthSystemsGlobe.tsx'),
    ...fs
      .readdirSync(path.join(ROOT, 'src', 'components', 'globe'))
      .filter((f) => f.endsWith('.ts') || f.endsWith('.tsx'))
      .map((f) => path.join(ROOT, 'src', 'components', 'globe', f)),
  ];
  for (const fp of runtimeFiles) {
    const src = fs.readFileSync(fp, 'utf-8');
    const urls = src.match(/https?:\/\/[^\s"'`)]+/g) || [];
    assert.equal(urls.length, 0, `Unexpected external URL in ${fp}: ${urls.join(', ')}`);
  }

  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf-8'));
  const sources = (vercel.rewrites as Array<{ source: string }>).map((r) => r.source);
  assert.ok(sources.includes('/globe'), 'vercel.json missing /globe rewrite');
  assert.ok(sources.includes('/earth-systems'), 'vercel.json missing /earth-systems rewrite');
  const catchAll = sources[sources.length - 1] || '';
  for (const ext of ['glb', 'gltf', 'wasm', 'bin']) {
    assert.ok(catchAll.includes(ext), `vercel.json catch-all missing .${ext} exclusion`);
  }

  const sitemapXml = await generateMainSitemap();
  assert.ok(sitemapXml.includes('https://www.tark.live/globe'), 'sitemap.ts missing /globe URL');
});

test('Gate 2A/2B regression: Andes east-to-west transect, geodata river uniqueness & White/Blue Nile classification', () => {
  const andes = geodata.orographic_profiles.andes;
  assert.ok(andes, 'Missing andes orographic profile');
  assert.deepEqual(andes.start_latlon, [-23.5, -63]);
  assert.deepEqual(andes.end_latlon, [-23.5, -70.6]);
  assert.ok(andes.start_latlon[1] > andes.end_latlon[1], 'Andes transect must start east (Gran Chaco) and end west (Atacama)');

  const riverIds = geodata.rivers.map((r) => r.id);
  assert.equal(new Set(riverIds).size, riverIds.length, 'globe_geodata.json rivers contains duplicate IDs');

  const nileTribs = geodata.rivers.filter((r) => {
    const lname = r.name.toLowerCase();
    return lname.includes('white nile') || lname.includes('blue nile');
  });
  assert.ok(nileTribs.length > 0, 'Expected White/Blue Nile entries in globe_geodata.json');
  for (const r of nileTribs) {
    assert.equal(r.parent_river_id, 'river_nile', `Expected parent_river_id='river_nile' on ${r.id} (${r.name})`);
    assert.equal(r.strahler_order, 5, `Expected strahler_order=5 on ${r.id} (${r.name})`);
  }
});

test('Gate 2A/2B regression: getBasinRivers("basin_gbm"), NAO causal chain, and chokepoint tectonic links', () => {
  const gbmRivers = getBasinRivers('basin_gbm');
  const gbmIds = new Set(gbmRivers.map((r) => r.id));
  for (const expectedId of [
    'feat_river_ganga',
    'feat_river_brahmaputra',
    'feat_river_meghna',
    'feat_river_yamuna',
    'feat_river_ghaghara',
    'feat_river_gandak',
    'feat_river_kosi',
    'feat_river_son',
  ]) {
    assert.ok(gbmIds.has(expectedId), `getBasinRivers('basin_gbm') missing ${expectedId}`);
  }
  assert.equal(gbmRivers.length, 8);
  assert.equal(getRiverTributaries('feat_river_ganga').length, 5);

  const coupledSec = PHASE0_PHYSICS_MODULE.sections.find((s) => s.id === 'sec_p0_coupled_oscillations');
  assert.ok(coupledSec, 'Missing sec_p0_coupled_oscillations in Phase 0');
  assert.ok(
    coupledSec.causal_chains.some(
      (c) =>
        c.title.toLowerCase().includes('north atlantic oscillation') ||
        c.title.toLowerCase().includes('nao')
    ),
    'sec_p0_coupled_oscillations missing NAO causal chain'
  );

  assert.ok(
    HISTORICAL_ANCHOR_REGISTRY.hist_hormuz_strait.linked_feature_ids.includes('feat_zagros_urals_interface'),
    'hist_hormuz_strait must link to feat_zagros_urals_interface'
  );
  assert.ok(
    HISTORICAL_ANCHOR_REGISTRY.hist_bosporus_strait.linked_feature_ids.includes('feat_alpine_himalayan_belt'),
    'hist_bosporus_strait must link to feat_alpine_himalayan_belt'
  );
  assert.ok(
    HISTORICAL_ANCHOR_REGISTRY.hist_dardanelles_strait.linked_feature_ids.includes('feat_alpine_himalayan_belt'),
    'hist_dardanelles_strait must link to feat_alpine_himalayan_belt'
  );
  assert.ok(
    HISTORICAL_ANCHOR_REGISTRY.hist_cumberland_gap.linked_feature_ids.includes('feat_appalachians_barrier'),
    'hist_cumberland_gap must link to feat_appalachians_barrier'
  );
});
