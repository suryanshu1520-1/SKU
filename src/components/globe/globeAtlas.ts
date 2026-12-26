import type { EarthSystemLayer } from '../../types/earthSystems';
import { FEATURE_REGISTRY, HISTORICAL_ANCHOR_REGISTRY } from '../../data/earth-systems';
import {
  MONTH_NAMES,
  getItczLatitude,
  getMonsoonPhase,
  sampleElevNorm,
  type GlobeGeodata,
} from './geoMath';
import type { GlobeLabel } from './globeLenses';
import { nodeName } from './globeLenses';

/* ------------------------------------------------------------------ */
/* Atlas data (public/assets/globe/atlas.json, built by build_atlas.py) */
/* ------------------------------------------------------------------ */

export interface AtlasCountry {
  iso3: string;
  name: string;
  label: [number, number];
  rank: number;
  pop: number;
  continent: string;
  subregion: string;
  /** Flat [lon, lat, lon, lat, ...] outer rings. */
  rings: number[][];
}
export interface AtlasState {
  name: string;
  kind: string;
  label: [number, number];
  rings: number[][];
}
export interface AtlasCity {
  n: string;
  lat: number;
  lon: number;
  pop: number;
  rank: number;
  /** 1 national capital, 2 state/provincial capital */
  cap: 0 | 1 | 2;
  c: string;
  s: string;
}
export interface AtlasPoint {
  n: string;
  kind: string;
  lat: number;
  lon: number;
  rank: number;
}
export interface AtlasLake extends AtlasPoint {
  rings: number[][];
}
export interface Atlas {
  countries: AtlasCountry[];
  states: AtlasState[];
  stateLines: number[][];
  cities: AtlasCity[];
  /** Flat [lat, lon, population in thousands, ...] for every populated place. */
  lights: number[];
  regions: AtlasPoint[];
  marine: AtlasPoint[];
  lakes: AtlasLake[];
  /** Named ranges, plateaus, deserts, plains, deltas, basins (Natural Earth regions). */
  landforms?: AtlasPoint[];
  /** Named peaks and passes, with heights in metres (Natural Earth elevation points). */
  peaks?: (AtlasPoint & { elev: number | null })[];
}

let atlasPromise: Promise<Atlas> | null = null;
export function loadAtlas(): Promise<Atlas> {
  if (!atlasPromise) {
    atlasPromise = fetch('/assets/globe/atlas.json').then((r) => {
      if (!r.ok) throw new Error(`atlas.json ${r.status}`);
      return r.json() as Promise<Atlas>;
    });
    atlasPromise.catch(() => {
      atlasPromise = null;
    });
  }
  return atlasPromise;
}

/* ------------------------------------------------------------------ */
/* Map layer switches                                                  */
/* ------------------------------------------------------------------ */

export type MapLayerKey =
  | 'borders'
  | 'countries'
  | 'states'
  | 'cities'
  | 'physical'
  | 'water'
  | 'rivers'
  | 'biomes'
  | 'soils'
  | 'graticule'
  | 'clouds'
  | 'nightLights';

/** Names and lines: the student's own choice, kept between visits and never changed by a topic. */
export type NameKey = Exclude<MapLayerKey, 'biomes' | 'soils' | 'clouds' | 'nightLights'>;

export const NAME_LAYERS: { key: NameKey; label: string; hint: string }[] = [
  { key: 'countries', label: 'Countries', hint: 'More appear as you zoom in' },
  { key: 'states', label: 'Indian states', hint: 'As you zoom in' },
  { key: 'cities', label: 'Cities', hint: 'As you zoom in' },
  { key: 'physical', label: 'Mountains and deserts', hint: 'As you zoom in' },
  { key: 'water', label: 'Seas and lakes', hint: 'More appear as you zoom in' },
  { key: 'rivers', label: 'All rivers', hint: 'Always on in Rivers' },
  { key: 'borders', label: 'Borders', hint: 'Country outlines' },
  { key: 'graticule', label: 'Latitude lines', hint: 'Equator, tropics, polar circles' },
];

export const DEFAULT_NAMES: Record<NameKey, boolean> = {
  borders: true,
  countries: true,
  states: true,
  cities: true,
  physical: true,
  water: true,
  rivers: false,
  graticule: false,
};

// A new key: the old one also held theme layers, and everything in it was on
const NAMES_KEY = 'tark.globe.names';
export function readNames(): Record<NameKey, boolean> {
  try {
    const saved = JSON.parse(window.localStorage.getItem(NAMES_KEY) ?? '{}') as Partial<Record<NameKey, unknown>>;
    const out = { ...DEFAULT_NAMES };
    for (const k of Object.keys(out) as NameKey[]) if (typeof saved?.[k] === 'boolean') out[k] = saved[k] as boolean;
    return out;
  } catch {
    return DEFAULT_NAMES;
  }
}
export function saveNames(v: Record<NameKey, boolean>) {
  try {
    window.localStorage.setItem(NAMES_KEY, JSON.stringify(v));
  } catch {
    // Storage unavailable: switches still work for this visit
  }
}

/* ------------------------------------------------------------------ */
/* Reference labels                                                    */
/* ------------------------------------------------------------------ */

export const GRATICULE_LINES: { lat: number; name: string }[] = [
  { lat: 0, name: 'Equator' },
  { lat: 23.44, name: 'Tropic of Cancer' },
  { lat: -23.44, name: 'Tropic of Capricorn' },
  { lat: 66.56, name: 'Arctic Circle' },
  { lat: -66.56, name: 'Antarctic Circle' },
];

/** Labels for the reference map, sized to appear progressively as the camera closes in. */
export function buildAtlasLabels(atlas: Atlas | null, layers: Record<MapLayerKey, boolean>): GlobeLabel[] {
  const out: GlobeLabel[] = [];
  if (layers.graticule) {
    for (const g of GRATICULE_LINES) {
      for (const lon of [-120, 0, 120]) {
        out.push({ key: `grat-${g.name}-${lon}`, text: g.name, lat: g.lat + 0.9, lon, kind: 'graticule', priority: 12 });
      }
    }
  }
  if (!atlas) return out;

  if (layers.countries) {
    for (const c of atlas.countries) {
      if (c.rank > 6) continue;
      out.push({
        key: `cty-${c.iso3}`,
        text: c.name,
        lat: c.label[0],
        lon: c.label[1],
        kind: 'country',
        priority: 50 - c.rank * 3,
        placeLatLon: [c.label[0], c.label[1]],
        maxDist: c.rank <= 2 ? undefined : c.rank <= 4 ? 3.1 : 2.4,
      });
    }
  }
  if (layers.states) {
    for (const s of atlas.states) {
      out.push({
        key: `st-${s.name}`,
        text: s.name,
        lat: s.label[0],
        lon: s.label[1],
        kind: 'state',
        priority: 26,
        placeLatLon: [s.label[0], s.label[1]],
        maxDist: s.name.length > 14 ? 1.95 : 2.2,
      });
    }
  }
  if (layers.cities) {
    for (const c of atlas.cities) {
      const tier = c.cap === 1 || c.rank <= 1 ? 0 : c.rank <= 3 ? 1 : c.rank <= 5 ? 2 : 3;
      out.push({
        key: `city-${c.n}-${c.lat}-${c.lon}`,
        text: c.n,
        lat: c.lat,
        lon: c.lon,
        kind: 'city',
        capital: c.cap,
        priority: 40 - tier * 6 - (c.cap === 1 ? -4 : 0),
        placeLatLon: [c.lat, c.lon],
        maxDist: [2.4, 2.1, 1.85, 1.6][tier],
      });
    }
  }
  if (layers.physical) {
    for (const r of atlas.landforms ?? []) {
      out.push({
        key: `lf-${r.n}-${r.lat}-${r.lon}`,
        text: r.n,
        lat: r.lat,
        lon: r.lon,
        kind: 'landform',
        priority: 38 - r.rank * 2,
        placeLatLon: [r.lat, r.lon],
        maxDist: r.rank <= 1 ? 2.5 : r.rank <= 2 ? 2.4 : r.rank <= 3 ? 2.3 : r.rank <= 4 ? 2.1 : 1.8,
      });
    }
    for (const p of atlas.peaks ?? []) {
      out.push({
        key: `pk-${p.n}-${p.lat}-${p.lon}`,
        text: p.elev ? `${p.n} ${p.elev.toLocaleString('en-GB')} m` : p.n,
        lat: p.lat,
        lon: p.lon,
        kind: 'peak',
        priority: 30 - p.rank * 2,
        placeLatLon: [p.lat, p.lon],
        maxDist: p.rank <= 2 ? 2.4 : p.rank <= 5 ? 1.9 : 1.6,
      });
    }
    for (const r of atlas.regions) {
      out.push({
        key: `rg-${r.n}-${r.lat}-${r.lon}`,
        text: r.n,
        lat: r.lat,
        lon: r.lon,
        kind: 'region',
        priority: 34 - r.rank * 2,
        placeLatLon: [r.lat, r.lon],
        maxDist: r.rank <= 2 ? 2.5 : r.rank <= 4 ? 2.3 : 1.95,
      });
    }
  }
  if (layers.water) {
    for (const m of atlas.marine) {
      if (/ocean/i.test(m.kind)) continue; // oceans come from the base labels
      out.push({
        key: `mar-${m.n}-${m.lat}-${m.lon}`,
        text: m.n,
        lat: m.lat,
        lon: m.lon,
        kind: 'sea',
        priority: 24 - m.rank,
        placeLatLon: [m.lat, m.lon],
        maxDist: m.rank <= 2 ? 3.0 : m.rank <= 4 ? 2.3 : 1.85,
      });
    }
    for (const l of atlas.lakes) {
      if (!l.n || l.rank > 5) continue;
      out.push({
        key: `lk-${l.n}-${l.lat}-${l.lon}`,
        text: l.n,
        lat: l.lat,
        lon: l.lon,
        kind: 'lake',
        priority: 18 - l.rank,
        placeLatLon: [l.lat, l.lon],
        maxDist: l.rank <= 2 ? 2.5 : 2.0,
      });
    }
  }
  // Natural Earth splits a few lakes into twin polygons with the same name: keep one label each
  const seen = new Set<string>();
  return out.filter((l) => (seen.has(l.key) ? false : (seen.add(l.key), true)));
}

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                    */
/* ------------------------------------------------------------------ */

const R_KM = 6371;
const toRad = (d: number) => (d * Math.PI) / 180;

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

function pointInFlatRing(lon: number, lat: number, ring: number[]): boolean {
  let inside = false;
  const n = ring.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = ring[i * 2];
    const yi = ring[i * 2 + 1];
    const xj = ring[j * 2];
    const yj = ring[j * 2 + 1];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi) inside = !inside;
  }
  return inside;
}

export function inRings(lon: number, lat: number, rings: number[][]): boolean {
  return rings.some((r) => pointInFlatRing(lon, lat, r));
}

export function nearest<T>(items: T[], dist: (t: T) => number): { item: T; km: number } | null {
  let best: { item: T; km: number } | null = null;
  for (const it of items) {
    const km = dist(it);
    if (!best || km < best.km) best = { item: it, km };
  }
  return best;
}

export function distToPolylineKm(lat: number, lon: number, coords: number[][], latFirst: boolean): number {
  let best = Infinity;
  const step = Math.max(1, Math.floor(coords.length / 400));
  for (let i = 0; i < coords.length; i += step) {
    const c = coords[i];
    const km = latFirst ? haversineKm(lat, lon, c[0], c[1]) : haversineKm(lat, lon, c[1], c[0]);
    if (km < best) best = km;
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Place Reader                                                        */
/* ------------------------------------------------------------------ */

export interface PlaceFact {
  label: string;
  text: string;
  /** A causal chain on the globe that explains this fact. */
  nodeId?: string;
}

export interface PlaceReport {
  lat: number;
  lon: number;
  title: string;
  subtitle: string;
  isOcean: boolean;
  countryIso3: string | null;
  sections: { title: string; facts: PlaceFact[] }[];
  notHere: string[];
  chains: { nodeId: string; name: string; layer: EarthSystemLayer | null; km: number }[];
}

const fmtKm = (km: number) => (km < 10 ? 'right here' : `about ${Math.round(km / 10) * 10 < 1000 ? Math.round(km / 10) * 10 : Math.round(km / 50) * 50} km away`);

function latitudeZone(lat: number): string {
  const a = Math.abs(lat);
  const hemi = lat >= 0 ? 'Northern' : 'Southern';
  if (a < 23.44) return `${hemi} tropics, between the Equator and the Tropic of ${lat >= 0 ? 'Cancer' : 'Capricorn'}. The noon sun passes directly overhead twice a year.`;
  if (a < 35) return `${hemi} subtropics, just beyond the Tropic of ${lat >= 0 ? 'Cancer' : 'Capricorn'}. The sun is never directly overhead here.`;
  if (a < 66.56) return `${hemi} temperate zone, with four clear seasons driven by the tilt of the Earth.`;
  return `${hemi} polar zone, beyond the ${lat >= 0 ? 'Arctic' : 'Antarctic'} Circle: at least one day of midnight sun and one of polar night each year.`;
}

function reliefWords(en: number, onLandPolygon = false): { text: string; ocean: boolean } {
  if (en < 0 && onLandPolygon) {
    return { text: 'Low-lying coastal plain (coastal cell clamped ≥ 1 m inside land boundary).', ocean: false };
  }
  if (en < -0.62) return { text: 'Deep ocean floor, far below the continental shelf.', ocean: true };
  if (en < -0.34) return { text: 'Open ocean over the continental slope.', ocean: true };
  if (en < 0) return { text: 'Shallow sea over the continental shelf.', ocean: true };
  if (en < 0.06) return { text: 'Low-lying land: coastal plain or river lowland.', ocean: false };
  if (en < 0.2) return { text: 'Upland or plateau country.', ocean: false };
  if (en < 0.45) return { text: 'High ground: hills and mountain foothills.', ocean: false };
  return { text: 'High mountains, among the highest ground on the planet.', ocean: false };
}

/** The South Asian monsoon's reach: the subcontinent, the Arabian Sea and the Bay of Bengal. */
function inMonsoonRealm(lat: number, lon: number): boolean {
  return lat > -2 && lat < 36 && lon > 42 && lon < 100;
}

function windFor(lat: number, lon: number, month: number): { text: string; nodeId?: string } {
  const itcz = getItczLatitude(lon, month);
  const mName = MONTH_NAMES[month - 1];
  const itczText = `${Math.abs(itcz).toFixed(0)}° ${itcz >= 0 ? 'N' : 'S'}`;
  if (inMonsoonRealm(lat, lon)) {
    const phase = getMonsoonPhase(month);
    // Tamil Nadu's coast sits in the lee of the Western Ghats while the summer monsoon blows
    if (phase === 'SW Summer Monsoon' && lat > 8 && lat < 14 && lon > 78 && lon < 81)
      return { text: `In ${mName} the south-west monsoon has already dropped most of its rain on the Western Ghats. This side gets its main rain from October to December.`, nodeId: 'feat_sw_monsoon' };
    if (phase === 'SW Summer Monsoon')
      return { text: `In ${mName} the south-west monsoon blows in from the Indian Ocean, bringing the main rains.`, nodeId: 'feat_sw_monsoon' };
    if (phase === 'NE Winter Monsoon')
      return { text: `In ${mName} the dry north-east monsoon blows out from the continent. Only the south-east coast gets rain from it.`, nodeId: 'feat_ne_monsoon' };
  }
  // East Asian monsoon: China, Korea and Japan swap a wet Pacific summer for a dry Siberian winter
  if (lat > 20 && lat < 46 && lon > 100 && lon < 146) {
    if (month >= 5 && month <= 8)
      return { text: `In ${mName} the East Asian summer monsoon carries moist south-easterly air in from the Pacific: the plum-rain (Meiyu) season.` };
    if (month >= 11 || month <= 2)
      return { text: `In ${mName} the winter monsoon pours cold, dry north-westerly air out of Siberia.` };
  }
  const a = Math.abs(lat);
  if (Math.abs(lat - itcz) < 5)
    return { text: `In ${mName} the rain belt (ITCZ) sits overhead: rising air, towering clouds and heavy afternoon rain.`, nodeId: 'feat_itcz' };
  if (a < 30) {
    if (lat > itcz)
      return { text: `North-east trade winds blow south toward the rain belt, which sits at ${itczText} in ${mName}.`, nodeId: 'feat_hadley_cell' };
    if (lat > 0)
      return { text: `South-east trades have crossed the Equator and turned into south-westerlies on their way to the rain belt at ${itczText}.`, nodeId: 'feat_hadley_cell' };
    return { text: `South-east trade winds blow north toward the rain belt, which sits at ${itczText} in ${mName}.`, nodeId: 'feat_hadley_cell' };
  }
  if (a < 36)
    return { text: 'Under the subtropical high: sinking, drying air. This is the latitude of the great hot deserts.', nodeId: 'feat_hadley_cell' };
  if (a < 62) return { text: 'In the westerlies: weather arrives from the west in a procession of depressions and fronts.' };
  return { text: 'Polar easterlies: cold, dense air flowing out from the pole.' };
}

export function readPlace(
  lat: number,
  lon: number,
  month: number,
  atlas: Atlas | null,
  geodata: GlobeGeodata | null
): PlaceReport {
  const facts = { where: [] as PlaceFact[], ground: [] as PlaceFact[], air: [] as PlaceFact[], water: [] as PlaceFact[], near: [] as PlaceFact[] };
  const notHere: string[] = [];

  // Where
  let country: AtlasCountry | null = null;
  let state: AtlasState | null = null;
  if (atlas) {
    country = atlas.countries.find((c) => inRings(lon, lat, c.rings)) ?? null;
    if (country?.iso3 === 'IND') {
      state = atlas.states.find((s) => inRings(lon, lat, s.rings)) ?? null;
    }
  }
  const relief = reliefWords(sampleElevNorm(lat, lon, geodata?.elev_grid), Boolean(country));
  const isOcean = !country && relief.ocean;

  let title = '';
  let subtitle = '';
  let stateName = state?.name ?? null;
  if (country?.iso3 === 'IND' && !state) {
    // India's official map: areas outside the de facto state polygons belong to these union territories
    stateName = lat > 34.9 || lon > 77.5 ? 'Ladakh' : 'Jammu and Kashmir';
  }
  const nearestCity = atlas ? nearest(atlas.cities, (c) => haversineKm(lat, lon, c.lat, c.lon)) : null;

  if (country) {
    title = stateName ?? country.name;
    subtitle = stateName ? `${country.name} · ${country.subregion}` : `${country.subregion}, ${country.continent}`;
    facts.where.push({ label: 'Country', text: `${country.name}${stateName ? `, in ${stateName}` : ''}.` });
  } else {
    const sea = atlas ? nearest(atlas.marine.filter((m) => !/strait|channel|passage|sound/i.test(`${m.kind} ${m.n}`) || haversineKm(lat, lon, m.lat, m.lon) < 120), (m) => haversineKm(lat, lon, m.lat, m.lon)) : null;
    // Seas are known here by one middle point each: close to it, name it; further off, only say near
    title = sea && sea.km < 500 ? sea.item.n : sea && sea.km < 900 ? `Near the ${sea.item.n}` : relief.ocean ? 'Open ocean' : 'Unclaimed land';
    subtitle = relief.ocean ? 'At sea' : '';
  }
  if (nearestCity && nearestCity.km < 400) {
    facts.where.push({ label: 'Nearest city', text: `${nearestCity.item.n}, ${fmtKm(nearestCity.km)}.` });
  }
  facts.where.push({ label: 'Latitude', text: latitudeZone(lat) });

  // Ground
  facts.ground.push({ label: 'Height', text: relief.text });
  if (geodata?.tectonic_boundaries?.length) {
    const nb = nearest(geodata.tectonic_boundaries, (b) => distToPolylineKm(lat, lon, b.coords as unknown as number[][], true));
    if (nb && nb.km < 500) {
      const t = nb.item.type;
      const what =
        t === 'divergent' ? 'plates pulling apart' : t === 'transform' ? 'plates sliding past each other' : 'plates colliding';
      facts.ground.push({ label: 'Plates', text: `A boundary of ${what} lies ${fmtKm(nb.km)}. Expect earthquakes${t === 'convergent' ? ' and, often, volcanoes' : ''}.` });
    } else {
      notHere.push('No active plate boundary within 500 km: tectonically quiet ground.');
    }
  }
  if (geodata?.volcanoes?.length) {
    const nv = nearest(geodata.volcanoes, (v) => haversineKm(lat, lon, v.lat, v.lon));
    if (nv && nv.km < 300) facts.ground.push({ label: 'Volcano', text: `${nv.item.name} (${nv.item.type.toLowerCase()}), ${fmtKm(nv.km)}.` });
    else notHere.push('No volcano within 300 km.');
  }
  if (atlas) {
    const reg = nearest(atlas.regions, (r) => haversineKm(lat, lon, r.lat, r.lon));
    if (reg && reg.km < 600) facts.ground.push({ label: 'Landform', text: `${reg.item.n} (${reg.item.kind.toLowerCase()}), ${fmtKm(reg.km)}.` });
  }

  // Air
  const wind = windFor(lat, lon, month);
  facts.air.push({ label: 'Winds', text: wind.text, nodeId: wind.nodeId });
  if (!inMonsoonRealm(lat, lon)) notHere.push('Outside the reach of the South Asian monsoon.');

  // Water
  if (!isOcean && geodata?.rivers?.length) {
    const nr = nearest(
      geodata.rivers.filter((r) => r.strahler_order >= 3),
      (r) => distToPolylineKm(lat, lon, r.coords_mouth_to_source as unknown as number[][], true)
    );
    if (nr && nr.km < 150) facts.water.push({ label: 'River', text: `The ${nr.item.name} flows ${fmtKm(nr.km)}.` });
    else notHere.push('No major river mapped within 150 km.');
  }
  if (atlas) {
    const lake = nearest(atlas.lakes.filter((l) => l.n), (l) => haversineKm(lat, lon, l.lat, l.lon));
    if (lake && lake.km < 250) facts.water.push({ label: 'Lake', text: `${lake.item.n}, ${fmtKm(lake.km)}.` });
  }
  const currents = Object.values(FEATURE_REGISTRY).filter((f) => f.layer === 'ocean_currents' && f.anchor_coords.length > 0);
  const nc = nearest(currents, (f) => distToPolylineKm(lat, lon, f.anchor_coords as unknown as number[][], true));
  if (nc && nc.km < 900) {
    const thermal = nc.item.physical_metrics?.thermal_class;
    facts.water.push({
      label: 'Current',
      text: `The ${nodeName(nc.item.id)} runs ${fmtKm(nc.km)}${thermal === 'warm' ? ', bringing warmth and moisture' : thermal === 'cold' ? ', chilling the coast and drying the air' : ''}.`,
      nodeId: nc.item.id,
    });
  }

  // Chains that explain this place
  const chains: PlaceReport['chains'] = [];
  for (const f of Object.values(FEATURE_REGISTRY)) {
    if (!f.anchor_coords.length) continue;
    const km = distToPolylineKm(lat, lon, f.anchor_coords as unknown as number[][], true);
    if (km < 450) chains.push({ nodeId: f.id, name: nodeName(f.id), layer: f.layer, km });
  }
  for (const a of Object.values(HISTORICAL_ANCHOR_REGISTRY)) {
    const km = haversineKm(lat, lon, a.coords[0], a.coords[1]);
    if (km < 500) chains.push({ nodeId: a.id, name: nodeName(a.id), layer: 'historical_chokepoints', km });
  }
  chains.sort((x, y) => x.km - y.km);
  if (chains.length === 0) notHere.push('None of the globe’s causal chains run through here yet.');

  const sections = [
    { title: 'Where you are', facts: facts.where },
    { title: 'The ground', facts: facts.ground },
    { title: `The air in ${MONTH_NAMES[month - 1]}`, facts: facts.air },
    { title: 'The water', facts: facts.water },
  ].filter((s) => s.facts.length > 0);

  return {
    lat,
    lon,
    title,
    subtitle,
    isOcean,
    countryIso3: country?.iso3 ?? null,
    sections,
    notHere,
    chains: chains.slice(0, 6),
  };
}
