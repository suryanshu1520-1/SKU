import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import draco3dgltf from 'draco3dgltf';

const ROOT = process.cwd();
const GLOBE_DIR = path.join(ROOT, 'public', 'assets', 'globe');
const RELIEF_PATH = path.join(GLOBE_DIR, 'earth_relief.glb');
const LAYERS_PATH = path.join(GLOBE_DIR, 'earth_layers.glb');
const GEODATA_PATH = path.join(GLOBE_DIR, 'globe_geodata.json');

const BASE_1X_DELTA = 0.002;
const MAX_25X_DELTA = 0.048;
const MAX_COMBINED_BYTES = 6.0 * 1024 * 1024;

function latLonToVector3(latDeg: number, lonDeg: number, radius = 1.0): [number, number, number] {
  const latRad = (latDeg * Math.PI) / 180;
  const lonRad = (lonDeg * Math.PI) / 180;
  const cosLat = Math.cos(latRad);
  return [
    radius * cosLat * Math.cos(lonRad),
    radius * Math.sin(latRad),
    -radius * cosLat * Math.sin(lonRad),
  ];
}

function dist3(a: [number, number, number], b: [number, number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    throw new Error(`VERIFY_GLB_FAILED: ${msg}`);
  }
}

async function main() {
  assert(fs.existsSync(RELIEF_PATH), `Missing ${RELIEF_PATH}`);
  assert(fs.existsSync(LAYERS_PATH), `Missing ${LAYERS_PATH}`);
  assert(fs.existsSync(GEODATA_PATH), `Missing ${GEODATA_PATH}`);

  const reliefSize = fs.statSync(RELIEF_PATH).size;
  const layersSize = fs.statSync(LAYERS_PATH).size;
  const combinedSize = reliefSize + layersSize;
  const combinedMb = combinedSize / (1024 * 1024);

  console.log(
    `[verify-glb] Sizes: earth_relief.glb=${(reliefSize / 1024).toFixed(1)} KB, ` +
      `earth_layers.glb=${(layersSize / 1024).toFixed(1)} KB, combined=${combinedMb.toFixed(3)} MB`
  );
  assert(combinedSize <= MAX_COMBINED_BYTES, `Combined GLB size ${combinedMb.toFixed(3)} MB exceeds 6.0 MB`);

  const decoderModule = await draco3dgltf.createDecoderModule();
  const io = new NodeIO()
    .registerExtensions([KHRDracoMeshCompression])
    .registerDependencies({ 'draco3d.decoder': decoderModule });

  const reliefDoc = await io.read(RELIEF_PATH);
  const layersDoc = await io.read(LAYERS_PATH);

  // 1. Verify Earth_Relief_Mesh + morph target + bounding radius + elevation spot checks
  const reliefNodes = reliefDoc.getRoot().listNodes();
  const reliefNode = reliefNodes.find((n) => n.getName() === 'Earth_Relief_Mesh');
  assert(reliefNode, 'Earth_Relief_Mesh node not found in earth_relief.glb');
  const reliefMesh = reliefNode.getMesh();
  assert(reliefMesh, 'Earth_Relief_Mesh has no Mesh attached');
  const prims = reliefMesh.listPrimitives();
  assert(prims.length > 0, 'Earth_Relief_Mesh has no primitives');

  const prim = prims[0];
  const targets = prim.listTargets();
  assert(targets.length >= 1, `Earth_Relief_Mesh expected >= 1 morph target, got ${targets.length}`);

  const targetNames = reliefMesh.getExtras()?.targetNames as string[] | undefined;
  const target0Name = targets[0].getName() || (Array.isArray(targetNames) ? targetNames[0] : '');
  console.log(`[verify-glb] Earth_Relief_Mesh morph targets=${targets.length}, target0Name="${target0Name}"`);
  assert(
    targets.some((t, idx) => t.getName() === 'exaggerated_relief' || targetNames?.[idx] === 'exaggerated_relief'),
    'Morph target "exaggerated_relief" not found on Earth_Relief_Mesh'
  );

  const posAttr = prim.getAttribute('POSITION');
  const morphPosAttr = targets[0].getAttribute('POSITION');
  assert(posAttr && morphPosAttr, 'Missing POSITION or morph target POSITION attribute');

  const uvAttr = prim.getAttribute('TEXCOORD_0');
  assert(uvAttr && uvAttr.getCount() === posAttr.getCount(), 'Earth_Relief_Mesh missing TEXCOORD_0 attribute');
  const textures = reliefDoc.getRoot().listTextures();
  console.log(`[verify-glb] Earth_Relief_Mesh TEXCOORD_0 verts=${uvAttr.getCount()}, packed textures=${textures.length}`);
  assert(textures.length >= 2, `Expected >= 2 packed PBR textures on earth_relief.glb, got ${textures.length}`);

  const count = posAttr.getCount();
  let minR = Infinity;
  let maxR = 0;
  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;

  // Spot checks at Himalayas (28N, 87E) and Mariana Trench (11.3N, 142.2E)
  const himalayaUnit = latLonToVector3(28.0, 87.0, 1.0);
  const marianaUnit = latLonToVector3(11.3, 142.2, 1.0);
  let bestHimalayaDist = Infinity;
  let bestHimalayaDelta = 0;
  let bestMarianaDist = Infinity;
  let bestMarianaDelta = 0;

  const p = [0, 0, 0] as [number, number, number];
  const dp = [0, 0, 0] as [number, number, number];
  for (let i = 0; i < count; i++) {
    posAttr.getElement(i, p);
    morphPosAttr.getElement(i, dp);
    const r = Math.hypot(p[0], p[1], p[2]);
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
    sumX += p[0];
    sumY += p[1];
    sumZ += p[2];

    const unit: [number, number, number] = [p[0] / (r || 1), p[1] / (r || 1), p[2] / (r || 1)];
    const exagPos: [number, number, number] = [p[0] + dp[0], p[1] + dp[1], p[2] + dp[2]];
    const exagR = Math.hypot(exagPos[0], exagPos[1], exagPos[2]);
    const radialMorphDelta = exagR - 1.0;

    const dh = dist3(unit, himalayaUnit);
    if (dh < bestHimalayaDist) {
      bestHimalayaDist = dh;
      bestHimalayaDelta = radialMorphDelta;
    }
    const dm = dist3(unit, marianaUnit);
    if (dm < bestMarianaDist) {
      bestMarianaDist = dm;
      bestMarianaDelta = radialMorphDelta;
    }
  }

  const center = [sumX / count, sumY / count, sumZ / count] as [number, number, number];
  const centerOffset = Math.hypot(center[0], center[1], center[2]);
  console.log(
    `[verify-glb] Earth_Relief_Mesh verts=${count}, radius=[${minR.toFixed(4)}, ${maxR.toFixed(4)}], ` +
      `centerOffset=${centerOffset.toFixed(4)}`
  );
  assert(minR >= 0.95 && maxR <= 1.15, `Bounding radius [${minR.toFixed(4)}, ${maxR.toFixed(4)}] outside [0.95, 1.15]`);
  assert(centerOffset < 0.05, `Mesh center ${center.map((v) => v.toFixed(4))} not centered near [0,0,0]`);

  console.log(
    `[verify-glb] Morph spot-checks: Himalaya(28N,87E) radialDelta=${bestHimalayaDelta.toFixed(4)} (angularDist=${bestHimalayaDist.toFixed(4)}), ` +
      `Mariana(11.3N,142.2E) radialDelta=${bestMarianaDelta.toFixed(4)} (angularDist=${bestMarianaDist.toFixed(4)})`
  );
  assert(
    bestHimalayaDelta > 0.02,
    `Expected Himalaya exaggerated_relief radial delta > +0.02, got ${bestHimalayaDelta.toFixed(4)}`
  );
  assert(
    bestMarianaDelta < -0.02,
    `Expected Mariana Trench exaggerated_relief radial delta < -0.02, got ${bestMarianaDelta.toFixed(4)}`
  );

  // 2. Verify all required layer nodes exist in earth_layers.glb
  const expectedLayerNodes = [
    'Layer_Tectonics',
    'Plates_Convergent',
    'Plates_Divergent',
    'Plates_Transform',
    'Subduction_Indicators',
    'Volcano_Markers',
    'Layer_Rivers',
    'Rivers_Strahler_5Plus',
    'Rivers_Strahler_3_4',
    'Layer_Ocean_Currents',
    'Currents_Warm',
    'Currents_Cold',
    'Currents_Deep_AMOC',
    'Layer_Anchors',
    'Pins_Straits',
    'Pins_Mountain_Passes',
  ];

  const layerNodeMap = new Map(layersDoc.getRoot().listNodes().map((n) => [n.getName(), n]));
  for (const name of expectedLayerNodes) {
    assert(layerNodeMap.has(name), `Missing expected node "${name}" in earth_layers.glb`);
  }

  // Verify every mesh node in earth_layers.glb has non-empty primitives and valid bounding radii
  const meshChildNames = expectedLayerNodes.filter((n) => !n.startsWith('Layer_'));
  for (const name of meshChildNames) {
    const node = layerNodeMap.get(name)!;
    const mesh = node.getMesh();
    assert(mesh && mesh.listPrimitives().length > 0, `Layer node "${name}" has no mesh primitives`);
    let vCount = 0;
    for (const primItem of mesh.listPrimitives()) {
      const pos = primItem.getAttribute('POSITION');
      assert(pos && pos.getCount() > 0, `Layer node "${name}" has empty POSITION attribute`);
      vCount += pos.getCount();
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, p);
        const r = Math.hypot(p[0], p[1], p[2]);
        assert(r >= 0.95 && r <= 1.15, `Layer "${name}" vertex radius ${r.toFixed(4)} outside [0.95, 1.15]`);
      }
    }
    assert(vCount > 0, `Layer node "${name}" has 0 vertices`);
  }
  console.log(`[verify-glb] All ${expectedLayerNodes.length} expected layer nodes verified in earth_layers.glb.`);

  // 3. Verify Pins_Straits contains a vertex cluster near Gibraltar (35.9N, -5.6W) in Y-up frame
  //    and Pins_Mountain_Passes contains a vertex cluster near Khyber Pass (34.09N, 71.14E)
  const straitsNode = layerNodeMap.get('Pins_Straits')!;
  const straitsMesh = straitsNode.getMesh()!;
  const gibraltarExpected = latLonToVector3(35.9, -5.6, 1.012);
  let bestGibDist = Infinity;
  for (const sp of straitsMesh.listPrimitives()) {
    const sPos = sp.getAttribute('POSITION')!;
    for (let i = 0; i < sPos.getCount(); i++) {
      sPos.getElement(i, p);
      const r = Math.hypot(p[0], p[1], p[2]) || 1;
      const d = dist3([p[0] / r, p[1] / r, p[2] / r], latLonToVector3(35.9, -5.6, 1.0));
      if (d < bestGibDist) bestGibDist = d;
    }
  }
  console.log(
    `[verify-glb] Gibraltar (35.9N, -5.6W) unit-sphere alignment distance = ${bestGibDist.toFixed(4)} ` +
      `(expected=${gibraltarExpected.map((v) => v.toFixed(3))})`
  );
  assert(bestGibDist < 0.03, `Gibraltar marker not aligned within tolerance (dist=${bestGibDist.toFixed(4)})`);

  let bestDrakeDist = Infinity;
  for (const sp of straitsMesh.listPrimitives()) {
    const sPos = sp.getAttribute('POSITION')!;
    for (let i = 0; i < sPos.getCount(); i++) {
      sPos.getElement(i, p);
      const r = Math.hypot(p[0], p[1], p[2]) || 1;
      const d = dist3([p[0] / r, p[1] / r, p[2] / r], latLonToVector3(-58.5, -65.0, 1.0));
      if (d < bestDrakeDist) bestDrakeDist = d;
    }
  }
  console.log(`[verify-glb] Drake Passage (-58.5S, -65.0W) unit-sphere alignment distance = ${bestDrakeDist.toFixed(4)}`);
  assert(bestDrakeDist < 0.03, `Drake Passage marker not aligned within tolerance (dist=${bestDrakeDist.toFixed(4)})`);

  const passesNode = layerNodeMap.get('Pins_Mountain_Passes')!;
  const passesMesh = passesNode.getMesh()!;
  let bestKhyberDist = Infinity;
  for (const pp of passesMesh.listPrimitives()) {
    const pPos = pp.getAttribute('POSITION')!;
    for (let i = 0; i < pPos.getCount(); i++) {
      pPos.getElement(i, p);
      const r = Math.hypot(p[0], p[1], p[2]) || 1;
      const d = dist3([p[0] / r, p[1] / r, p[2] / r], latLonToVector3(34.09, 71.14, 1.0));
      if (d < bestKhyberDist) bestKhyberDist = d;
    }
  }
  console.log(`[verify-glb] Khyber Pass (34.09N, 71.14E) unit-sphere alignment distance = ${bestKhyberDist.toFixed(4)}`);
  assert(bestKhyberDist < 0.03, `Khyber Pass marker not aligned within tolerance (dist=${bestKhyberDist.toFixed(4)})`);

  const passTargetNames = passesMesh.getExtras()?.targetNames as string[] | undefined;
  const passPrim = passesMesh.listPrimitives()[0];
  const passTargets = passPrim.listTargets();
  assert(passTargets.length >= 1, `Pins_Mountain_Passes expected >= 1 morph target, got ${passTargets.length}`);
  assert(
    passTargets.some((t, idx) => t.getName() === 'exaggerated_relief' || passTargetNames?.[idx] === 'exaggerated_relief'),
    'Morph target "exaggerated_relief" not found on Pins_Mountain_Passes'
  );
  const passPosAttr = passPrim.getAttribute('POSITION')!;
  const passMorphPosAttr = passTargets[0].getAttribute('POSITION')!;
  const nathuLaUnit = latLonToVector3(27.39, 88.83, 1.0);
  let bestNathuDist = Infinity;
  let bestNathuRadialExpansion = 0;
  for (let i = 0; i < passPosAttr.getCount(); i++) {
    passPosAttr.getElement(i, p);
    passMorphPosAttr.getElement(i, dp);
    const r0 = Math.hypot(p[0], p[1], p[2]) || 1;
    const r1 = Math.hypot(p[0] + dp[0], p[1] + dp[1], p[2] + dp[2]);
    const d = dist3([p[0] / r0, p[1] / r0, p[2] / r0], nathuLaUnit);
    if (d < bestNathuDist) {
      bestNathuDist = d;
      bestNathuRadialExpansion = r1 - r0;
    }
  }
  console.log(
    `[verify-glb] Pins_Mountain_Passes morph target verified: Nathu La (27.39N, 88.83E) radialExpansion=+${bestNathuRadialExpansion.toFixed(4)} (dist=${bestNathuDist.toFixed(4)})`
  );
  assert(bestNathuDist < 0.03, `Nathu La marker not aligned within tolerance (dist=${bestNathuDist.toFixed(4)})`);
  assert(
    bestNathuRadialExpansion > 0.01,
    `Expected Nathu La exaggerated_relief outward radial expansion > +0.01, got ${bestNathuRadialExpansion.toFixed(4)}`
  );

  const rivers5Mesh = layerNodeMap.get('Rivers_Strahler_5Plus')!.getMesh()!;
  const rivers5Prim = rivers5Mesh.listPrimitives()[0];
  const rivers5Targets = rivers5Prim.listTargets();
  const rivers5TargetNames = rivers5Mesh.getExtras()?.targetNames as string[] | undefined;
  assert(
    rivers5Targets.length >= 1 &&
      rivers5Targets.some((t, idx) => t.getName() === 'exaggerated_relief' || rivers5TargetNames?.[idx] === 'exaggerated_relief'),
    'Morph target "exaggerated_relief" not found on Rivers_Strahler_5Plus'
  );

  // 4. Verify globe_geodata.json basic structure & elevation parity
  const geodata = JSON.parse(fs.readFileSync(GEODATA_PATH, 'utf-8'));
  assert(geodata.elev_grid?.width === 360 && geodata.elev_grid?.height === 180, 'Invalid elev_grid dimensions');
  assert(geodata.elev_grid.values.length === 360 * 180, 'Invalid elev_grid values length');
  assert(Array.isArray(geodata.countries) && geodata.countries.length > 100, 'Expected >100 countries');
  assert(
    Array.isArray(geodata.tectonic_boundaries) && geodata.tectonic_boundaries.length > 50,
    'Expected >50 PB2002 tectonic boundary segments'
  );
  assert(Array.isArray(geodata.volcanoes) && geodata.volcanoes.length > 500, 'Expected >500 volcanoes');
  assert(Array.isArray(geodata.rivers) && geodata.rivers.length > 50, 'Expected >50 rivers');
  assert(
    ['himalayas', 'western_ghats', 'andes', 'cascades'].every((k) => geodata.orographic_profiles?.[k]?.samples?.length > 10),
    'Missing deterministic orographic_profiles'
  );
  assert(
    Math.abs((geodata.meta?.base_1x_delta ?? 0) - BASE_1X_DELTA) < 1e-6 &&
      Math.abs((geodata.meta?.max_25x_delta ?? 0) - MAX_25X_DELTA) < 1e-6,
    'Radial elevation delta constants mismatch'
  );

  console.log('[verify-glb] ALL CHECKS PASSED.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
