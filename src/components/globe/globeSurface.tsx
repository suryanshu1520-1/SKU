import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Atlas, MapLayerKey } from './globeAtlas';
import { GRATICULE_LINES } from './globeAtlas';
import { getTerrainDelta, latLonToVector3, type ElevGrid } from './geoMath';
import {
  FLAT_GLSL_FUNCS,
  FLAT_GLSL_UNIFORMS,
  FLAT_SEAM_DISCARD,
  flatState,
  flatUniforms,
  getFlat,
  injectFlatBuiltin,
  morphLatLon,
} from './globeFlat';
import { POLITICAL_GLSL_BODY, POLITICAL_GLSL_HEAD } from './globePolitical';
import { BIOME_GLSL_BODY, BIOME_GLSL_HEAD } from './globeBiomes';
import { TILE_GLSL_BODY, TILE_GLSL_HEAD, tileStatus, tileUniforms } from './globeTiles';
import { SOIL_GLSL_BODY, SOIL_GLSL_HEAD } from './globeSoil';

/* ------------------------------------------------------------------ */
/* Shared lighting state                                               */
/* ------------------------------------------------------------------ */

/**
 * One set of uniforms drives every lit surface (planet, clouds, atmosphere), so the sun,
 * the twilight line and the focus lantern always agree with each other.
 */
export const planetUniforms = {
  uSunDir: { value: new THREE.Vector3(1, 0.3, 0.5).normalize() },
  uFocusDir: { value: new THREE.Vector3(1, 0, 0) },
  uFocus: { value: 0 },
  uFocusRadius: { value: 0.3 },
  uSurfaceMask: { value: null as THREE.Texture | null },
  uHasMask: { value: 0 },
  uNightLights: { value: 1 },
  uDim: { value: 0 },
  // Regional high-resolution colour patch (NASA Blue Marble, ~1 km/px), blended over the base map
  uDetail: { value: null as THREE.Texture | null },
  uHasDetail: { value: 0 },
  uDetailBox: { value: new THREE.Vector4(0, 40, 60, 100) }, // lat0, lat1, lon0, lon1 (degrees)
  // Political map: per-pixel country IDs + a small colour table (see globePolitical.ts)
  uCountryIds: { value: null as THREE.Texture | null },
  uPolLut: { value: null as THREE.Texture | null },
  uHasIds: { value: 0 },
  uPolMix: { value: 0 },
  uHiOn: { value: 0 },
  // Biomes: per-pixel biome numbers + a 16-texel colour table (see globeBiomes.ts)
  uBiomeTex: { value: null as THREE.Texture | null },
  uBiomeLut: { value: null as THREE.Texture | null },
  uBiomeSize: { value: new THREE.Vector2(4096, 2048) },
  uBiomeMix: { value: 0 },
  uBiomeHover: { value: 0 },
  uBiomeFocusOn: { value: 0 },
  uBiomeTime: { value: 0 },
  // Soils: per-pixel USDA texture class + a 16-texel colour table (see globeSoil.ts)
  uSoilTex: { value: null as THREE.Texture | null },
  uSoilLut: { value: null as THREE.Texture | null },
  uSoilSize: { value: new THREE.Vector2(1440, 720) },
  uSoilMix: { value: 0 },
};

const DETAIL_PATCH_URL = '/assets/globe/detail_south_asia.webp';

/**
 * The single South Asia picture is the understudy for the ground tiles (globeTiles.tsx): it is
 * loaded only when they cannot be, and the camera is close. Renders nothing.
 */
export function DetailPatchLoader() {
  const { gl } = useThree();
  const started = useRef(false);
  useFrame(() => {
    if (started.current || !tileStatus.failed || flatState.viewDist > 2.4) return;
    started.current = true;
    new THREE.TextureLoader().load(DETAIL_PATCH_URL, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = gl.capabilities.getMaxAnisotropy();
      planetUniforms.uDetail.value = tex;
      planetUniforms.uHasDetail.value = 1;
    });
  });
  useEffect(
    () => () => {
      planetUniforms.uDetail.value?.dispose();
      planetUniforms.uDetail.value = null;
      planetUniforms.uHasDetail.value = 0;
    },
    []
  );
  return null;
}

/* ------------------------------------------------------------------ */
/* Surface mask: R = city lights, G = land                            */
/* ------------------------------------------------------------------ */

const MASK_W = 2048;
const MASK_H = 1024;

function buildSurfaceMask(atlas: Atlas): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = MASK_W;
  canvas.height = MASK_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const px = (lon: number) => ((lon + 180) / 360) * MASK_W;
  const py = (lat: number) => ((90 - lat) / 180) * MASK_H;

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, MASK_W, MASK_H);

  // Land in green
  ctx.fillStyle = 'rgb(0,255,0)';
  for (const c of atlas.countries) {
    for (const ring of c.rings) {
      ctx.beginPath();
      for (let i = 0; i < ring.length; i += 2) {
        const x = px(ring[i]);
        const y = py(ring[i + 1]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  // Big lakes are water
  ctx.fillStyle = '#000';
  for (const l of atlas.lakes) {
    if (l.rank > 3) continue;
    for (const ring of l.rings) {
      ctx.beginPath();
      for (let i = 0; i < ring.length; i += 2) {
        const x = px(ring[i]);
        const y = py(ring[i + 1]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  // City lights in red, added on top. Glow size and strength follow population.
  ctx.globalCompositeOperation = 'lighter';
  const L = atlas.lights;
  for (let i = 0; i < L.length; i += 3) {
    const lat = L[i];
    const lon = L[i + 1];
    const popK = L[i + 2];
    const x = px(lon);
    const y = py(lat);
    // Tight glows: a bright core with a short halo, so a city is a point of light up close too
    const r = Math.min(5, 0.7 + Math.sqrt(popK) * 0.06) / Math.max(0.35, Math.cos((lat * Math.PI) / 180)) ** 0.5;
    const a = Math.min(0.9, 0.16 + Math.log10(popK + 1) * 0.16);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,0,0,${a})`);
    g.addColorStop(0.35, `rgba(255,0,0,${a * 0.45})`);
    g.addColorStop(1, 'rgba(255,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function useSurfaceMask(atlas: Atlas | null) {
  useEffect(() => {
    if (!atlas) return;
    const tex = buildSurfaceMask(atlas);
    if (!tex) return;
    planetUniforms.uSurfaceMask.value = tex;
    planetUniforms.uHasMask.value = 1;
    return () => {
      planetUniforms.uSurfaceMask.value = null;
      planetUniforms.uHasMask.value = 0;
      tex.dispose();
    };
  }, [atlas]);
}

/* ------------------------------------------------------------------ */
/* Planet shader patch                                                 */
/* ------------------------------------------------------------------ */

const PLANET_VERTEX_HEAD = /* glsl */ `
varying vec3 vGlobePos;
`;
const PLANET_VERTEX_BODY = /* glsl */ `
#include <project_vertex>
vGlobePos = (modelMatrix * vec4(transformed, 1.0)).xyz;
`;

const PLANET_FRAGMENT_HEAD = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uFocusDir;
uniform float uFocus;
uniform float uFocusRadius;
uniform sampler2D uSurfaceMask;
uniform float uHasMask;
uniform float uNightLights;
uniform float uDim;
uniform sampler2D uDetail;
uniform float uHasDetail;
uniform vec4 uDetailBox;
varying vec3 vGlobePos;
${POLITICAL_GLSL_HEAD}
${BIOME_GLSL_HEAD}
${SOIL_GLSL_HEAD}
${TILE_GLSL_HEAD}
`;

const PLANET_DETAIL_BODY = /* glsl */ `
#include <map_fragment>
if (uHasDetail > 0.5) {
  vec3 dg = normalize(vGlobePos);
  float dLat = degrees(asin(clamp(dg.y, -1.0, 1.0)));
  float dLon = degrees(atan(-dg.z, dg.x));
  vec2 duv = vec2((dLon - uDetailBox.z) / (uDetailBox.w - uDetailBox.z), (dLat - uDetailBox.x) / (uDetailBox.y - uDetailBox.x));
  if (all(greaterThanEqual(duv, vec2(0.0))) && all(lessThanEqual(duv, vec2(1.0)))) {
    vec4 det = texture2D(uDetail, duv);
    diffuseColor.rgb = mix(diffuseColor.rgb, det.rgb, det.a);
  }
}
${TILE_GLSL_BODY}
${BIOME_GLSL_BODY}
${SOIL_GLSL_BODY}
${POLITICAL_GLSL_BODY}
`;

const PLANET_FRAGMENT_BODY = /* glsl */ `
{
  vec3 gd = normalize(vGlobePos);
  float sunDot = dot(gd, uSunDir);
  // Globe: the artistic sun. Map: no night, or the real night shadow when that tool is on.
  float night = tarkNight(gd, uSunDir);

  float lat = asin(clamp(gd.y, -1.0, 1.0));
  float lon = atan(-gd.z, gd.x);
  // CanvasTexture uploads with flipY, so north sits at v = 1
  vec2 suv = vec2(lon / (2.0 * PI) + 0.5, 0.5 + lat / PI);
  vec4 mask = uHasMask > 0.5 ? texture2D(uSurfaceMask, suv) : vec4(0.0);
  float land = uHasMask > 0.5 ? mask.g : 0.5;


  // The map is lit evenly from the front, so its night shadow is painted here
  outgoingLight *= 1.0 - 0.8 * night * uFlat;

  // Twilight: a warm band where day turns to night
  float dusk = mix(exp(-pow(sunDot / 0.11, 2.0)), uMapNight * exp(-pow(dot(gd, uRealSunDir) / 0.11, 2.0)), uFlat);
  outgoingLight += diffuseColor.rgb * vec3(0.62, 0.26, 0.09) * dusk * 0.55;

  // City lights on the night side
  float lights = mask.r * (0.55 + 0.45 * mask.r) * night * uNightLights * (1.0 - uDim * 0.6) * (1.0 - 0.45 * uFlat);
  outgoingLight += vec3(1.0, 0.74, 0.42) * lights * 1.35;

  // Focus lantern: wherever the student is looking or pointing is fully lit, day or night
  float fd = dot(gd, uFocusDir);
  float pool = smoothstep(cos(uFocusRadius), cos(uFocusRadius * 0.3), fd) * uFocus;
  vec3 lit = diffuseColor.rgb * (0.95 + 0.1 * (1.0 - night));
  outgoingLight = mix(outgoingLight, max(outgoingLight, lit), pool * (0.25 + 0.75 * night));
}
#include <opaque_fragment>
`;

/** Patch the Blender relief material once so it shares the planet lighting model. */
export function applyPlanetShading(mat: THREE.MeshStandardMaterial) {
  if (mat.userData._tarkPlanet) return;
  mat.userData._tarkPlanet = true;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, planetUniforms, tileUniforms);
    shader.vertexShader = PLANET_VERTEX_HEAD + shader.vertexShader.replace('#include <project_vertex>', PLANET_VERTEX_BODY);
    shader.fragmentShader =
      PLANET_FRAGMENT_HEAD +
      shader.fragmentShader
        .replace('#include <map_fragment>', PLANET_DETAIL_BODY)
        .replace('#include <opaque_fragment>', PLANET_FRAGMENT_BODY);
    // Globe ⇄ map morph (the planet body above keeps vGlobePos on the sphere for lat/lon lookups)
    injectFlatBuiltin(shader);
  };
  mat.userData._tarkFlat = true;
  mat.customProgramCacheKey = () => 'tark-planet-v13';
  mat.needsUpdate = true;
}

/* ------------------------------------------------------------------ */
/* Clouds                                                              */
/* ------------------------------------------------------------------ */

export function CloudLayer({ visible, dimmed }: { visible: boolean; dimmed: boolean }) {
  const tex = useLoader(THREE.TextureLoader, '/assets/globe/clouds_2k.jpg');
  const meshRef = useRef<THREE.Mesh | null>(null);
  const reduced = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    []
  );

  const material = useMemo(() => {
    tex.colorSpace = THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    return new THREE.ShaderMaterial({
      uniforms: {
        uClouds: { value: tex },
        uOpacity: { value: 0.55 },
        uMapFade: { value: 1 },
        uSunDir: planetUniforms.uSunDir,
        uFocusDir: planetUniforms.uFocusDir,
        uFocus: planetUniforms.uFocus,
        uFocusRadius: planetUniforms.uFocusRadius,
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vN;
        void main() {
          vUv = uv;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uClouds;
        uniform float uOpacity;
        uniform float uMapFade;
        uniform vec3 uSunDir;
        uniform vec3 uFocusDir;
        uniform float uFocus;
        uniform float uFocusRadius;
        varying vec2 vUv;
        varying vec3 vN;
        void main() {
          float d = texture2D(uClouds, vUv).r;
          float sun = dot(normalize(vN), uSunDir);
          float day = smoothstep(-0.18, 0.35, sun);
          vec3 col = mix(vec3(0.05, 0.07, 0.12), vec3(1.0, 0.99, 0.96), day);
          col += vec3(0.5, 0.22, 0.08) * exp(-pow(sun / 0.12, 2.0)) * 0.6;
          // Thin the clouds inside the focus pool so the ground there stays readable
          // Clear the clouds only over a pinned place (focus at full strength), never under a passing pointer
          float pinned = smoothstep(0.93, 0.99, uFocus);
          float pool = smoothstep(cos(uFocusRadius), cos(uFocusRadius * 0.3), dot(normalize(vN), uFocusDir)) * pinned;
          float a = d * uOpacity * uMapFade * (0.35 + 0.65 * day) * (1.0 - pool * 0.6);
          gl_FragColor = vec4(col, a);
        }
      `,
      transparent: true,
      depthWrite: false,
    });
  }, [tex]);

  useEffect(() => () => material.dispose(), [material]);

  useFrame((_, delta) => {
    const m = meshRef.current;
    if (!m) return;
    if (!reduced) m.rotation.y += Math.min(delta, 0.05) * 0.006;
    const dist = flatState.viewDist;
    // Fade the clouds away as the student zooms in, and when a chain is being read
    const zoomFade = THREE.MathUtils.smoothstep(dist, 1.55, 2.35);
    const target = (dimmed ? 0.12 : 0.55) * zoomFade;
    const u = material.uniforms.uOpacity;
    u.value += (target - u.value) * Math.min(1, delta * 3);
    // Clouds belong to the globe: they lift away the moment the map starts to open
    const flat = getFlat();
    material.uniforms.uMapFade.value = 1 - THREE.MathUtils.smoothstep(flat, 0, 0.3);
    m.visible = visible && flat < 0.3;
  });

  return (
    <mesh ref={meshRef} visible={visible} renderOrder={-1} material={material} raycast={() => null}>
      <sphereGeometry args={[1.0035, 96, 64]} />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/* Atmosphere                                                          */
/* ------------------------------------------------------------------ */

export function Atmosphere() {
  const [inner, outer] = useMemo(() => {
    const innerMat = new THREE.ShaderMaterial({
      uniforms: { uSunDir: planetUniforms.uSunDir, uFlat: flatUniforms.uFlat },
      vertexShader: /* glsl */ `
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * normal);
          vV = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir;
        uniform float uFlat;
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          if (uFlat > 0.25) discard;
          float fres = pow(1.0 - max(0.0, dot(vN, vV)), 2.6);
          float sun = dot(vN, uSunDir);
          float day = smoothstep(-0.3, 0.5, sun);
          vec3 sky = mix(vec3(0.05, 0.12, 0.3), vec3(0.36, 0.66, 1.0), day);
          sky += vec3(0.9, 0.42, 0.15) * exp(-pow(sun / 0.16, 2.0)) * 0.7;
          gl_FragColor = vec4(sky, fres * (0.18 + 0.62 * day) * (1.0 - uFlat * 4.0));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const outerMat = new THREE.ShaderMaterial({
      uniforms: { uSunDir: planetUniforms.uSunDir, uFlat: flatUniforms.uFlat },
      vertexShader: /* glsl */ `
        varying vec3 vNView;
        varying vec3 vNWorld;
        void main() {
          vNView = normalize(normalMatrix * normal);
          vNWorld = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir;
        uniform float uFlat;
        varying vec3 vNView;
        varying vec3 vNWorld;
        void main() {
          if (uFlat > 0.25) discard;
          float i = pow(max(0.0, 0.62 + dot(vNView, vec3(0.0, 0.0, 1.0))), 3.2);
          float day = smoothstep(-0.4, 0.45, dot(vNWorld, uSunDir));
          vec3 col = mix(vec3(0.08, 0.16, 0.38), vec3(0.4, 0.7, 1.0), day);
          gl_FragColor = vec4(col, i * (0.25 + 0.75 * day) * 0.9 * (1.0 - uFlat * 4.0));
        }
      `,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return [innerMat, outerMat];
  }, []);

  useEffect(
    () => () => {
      inner.dispose();
      outer.dispose();
    },
    [inner, outer]
  );

  return (
    <>
      <mesh material={inner} raycast={() => null} renderOrder={2}>
        <sphereGeometry args={[1.012, 96, 64]} />
      </mesh>
      <mesh material={outer} raycast={() => null}>
        <sphereGeometry args={[1.1, 96, 64]} />
      </mesh>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Reference lines: borders, Indian states, lakes, graticule          */
/* ------------------------------------------------------------------ */

const DEG = Math.PI / 180;

function pushArc(
  out: number[],
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
  radiusAt: (lat: number, lon: number) => number
) {
  // Split long edges so lines hug the sphere instead of cutting through it
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(lat2 - lat1), Math.abs(lon2 - lon1)) / 1.5));
  let pLat = lat1;
  let pLon = lon1;
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const lat = lat1 + (lat2 - lat1) * t;
    const lon = lon1 + (lon2 - lon1) * t;
    const a = latLonToVector3(pLat, pLon, radiusAt(pLat, pLon));
    const b = latLonToVector3(lat, lon, radiusAt(lat, lon));
    out.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    pLat = lat;
    pLon = lon;
  }
}

function ringsToSegments(
  rings: number[][],
  closed: boolean,
  radiusAt: (lat: number, lon: number) => number
): Float32Array {
  const out: number[] = [];
  for (const r of rings) {
    const n = r.length / 2;
    for (let i = 0; i < n - 1; i++) {
      const lon1 = r[i * 2];
      const lat1 = r[i * 2 + 1];
      const lon2 = r[i * 2 + 2];
      const lat2 = r[i * 2 + 3];
      if (Math.abs(lon2 - lon1) > 180) continue; // never draw across the date line
      pushArc(out, lat1, lon1, lat2, lon2, radiusAt);
    }
    if (closed && n > 2) {
      const lon1 = r[(n - 1) * 2];
      const lat1 = r[(n - 1) * 2 + 1];
      if (Math.abs(r[0] - lon1) <= 180) pushArc(out, lat1, lon1, r[1], r[0], radiusAt);
    }
  }
  return new Float32Array(out);
}

function SegmentLines({
  positions,
  color,
  opacity,
  visible,
  nearOnly = false,
}: {
  positions: Float32Array | null;
  color: string;
  opacity: number;
  visible: boolean;
  /** Only draw once the camera is close (fine detail such as rivers). */
  nearOnly?: boolean;
}) {
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    if (positions) g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return g;
  }, [positions]);
  // Map ink follows the light: full strength in daylight, quiet on the night side so city
  // lights read, and lighter from far away so the whole-planet view is not a wireframe.
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(color) },
          uOpacity: { value: opacity },
          uSunDir: planetUniforms.uSunDir,
          ...flatUniforms,
        },
        vertexShader:
          FLAT_GLSL_UNIFORMS +
          FLAT_GLSL_FUNCS +
          /* glsl */ `
          varying vec3 vTarkDir;
          varying float vTarkX;
          void main() {
            vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
            vTarkDir = normalize(wp);
            vec3 n;
            float x;
            vec3 p = tarkFlat(wp, n, x);
            vTarkX = x;
            gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
          }
        `,
        fragmentShader:
          FLAT_GLSL_UNIFORMS +
          FLAT_GLSL_FUNCS +
          /* glsl */ `
          uniform vec3 uColor;
          uniform float uOpacity;
          uniform vec3 uSunDir;
          varying vec3 vTarkDir;
          varying float vTarkX;
          void main() {
            ${FLAT_SEAM_DISCARD}
            float day = 1.0 - tarkNight(normalize(vTarkDir), uSunDir);
            gl_FragColor = vec4(uColor, uOpacity * (0.3 + 0.7 * day));
          }
        `,
        transparent: true,
        depthWrite: false,
      }),
    // colour and opacity are updated below without rebuilding
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  useEffect(() => {
    mat.userData._tarkFlat = true;
  }, [mat]);
  useEffect(() => {
    (mat.uniforms.uColor.value as THREE.Color).set(color);
  }, [mat, color]);
  useFrame(() => {
    const dist = flatState.viewDist;
    const far = THREE.MathUtils.smoothstep(dist, 2.1, 4.2);
    const near = nearOnly ? 1 - THREE.MathUtils.smoothstep(dist, 1.9, 2.5) : 1;
    mat.uniforms.uOpacity.value = opacity * (1 - far * 0.6) * near;
  });
  useEffect(() => () => geom.dispose(), [geom]);
  useEffect(() => () => mat.dispose(), [mat]);
  if (!positions) return null;
  return <lineSegments geometry={geom} material={mat} visible={visible} raycast={() => null} renderOrder={1} />;
}

interface FineBorders {
  borders: number[][];
  coast: number[][];
  states: number[][];
}

/** Borders to about 0.8 km, fetched the first time the camera comes close (build_borders_fine.py). */
function useFineBorders(): FineBorders | null {
  const [fine, setFine] = useState<FineBorders | null>(null);
  const asked = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useFrame(() => {
    if (asked.current || flatState.viewDist > 1.9) return;
    asked.current = true;
    fetch('/assets/globe/borders_fine.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ({ q: number } & FineBorders) | null) => {
        if (!d || !alive.current) return;
        const unpack = (lines: number[][]) =>
          lines.map((l) => {
            const out = new Array<number>(l.length);
            let x = 0;
            let y = 0;
            for (let i = 0; i < l.length; i += 2) {
              out[i] = (x += l[i]) / d.q;
              out[i + 1] = (y += l[i + 1]) / d.q;
            }
            return out;
          });
        setFine({ borders: unpack(d.borders), coast: unpack(d.coast), states: unpack(d.states) });
      })
      .catch(() => {
        /* the coarse borders stay */
      });
  });
  return fine;
}

export function ReferenceLines({
  atlas,
  layers,
  morphInfluence,
  elevGrid,
  dimmed,
  rivers,
  riverNet,
}: {
  atlas: Atlas | null;
  layers: Record<MapLayerKey, boolean>;
  morphInfluence: number;
  elevGrid: ElevGrid | null;
  dimmed: boolean;
  /** River centrelines as [lat, lon] lists, drawn finer and fading in as the camera closes in. */
  rivers?: [number, number][][];
  /** Every river as flat [lon, lat] rings: big ones always drawn, the fine network up close. */
  riverNet?: { major: number[][]; minor: number[][] } | null;
}) {
  const radiusAt = useMemo(
    () => (lat: number, lon: number) => 1.0 + Math.max(0, getTerrainDelta(lat, lon, morphInfluence, elevGrid)) + 0.0022,
    [morphInfluence, elevGrid]
  );

  const fine = useFineBorders();
  const borders = useMemo(
    () => (fine ? ringsToSegments(fine.borders, false, radiusAt) : atlas ? ringsToSegments(atlas.countries.flatMap((c) => c.rings), true, radiusAt) : null),
    [atlas, fine, radiusAt]
  );
  const coast = useMemo(() => (fine ? ringsToSegments(fine.coast, false, radiusAt) : null), [fine, radiusAt]);
  const states = useMemo(
    () => (atlas ? ringsToSegments(fine?.states ?? atlas.stateLines, false, radiusAt) : null),
    [atlas, fine, radiusAt]
  );
  const lakes = useMemo(
    () => (atlas ? ringsToSegments(atlas.lakes.filter((l) => l.rank <= 5).flatMap((l) => l.rings), true, radiusAt) : null),
    [atlas, radiusAt]
  );
  const riverMajor = useMemo(() => (riverNet ? ringsToSegments(riverNet.major, false, radiusAt) : null), [riverNet, radiusAt]);
  const riverMinor = useMemo(() => (riverNet ? ringsToSegments(riverNet.minor, false, radiusAt) : null), [riverNet, radiusAt]);
  const riverLines = useMemo(() => {
    if (riverNet || !rivers?.length) return null;
    // Flatten to [lon, lat] rings for the shared segment builder
    const rings = rivers.map((r) => r.flatMap(([lat, lon]) => [lon, lat]));
    return ringsToSegments(rings, false, radiusAt);
  }, [rivers, radiusAt]);
  const graticule = useMemo(() => {
    const named: number[] = [];
    const faint: number[] = [];
    for (const g of GRATICULE_LINES) {
      for (let lon = -180; lon < 180; lon += 3) pushArc(named, g.lat, lon, g.lat, lon + 3, () => 1.0035);
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      if (lat === 0) continue;
      for (let lon = -180; lon < 180; lon += 3) pushArc(faint, lat, lon, lat, lon + 3, () => 1.0032);
    }
    for (let lon = -180; lon < 180; lon += 30) {
      for (let lat = -84; lat < 84; lat += 3) pushArc(faint, lat, lon, lat + 3, lon, () => 1.0032);
    }
    return { named: new Float32Array(named), faint: new Float32Array(faint) };
  }, []);

  const k = dimmed ? 0.35 : 1;
  return (
    <group>
      <SegmentLines positions={borders} color="#f1e6c8" opacity={0.42 * k} visible={layers.borders} />
      <SegmentLines positions={coast} color="#f1e6c8" opacity={0.3 * k} visible={layers.borders} />
      <SegmentLines positions={states} color="#e0d0ab" opacity={0.26 * k} visible={layers.states && layers.borders} />
      <SegmentLines positions={lakes} color="#8fc7e8" opacity={0.5 * k} visible={layers.water} />
      <SegmentLines positions={riverLines} color="#7fbfe6" opacity={0.55 * k} visible={layers.water} nearOnly />
      <SegmentLines positions={riverMajor} color="#7fbfe6" opacity={0.62 * k} visible={layers.rivers} />
      <SegmentLines positions={riverMinor} color="#7fbfe6" opacity={0.5 * k} visible={layers.rivers} nearOnly />
      <SegmentLines positions={graticule.named} color="#f0c987" opacity={0.5 * k} visible={layers.graticule} />
      <SegmentLines positions={graticule.faint} color="#9fb4cf" opacity={0.14 * k} visible={layers.graticule} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Place pin                                                           */
/* ------------------------------------------------------------------ */

/** Pixels per world unit at a given distance, for markers that keep one on-screen size. */
function worldPerPixel(camera: THREE.Camera, dist: number, viewportHeight: number): number {
  const fov = (camera as THREE.PerspectiveCamera).fov ?? 42;
  return (2 * dist * Math.tan(THREE.MathUtils.degToRad(fov) / 2)) / Math.max(1, viewportHeight);
}

/**
 * A surveyor's mark: a 7 px dot with a dark keyline, a hairline ring and four crosshair ticks,
 * all held at a fixed on-screen size so the pin stays exact at any zoom. It sits on the
 * (exaggerated) terrain, follows the globe ⇄ map morph, and hides when it turns to the far side.
 * The "measure" variant is a plain teal end-point for the distance tool.
 */
export function PlacePin({
  latLon,
  morphInfluence,
  elevGrid,
  variant = 'place',
}: {
  latLon: [number, number] | null;
  morphInfluence: number;
  elevGrid: ElevGrid | null;
  variant?: 'place' | 'measure';
}) {
  const groupRef = useRef<THREE.Group | null>(null);
  const pulseRef = useRef<THREE.Mesh | null>(null);
  const { camera, size } = useThree();
  const tmp = useMemo(
    () => ({
      v: new THREE.Vector3(),
      p: new THREE.Vector3(),
      n: new THREE.Vector3(),
      east: new THREE.Vector3(),
      north: new THREE.Vector3(),
      m: new THREE.Matrix4(),
      up: new THREE.Vector3(0, 1, 0),
    }),
    []
  );

  const base = useMemo(() => {
    if (!latLon) return null;
    const r = 1.0 + Math.max(0, getTerrainDelta(latLon[0], latLon[1], morphInfluence, elevGrid)) + 0.0012;
    return { latR: latLon[0] * DEG, lonR: latLon[1] * DEG, r };
  }, [latLon, morphInfluence, elevGrid]);

  // Geometry is authored in pixels; the group scale converts to world units each frame
  const ticks = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const v: number[] = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) v.push(dx * 9, dy * 9, 0, dx * 15, dy * 15, 0);
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    return g;
  }, []);
  useEffect(() => () => ticks.dispose(), [ticks]);

  useFrame((state) => {
    const g = groupRef.current;
    if (!g || !base) return;
    const { p, n, east, north } = tmp;
    morphLatLon(p, base.latR, base.lonR, base.r, n);
    n.normalize();
    // Orient the mark with north up so the crosshair reads like a map symbol
    east.crossVectors(tmp.up, n);
    if (east.lengthSq() < 1e-8) east.set(1, 0, 0);
    east.normalize();
    north.crossVectors(n, east);
    tmp.m.makeBasis(east, north, n);
    g.quaternion.setFromRotationMatrix(tmp.m);
    g.position.copy(p);
    const dist = camera.position.distanceTo(p);
    g.scale.setScalar(worldPerPixel(camera, dist, size.height));
    tmp.v.copy(camera.position).sub(p).normalize();
    g.visible = tmp.v.dot(n) > 0.05;
    const r = pulseRef.current;
    if (r) {
      const t = (state.clock.elapsedTime * 0.45) % 1;
      r.scale.setScalar(1 + t * 1.6);
      (r.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - t);
    }
  });

  if (!latLon) return null;
  const common = { depthTest: false, depthWrite: false, transparent: true, toneMapped: false } as const;
  if (variant === 'measure') {
    return (
      <group ref={groupRef} renderOrder={20} userData={{ tarkNoFlat: true }}>
        <mesh raycast={() => null} renderOrder={21}>
          <circleGeometry args={[6, 24]} />
          <meshBasicMaterial color="#050b1a" opacity={0.9} {...common} />
        </mesh>
        <mesh raycast={() => null} renderOrder={22}>
          <circleGeometry args={[4.2, 24]} />
          <meshBasicMaterial color="#5fc4d4" {...common} />
        </mesh>
      </group>
    );
  }
  return (
    <group ref={groupRef} renderOrder={20} userData={{ tarkNoFlat: true }}>
      <mesh raycast={() => null} renderOrder={21}>
        <circleGeometry args={[5, 24]} />
        <meshBasicMaterial color="#050b1a" opacity={0.9} {...common} />
      </mesh>
      <mesh raycast={() => null} renderOrder={22}>
        <circleGeometry args={[3.5, 24]} />
        <meshBasicMaterial color="#fff6df" {...common} />
      </mesh>
      <mesh raycast={() => null} renderOrder={21}>
        <ringGeometry args={[8, 9, 48]} />
        <meshBasicMaterial color="#e0d0ab" opacity={0.95} {...common} />
      </mesh>
      <lineSegments geometry={ticks} raycast={() => null} renderOrder={21}>
        <lineBasicMaterial color="#e0d0ab" {...common} />
      </lineSegments>
      <mesh ref={pulseRef} raycast={() => null} renderOrder={20}>
        <ringGeometry args={[8, 9.2, 48]} />
        <meshBasicMaterial color="#e0d0ab" opacity={0.5} {...common} />
      </mesh>
    </group>
  );
}

export const DEG_TO_RAD = DEG;
