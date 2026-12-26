import * as THREE from 'three';
import type { Atlas } from './globeAtlas';
import { BLOC_BY_KEY } from './globeBlocs';

/**
 * Political map data on the GPU:
 *  - an ID map: every pixel of an equirectangular world says which country (or Indian state) it is
 *  - a 512×2 colour table: row 0 = political fill per ID, row 1 = highlight per ID
 * Switching lens, bloc or highlighted countries rewrites only the tiny table.
 */

export type MapStyle = 'physical' | 'political';
export type PoliticalColourBy = 'countries' | 'groupings';

const ID_W = 4096;
const ID_H = 2048;
const LUT_W = 512;
const STATE_BASE = 300;

/** Muted fills that sit well on the dark navy interface. */
const PALETTE: [number, number, number][] = [
  [206, 189, 146], // sand
  [163, 191, 152], // sage
  [214, 168, 138], // clay
  [156, 181, 207], // slate blue
  [196, 166, 196], // mauve
  [216, 205, 146], // straw
];
/**
 * The planet shader mixes in the relief imagery's raw values, and the colour table is read
 * raw too. These colours were tuned by eye in that space as sRGB-decoded values, so decode
 * them once here (explicitly, rather than through a texture colour-space tag).
 */
const shown = (c: number) => {
  const v = c / 255;
  return Math.round(255 * (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
};
const NON_MEMBER: [number, number, number] = [106, 120, 140];
const MEMBER: [number, number, number] = [222, 196, 132];
const MEMBER_INDIA: [number, number, number] = [236, 160, 88];
const FOCUS: [number, number, number] = [240, 201, 106];
const SELLS_TO: [number, number, number] = [95, 196, 212];
const BUYS_FROM: [number, number, number] = [226, 125, 96];

export interface PoliticalData {
  ids: THREE.DataTexture;
  lut: THREE.DataTexture;
  /** ISO3 → ID (countries); India's states use IDs from 300. */
  idByIso: Map<string, number>;
  isoById: Map<number, string>;
  stateIds: number[];
  /** Graph colour index (0..5) per ID, so neighbours never share a fill. */
  colourOf: Map<number, number>;
}

const check = (id: number) => (id * 37 + 11) % 251;

function drawRings(ctx: CanvasRenderingContext2D, rings: number[][]) {
  ctx.beginPath();
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i += 2) {
      const x = ((ring[i] + 180) / 360) * ID_W;
      const y = ((90 - ring[i + 1]) / 180) * ID_H;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
  ctx.fill('evenodd');
}

export function buildPoliticalData(atlas: Atlas): PoliticalData | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = ID_W;
  canvas.height = ID_H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = 'rgb(0,0,0)';
  ctx.fillRect(0, 0, ID_W, ID_H);

  const idByIso = new Map<string, number>();
  const isoById = new Map<number, string>();
  const paint = (id: number, rings: number[][]) => {
    ctx.fillStyle = `rgb(${id & 255},${id >> 8},${check(id)})`;
    drawRings(ctx, rings);
  };
  atlas.countries.forEach((c, i) => {
    const id = i + 1;
    if (!idByIso.has(c.iso3)) idByIso.set(c.iso3, id);
    isoById.set(id, c.iso3);
    paint(id, c.rings);
  });
  const stateIds: number[] = [];
  atlas.states.forEach((s, i) => {
    const id = STATE_BASE + i + 1;
    stateIds.push(id);
    isoById.set(id, 'IND');
    paint(id, s.rings);
  });
  ctx.fillStyle = 'rgb(0,0,0)';
  for (const l of atlas.lakes) if (l.rank <= 3) drawRings(ctx, l.rings);

  // Decode; anti-aliased edge pixels fail the checksum and take the neighbour's ID
  const img = ctx.getImageData(0, 0, ID_W, ID_H).data;
  const id = new Uint16Array(ID_W * ID_H);
  for (let y = 0; y < ID_H; y++) {
    for (let x = 0; x < ID_W; x++) {
      const p = (y * ID_W + x) * 4;
      const v = img[p] | (img[p + 1] << 8);
      const ok = v === 0 ? img[p + 2] === 0 : img[p + 2] === check(v) && isoById.has(v);
      const o = y * ID_W + x;
      id[o] = ok ? v : x > 0 ? id[o - 1] : y > 0 ? id[o - ID_W] : 0;
    }
  }

  // Neighbours, then greedy colouring (largest neighbourhoods first)
  const adj = new Map<number, Set<number>>();
  const link = (a: number, b: number) => {
    if (!a || !b || a === b) return;
    if (!adj.has(a)) adj.set(a, new Set());
    if (!adj.has(b)) adj.set(b, new Set());
    adj.get(a)!.add(b);
    adj.get(b)!.add(a);
  };
  for (let y = 0; y < ID_H - 1; y += 1) {
    for (let x = 0; x < ID_W - 1; x += 1) {
      const o = y * ID_W + x;
      const a = id[o];
      if (!a) continue;
      if (id[o + 1] !== a) link(a, id[o + 1]);
      if (id[o + ID_W] !== a) link(a, id[o + ID_W]);
    }
  }
  const colourOf = new Map<number, number>();
  const all = [...isoById.keys()].sort((a, b) => (adj.get(b)?.size ?? 0) - (adj.get(a)?.size ?? 0));
  for (const n of all) {
    const used = new Set<number>();
    for (const m of adj.get(n) ?? []) if (colourOf.has(m)) used.add(colourOf.get(m)!);
    let c = 0;
    while (used.has(c) && c < PALETTE.length - 1) c++;
    colourOf.set(n, c);
  }

  // GPU: RG = ID, rows flipped so north sits at v = 1 (matches the other surface maps)
  const data = new Uint8Array(ID_W * ID_H * 4);
  for (let y = 0; y < ID_H; y++) {
    const src = (ID_H - 1 - y) * ID_W;
    const dst = y * ID_W * 4;
    for (let x = 0; x < ID_W; x++) {
      const v = id[src + x];
      data[dst + x * 4] = v & 255;
      data[dst + x * 4 + 1] = v >> 8;
    }
  }
  const ids = new THREE.DataTexture(data, ID_W, ID_H, THREE.RGBAFormat, THREE.UnsignedByteType);
  ids.colorSpace = THREE.NoColorSpace;
  ids.magFilter = THREE.NearestFilter;
  ids.minFilter = THREE.NearestFilter;
  ids.generateMipmaps = false;
  ids.wrapS = THREE.RepeatWrapping;
  ids.needsUpdate = true;

  const lut = new THREE.DataTexture(new Uint8Array(LUT_W * 2 * 4), LUT_W, 2, THREE.RGBAFormat, THREE.UnsignedByteType);
  // Raw: colours are decoded explicitly in paintPolitical (see shown())
  lut.colorSpace = THREE.NoColorSpace;
  lut.magFilter = THREE.NearestFilter;
  lut.minFilter = THREE.NearestFilter;
  lut.generateMipmaps = false;
  lut.needsUpdate = true;

  return { ids, lut, idByIso, isoById, stateIds, colourOf };
}

export interface PoliticalPaint {
  colourBy: PoliticalColourBy;
  bloc: string;
  focusIso: string | null;
  partners: string[];
  partnerKind: 'sells' | 'buys' | null;
}

/** Rewrite the colour table: fills (row 0) and highlights (row 1). */
export function paintPolitical(pd: PoliticalData, paint: PoliticalPaint): boolean {
  const d = pd.lut.image.data as Uint8Array;
  d.fill(0);
  const bloc = BLOC_BY_KEY[paint.bloc];
  const members = new Set(bloc?.members ?? []);
  const partners = new Set(paint.partners);
  let any = false;
  for (const [id, iso] of pd.isoById) {
    if (id >= LUT_W) continue;
    let rgb: [number, number, number];
    if (paint.colourBy === 'groupings') {
      rgb = members.has(iso) ? (iso === 'IND' ? MEMBER_INDIA : MEMBER) : NON_MEMBER;
    } else {
      rgb = PALETTE[pd.colourOf.get(id) ?? 0];
    }
    const o = id * 4;
    d[o] = shown(rgb[0]);
    d[o + 1] = shown(rgb[1]);
    d[o + 2] = shown(rgb[2]);
    d[o + 3] = 255;

    let hi: [number, number, number] | null = null;
    let a = 0;
    if (paint.focusIso && iso === paint.focusIso) {
      hi = FOCUS;
      a = 0.42;
    } else if (paint.partnerKind && partners.has(iso)) {
      hi = paint.partnerKind === 'sells' ? SELLS_TO : BUYS_FROM;
      a = 0.5;
    }
    if (hi) {
      any = true;
      const h = (LUT_W + id) * 4;
      d[h] = shown(hi[0]);
      d[h + 1] = shown(hi[1]);
      d[h + 2] = shown(hi[2]);
      d[h + 3] = Math.round(a * 255);
    }
  }
  pd.lut.needsUpdate = true;
  return any;
}

export const POLITICAL_GLSL_HEAD = /* glsl */ `
uniform sampler2D uCountryIds;
uniform sampler2D uPolLut;
uniform float uHasIds;
uniform float uPolMix;
uniform float uHiOn;
float tarkCountry(vec2 uv) {
  vec2 v = floor(texture2D(uCountryIds, uv).rg * 255.0 + 0.5);
  return v.r + 256.0 * v.g;
}
`;

/** Runs after the base colour (and the detail patch) is known; before lighting. */
export const POLITICAL_GLSL_BODY = /* glsl */ `
if (uHasIds > 0.5 && (uPolMix * uFlat > 0.001 || uHiOn > 0.5)) {
  vec3 pg = normalize(vGlobePos);
  vec2 puv = vec2(atan(-pg.z, pg.x) / (2.0 * PI) + 0.5, 0.5 + asin(clamp(pg.y, -1.0, 1.0)) / PI);
  // Of the four nearest cells, the country with the most weight here wins: edges run smoothly
  // between cells instead of showing them as steps
  const vec2 idSize = vec2(4096.0, 2048.0);
  vec2 pc = puv * idSize - 0.5;
  vec2 pb = floor(pc);
  vec2 pf = pc - pb;
  vec4 ids;
  ids.x = tarkCountry((pb + vec2(0.5, 0.5)) / idSize);
  ids.y = tarkCountry((pb + vec2(1.5, 0.5)) / idSize);
  ids.z = tarkCountry((pb + vec2(0.5, 1.5)) / idSize);
  ids.w = tarkCountry((pb + vec2(1.5, 1.5)) / idSize);
  vec4 iw = vec4((1.0 - pf.x) * (1.0 - pf.y), pf.x * (1.0 - pf.y), (1.0 - pf.x) * pf.y, pf.x * pf.y);
  vec4 votes = vec4(
    dot(iw, vec4(equal(ids, ids.xxxx))),
    dot(iw, vec4(equal(ids, ids.yyyy))),
    dot(iw, vec4(equal(ids, ids.zzzz))),
    dot(iw, vec4(equal(ids, ids.wwww)))
  );
  float best = max(max(votes.x, votes.y), max(votes.z, votes.w));
  float cid = votes.x == best ? ids.x : votes.y == best ? ids.y : votes.z == best ? ids.z : ids.w;
  float lx = (cid + 0.5) / 512.0;
  vec4 pol = texture2D(uPolLut, vec2(lx, 0.25));
  vec4 hi = texture2D(uPolLut, vec2(lx, 0.75));
  float pm = uPolMix * uFlat;
  float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
  vec3 sea = mix(diffuseColor.rgb, vec3(0.018, 0.05, 0.11) + lum * 0.35, 0.8);
  // The imagery adds only a light texture, so countries over dark forest keep their colour
  vec3 polCol = mix(sea, pol.rgb * mix(0.88, 1.04, smoothstep(0.04, 0.45, lum)), pol.a);
  diffuseColor.rgb = mix(diffuseColor.rgb, polCol, pm);
  diffuseColor.rgb = mix(diffuseColor.rgb, hi.rgb, hi.a);
}
`;
