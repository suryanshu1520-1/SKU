import fs from 'node:fs';
import path from 'node:path';
import { NodeIO, type Document, type Node } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import draco3dgltf from 'draco3dgltf';

const ROOT = process.cwd();
const GLOBE_DIR = path.join(ROOT, 'public', 'assets', 'globe');
const PREVIEW_DIR = path.join(ROOT, 'scripts', 'globe', 'blender', 'previews');
const PLATES_PATH = path.join(GLOBE_DIR, 'plates.json');

const MAX_BYTES = 450 * 1024;
const MAX_TRIANGLES = 60000;
const EARTH_RADIUS_KM = 6371.0;

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    throw new Error(`VERIFY_EXPLAINERS_FAILED: ${msg}`);
  }
}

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

function vector3ToLatLon(v: [number, number, number]): { lat: number; lon: number; r: number } {
  const r = Math.hypot(v[0], v[1], v[2]);
  if (r < 1e-9) return { lat: 0, lon: 0, r: 0 };
  const lat = (Math.asin(Math.max(-1, Math.min(1, v[1] / r))) * 180) / Math.PI;
  const lon = (Math.atan2(-v[2], v[0]) * 180) / Math.PI;
  return { lat, lon, r };
}

function dist3(a: [number, number, number], b: [number, number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function countDocTriangles(doc: Document): number {
  let tris = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const indices = prim.getIndices();
      if (indices) {
        tris += Math.floor(indices.getCount() / 3);
      } else {
        const pos = prim.getAttribute('POSITION');
        if (pos) tris += Math.floor(pos.getCount() / 3);
      }
    }
  }
  return tris;
}

function checkCommonGlbInvariants(doc: Document, filepath: string, requiredNodes: string[]): { bytes: number; tris: number } {
  assert(fs.existsSync(filepath), `Missing GLB: ${filepath}`);
  const bytes = fs.statSync(filepath).size;
  assert(bytes <= MAX_BYTES, `${path.basename(filepath)} size ${bytes} B exceeds ${MAX_BYTES} B`);

  const tris = countDocTriangles(doc);
  assert(tris > 0 && tris <= MAX_TRIANGLES, `${path.basename(filepath)} triangles ${tris} out of (0, ${MAX_TRIANGLES}]`);

  assert(doc.getRoot().listTextures().length === 0, `${path.basename(filepath)} must have 0 textures`);
  assert(doc.getRoot().listCameras().length === 0, `${path.basename(filepath)} must have 0 cameras`);
  const hasLightsExt = doc.getRoot().listExtensionsUsed().some((e) => e.extensionName === 'KHR_lights_punctual');
  assert(!hasLightsExt, `${path.basename(filepath)} must have no KHR_lights_punctual lights`);

  const nodeNames = new Set(doc.getRoot().listNodes().map((n) => n.getName()));
  for (const req of requiredNodes) {
    assert(nodeNames.has(req), `${path.basename(filepath)} missing required node "${req}". Found: ${[...nodeNames].join(', ')}`);
  }

  return { bytes, tris };
}

function getNode(doc: Document, name: string): Node {
  const n = doc.getRoot().listNodes().find((node) => node.getName() === name);
  assert(n, `Node "${name}" not found`);
  return n;
}

function verifyTubeUvs(doc: Document, nodeName: string) {
  const node = getNode(doc, nodeName);
  const mesh = node.getMesh();
  assert(mesh, `Tube node "${nodeName}" missing mesh`);
  const prims = mesh.listPrimitives();
  assert(prims.length > 0, `Tube node "${nodeName}" has no primitives`);
  let uMin = Infinity;
  let uMax = -Infinity;
  for (const prim of prims) {
    const uv = prim.getAttribute('TEXCOORD_0');
    assert(uv, `Tube node "${nodeName}" missing TEXCOORD_0`);
    const v = [0, 0];
    for (let i = 0; i < uv.getCount(); i++) {
      uv.getElement(i, v);
      uMin = Math.min(uMin, v[0]);
      uMax = Math.max(uMax, v[0]);
    }
  }
  assert(uMin <= 0.05 && uMax >= 0.95, `Tube node "${nodeName}" U range [${uMin.toFixed(3)}, ${uMax.toFixed(3)}] does not span 0->1`);
}

function nearestPointOnSegment(p: [number, number, number], a: [number, number, number], b: [number, number, number]): [number, number, number] {
  const ab: [number, number, number] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ap: [number, number, number] = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const denom = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2];
  const t = denom < 1e-12 ? 0 : Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / denom));
  return [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t];
}

async function main() {
  const decoderModule = await draco3dgltf.createDecoderModule();
  const io = new NodeIO()
    .registerExtensions([KHRDracoMeshCompression])
    .registerDependencies({ 'draco3d.decoder': decoderModule });

  // 1. Verify explain_circulation.glb
  const circPath = path.join(GLOBE_DIR, 'explain_circulation.glb');
  const circDoc = await io.read(circPath);
  const circStats = checkCommonGlbInvariants(circDoc, circPath, [
    'Cell_Hadley_N', 'Cell_Ferrel_N', 'Cell_Polar_N',
    'Cell_Hadley_S', 'Cell_Ferrel_S', 'Cell_Polar_S',
    'Arrow_Trades_N', 'Arrow_Trades_S',
    'Arrow_Westerlies_N', 'Arrow_Westerlies_S',
    'Arrow_Easterlies_N', 'Arrow_Easterlies_S',
    'Label_Anchor_0', 'Label_Anchor_30N', 'Label_Anchor_60N',
    'Exaggeration_Note',
  ]);
  for (const name of ['Cell_Hadley_N', 'Cell_Ferrel_N', 'Cell_Polar_N', 'Arrow_Trades_N', 'Arrow_Westerlies_N', 'Arrow_Easterlies_N']) {
    verifyTubeUvs(circDoc, name);
  }
  const anchor30N = getNode(circDoc, 'Label_Anchor_30N').getTranslation() as [number, number, number];
  const r30N = Math.hypot(anchor30N[0], anchor30N[1], anchor30N[2]);
  const expected30N = latLonToVector3(30, 20, r30N);
  const d30N = dist3(anchor30N, expected30N);
  assert(d30N < 0.01, `Label_Anchor_30N distance ${d30N.toFixed(5)} >= 0.01`);

  const circExag = Number(getNode(circDoc, 'Exaggeration_Note').getExtras()?.exaggeration);
  assert(Number.isFinite(circExag) && circExag === 45, `Circulation Exaggeration_Note expected 45, got ${circExag}`);
  const hadleyMesh = getNode(circDoc, 'Cell_Hadley_N').getMesh()!;
  let maxHadleyR = 0;
  for (const prim of hadleyMesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION')!;
    const p = [0, 0, 0];
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, p);
      maxHadleyR = Math.max(maxHadleyR, Math.hypot(p[0], p[1], p[2]));
    }
  }
  const expectedTopR = 1 + (17.0 / EARTH_RADIUS_KM) * circExag;
  assert(Math.abs(maxHadleyR - expectedTopR) < 0.015, `Cell_Hadley_N maxR=${maxHadleyR.toFixed(4)} != expected ${expectedTopR.toFixed(4)}`);

  // 2. Verify explain_subduction_japan.glb
  const subPath = path.join(GLOBE_DIR, 'explain_subduction_japan.glb');
  const subDoc = await io.read(subPath);
  const subStats = checkCommonGlbInvariants(subDoc, subPath, [
    'Slab_Pacific', 'Plate_Okhotsk', 'Trench', 'Arc_Volcanoes', 'Mantle_Wedge',
    'Label_Anchor_Trench', 'Label_Anchor_Arc', 'Label_Anchor_Slab100km', 'Exaggeration_Note',
  ]);
  const subExag = Number(getNode(subDoc, 'Exaggeration_Note').getExtras()?.exaggeration);
  assert(subExag === 40, `Subduction Exaggeration_Note expected 40, got ${subExag}`);

  const plates = JSON.parse(fs.readFileSync(PLATES_PATH, 'utf-8'));
  const paRings: number[][] = plates.plates.find((pl: { code: string }) => pl.code === 'PA').rings;
  const trenchPos = getNode(subDoc, 'Label_Anchor_Trench').getTranslation() as [number, number, number];
  let minTrenchDist = Infinity;
  for (const ring of paRings) {
    for (let i = 0; i + 3 < ring.length; i += 2) {
      const a = latLonToVector3(ring[i + 1], ring[i], 1.0);
      const b = latLonToVector3(ring[i + 3], ring[i + 2], 1.0);
      const nearest = nearestPointOnSegment(trenchPos, a, b);
      minTrenchDist = Math.min(minTrenchDist, dist3(trenchPos, nearest));
    }
  }
  assert(minTrenchDist < 0.01, `Label_Anchor_Trench dist to PA-OK boundary = ${minTrenchDist.toFixed(5)} >= 0.01`);

  // 3. Verify explain_monsoon_india.glb
  const monPath = path.join(GLOBE_DIR, 'explain_monsoon_india.glb');
  const monDoc = await io.read(monPath);
  const monStats = checkCommonGlbInvariants(monDoc, monPath, [
    'Monsoon_July', 'Monsoon_January',
    'Ghats_Ridge', 'Tibet_Plateau', 'Flow_SW', 'Flow_NE', 'Rain_Windward', 'Shadow_Deccan',
    'Label_Anchor_Ghats', 'Label_Anchor_Deccan', 'Label_Anchor_Tibet', 'Exaggeration_Note',
  ]);
  for (const name of ['Flow_SW', 'Flow_NE', 'Shadow_Deccan']) {
    verifyTubeUvs(monDoc, name);
  }
  const sceneRootNames = new Set(
    (monDoc.getRoot().getDefaultScene() || monDoc.getRoot().listScenes()[0]).listChildren().map((n) => n.getName())
  );
  assert(sceneRootNames.has('Monsoon_July') && sceneRootNames.has('Monsoon_January'), 'Monsoon_July and Monsoon_January must both be scene root nodes');
  const monExag = Number(getNode(monDoc, 'Exaggeration_Note').getExtras()?.exaggeration);
  assert(monExag === 15, `Monsoon Exaggeration_Note expected 15, got ${monExag}`);

  const ghatsMesh = getNode(monDoc, 'Ghats_Ridge').getMesh()!;
  let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
  for (const prim of ghatsMesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION')!;
    const p: [number, number, number] = [0, 0, 0];
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, p);
      const ll = vector3ToLatLon(p);
      minLat = Math.min(minLat, ll.lat);
      maxLat = Math.max(maxLat, ll.lat);
      minLon = Math.min(minLon, ll.lon);
      maxLon = Math.max(maxLon, ll.lon);
    }
  }
  assert(minLat <= 8.5 && maxLat >= 20.5 && minLon >= 72.5 && maxLon <= 77.5,
    `Ghats_Ridge bounds lat[${minLat.toFixed(2)},${maxLat.toFixed(2)}] lon[${minLon.toFixed(2)},${maxLon.toFixed(2)}] outside 8-21N, 73-77E`);

  // 4. Verify 4 preview PNGs
  const previews = [
    'explain_circulation.png',
    'explain_subduction_japan.png',
    'explain_monsoon_india_july.png',
    'explain_monsoon_india_january.png',
  ];
  for (const pName of previews) {
    const pFile = path.join(PREVIEW_DIR, pName);
    assert(fs.existsSync(pFile) && fs.statSync(pFile).size > 10000, `Missing or tiny preview PNG: ${pFile}`);
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        explain_circulation: { ...circStats, label30NDist: Number(d30N.toFixed(6)), maxHadleyR: Number(maxHadleyR.toFixed(4)) },
        explain_subduction_japan: { ...subStats, trenchBoundaryDist: Number(minTrenchDist.toFixed(6)) },
        explain_monsoon_india: {
          ...monStats,
          ghatsBounds: {
            lat: [Number(minLat.toFixed(2)), Number(maxLat.toFixed(2))],
            lon: [Number(minLon.toFixed(2)), Number(maxLon.toFixed(2))],
          },
        },
        previewsVerified: previews.length,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
