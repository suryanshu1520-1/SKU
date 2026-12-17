import type { EarthSystemLayer, HistoricalAnchor, SpatialFeature } from '../../types/earthSystems';
import { FEATURE_REGISTRY, HISTORICAL_ANCHOR_REGISTRY } from '../../data/earth-systems';

/**
 * Lenses turn seven overlapping layers into five questions. Each lens shows only the layers
 * that answer its question, one control to play with, and the labels worth reading.
 */
export type LensKey = 'land' | 'rain' | 'ocean' | 'rivers' | 'biomes' | 'history' | 'all';

export interface LensDef {
  key: LensKey;
  short: string;
  question: string;
  /** One sentence telling the learner what they are looking at right now. */
  seeing: string;
  layers: EarthSystemLayer[];
  swatch: string;
  /** Where the camera goes when the lens opens, so the first view already demonstrates it. */
  focus: [number, number];
  /** One guided walk that answers the question end to end. */
  walkId: string;
}

export const LENSES: LensDef[] = [
  {
    key: 'land',
    short: 'Land',
    question: 'Why is the land shaped this way?',
    seeing:
      'Red lines are plate boundaries. Where plates collide, mountains rise and volcanoes cluster; where they pull apart, rifts and ocean ridges open.',
    layers: ['relief_bathymetry', 'tectonics'],
    swatch: '#f87171',
    focus: [28, 84],
    walkId: 'feat_east_african_rift',
  },
  {
    key: 'rain',
    short: 'Rain',
    question: 'Why does it rain here and not there?',
    seeing:
      'Arrows are prevailing winds for the chosen month. Move the month and watch the rain belt (ITCZ) and the monsoon swing north and south.',
    layers: ['relief_bathymetry', 'wind_belts', 'orographic'],
    swatch: '#0194a8',
    focus: [18, 76],
    walkId: 'feat_western_ghats_barrier',
  },
  {
    key: 'ocean',
    short: 'Oceans',
    question: 'How do the oceans move heat around the planet?',
    seeing:
      'Warm currents are amber, cold ones blue. Switch to El Niño and the Pacific warm pool slides east, reshaping rainfall a hemisphere away.',
    layers: ['relief_bathymetry', 'ocean_currents'],
    swatch: '#34d399',
    focus: [2, 178],
    walkId: 'feat_somali_current',
  },
  {
    key: 'rivers',
    short: 'Rivers',
    question: 'Where does the water go?',
    seeing:
      'Blue lines are rivers, thicker where more tributaries have joined. Trace a basin to follow it from the sea back to its source.',
    layers: ['relief_bathymetry', 'rivers_basins'],
    swatch: '#38bdf8',
    focus: [26, 86],
    walkId: 'feat_river_ganga',
  },
  {
    key: 'history',
    short: 'History',
    question: 'Why did history happen here?',
    seeing:
      'Each pin is a strait, pass or crossroads that geography made inevitable. Open one to see the physical reason behind the human story.',
    layers: ['relief_bathymetry', 'historical_chokepoints'],
    swatch: '#e0d0ab',
    focus: [30, 55],
    walkId: 'hist_khyber_pass',
  },
  {
    key: 'biomes',
    short: 'Biomes',
    question: 'Why does the land look like this here?',
    seeing:
      'Each colour is a biome: the climate made visible. Tap one to see which winds, currents, mountains and latitudes combine to make it, and what grows there.',
    layers: ['relief_bathymetry', 'wind_belts'],
    swatch: '#8aa83e',
    focus: [18, 40],
    walkId: '',
  },
  {
    key: 'all',
    short: 'Everything',
    question: 'Every system at once',
    seeing: 'All seven layers together. Busy by design: pick a question above to focus.',
    layers: [
      'relief_bathymetry',
      'tectonics',
      'wind_belts',
      'ocean_currents',
      'orographic',
      'rivers_basins',
      'historical_chokepoints',
    ],
    swatch: '#b5c1d1',
    focus: [20, 78],
    walkId: 'feat_sw_monsoon',
  },
];

export const LENS_BY_KEY = Object.fromEntries(LENSES.map((l) => [l.key, l])) as Record<LensKey, LensDef>;

export const LAYER_META: Record<EarthSystemLayer, { label: string; swatch: string; noun: string }> = {
  relief_bathymetry: { label: 'Relief', swatch: '#e0d0ab', noun: 'Landform' },
  tectonics: { label: 'Plates & volcanoes', swatch: '#f87171', noun: 'Plate boundary' },
  wind_belts: { label: 'Winds', swatch: '#0194a8', noun: 'Wind system' },
  ocean_currents: { label: 'Currents', swatch: '#34d399', noun: 'Ocean current' },
  orographic: { label: 'Rain shadows', swatch: '#e0d0ab', noun: 'Mountain barrier' },
  rivers_basins: { label: 'Rivers', swatch: '#38bdf8', noun: 'River' },
  historical_chokepoints: { label: 'Passes & straits', swatch: '#e0d0ab', noun: 'Historical crossroads' },
};

/** Which lens a node belongs to, so selecting it from anywhere switches to the right question. */
export function lensForLayer(layer: EarthSystemLayer): LensKey {
  switch (layer) {
    case 'tectonics':
      return 'land';
    case 'wind_belts':
    case 'orographic':
      return 'rain';
    case 'ocean_currents':
      return 'ocean';
    case 'rivers_basins':
      return 'rivers';
    case 'historical_chokepoints':
      return 'history';
    default:
      return 'land';
  }
}

export function nodeLayer(nodeId: string): EarthSystemLayer | null {
  if (HISTORICAL_ANCHOR_REGISTRY[nodeId]) return 'historical_chokepoints';
  return FEATURE_REGISTRY[nodeId]?.layer ?? null;
}

const NAME_OVERRIDES: Record<string, string> = {
  feat_himalayas_barrier: 'Himalayas',
  feat_itcz: 'ITCZ rain belt',
  feat_hadley_cell: 'Hadley cell',
  feat_sw_monsoon: 'SW monsoon',
  feat_ne_monsoon: 'NE monsoon',
  feat_enso_warm_pool: 'Pacific warm pool',
  feat_walker_circulation: 'Walker circulation',
  feat_amoc: 'AMOC',
  feat_acc_current: 'Antarctic Circumpolar Current',
  feat_tibetan_plateau: 'Tibetan Plateau',
  feat_zagros_urals_interface: 'Zagros & Caucasus',
  feat_alpine_himalayan_belt: 'Tethyan belt',
  feat_karakoram_pamir: 'Karakoram & Pamir',
  feat_gulf_stream: 'Gulf Stream',
  feat_arctic_lomonosov_ridge: 'Lomonosov Ridge',
  hist_hippalus_monsoon_trade: 'Muziris sea lanes',
  hist_mohenjo_daro: 'Mohenjo-daro',
  hist_kathmandu_kerung_route: 'Kerung corridor',
  hist_paro_chumbi_corridor: 'Duars gateways',
  hist_bengal_sonargaon_delta: 'Sonargaon',
  hist_trincomalee_monsoon_hub: 'Trincomalee',
  hist_bagan_dry_zone: 'Bagan',
  hist_bamiyan_silk_crossroads: 'Bamiyan',
  hist_male_cowrie_atoll: 'Malé',
  hist_darial_pass: 'Darial Gorge',
  hist_cilician_gates: 'Cilician Gates',
  hist_suez_canal: 'Suez',
  hist_panama_canal: 'Panama',
  hist_giuk_gap: 'GIUK Gap',
};

const DESCRIPTIVE_SUFFIX =
  / (Orogenic & Orographic Barrier|Orographic Wall|Continental Rain Shadow|Leeward Rain Shadow|Subduction Rim|Divergent Ridge|Ridge System|Fold-Thrust Belt|Orogenic Arc|Collision Arc|Paleozoic Suture|Dissected Range|Rift System|Ranges|Range|Main Stem)$/;

/** Strip registry parentheticals: "Indus River (Main Stem)" → "Indus River". */
export function shortName(name: string): string {
  return name.replace(/\s*\([^)]*\)/g, '').trim();
}

/** The short name a learner would say out loud, used on the globe and in buttons. */
export function displayName(nodeId: string, fullName: string): string {
  return NAME_OVERRIDES[nodeId] ?? shortName(fullName).replace(DESCRIPTIVE_SUFFIX, '').replace(/ River$/, '');
}

export function nodeName(nodeId: string): string {
  const a = HISTORICAL_ANCHOR_REGISTRY[nodeId];
  if (a) return displayName(nodeId, a.title);
  const f = FEATURE_REGISTRY[nodeId];
  return f ? displayName(nodeId, f.name) : nodeId;
}

/** Plain-language kind line for a dossier header. */
export function describeFeatureKind(f: SpatialFeature): string {
  const m = f.physical_metrics;
  if (f.layer === 'ocean_currents' && m?.thermal_class && m.thermal_class !== 'neutral') {
    return `${m.thermal_class === 'warm' ? 'Warm' : m.thermal_class === 'cold' ? 'Cold' : 'Deep'} ocean current`;
  }
  if (f.layer === 'tectonics' && m?.boundary_type) {
    const t = { convergent: 'Converging plates', divergent: 'Spreading plates', transform: 'Sliding plates', collision: 'Colliding plates' }[m.boundary_type];
    return t ?? 'Plate boundary';
  }
  if (f.layer === 'rivers_basins') {
    return f.physical_metrics?.parent_river_id ? 'Tributary river' : 'River';
  }
  return LAYER_META[f.layer]?.noun ?? 'Feature';
}

export function describeAnchorKind(a: HistoricalAnchor): string {
  const t = a.anchor_type.replace(/_/g, ' ');
  return `${t.charAt(0).toUpperCase()}${t.slice(1)} · ${a.era_or_date}`;
}

const STATE_LABELS: Record<string, string> = {
  month_1: 'January',
  month_7: 'July',
  neutral: 'Normal years',
  el_nino: 'El Niño',
  la_nina: 'La Niña',
  summer_monsoon: 'Summer monsoon',
  winter_monsoon: 'Winter monsoon',
  weakened: 'Weakened',
};

export function stateLabel(key: string): string {
  if (STATE_LABELS[key]) return STATE_LABELS[key];
  const s = key.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Readable direction for coordinates, e.g. "34.1° N, 71.1° E". */
export function formatLatLon([lat, lon]: [number, number]): string {
  return `${Math.abs(lat).toFixed(1)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(1)}° ${lon >= 0 ? 'E' : 'W'}`;
}

export const COUNTRY_NAMES: Record<string, string> = {
  AFG: 'Afghanistan', AGO: 'Angola', ARE: 'UAE', ARG: 'Argentina', AUS: 'Australia', AUT: 'Austria',
  BGD: 'Bangladesh', BOL: 'Bolivia', BRA: 'Brazil', BTN: 'Bhutan', CAN: 'Canada', CHE: 'Switzerland',
  CHL: 'Chile', CHN: 'China', COL: 'Colombia', DEU: 'Germany', DJI: 'Djibouti', DNK: 'Denmark',
  ECU: 'Ecuador', EGY: 'Egypt', ERI: 'Eritrea', ESP: 'Spain', ETH: 'Ethiopia', FRA: 'France',
  GBR: 'United Kingdom', GEO: 'Georgia', GRC: 'Greece', GRL: 'Greenland', IDN: 'Indonesia', IND: 'India',
  IRN: 'Iran', ISL: 'Iceland', ITA: 'Italy', JPN: 'Japan', KAZ: 'Kazakhstan', KEN: 'Kenya',
  KGZ: 'Kyrgyzstan', KHM: 'Cambodia', LAO: 'Laos', LKA: 'Sri Lanka', MAR: 'Morocco', MDG: 'Madagascar',
  MDV: 'Maldives', MEX: 'Mexico', MMR: 'Myanmar', MNG: 'Mongolia', MOZ: 'Mozambique', MRT: 'Mauritania',
  MYS: 'Malaysia', NAM: 'Namibia', NOR: 'Norway', NPL: 'Nepal', OMN: 'Oman', PAK: 'Pakistan',
  PAN: 'Panama', PER: 'Peru', PHL: 'Philippines', PRT: 'Portugal', RUS: 'Russia', SDN: 'Sudan',
  SEN: 'Senegal', SGP: 'Singapore', SOM: 'Somalia', SSD: 'South Sudan', SWE: 'Sweden', THA: 'Thailand',
  TJK: 'Tajikistan', TKM: 'Turkmenistan', TUR: 'Türkiye', TWN: 'Taiwan', TZA: 'Tanzania', UGA: 'Uganda',
  URY: 'Uruguay', USA: 'United States', UZB: 'Uzbekistan', VNM: 'Vietnam', YEM: 'Yemen', ZAF: 'South Africa',
};

export function countryName(iso3: string): string {
  return COUNTRY_NAMES[iso3] ?? iso3;
}

/* ------------------------------------------------------------------ */
/* Globe labels                                                        */
/* ------------------------------------------------------------------ */

export type GlobeLabelKind =
  | 'ocean'
  | 'continent'
  | 'sea'
  | 'feature'
  | 'country'
  | 'state'
  | 'city'
  | 'region'
  /** A named range, plateau, desert, plain, delta or basin. */
  | 'landform'
  /** A named peak or pass, with its height. */
  | 'peak'
  | 'lake'
  | 'graticule'
  /** A marked place from a dossier (a crop or mine region). */
  | 'pin'
  /** A named river; tapping it reads the river. */
  | 'river';

export interface GlobeLabel {
  key: string;
  text: string;
  lat: number;
  lon: number;
  kind: GlobeLabelKind;
  /** Higher draws first and wins collisions. */
  priority: number;
  nodeId?: string;
  swatch?: string;
  state?: 'normal' | 'lit' | 'selected' | 'dimmed';
  /** Only shown once the camera is closer than this distance (semantic zoom). */
  maxDist?: number;
  /** Hidden once the camera is closer than this distance. */
  minDist?: number;
  /** 1 national capital, 2 state capital (city labels only). */
  capital?: 0 | 1 | 2;
  /** Tapping the label reads this place. */
  placeLatLon?: [number, number];
  /** River labels: the river this names (see globeRivers.ts). */
  riverId?: string;
  /** Story pins: tapping opens this glossary entry. */
  conceptId?: string;
}

export const BASE_LABELS: GlobeLabel[] = [
  { key: 'o-pac-n', text: 'Pacific Ocean', lat: 18, lon: -150, kind: 'ocean', priority: 30 },
  { key: 'o-pac-s', text: 'Pacific Ocean', lat: -25, lon: -120, kind: 'ocean', priority: 29 },
  { key: 'o-atl', text: 'Atlantic Ocean', lat: 12, lon: -38, kind: 'ocean', priority: 30 },
  { key: 'o-ind', text: 'Indian Ocean', lat: -18, lon: 78, kind: 'ocean', priority: 30 },
  { key: 'o-sou', text: 'Southern Ocean', lat: -58, lon: 40, kind: 'ocean', priority: 20 },
  { key: 'o-arc', text: 'Arctic Ocean', lat: 82, lon: 30, kind: 'ocean', priority: 20 },
  { key: 'c-asia', text: 'ASIA', lat: 48, lon: 92, kind: 'continent', priority: 28, minDist: 1.75 },
  { key: 'c-afr', text: 'AFRICA', lat: 6, lon: 21, kind: 'continent', priority: 28, minDist: 1.75 },
  { key: 'c-eur', text: 'EUROPE', lat: 52, lon: 18, kind: 'continent', priority: 26, minDist: 1.75 },
  { key: 'c-nam', text: 'NORTH AMERICA', lat: 44, lon: -100, kind: 'continent', priority: 28, minDist: 1.75 },
  { key: 'c-sam', text: 'SOUTH AMERICA', lat: -12, lon: -60, kind: 'continent', priority: 28, minDist: 1.75 },
  { key: 'c-aus', text: 'AUSTRALIA', lat: -25, lon: 134, kind: 'continent', priority: 26, minDist: 1.75 },
  { key: 'c-ant', text: 'ANTARCTICA', lat: -80, lon: 20, kind: 'continent', priority: 18, minDist: 1.75 },
  { key: 's-arab', text: 'Arabian Sea', lat: 14, lon: 64, kind: 'sea', priority: 16, maxDist: 2.6 },
  { key: 's-bob', text: 'Bay of Bengal', lat: 14, lon: 89, kind: 'sea', priority: 16, maxDist: 2.6 },
  { key: 's-scs', text: 'South China Sea', lat: 13, lon: 114, kind: 'sea', priority: 14, maxDist: 2.4 },
  { key: 's-med', text: 'Mediterranean', lat: 35, lon: 18, kind: 'sea', priority: 14, maxDist: 2.4 },
  { key: 's-red', text: 'Red Sea', lat: 20, lon: 38.5, kind: 'sea', priority: 10, maxDist: 2.1 },
  { key: 's-pg', text: 'Persian Gulf', lat: 27, lon: 51, kind: 'sea', priority: 10, maxDist: 2.1 },
];

function featureLabelPoint(f: SpatialFeature): [number, number] | null {
  if (!f.anchor_coords || f.anchor_coords.length === 0) return null;
  return f.anchor_coords[Math.floor(f.anchor_coords.length / 2)];
}

/**
 * Feature labels for the visible layers. Minor items (tributaries, secondary pins) only appear
 * as the camera closes in, so the first view stays readable and detail rewards zooming.
 */
export function buildFeatureLabels(
  visibleLayers: Set<EarthSystemLayer>,
  selectedNodeId: string | null,
  litIds: Set<string>
): GlobeLabel[] {
  const out: GlobeLabel[] = [];
  const isolated = litIds.size > 0;

  const stateFor = (id: string): GlobeLabel['state'] =>
    id === selectedNodeId ? 'selected' : isolated ? (litIds.has(id) ? 'lit' : 'dimmed') : 'normal';
  const boost = (id: string) => (id === selectedNodeId ? 200 : litIds.has(id) ? 100 : 0);

  for (const f of Object.values(FEATURE_REGISTRY)) {
    if (!visibleLayers.has(f.layer) || f.layer === 'relief_bathymetry') continue;
    const pt = featureLabelPoint(f);
    if (!pt) continue;
    const isMinor =
      (f.layer === 'rivers_basins' && Boolean(f.physical_metrics?.parent_river_id)) ||
      /Tributary|Branch/i.test(f.name);
    out.push({
      key: f.id,
      nodeId: f.id,
      text: displayName(f.id, f.name),
      lat: pt[0],
      lon: pt[1],
      kind: 'feature',
      priority: (isMinor ? 40 : 60) + boost(f.id),
      swatch: LAYER_META[f.layer].swatch,
      state: stateFor(f.id),
      maxDist: isMinor && !boost(f.id) ? 2.05 : undefined,
    });
  }

  if (visibleLayers.has('historical_chokepoints')) {
    for (const a of Object.values(HISTORICAL_ANCHOR_REGISTRY)) {
      const isStrait = /strait|canal|passage|gap/i.test(a.anchor_type + a.title);
      out.push({
        key: a.id,
        nodeId: a.id,
        text: displayName(a.id, a.title),
        lat: a.coords[0],
        lon: a.coords[1],
        kind: 'feature',
        priority: (isStrait ? 58 : 52) + boost(a.id),
        swatch: '#e0d0ab',
        state: stateFor(a.id),
      });
    }
  }

  return out;
}
