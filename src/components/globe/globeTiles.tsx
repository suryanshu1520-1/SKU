import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { flatState } from './globeFlat';

/**
 * Sharp ground up close.
 *
 * The planet's own picture is 4096 px wide, about 10 km a pixel. As the student comes closer, this
 * loads NASA Blue Marble tiles (public domain) for just the part of the world on screen, and the
 * planet shader lays them over the base picture. They go down to about 1 km a pixel wherever there is
 * land, and 0.5 km for South Asia. Tark serves them itself: scripts/globe/build_ground_tiles.py.
 *
 * Two textures are kept: one holds even zoom levels, the other odd. Zooming one step in or out
 * therefore always leaves the previous level on screen underneath while the new one arrives.
 * Each texture is an N x N grid of slots; a tile's slot is its column and row modulo N, and a small
 * table says which tile a slot holds and how far it has faded in.
 */

const TILE_PX = 512;
const Z_MIN = 4;
const Z_MAX = 7;
/** Tiles round the equator at a level: 10 at level 3, doubling each time. */
export const tileCols = (z: number) => 10 * 2 ** (z - 3);
const GROUND = '/assets/globe/ground';
export const tileUrl = (z: number, x: number, y: number) => `${GROUND}/${z}/${y}/${x}.webp`;

/** index.json: for each level, runs of tiles that exist, as [gap, length, gap, length, ...]. */
export function readTileIndex(packed: Record<string, number[]>): Set<string> {
  const have = new Set<string>();
  for (const [level, runs] of Object.entries(packed)) {
    const cols = tileCols(Number(level));
    let id = 0;
    for (let i = 0; i < runs.length; i += 2) {
      id += runs[i];
      for (let k = 0; k < runs[i + 1]; k++, id++) have.add(`${level}/${id % cols}/${Math.floor(id / cols)}`);
    }
  }
  return have;
}

/**
 * The level whose pixels match the screen's, unless that would need more tiles than fit.
 * @returns 0 when the base picture is already sharp enough
 */
export function pickLevel(degPerPx: number, screenPx: number, slots: number): number {
  if (degPerPx > 0.075) return 0;
  let z = Z_MIN;
  while (z < Z_MAX && 360 / (tileCols(z) * TILE_PX) > degPerPx * 1.15) z += 1;
  while (z > Z_MIN && (screenPx * degPerPx * tileCols(z)) / 360 + 1 > slots) z -= 1;
  return z;
}

interface Layer {
  z: number;
  tex: THREE.DataTexture;
  table: THREE.DataTexture;
  /** Tile key held by each slot, or '' */
  held: string[];
  alpha: Float32Array;
}

export const tileUniforms = {
  uTileN: { value: 8 },
  uTileA: { value: null as THREE.Texture | null },
  uTileTabA: { value: null as THREE.Texture | null },
  uTileColsA: { value: 0 },
  uTileB: { value: null as THREE.Texture | null },
  uTileTabB: { value: null as THREE.Texture | null },
  uTileColsB: { value: 0 },
};

/** Set when the tiles cannot be loaded, so the single-file South Asia picture is loaded instead. */
export const tileStatus = { failed: false };

export const TILE_GLSL_HEAD = /* glsl */ `
uniform float uTileN;
uniform sampler2D uTileA;
uniform sampler2D uTileTabA;
uniform float uTileColsA;
uniform sampler2D uTileB;
uniform sampler2D uTileTabB;
uniform float uTileColsB;

// Same toning as scripts/globe/build_albedo_4k.py, so tiles melt into the base picture:
// land a little calmer than the photograph, water on Tark's navy ramp
vec3 tarkTone(vec3 c) {
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 land = pow(clamp(mix(vec3(lum), c, 0.82), 0.0, 1.0), vec3(0.9));
  float s = 0.35 * c.g + 0.65 * c.b;
  vec3 sea = mix(vec3(0.003, 0.020, 0.055), vec3(0.005, 0.037, 0.088), clamp(s / 0.058, 0.0, 1.0));
  sea = mix(sea, vec3(0.014, 0.065, 0.149), clamp((s - 0.058) / 0.102, 0.0, 1.0));
  sea = mix(sea, vec3(0.025, 0.087, 0.186), clamp((s - 0.160) / 0.096, 0.0, 1.0));
  sea = mix(sea, vec3(0.047, 0.144, 0.262), clamp((s - 0.256) / 0.088, 0.0, 1.0));
  sea = mix(sea, vec3(0.089, 0.278, 0.434), clamp((s - 0.344) / 0.086, 0.0, 1.0));
  float water = smoothstep(0.3, 0.6, (c.b - c.r) / (c.b + 0.02));
  vec3 o = mix(land, sea, water);
  return mix(o / 12.92, pow((o + 0.055) / 1.055, vec3(2.4)), step(0.04045, o));
}

vec4 tarkTile(sampler2D tex, sampler2D tab, float cols, vec2 fromNW, float radPerPx) {
  if (cols < 1.0) return vec4(0.0);
  vec2 t = fromNW / 360.0 * cols;
  vec2 id = floor(t);
  vec4 e = floor(texture2D(tab, (mod(id, uTileN) + 0.5) / uTileN) * 255.0 + 0.5);
  if (e.r != id.x || e.g != id.y) return vec4(0.0);
  // Towards the horizon the ground is squeezed: hand over to the coarser picture before it sparkles
  float w = 1.0 - smoothstep(2.2, 4.0, radPerPx * cols * ${TILE_PX}.0 / 6.2831853);
  if (w <= 0.0) return vec4(0.0);
  const float half_ = 0.5 / ${TILE_PX}.0;
  vec2 uv = (mod(id, uTileN) + clamp(t - id, half_, 1.0 - half_)) / uTileN;
  return vec4(texture2D(tex, uv).rgb, e.b / 255.0 * w);
}
`;

export const TILE_GLSL_BODY = /* glsl */ `
if (uTileColsA + uTileColsB > 0.5) {
  vec3 tg = normalize(vGlobePos);
  vec2 nw = vec2(degrees(atan(-tg.z, tg.x)) + 180.0, 90.0 - degrees(asin(clamp(tg.y, -1.0, 1.0))));
  float rpp = max(length(dFdx(tg)), length(dFdy(tg)));
  vec4 ta = tarkTile(uTileA, uTileTabA, uTileColsA, nw, rpp);
  vec4 tb = tarkTile(uTileB, uTileTabB, uTileColsB, nw, rpp);
  vec4 under = uTileColsA < uTileColsB ? ta : tb;
  vec4 over = uTileColsA < uTileColsB ? tb : ta;
  if (under.a > 0.0 && over.a < 1.0) diffuseColor.rgb = mix(diffuseColor.rgb, tarkTone(under.rgb), under.a);
  if (over.a > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, tarkTone(over.rgb), over.a);
}
`;

const SAMPLES_X = 13;
const SAMPLES_Y = 9;
const MAX_LOADING = 8;
const RETRY_MS = 20000;

interface Wanted {
  layer: number;
  z: number;
  x: number;
  y: number;
  slot: number;
  rank: number;
}

export function SatelliteTiles({
  pickRef,
  enabled,
}: {
  pickRef: MutableRefObject<((ndcX: number, ndcY: number) => [number, number] | null) | null>;
  /** Off while the political colours hide the ground. */
  enabled: boolean;
}) {
  const { gl, camera, size } = useThree();
  const layers = useRef<Layer[] | null>(null);
  const loading = useRef(new Map<string, AbortController>());
  const ready = useRef<{ want: Wanted; bitmap: ImageBitmap }[]>([]);
  const wanted = useRef(new Map<string, Wanted>());
  const have = useRef<Set<string> | null>(null);
  const askedIndex = useRef(false);
  const failedAt = useRef(new Map<string, number>());
  const plan = useRef({ next: 0, pos: new THREE.Vector3(Infinity, 0, 0), settled: false });
  const at = useMemo(() => new THREE.Vector2(), []);
  // Phones get a smaller grid: a quarter of the memory, still finer than their old picture
  const slots = size.width < 768 ? 5 : 8;

  useEffect(() => {
    const inFlight = loading.current;
    return () => {
      inFlight.forEach((c) => c.abort());
      inFlight.clear();
      ready.current.forEach((r) => r.bitmap.close());
      ready.current = [];
      wanted.current.clear();
      layers.current?.forEach((l) => {
        l.tex.dispose();
        l.table.dispose();
      });
      layers.current = null;
      tileUniforms.uTileColsA.value = 0;
      tileUniforms.uTileColsB.value = 0;
      tileUniforms.uTileA.value = tileUniforms.uTileB.value = null;
      tileUniforms.uTileTabA.value = tileUniforms.uTileTabB.value = null;
    };
  }, [slots]);

  const makeLayers = () => {
    const make = (): Layer => {
      const tex = new THREE.DataTexture(null, TILE_PX * slots, TILE_PX * slots, THREE.RGBAFormat, THREE.UnsignedByteType);
      tex.minFilter = tex.magFilter = THREE.LinearFilter;
      // Reserve the memory only; tiles are written into it one by one
      tex.source.dataReady = false;
      tex.needsUpdate = true;
      gl.initTexture(tex);
      const table = new THREE.DataTexture(new Uint8Array(slots * slots * 4).fill(255), slots, slots, THREE.RGBAFormat, THREE.UnsignedByteType);
      table.minFilter = table.magFilter = THREE.NearestFilter;
      table.needsUpdate = true;
      return { z: 0, tex, table, held: new Array(slots * slots).fill(''), alpha: new Float32Array(slots * slots) };
    };
    const [a, b] = [make(), make()];
    tileUniforms.uTileN.value = slots;
    tileUniforms.uTileA.value = a.tex;
    tileUniforms.uTileTabA.value = a.table;
    tileUniforms.uTileB.value = b.tex;
    tileUniforms.uTileTabB.value = b.table;
    layers.current = [a, b];
    return layers.current;
  };

  const setLevel = (l: Layer, i: number, z: number) => {
    if (l.z === z) return;
    l.z = z;
    l.held.fill('');
    l.alpha.fill(0);
    (l.table.image.data as Uint8Array).fill(255);
    l.table.needsUpdate = true;
    (i === 0 ? tileUniforms.uTileColsA : tileUniforms.uTileColsB).value = z ? tileCols(z) : 0;
  };

  /** Work out which tiles the screen needs now. */
  const replan = () => {
    const height = gl.getDrawingBufferSize(at).y;
    const width = at.x;
    const halfTan = Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov) / 2);
    const degPerPx = ((2 * (flatState.viewDist - 1) * halfTan) / height) * (180 / Math.PI);
    const z = enabled ? pickLevel(degPerPx, Math.max(width, height), slots) : 0;
    const next = new Map<string, Wanted>();
    if (z && !askedIndex.current) {
      askedIndex.current = true;
      fetch(`${GROUND}/index.json`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((d) => {
          have.current = readTileIndex(d);
          plan.current.settled = false;
        })
        .catch(() => {
          tileStatus.failed = true;
        });
    }
    if (z && have.current) {
      const [a, b] = layers.current ?? makeLayers();
      const pair = [z, z - 1].filter((v) => v >= Z_MIN);
      for (const lv of pair) setLevel(lv % 2 ? b : a, lv % 2, lv);
      const taken = new Set<string>();
      const spots: { lat: number; lon: number; d: number }[] = [];
      for (let j = 0; j < SAMPLES_Y; j++)
        for (let i = 0; i < SAMPLES_X; i++) {
          const nx = (i / (SAMPLES_X - 1)) * 2 - 1;
          const ny = (j / (SAMPLES_Y - 1)) * 2 - 1;
          const p = pickRef.current?.(nx * 0.995, ny * 0.995);
          if (p) spots.push({ lat: p[0], lon: p[1], d: Math.hypot(nx, ny) });
        }
      spots.sort((p, q) => p.d - q.d);
      for (const lv of pair) {
        const cols = tileCols(lv);
        for (const s of spots) {
          const x = Math.min(cols - 1, Math.floor(((s.lon + 180) / 360) * cols));
          const y = Math.min(cols / 2 - 1, Math.floor(((90 - s.lat) / 360) * cols));
          const key = `${lv}/${x}/${y}`;
          const slot = (y % slots) * slots + (x % slots);
          const claim = `${lv}:${slot}`;
          if (next.has(key) || taken.has(claim) || !have.current.has(key)) continue;
          taken.add(claim);
          // The coarser level first: a handful of tiles that make everything better at once
          next.set(key, { layer: lv % 2, z: lv, x, y, slot, rank: s.d + (lv === z ? 1 : 0) });
        }
      }
    }
    wanted.current = next;
    loading.current.forEach((c, key) => {
      if (next.has(key)) return;
      c.abort();
      loading.current.delete(key);
    });
  };

  const fetchMore = () => {
    if (loading.current.size >= MAX_LOADING) return;
    const held = layers.current;
    if (!held) return;
    const now = performance.now();
    const waiting = new Set(ready.current.map((r) => `${r.want.z}/${r.want.x}/${r.want.y}`));
    const todo = [...wanted.current.entries()]
      .filter(([key, w]) => held[w.layer].held[w.slot] !== key && !loading.current.has(key) && !waiting.has(key) && now - (failedAt.current.get(key) ?? -Infinity) > RETRY_MS)
      .sort((p, q) => p[1].rank - q[1].rank)
      .slice(0, MAX_LOADING - loading.current.size);
    for (const [key, want] of todo) {
      const stop = new AbortController();
      loading.current.set(key, stop);
      fetch(tileUrl(want.z, want.x, want.y), { signal: stop.signal })
        .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
        .then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))
        .then((bitmap) => {
          if (stop.signal.aborted) bitmap.close();
          else ready.current.push({ want, bitmap });
        })
        .catch(() => {
          if (stop.signal.aborted) return;
          failedAt.current.set(key, performance.now());
          tileStatus.failed = true;
        })
        .finally(() => {
          if (loading.current.get(key) === stop) loading.current.delete(key);
        });
    }
  };

  useFrame((_, dt) => {
    const now = performance.now();
    const p = plan.current;
    if (now > p.next) {
      p.next = now + 140;
      const still = p.pos.distanceToSquared(camera.position) < 1e-8;
      // One more look after the camera stops, then rest
      if (!still || !p.settled) replan();
      p.settled = still;
      p.pos.copy(camera.position);
      fetchMore();
    }
    const held = layers.current;
    if (!held) return;

    // One upload a frame keeps the picture smooth while tiles arrive
    const r = ready.current.shift();
    if (r) {
      const key = `${r.want.z}/${r.want.x}/${r.want.y}`;
      const l = held[r.want.layer];
      if (l.z === r.want.z && wanted.current.has(key)) {
        const src = new THREE.Texture(r.bitmap);
        at.set((r.want.x % slots) * TILE_PX, (r.want.y % slots) * TILE_PX);
        gl.copyTextureToTexture(src, l.tex, null, at);
        l.held[r.want.slot] = key;
        l.alpha[r.want.slot] = 0.01;
        (l.table.image.data as Uint8Array).set([r.want.x, r.want.y, 2, 255], r.want.slot * 4);
        l.table.needsUpdate = true;
      }
      r.bitmap.close();
    }
    for (const l of held) {
      const data = l.table.image.data as Uint8Array;
      for (let s = 0; s < l.alpha.length; s++) {
        if (!l.held[s] || l.alpha[s] >= 1) continue;
        l.alpha[s] = Math.min(1, l.alpha[s] + dt * 4);
        data[s * 4 + 2] = Math.round(l.alpha[s] * 255);
        l.table.needsUpdate = true;
      }
    }
  });

  // A change of map style or size asks for a fresh look
  useEffect(() => {
    plan.current.settled = false;
  }, [enabled, size.width, size.height]);

  return null;
}
