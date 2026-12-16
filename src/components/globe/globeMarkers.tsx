/**
 * Soft markers: every point symbol on the globe and the map, drawn one way.
 *
 * Each marker is a screen-facing quad placed at a point on the planet. Only its centre follows
 * the globe ⇄ map morph, so a dot stays round and a wind streak keeps its shape on the flat map
 * (a 3D cone used to be squashed into a kite there). Size is in CSS pixels, eased gently with
 * zoom, so nothing balloons when the student zooms in. Edges are shader falloff, never polygons.
 *
 * Motion runs on the GPU from one clock, so every element moves in real time at the same pace:
 *  - comet: a soft streak that drifts along its direction and fades in and out (winds, currents)
 *  - pin:   a soft disc with a slow ripple (passes, straits, barriers, the warm pool)
 *  - dot:   a small glow that breathes slightly (volcanoes)
 */
import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { FLAT_GLSL_FUNCS, FLAT_GLSL_UNIFORMS, flatState, flatUniforms } from './globeFlat';

/**
 * One pace for everything that flows (radians of arc, or world units at the surface, per second).
 * Rivers, currents, winds, routes and trade arcs all move at multiples of this, so the map reads as
 * one living system rather than a dozen separate animations.
 */
export const FLOW_SPEED = 0.02;

export type MarkerKind = 'dot' | 'pin' | 'comet';
const KIND_NUM: Record<MarkerKind, number> = { dot: 0, pin: 1, comet: 2 };

export interface SoftMarker {
  /** Globe-space position (radius ≈ 1). */
  pos: [number, number, number];
  color: string;
  /** Radius in CSS pixels at normal zoom. */
  size: number;
  kind: MarkerKind;
  /** Unit tangent the comet points and drifts along. */
  dir?: [number, number, number];
  /** 0..1 offset so neighbours do not pulse in step. */
  phase?: number;
  /** Arc (radians) a comet travels in one cycle. */
  travel?: number;
  /** Speed relative to FLOW_SPEED (stronger winds, faster currents). */
  speed?: number;
  alpha?: number;
}

const VERT = /* glsl */ `
${FLAT_GLSL_UNIFORMS}
${FLAT_GLSL_FUNCS}
uniform float uTime;
uniform float uRate;
uniform vec2 uViewport;
uniform float uZoom;
attribute vec3 iPos;
attribute vec3 iDir;
attribute vec3 iColor;
attribute float iSize;
attribute float iPhase;
attribute float iCycle;
attribute float iTravel;
attribute float iKind;
attribute float iAlpha;
varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying float vKind;
varying float vPhase;
void main() {
  vec3 c = (modelMatrix * vec4(iPos, 1.0)).xyz;
  vec3 d = iDir;
  float env = 1.0;
  if (iKind > 1.5) {
    // Drift along the great circle through c in direction d, fading in and out each cycle
    float t = uRate > 0.0 ? fract(uTime * iCycle + iPhase) : 0.5;
    float ang = (t - 0.5) * iTravel;
    float r = length(c);
    vec3 n = c / r;
    c = (n * cos(ang) + d * sin(ang)) * r;
    d = normalize(-n * sin(ang) + d * cos(ang));
    env = smoothstep(0.0, 0.28, t) * smoothstep(1.0, 0.72, t);
  }
  vec3 tn; float tx; vec3 tn2; float tx2;
  vec3 p = tarkFlat(c, tn, tx);
  vec3 p2 = tarkFlat(c + d * 0.004, tn2, tx2);
  vec4 clip = projectionMatrix * viewMatrix * vec4(p, 1.0);
  vec4 clip2 = projectionMatrix * viewMatrix * vec4(p2, 1.0);
  vec2 sd = (clip2.xy / clip2.w - clip.xy / clip.w) * uViewport;
  float sl = length(sd);
  vec2 ax = sl > 1e-5 ? sd / sl : vec2(1.0, 0.0);
  vec2 ay = vec2(-ax.y, ax.x);
  // Fade out over the globe's limb; on the map everything faces the viewer
  vec3 toCam = normalize(cameraPosition - p);
  float facing = dot(normalize(tn), toCam);
  float vis = mix(smoothstep(0.03, 0.25, facing), 1.0, step(0.999, uFlat));
  // Seam: a marker split by the map's cut would smear across the whole map
  if (uFlat > 1e-3 && abs(tx2 - tx) > 3.0) vis = 0.0;
  float sz = iSize * uZoom;
  vec2 off = iKind > 1.5
    ? ax * position.x * sz * 2.2 + ay * position.y * sz * 0.95
    : position.xy * sz;
  clip.xy += off / uViewport * 2.0 * clip.w;
  gl_Position = clip;
  vUv = position.xy;
  vColor = iColor;
  vAlpha = iAlpha * env * vis;
  vKind = iKind;
  vPhase = iPhase;
}
`;

const FRAG = /* glsl */ `
uniform float uTime;
uniform float uRate;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying float vKind;
varying float vPhase;
void main() {
  if (vAlpha < 0.003) discard;
  vec2 uv = vUv;
  float a;
  vec3 col = vColor;
  if (vKind > 1.5) {
    // Comet: rounded head at +x, a tapering tail that fades out
    float x = uv.x * 0.5 + 0.5;
    float w = mix(0.06, 0.62, smoothstep(0.0, 0.85, x));
    float body = smoothstep(w, w * 0.25, abs(uv.y));
    float tail = pow(x, 1.7);
    float tip = smoothstep(1.0, 0.8, x);
    a = body * tail * tip;
    vec2 h = vec2((uv.x - 0.6) * 4.2, uv.y * 3.4);
    a = max(a, exp(-dot(h, h)) * 0.95);
    col = mix(col, vec3(1.0), exp(-dot(h, h) * 2.0) * 0.25);
  } else if (vKind > 0.5) {
    // Pin: soft disc with a light centre, a quiet halo, and a ripple every ~4 s
    float r = length(uv);
    float core = smoothstep(0.42, 0.3, r);
    float halo = exp(-r * r * 4.5) * 0.4;
    float rr = fract(uTime * uRate * 0.24 + vPhase);
    float ring = (1.0 - rr) * exp(-pow((r - (0.4 + rr * 0.58)) * 10.0, 2.0)) * 0.5;
    a = max(core, halo) + ring;
    col = mix(col, vec3(1.0), smoothstep(0.24, 0.0, r) * 0.35);
  } else {
    // Dot: a small glow that breathes slightly
    float r = length(uv);
    float breathe = 0.82 + 0.18 * sin(uTime * uRate * 0.9 + vPhase * 6.2831);
    a = (smoothstep(0.5, 0.22, r) * 0.9 + exp(-r * r * 5.0) * 0.3) * breathe;
  }
  a *= vAlpha * uOpacity;
  if (a < 0.003) discard;
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}
`;

const QUAD = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);
const QUAD_INDEX = [0, 1, 2, 0, 2, 3];

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function SoftMarkers({
  markers,
  visible = true,
  opacity = 1,
  renderOrder = 30,
}: {
  markers: SoftMarker[];
  visible?: boolean;
  opacity?: number;
  renderOrder?: number;
}) {
  const { size } = useThree();
  const geom = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(QUAD, 3));
    g.setIndex(QUAD_INDEX);
    const n = markers.length;
    const pos = new Float32Array(n * 3);
    const dir = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const sz = new Float32Array(n);
    const ph = new Float32Array(n);
    const cy = new Float32Array(n);
    const tr = new Float32Array(n);
    const kd = new Float32Array(n);
    const al = new Float32Array(n);
    const c = new THREE.Color();
    markers.forEach((m, i) => {
      pos.set(m.pos, i * 3);
      dir.set(m.dir ?? [1, 0, 0], i * 3);
      c.set(m.color);
      col.set([c.r, c.g, c.b], i * 3);
      sz[i] = m.size;
      ph[i] = m.phase ?? 0;
      const travel = m.travel ?? 0.12;
      tr[i] = travel;
      // Cycles per second so the streak's ground speed is FLOW_SPEED × speed for every comet
      cy[i] = (FLOW_SPEED * (m.speed ?? 1)) / travel;
      kd[i] = KIND_NUM[m.kind];
      al[i] = m.alpha ?? 1;
    });
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 3));
    g.setAttribute('iDir', new THREE.InstancedBufferAttribute(dir, 3));
    g.setAttribute('iColor', new THREE.InstancedBufferAttribute(col, 3));
    g.setAttribute('iSize', new THREE.InstancedBufferAttribute(sz, 1));
    g.setAttribute('iPhase', new THREE.InstancedBufferAttribute(ph, 1));
    g.setAttribute('iCycle', new THREE.InstancedBufferAttribute(cy, 1));
    g.setAttribute('iTravel', new THREE.InstancedBufferAttribute(tr, 1));
    g.setAttribute('iKind', new THREE.InstancedBufferAttribute(kd, 1));
    g.setAttribute('iAlpha', new THREE.InstancedBufferAttribute(al, 1));
    g.instanceCount = n;
    return g;
  }, [markers]);

  const mat = useMemo(() => {
    const m = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uRate: { value: prefersReducedMotion() ? 0 : 1 },
        uViewport: { value: new THREE.Vector2(1, 1) },
        uZoom: { value: 1 },
        uOpacity: { value: 1 },
        ...flatUniforms,
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    });
    // The shader morphs its own centres; the scene patcher must leave it alone
    m.userData._tarkFlat = true;
    return m;
  }, []);

  useEffect(() => {
    (mat.uniforms.uViewport.value as THREE.Vector2).set(size.width, size.height);
  }, [mat, size.width, size.height]);
  useEffect(() => {
    mat.uniforms.uOpacity.value = opacity;
  }, [mat, opacity]);
  useFrame((state) => {
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    // Grow a little as the camera closes in, never in proportion to the zoom
    const d = flatState.viewDist;
    mat.uniforms.uZoom.value = THREE.MathUtils.clamp(1.35 - (d - 1.3) * 0.12, 0.95, 1.3);
  });
  useEffect(() => () => geom.dispose(), [geom]);
  useEffect(() => () => mat.dispose(), [mat]);

  if (markers.length === 0) return null;
  return (
    <mesh
      geometry={geom}
      material={mat}
      visible={visible}
      frustumCulled={false}
      raycast={() => null}
      renderOrder={renderOrder}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const Y = new THREE.Vector3(0, 1, 0);

/** Unit tangent at a surface point for a compass bearing (degrees clockwise from north). */
export function bearingTangent(p: THREE.Vector3, bearingDeg: number): [number, number, number] {
  const n = p.clone().normalize();
  const east = new THREE.Vector3().crossVectors(Y, n);
  if (east.lengthSq() < 1e-8) east.set(1, 0, 0);
  east.normalize();
  const north = new THREE.Vector3().crossVectors(n, east);
  const b = THREE.MathUtils.degToRad(bearingDeg);
  const t = north.multiplyScalar(Math.cos(b)).addScaledVector(east, Math.sin(b)).normalize();
  return [t.x, t.y, t.z];
}

/** Deterministic 0..1 noise, so streaks scatter organically but never jump between renders. */
export function hash01(a: number, b = 0): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * A steady stream of comets along a curve: spaced evenly by arc length, each drifting two
 * spacings per cycle with staggered phases, so the stream never pulses or blinks as a whole.
 */
export function cometsAlongCurve(
  curve: THREE.Curve<THREE.Vector3>,
  opts: { color: string; size: number; spacing?: number; speed?: number; reverse?: boolean; alpha?: number; seed?: number }
): SoftMarker[] {
  const spacing = opts.spacing ?? 0.055;
  const len = curve.getLength();
  const n = Math.max(2, Math.round(len / spacing));
  const out: SoftMarker[] = [];
  const p = new THREE.Vector3();
  const t = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    curve.getPointAt(u, p);
    curve.getTangentAt(u, t);
    if (opts.reverse) t.negate();
    // Keep the tangent on the sphere's surface
    const nn = p.clone().normalize();
    t.addScaledVector(nn, -t.dot(nn)).normalize();
    out.push({
      pos: [p.x, p.y, p.z],
      dir: [t.x, t.y, t.z],
      color: opts.color,
      size: opts.size,
      kind: 'comet',
      travel: (len / n) * 2,
      speed: opts.speed ?? 1,
      phase: (i % 2) * 0.5 + hash01(i, opts.seed ?? 0) * 0.08,
      alpha: opts.alpha ?? 1,
    });
  }
  return out;
}
