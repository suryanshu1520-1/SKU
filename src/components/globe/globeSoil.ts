import * as THREE from 'three';
import { loadRaster, rasterTexture, type RasterSampler } from './globeRaster';

/**
 * Soils from ISRIC SoilGrids 2.0 (CC BY 4.0), baked by scripts/globe/build_soil.py into
 * public/assets/globe/soil/ at 0.25 degrees:
 *   classes.png  R = USDA texture class of the top 30 cm (1-12), G = WRB soil group (code + 1)
 *   chem.png     R = organic carbon 0-5 cm (g/kg), G/B = pH x 10 at 0-5 and 30-60 cm
 *   texture_dN   RGB = clay, sand, silt (g/kg / 4) at six depths
 * Every value is a model estimate for its cell, not a field measurement.
 */

const BASE = '/assets/globe/soil/';

export interface SoilLegendEntry {
  id: number;
  name: string;
  color: string;
}

export interface SoilLegend {
  source: { title: string; citation: string; url: string; service: string; licence: string; resolution: string; note: string };
  depths: string[];
  usda: SoilLegendEntry[];
  wrb: SoilLegendEntry[];
}

export interface SoilData {
  width: number;
  height: number;
  texture: THREE.Texture;
  legend: SoilLegend;
  /** One-pixel lookups into classes.png, so a tap never decodes the whole map. */
  raster: RasterSampler;
}

let soilPromise: Promise<SoilData> | null = null;

export function loadSoil(): Promise<SoilData> {
  if (!soilPromise) {
    const legend = fetch(`${BASE}soil.json`).then((r) => {
      if (!r.ok) throw new Error(`soil.json ${r.status}`);
      return r.json() as Promise<SoilLegend>;
    });
    soilPromise = Promise.all([loadRaster(`${BASE}classes.png`), legend]).then(([raster, legend]) => ({
      width: raster.width,
      height: raster.height,
      texture: rasterTexture(raster),
      legend,
      raster,
    }));
    soilPromise.catch(() => {
      soilPromise = null;
    });
  }
  return soilPromise;
}

export interface SoilClassAt {
  usda: SoilLegendEntry | null;
  wrb: SoilLegendEntry | null;
}

/** The topsoil texture class and WRB group under a point, or null where SoilGrids has no data. */
export function soilClassAt(data: SoilData | null, lat: number, lon: number): SoilClassAt | null {
  if (!data) return null;
  const [u, w] = data.raster.at(lat, lon);
  if (!u && !w) return null;
  return { usda: data.legend.usda[u - 1] ?? null, wrb: data.legend.wrb[w - 1] ?? null };
}

export interface SoilLayerReading {
  depth: string;
  /** Percentages of the fine earth, summing to 100 */
  clay: number;
  sand: number;
  silt: number;
  usda: SoilLegendEntry | null;
}

export interface SoilProfile {
  layers: SoilLayerReading[];
  /** g/kg in the top 5 cm */
  organicCarbon: number | null;
  phTop: number | null;
  phSub: number | null;
}

let profileRasters: Promise<RasterSampler[]> | null = null;

/** The modelled profile under a point: six texture layers to 2 m, organic carbon and pH. */
export async function loadSoilProfile(lat: number, lon: number): Promise<SoilProfile | null> {
  const soil = await loadSoil();
  if (!profileRasters) {
    profileRasters = Promise.all([...soil.legend.depths.map((_, k) => loadRaster(`${BASE}texture_d${k}.png`)), loadRaster(`${BASE}chem.png`)]);
    profileRasters.catch(() => {
      profileRasters = null;
    });
  }
  const rasters = await profileRasters;
  const layers: SoilLayerReading[] = [];
  soil.legend.depths.forEach((depth, k) => {
    const [clay, sand, silt] = rasters[k].at(lat, lon);
    const sum = clay + sand + silt;
    if (!sum) return;
    const pc = { clay: (clay / sum) * 100, sand: (sand / sum) * 100, silt: (silt / sum) * 100 };
    layers.push({ depth, ...pc, usda: soil.legend.usda[usdaClass(pc.clay, pc.sand, pc.silt) - 1] ?? null });
  });
  if (layers.length === 0) return null;
  const [soc, ph0, ph3] = rasters[rasters.length - 1].at(lat, lon);
  return {
    layers,
    organicCarbon: soc || null,
    phTop: ph0 ? ph0 / 10 : null,
    phSub: ph3 ? ph3 / 10 : null,
  };
}

/**
 * USDA texture class (1-12, the order of soil.json) from percentages, following the
 * Soil Survey Manual's triangle; the same rules as build_soil.py.
 */
export function usdaClass(c: number, s: number, si: number): number {
  if (si + 1.5 * c < 15) return 12; // sand
  if (si + 2 * c < 30) return 11; // loamy sand
  if ((c >= 7 && c < 20 && s > 52) || (c < 7 && si < 50)) return 9; // sandy loam
  if (c >= 7 && c < 27 && si >= 28 && si < 50 && s <= 52) return 7; // loam
  if ((si >= 50 && c >= 12 && c < 27) || (si >= 50 && si < 80 && c < 12)) return 8; // silt loam
  if (si >= 80 && c < 12) return 10; // silt
  if (c >= 20 && c < 35 && si < 28 && s > 45) return 6; // sandy clay loam
  if (c >= 27 && c < 40 && s > 20 && s <= 45) return 4; // clay loam
  if (c >= 27 && c < 40 && s <= 20) return 5; // silty clay loam
  if (c >= 35 && s > 45) return 3; // sandy clay
  if (c >= 40 && si >= 40) return 2; // silty clay
  return 1; // clay
}

/** What a pH value means for a student, in the bands soil surveys use. */
export function phWord(ph: number): string {
  if (ph < 5.5) return 'strongly acid';
  if (ph < 6.5) return 'acid';
  if (ph <= 7.3) return 'neutral';
  if (ph <= 8.4) return 'alkaline';
  return 'strongly alkaline';
}

/** 16 x 1 colour table: USDA class n at texel n, raw values like the biome table. */
export function makeSoilLut(legend: SoilLegend): THREE.DataTexture {
  const data = new Uint8Array(16 * 4);
  for (const e of legend.usda) {
    const c = new THREE.Color(e.color);
    // Built the same way as the biome table, which the planet mixes with its raw imagery
    data[e.id * 4] = Math.round(c.r * 255);
    data[e.id * 4 + 1] = Math.round(c.g * 255);
    data[e.id * 4 + 2] = Math.round(c.b * 255);
    data[e.id * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, 16, 1, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export const SOIL_GLSL_HEAD = /* glsl */ `
uniform sampler2D uSoilTex;
uniform sampler2D uSoilLut;
uniform vec2 uSoilSize;
uniform float uSoilMix;
`;

/**
 * Paints the land by topsoil texture class. Ids blend over the four nearest cells so edges are
 * soft, and a fine grain (coarser for sandier classes) gives the colour a tactile, earthy feel.
 */
export const SOIL_GLSL_BODY = /* glsl */ `
if (uSoilMix > 0.001) {
  vec3 sg = normalize(vGlobePos);
  vec2 suv = vec2(atan(-sg.z, sg.x) / (2.0 * PI) + 0.5, 0.5 + asin(clamp(sg.y, -1.0, 1.0)) / PI);
  vec2 ssz = uSoilSize;
  vec2 sst = suv * ssz - 0.5;
  vec2 sf = smoothstep(0.0, 1.0, fract(sst));
  vec2 s0 = (floor(sst) + 0.5) / ssz;
  vec3 sacc = vec3(0.0);
  float sw = 0.0;
  float sandy = 0.0;
  for (int k = 0; k < 4; k++) {
    vec2 o = vec2(float(k - (k / 2) * 2), float(k / 2));
    float wk = mix(1.0 - sf.x, sf.x, o.x) * mix(1.0 - sf.y, sf.y, o.y);
    float id = floor(texture2D(uSoilTex, s0 + o / ssz).r * 255.0 + 0.5);
    if (id > 0.5) {
      sacc += texture2D(uSoilLut, vec2((id + 0.5) / 16.0, 0.5)).rgb * wk;
      sw += wk;
      // Classes 9, 11, 12 are the sandy ones
      sandy += (id > 10.5 || abs(id - 9.0) < 0.5) ? wk : 0.0;
    }
  }
  if (sw > 0.001) {
    vec3 sc = sacc / sw;
    float scov = smoothstep(0.0, 0.6, sw);
    float slum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    vec2 gp = suv * vec2(8192.0, 4096.0) * mix(1.0, 0.55, sandy / sw);
    float grain = fract(sin(dot(floor(gp), vec2(12.9898, 78.233))) * 43758.5453);
    vec3 earth = sc * mix(0.86, 1.08, smoothstep(0.04, 0.45, slum)) * (0.95 + 0.1 * grain);
    diffuseColor.rgb = mix(diffuseColor.rgb, earth, uSoilMix * 0.9 * scov);
  }
}
`;
