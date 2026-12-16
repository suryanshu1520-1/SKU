/**
 * Globe ⇄ flat map, as one continuous shape.
 *
 * Nothing is rebuilt when the student switches views. Every point on the planet is moved by one
 * formula, in the vertex shader for meshes and lines and in JS for labels, pins and picking:
 *
 *   The globe is a sphere of radius 1 touching the map plane at the centre of the view (C).
 *   As `t` goes 0 → 1 the sphere's radius grows to infinity while it stays tangent at C, so the
 *   surface opens out around the place being looked at and lands as a flat map.
 *
 * At t = 0 the formula returns the sphere exactly; at t = 1 it returns the chosen projection
 * (plate carrée, Mercator or Gall–Peters equal-area), with x = longitude east of C in radians.
 * The map scrolls sideways forever: the seam (where the map is cut) always sits opposite the
 * view centre, set by `uFlatShift`.
 */
import * as THREE from 'three';

export type MapProjection = 'equirect' | 'mercator' | 'equalArea';

export const MAP_PROJECTIONS: { key: MapProjection; label: string; keeps: string; bends: string }[] = [
  {
    key: 'equirect',
    label: 'Grid',
    keeps: 'Every degree of latitude and longitude the same size, so coordinates are easy to read.',
    bends: 'Stretches land sideways towards the poles.',
  },
  {
    key: 'mercator',
    label: 'Mercator',
    keeps: 'True shapes and compass bearings: a straight line is a constant course, which is why sailors used it.',
    bends: 'Blows up areas near the poles: Greenland looks as big as Africa, which is 14 times larger.',
  },
  {
    key: 'equalArea',
    label: 'Equal-area',
    keeps: 'True sizes (Gall–Peters): Africa, India and Brazil are shown at their real relative areas.',
    bends: 'Squashes shapes: the tropics look tall and thin, high latitudes flat.',
  },
];

const PROJ_W: Record<MapProjection, [number, number, number]> = {
  equirect: [1, 0, 0],
  mercator: [0, 1, 0],
  equalArea: [0, 0, 1],
};

/** Mercator is cut at 85° (as web maps are); beyond that it runs to infinity. */
export const MERCATOR_LIMIT = (85 * Math.PI) / 180;
/** How much of a feature's height above the ground survives on the flat map. */
const FLAT_HEIGHT_KEEP = 0.03;

const N_UP = new THREE.Vector3(0, 1, 0);

/** Uniforms shared by every flat-aware material. Mutate the values, never replace the objects. */
export const flatUniforms = {
  uFlat: { value: 0 },
  uFlatC: { value: new THREE.Vector3(1, 0, 0) },
  uFlatE: { value: new THREE.Vector3(0, 0, -1) },
  uFlatShift: { value: 0 },
  uProjW: { value: new THREE.Vector3(1, 0, 0) },
  /** Real sun for the map's day-and-night shadow. */
  uRealSunDir: { value: new THREE.Vector3(1, 0, 0) },
  /** 0 = no night on the map, 1 = real night shadow. */
  uMapNight: { value: 0 },
};

/** JS-side state that mirrors the uniforms, plus values other components read each frame. */
export const flatState = {
  /** Centre longitude of the map plane, degrees. */
  centerLon: 0,
  /** "How far away the student is", in globe units (1 = on the ground), for zoom-banded layers. */
  viewDist: 2.5,
  /** Projection the map is easing towards. */
  projection: 'equirect' as MapProjection,
};

export function getFlat(): number {
  return flatUniforms.uFlat.value;
}

/** Point the map plane at a longitude. Only call when the view is a globe or when compensating the camera. */
export function setFlatCenter(lonDeg: number) {
  const l = (lonDeg * Math.PI) / 180;
  flatState.centerLon = wrapDeg(lonDeg);
  flatUniforms.uFlatC.value.set(Math.cos(l), 0, -Math.sin(l));
  flatUniforms.uFlatE.value.set(-Math.sin(l), 0, -Math.cos(l));
}

export function projectionWeights(p: MapProjection): [number, number, number] {
  return PROJ_W[p];
}

export function wrapDeg(d: number): number {
  return ((((d + 180) % 360) + 360) % 360) - 180;
}

function wrapPi(a: number): number {
  const TAU = Math.PI * 2;
  return a - TAU * Math.floor((a + Math.PI) / TAU);
}

/** Projected map height for a latitude (radians) under the current projection blend. */
export function projY(latR: number, w = flatUniforms.uProjW.value): number {
  const lc = Math.max(-MERCATOR_LIMIT, Math.min(MERCATOR_LIMIT, latR));
  return w.x * latR + w.y * Math.log(Math.tan(Math.PI / 4 + lc / 2)) + w.z * 2 * Math.sin(latR);
}

/** Half the map's height for a projection (radians of map units). */
export function mapHalfHeight(p: MapProjection): number {
  const [a, b, c] = PROJ_W[p];
  return projY(Math.PI / 2, new THREE.Vector3(a, b, c));
}

/** Longitude east of the plane centre, in the window (shift − π, shift + π]. */
function dlonFor(lonR: number): number {
  const c = (flatState.centerLon * Math.PI) / 180;
  const shift = flatUniforms.uFlatShift.value;
  return wrapPi(lonR - c - shift) + shift;
}

/**
 * Where a point of the planet sits right now. Mirrors the GLSL `tarkFlat` exactly.
 * @param r radius on the globe (1 = ground; features ride a little above it)
 * @param outNormal optional: the surface normal at that point (the plane normal once flat)
 */
export function morphLatLon(out: THREE.Vector3, latR: number, lonR: number, r: number, outNormal?: THREE.Vector3) {
  const t = flatUniforms.uFlat.value;
  const cl = Math.cos(latR);
  if (t < 1e-4) {
    out.set(cl * Math.cos(lonR), Math.sin(latR), -cl * Math.sin(lonR));
    if (outNormal) outNormal.copy(out);
    return out.multiplyScalar(r);
  }
  const C = flatUniforms.uFlatC.value;
  const E = flatUniforms.uFlatE.value;
  const d = dlonFor(lonR);
  const h = (r - 1) * (1 - (1 - FLAT_HEIGHT_KEEP) * t);
  const y = latR * (1 - t) + projY(latR) * t;
  const s = Math.max(1 - t, 1e-5);
  const a = d * s;
  const b = y * s;
  const cb = Math.cos(b);
  const sa2 = Math.sin(a / 2);
  const sb2 = Math.sin(b / 2);
  // Stable form of C·(1−R) + R·n with R = 1/s (no cancellation as R → ∞)
  const kC = -(2 * sb2 * sb2 + 2 * cb * sa2 * sa2) / s;
  const kE = (cb * Math.sin(a)) / s;
  const kN = Math.sin(b) / s;
  const nx = cb * Math.cos(a);
  const ny = cb * Math.sin(a);
  const nz = Math.sin(b);
  out.set(
    C.x * (1 + kC + h * nx) + E.x * (kE + h * ny) + N_UP.x * (kN + h * nz),
    C.y * (1 + kC + h * nx) + E.y * (kE + h * ny) + N_UP.y * (kN + h * nz),
    C.z * (1 + kC + h * nx) + E.z * (kE + h * ny) + N_UP.z * (kN + h * nz)
  );
  if (outNormal) {
    outNormal.set(
      C.x * nx + E.x * ny + N_UP.x * nz,
      C.y * nx + E.y * ny + N_UP.y * nz,
      C.z * nx + E.z * ny + N_UP.z * nz
    );
  }
  return out;
}

/** Same as morphLatLon, from a globe-space position. */
export function morphPoint(out: THREE.Vector3, p: THREE.Vector3, outNormal?: THREE.Vector3) {
  const r = p.length() || 1;
  const latR = Math.asin(Math.max(-1, Math.min(1, p.y / r)));
  const lonR = Math.atan2(-p.z, p.x);
  return morphLatLon(out, latR, lonR, r, outNormal);
}

/** Inverse of projY by bisection (the blend is monotonic in latitude). */
export function latFromProjY(y: number): number | null {
  const t = flatUniforms.uFlat.value;
  const f = (lat: number) => lat * (1 - t) + projY(lat) * t;
  let lo = -Math.PI / 2;
  let hi = Math.PI / 2;
  if (y < f(lo) - 1e-6 || y > f(hi) + 1e-6) return null;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) < y) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Map-plane coordinates (x = longitude east of centre, y = projected height) → [lat, lon] degrees. */
export function planeToLatLon(x: number, y: number): [number, number] | null {
  const shift = flatUniforms.uFlatShift.value;
  if (x < shift - Math.PI || x > shift + Math.PI) return null;
  const lat = latFromProjY(y);
  if (lat == null) return null;
  return [(lat * 180) / Math.PI, wrapDeg(flatState.centerLon + (x * 180) / Math.PI)];
}

const _plane = new THREE.Plane();
const _hit = new THREE.Vector3();
/** Where a camera ray meets the flat map, as [lat, lon]; null off the map. Valid once fully flat. */
export function rayToLatLonFlat(ray: THREE.Ray): [number, number] | null {
  const C = flatUniforms.uFlatC.value;
  _plane.setFromNormalAndCoplanarPoint(C, C);
  if (!ray.intersectPlane(_plane, _hit)) return null;
  _hit.sub(C);
  return planeToLatLon(_hit.dot(flatUniforms.uFlatE.value), _hit.y);
}

/** The map-plane point for a place, picking the copy of the longitude nearest `nearX`. */
export function planePointFor(out: THREE.Vector3, latDeg: number, lonDeg: number, nearX: number) {
  const C = flatUniforms.uFlatC.value;
  const E = flatUniforms.uFlatE.value;
  const dl = wrapDeg(lonDeg - flatState.centerLon) * (Math.PI / 180);
  const x = nearX + wrapPi(dl - nearX);
  const lat = (latDeg * Math.PI) / 180;
  const [a, b, c] = PROJ_W[flatState.projection];
  const y = projY(lat, new THREE.Vector3(a, b, c));
  return out.copy(C).addScaledVector(E, x).addScaledVector(N_UP, y);
}

/** Sun overhead point for a month (1–12, mid-month) and a UTC hour, as a unit vector. */
export function realSunDirection(out: THREE.Vector3, month: number, hourUtc: number) {
  const decl = (23.44 * Math.sin(((month - 3.7) / 12) * Math.PI * 2) * Math.PI) / 180;
  const lon = ((12 - hourUtc) * 15 * Math.PI) / 180;
  const cl = Math.cos(decl);
  return out.set(cl * Math.cos(lon), Math.sin(decl), -cl * Math.sin(lon));
}

/* ------------------------------------------------------------------ */
/* GLSL                                                                */
/* ------------------------------------------------------------------ */

export const FLAT_GLSL_UNIFORMS = /* glsl */ `
uniform float uFlat;
uniform vec3 uFlatC;
uniform vec3 uFlatE;
uniform float uFlatShift;
uniform vec3 uProjW;
uniform vec3 uRealSunDir;
uniform float uMapNight;
`;

export const FLAT_GLSL_FUNCS = /* glsl */ `
float tarkWrapPi(float a) { return a - 6.28318530718 * floor((a + 3.14159265359) / 6.28318530718); }
float tarkDlon(vec3 d) {
  float a = atan(dot(d, uFlatE), dot(d, uFlatC) + 1e-9);
  return tarkWrapPi(a - uFlatShift) + uFlatShift;
}
float tarkProjY(float lat) {
  float lc = clamp(lat, -${MERCATOR_LIMIT.toFixed(6)}, ${MERCATOR_LIMIT.toFixed(6)});
  return uProjW.x * lat + uProjW.y * log(tan(0.78539816 + lc * 0.5)) + uProjW.z * 2.0 * sin(lat);
}
// Globe-space position -> current position (sphere, opening sphere, or flat map).
// n receives the surface normal there; x receives the longitude east of centre (seam test).
vec3 tarkFlat(vec3 wp, out vec3 n, out float x) {
  float r = length(wp);
  vec3 d = wp / max(r, 1e-6);
  x = tarkDlon(d);
  if (uFlat < 1e-4) { n = d; return wp; }
  float lat = asin(clamp(d.y, -1.0, 1.0));
  float h = (r - 1.0) * (1.0 - ${(1 - FLAT_HEIGHT_KEEP).toFixed(3)} * uFlat);
  float y = mix(lat, tarkProjY(lat), uFlat);
  float s = max(1.0 - uFlat, 1e-5);
  float a = x * s;
  float b = y * s;
  float cb = cos(b);
  float sa2 = sin(a * 0.5);
  float sb2 = sin(b * 0.5);
  float kC = -(2.0 * sb2 * sb2 + 2.0 * cb * sa2 * sa2) / s;
  float kE = cb * sin(a) / s;
  float kN = sin(b) / s;
  vec3 nn = vec3(cb * cos(a), cb * sin(a), sin(b));
  n = uFlatC * nn.x + uFlatE * nn.y + vec3(0.0, 1.0, 0.0) * nn.z;
  return uFlatC * (1.0 + kC) + uFlatE * kE + vec3(0.0, 1.0, 0.0) * kN + n * h;
}
// Night (0..1) for a globe direction: the artistic globe sun on the sphere, the real sun on the map
float tarkNight(vec3 d, vec3 globeSun) {
  float g = smoothstep(0.06, -0.2, dot(d, globeSun));
  float m = uMapNight * smoothstep(0.06, -0.2, dot(d, uRealSunDir));
  return mix(g, m, uFlat);
}
`;

const VARYINGS = /* glsl */ `
varying vec3 vTarkDir;
varying float vTarkX;
`;

const PROJECT_VERTEX = /* glsl */ `
vec4 tarkLocal = vec4(transformed, 1.0);
#ifdef USE_BATCHING
  tarkLocal = batchingMatrix * tarkLocal;
#endif
#ifdef USE_INSTANCING
  tarkLocal = instanceMatrix * tarkLocal;
#endif
vec4 tarkWorld = modelMatrix * tarkLocal;
vec3 tarkN;
float tarkX;
vec3 tarkP = tarkFlat(tarkWorld.xyz, tarkN, tarkX);
vTarkDir = normalize(tarkWorld.xyz);
vTarkX = tarkX;
vec4 mvPosition = viewMatrix * vec4(tarkP, 1.0);
gl_Position = projectionMatrix * mvPosition;
`;

const NORMAL_FIX = /* glsl */ `
#ifndef FLAT_SHADED
  if (uFlat > 1e-4) vNormal = normalize(vNormal + mat3(viewMatrix) * (tarkN - vTarkDir));
#endif
`;

/** Fragment guard: drop triangles that straddle the map's seam (they would span the whole map). */
export const FLAT_SEAM_DISCARD = /* glsl */ `
if (uFlat > 1e-3 && abs(tarkDlon(normalize(vTarkDir)) - vTarkX) > 0.5) discard;
`;

/** Shader-source surgery shared by every built-in material (MeshStandard, MeshBasic...). */
export function injectFlatBuiltin(shader: THREE.WebGLProgramParametersWithUniforms): boolean {
  if (!shader.vertexShader.includes('#include <project_vertex>')) return false;
  Object.assign(shader.uniforms, flatUniforms);
  const hasNormal = shader.vertexShader.includes('#include <normal_vertex>');
  shader.vertexShader =
    FLAT_GLSL_UNIFORMS +
    VARYINGS +
    FLAT_GLSL_FUNCS +
    shader.vertexShader.replace('#include <project_vertex>', PROJECT_VERTEX + (hasNormal ? NORMAL_FIX : ''));
  shader.fragmentShader =
    FLAT_GLSL_UNIFORMS +
    VARYINGS +
    FLAT_GLSL_FUNCS +
    shader.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, (m) => `${m}\n${FLAT_SEAM_DISCARD}`);
  return true;
}

const LINE_START = 'vec4 start = modelViewMatrix * vec4( instanceStart, 1.0 );';
const LINE_END = 'vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );';

/** Fat lines (drei <Line>, three-stdlib LineMaterial): morph both ends, cut segments across the seam. */
function injectFlatLine(shader: THREE.WebGLProgramParametersWithUniforms): boolean {
  if (!shader.vertexShader.includes(LINE_START) || !shader.vertexShader.includes(LINE_END)) return false;
  Object.assign(shader.uniforms, flatUniforms);
  shader.vertexShader =
    FLAT_GLSL_UNIFORMS +
    'varying float vTarkCut;\n' +
    FLAT_GLSL_FUNCS +
    shader.vertexShader
      .replace(
        LINE_START,
        `vec3 tarkNs; float tarkXs;
        vec3 tarkS = tarkFlat((modelMatrix * vec4(instanceStart, 1.0)).xyz, tarkNs, tarkXs);
        vec4 start = viewMatrix * vec4(tarkS, 1.0);`
      )
      .replace(
        LINE_END,
        `vec3 tarkNe; float tarkXe;
        vec3 tarkE = tarkFlat((modelMatrix * vec4(instanceEnd, 1.0)).xyz, tarkNe, tarkXe);
        vec4 end = viewMatrix * vec4(tarkE, 1.0);
        vTarkCut = (uFlat > 1e-3 && abs(tarkXs - tarkXe) > 3.0) ? 1.0 : 0.0;`
      );
  shader.fragmentShader =
    'varying float vTarkCut;\n' +
    shader.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, (m) => `${m}\nif (vTarkCut > 0.5) discard;`);
  return true;
}

/**
 * Teach any material to follow the globe ⇄ map morph. Idempotent. Materials that already build
 * the morph into their own shader set `userData._tarkFlat` themselves and are skipped.
 */
export function applyFlatMorph(mat: THREE.Material) {
  if (mat.userData._tarkFlat) return;
  mat.userData._tarkFlat = true;
  const prev = mat.onBeforeCompile;
  const baseKey =
    mat.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey
      ? mat.customProgramCacheKey()
      : prev.toString();
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    if (!injectFlatBuiltin(shader)) injectFlatLine(shader);
  };
  mat.customProgramCacheKey = () => `${baseKey}|tark-flat-1`;
  mat.needsUpdate = true;
}

/**
 * Walk a scene and patch every drawable, skipping subtrees flagged `userData.tarkNoFlat`.
 * While the map is open, objects are drawn where the shader moves them, not where their
 * bounding spheres say, so frustum culling is switched off for them until the globe returns.
 */
export function patchSceneForFlat(root: THREE.Object3D) {
  const flatActive = flatUniforms.uFlat.value > 1e-4;
  const stack: THREE.Object3D[] = [root];
  while (stack.length) {
    const o = stack.pop() as THREE.Object3D;
    if (o.userData.tarkNoFlat) continue;
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (m && ((o as THREE.Mesh).isMesh || (o as THREE.Line).isLine)) {
      if (Array.isArray(m)) m.forEach(applyFlatMorph);
      else applyFlatMorph(m);
      if (o.userData._tarkCull === undefined) o.userData._tarkCull = o.frustumCulled;
      o.frustumCulled = flatActive ? false : (o.userData._tarkCull as boolean);
    }
    for (let i = 0; i < o.children.length; i++) stack.push(o.children[i]);
  }
}
