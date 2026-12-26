import type { EarthSystemLayer, Scene, TimeStopKey } from '../../types/earthSystems';
import type { IodPhase } from '../../data/earth-systems/oscillations';
import type { OrographicBarrierKey } from './OrographicCrossSection';
import type { GuessQuestion } from './globeGuesses';
import { LENS_BY_KEY, LENSES, type LensKey } from './globeLenses';

export type EnsoPhase = 'neutral' | 'el_nino' | 'la_nina';

export type RiverTraceKey = 'indus' | 'ganga' | 'yangtze' | 'mekong' | 'nile' | 'amazon';

export const RIVER_TRACE_CONFIG: Record<
  RiverTraceKey,
  { featureId: string; label: string; headwaters: string; mouth: string }
> = {
  indus: {
    featureId: 'feat_river_indus',
    label: 'Indus (5 Trib.)',
    mouth: 'Arabian Sea Delta (Karachi)',
    headwaters: 'Sengge Zangbo / Mt. Kailash (Tibet)',
  },
  ganga: {
    featureId: 'feat_river_ganga',
    label: 'Ganga-GBM',
    mouth: 'Sundarbans Delta (Bay of Bengal)',
    headwaters: 'Gangotri / Devprayag & Tibetan Tsangpo',
  },
  yangtze: {
    featureId: 'feat_river_yangtze',
    label: 'Yangtze',
    mouth: 'East China Sea (Shanghai)',
    headwaters: 'Tanggula Range (Qinghai-Tibet)',
  },
  mekong: {
    featureId: 'feat_river_mekong',
    label: 'Mekong',
    mouth: 'Mekong Delta (South China Sea)',
    headwaters: 'Sanjiangyuan (Eastern Tibet)',
  },
  nile: {
    featureId: 'feat_river_nile',
    label: 'Nile (White/Blue)',
    mouth: 'Rosetta-Damietta Delta (Mediterranean)',
    headwaters: 'Lake Victoria & Lake Tana (Ethiopia)',
  },
  amazon: {
    featureId: 'feat_river_amazon',
    label: 'Amazon',
    mouth: 'Equatorial Atlantic Estuary',
    headwaters: 'Nevado Mismi / Ucayali-Maranon (Andes)',
  },
};

/**
 * Everything a topic, a question or a story decides about the picture, in one object. Names and
 * lines, the globe/map choice, the map's shape and a measurement are the student's own and live
 * elsewhere: a topic never touches them.
 */
export interface GlobeView {
  lens: LensKey;
  layers: Record<EarthSystemLayer, boolean>;
  clouds: boolean;
  nightLights: boolean;
  month: number;
  enso: EnsoPhase;
  iod: IodPhase;
  /** Oceans: the camera has been turned from the Pacific to what it does to India. */
  atIndia: boolean;
  timeStop: TimeStopKey;
  seaLevelM: number;
  year: number;
  deepTimeMa: number;
  /** Soil & plants: which of the three is drawn, and one biome alone (0 = all). */
  cover: 'soil' | 'plants' | 'crops';
  biome: number;
  river: RiverTraceKey | null;
  barrier: OrographicBarrierKey | null;
  /** People & trade. */
  country: string;
  side: 'sells' | 'buys';
  /** A grouping lit on the political map, or ''. */
  bloc: string;
  /** Mountain height, times real. */
  height: number;
  /** The student changed something here by hand, so leaving it is worth an undo. */
  touched: boolean;
}

export const THIS_YEAR = 2026;
export const DEFAULT_LENS: LensKey = 'rain';

const NOW = { timeStop: 'this_month', seaLevelM: 0, year: THIS_YEAR, deepTimeMa: 0 } as const;

export function layersOf(list: readonly EarthSystemLayer[]): Record<EarthSystemLayer, boolean> {
  return {
    relief_bathymetry: true,
    tectonics: list.includes('tectonics'),
    wind_belts: list.includes('wind_belts'),
    ocean_currents: list.includes('ocean_currents'),
    orographic: list.includes('orographic'),
    rivers_basins: list.includes('rivers_basins'),
    historical_chokepoints: list.includes('historical_chokepoints'),
  };
}

/** A topic from a clean start: nothing carries over from the one before. */
export function viewFor(lens: LensKey): GlobeView {
  return {
    lens,
    layers: layersOf(LENS_BY_KEY[lens].layers),
    clouds: false,
    nightLights: false,
    month: 7,
    enso: 'neutral',
    iod: 'neutral',
    atIndia: false,
    ...NOW,
    cover: 'soil',
    biome: 0,
    river: lens === 'rivers' ? 'ganga' : null,
    barrier: null,
    country: 'IND',
    side: 'sells',
    bloc: '',
    height: 6,
    touched: false,
  };
}

/** The Earth's age: 'now', the last ice age, or millions of years ago. */
export type Age = 'now' | 'ice' | number;

export const ageOf = (v: Pick<GlobeView, 'timeStop' | 'deepTimeMa'>): Age =>
  v.timeStop === 'ice_age' ? 'ice' : v.timeStop === 'deep_time' && v.deepTimeMa > 0 ? v.deepTimeMa : 'now';

export function ageView(age: Age): Pick<GlobeView, 'timeStop' | 'seaLevelM' | 'year' | 'deepTimeMa'> {
  if (age === 'now') return NOW;
  if (age === 'ice') return { ...NOW, timeStop: 'ice_age', seaLevelM: -120 };
  return { ...NOW, timeStop: 'deep_time', deepTimeMa: age };
}

export const yearView = (year: number | null): Pick<GlobeView, 'timeStop' | 'seaLevelM' | 'year' | 'deepTimeMa'> =>
  year === null ? NOW : { ...NOW, timeStop: 'history', year };

/** One layer on or off. A slice belongs to the rain shadows, so it goes when they do. */
export const toggleLayer = (v: GlobeView, key: EarthSystemLayer): Partial<GlobeView> => ({
  layers: { ...v.layers, [key]: !v.layers[key] },
  ...(key === 'orographic' && v.layers.orographic ? { barrier: null } : null),
});

/** A checked guess, shown from a clean start of its own topic. Flat-map questions keep the topic. */
export function viewForGuess(q: GuessQuestion, current: LensKey): GlobeView {
  const { act } = q;
  const v = viewFor(q.lens === 'map' ? current : q.lens);
  const layers = { ...v.layers };
  for (const l of act.layers ?? []) layers[l] = true;
  if (act.barrier) layers.wind_belts = layers.orographic = true;
  return {
    ...v,
    layers,
    month: act.month ?? v.month,
    enso: act.enso ?? v.enso,
    barrier: act.barrier ?? null,
    river: act.river ?? v.river,
    ...(act.biome ? { cover: 'plants' as const, biome: act.biome } : {}),
  };
}

/** One scene of a story. What it does not mention stays as the scene before left it. */
export function viewForScene(v: GlobeView, scene: Scene): GlobeView {
  const { time } = scene;
  return {
    ...v,
    layers: layersOf(scene.layers),
    month: time.month ?? v.month,
    enso: time.enso ?? v.enso,
    timeStop: time.stop ?? v.timeStop,
    // Setting deep time with no age would show nothing
    deepTimeMa: time.stop === 'deep_time' ? v.deepTimeMa || 200 : v.deepTimeMa,
    seaLevelM: time.sea_level_m ?? v.seaLevelM,
    year: time.year ?? v.year,
  };
}

/** Story pins that are about a season. Tapping one is asking a question, so the month goes with it. */
export const PIN_MONTH: Record<string, number> = {
  'exception-tamil-nadu-winter-rain': 11,
  'exception-thar': 7,
  'exception-cherrapunji-mawsynram': 7,
  'exception-sahel': 8,
  'exception-ladakh': 7,
  'exception-mediterranean': 1,
  'exception-western-europe-mildness': 1,
  'exception-vladivostok-vs-lisbon': 1,
};

/* What a browser remembers between visits. Each has its own key, so one going bad costs only itself. */

const read = <T,>(key: string): T | null => {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
};
const write = (key: string, v: unknown) => {
  try {
    if (v === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* private mode: works for this visit */
  }
};

export interface StoryPlace {
  lesson: string;
  scene: number;
}
export const readStory = () => {
  const s = read<StoryPlace>('tark.globe.story');
  return s && typeof s.lesson === 'string' && Number.isInteger(s.scene) && s.scene >= 0 ? s : null;
};
export const saveStory = (s: StoryPlace | null) => write('tark.globe.story', s);

/** The last topic opened. Its absence is how a first visit is recognised. */
export const readTopic = (): LensKey | null => {
  const k = read<string>('tark.globe.topic');
  return LENSES.find((l) => l.key === k)?.key ?? null;
};
export const saveTopic = (lens: LensKey) => write('tark.globe.topic', lens);
