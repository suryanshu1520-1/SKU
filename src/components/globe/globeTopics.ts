import type { EarthSystemLayer } from '../../types/earthSystems';
import { DEEP_TIME_STOPS } from '../../data/earth-systems/timeLadderSeries';
import { fmtBillions, fmtShare, type CountryEconomyData } from '../../data/earth-systems/countryEconomy';
import { conceptIndex } from './globeConcepts';
import { FEATURE_REGISTRY } from '../../data/earth-systems';
import { LENS_BY_KEY, type LensKey } from './globeLenses';
import { RIVER_TRACE_CONFIG, ageOf, ageView, yearView, type Age, type GlobeView, type RiverTraceKey } from './globeView';
import type { SegOption } from './globeUi';
import { getItczLatitude } from './geoMath';

/** What each topic holds: its one control, what it says, and where every story and idea lives. */

export type Fly = [lat: number, lon: number, distance: number];

/* ── The one control ─────────────────────────────────────────────────────── */

export const AGES: readonly SegOption<string>[] = [
  { key: 'now', label: 'Now', testId: 'time-stop-this_month' },
  { key: 'ice', label: 'Ice Age', testId: 'time-stop-ice_age' },
  ...[20, 50, 66, 100, 200].map((ma) => ({ key: String(ma), label: `${ma} My`, full: `${ma} million years ago`, testId: `deep-time-${ma}` })),
];
export const ENSO_OPTIONS = [
  { key: 'la_nina', label: 'La Niña', testId: 'control-enso-la_nina' },
  { key: 'neutral', label: 'Normal', testId: 'control-enso-neutral' },
  { key: 'el_nino', label: 'El Niño', testId: 'control-enso-el_nino' },
] as const;
export const RIVER_OPTIONS: readonly SegOption<RiverTraceKey>[] = (['ganga', 'indus', 'nile', 'yangtze', 'mekong', 'amazon'] as const).map((key) => ({
  key,
  label: { ganga: 'Ganga', indus: 'Indus', nile: 'Nile', yangtze: 'Yangtze', mekong: 'Mekong', amazon: 'Amazon' }[key],
  testId: `river-trace-${key}`,
}));
export const COVER_OPTIONS = [
  { key: 'soil', label: 'Soil', testId: 'cover-soil' },
  { key: 'plants', label: 'Plants', testId: 'cover-plants' },
  { key: 'crops', label: 'Crops', testId: 'cover-crops' },
] as const;
export const SIDE_OPTIONS = [
  { key: 'sells', label: 'Sells to', testId: 'trade-sells' },
  { key: 'buys', label: 'Buys from', testId: 'trade-buys' },
] as const;
/** The 1996 treaty year is one river's agreement, not a map of India, so it waits behind "More on history". */
export const YEAR_OPTIONS: readonly SegOption<string>[] = [
  { key: '-267', label: '268 BCE', full: '268 BCE, Ashoka' },
  { key: '1025', label: '1025', full: '1025, Cholas' },
  { key: '1325', label: '1325', full: '1325, Delhi Sultanate' },
  { key: '1605', label: '1605', full: '1605, Mughals' },
  { key: '1858', label: '1858', full: '1858, the Crown takes over' },
  { key: '1947', label: '1947', full: '1947, Partition' },
]
  .map((o) => ({ ...o, testId: `history-year-${o.key}` }))
  .concat({ key: 'now', label: 'Now', full: 'Now', testId: 'history-year-now' });

export const ageFromKey = (k: string): Age => (k === 'now' || k === 'ice' ? k : Number(k));

/* ── Where the camera goes ───────────────────────────────────────────────── */

const INDIA: Fly = [18, 80, 2.7];

/** Where a change of control should be watched from, or null to leave the camera alone. */
export function flyFor(v: GlobeView, patch: Partial<GlobeView>): Fly | null {
  if ('atIndia' in patch || 'enso' in patch) return v.atIndia ? INDIA : [0, -160, 3.1];
  if ('iod' in patch) return [-2, 80, 3];
  if ('timeStop' in patch) {
    const age = ageOf(v);
    if (age === 'ice') return [5, 98, 2.6];
    if (typeof age === 'number') {
      const at = DEEP_TIME_STOPS.find((d) => d.ma === age)?.india_lat_lon_approx;
      return at ? [at[0], at[1], 2.9] : null;
    }
    if (v.timeStop === 'history') return [24.5, 81, 2.3];
    return v.timeStop === 'this_month' ? LENS_BY_KEY[v.lens].focus : null;
  }
  if (patch.river) {
    const line = FEATURE_REGISTRY[RIVER_TRACE_CONFIG[patch.river].featureId]?.anchor_coords ?? [];
    if (!line.length) return null;
    const lats = line.map((c) => c[0]);
    const lons = line.map((c) => c[1]);
    const span = Math.max(Math.max(...lats) - Math.min(...lats), Math.max(...lons) - Math.min(...lons));
    return [(Math.max(...lats) + Math.min(...lats)) / 2, (Math.max(...lons) + Math.min(...lons)) / 2, Math.min(3, 1.65 + span / 28)];
  }
  if (patch.cover === 'crops') return [21, 80, 2.1];
  return null;
}

/* ── What the strip says ─────────────────────────────────────────────────── */

const AGE_NOTES: Record<string, string> = {
  now: 'Lines are plate edges, red where plates collide. Red dots are volcanoes. India is still pushing into Asia, so the Himalaya is still rising.',
  ice: 'So much water was locked in ice that the sea stood about 120 m lower. The marked places were dry land then. The coasts drawn are today’s.',
  '20': '20 million years ago the Himalaya and Tibet are rising, high enough to change the winds and strengthen the monsoon.',
  '50': '50 million years ago the north edge of India first touches Asia. The glow marks where central India sat.',
  '66': '66 million years ago India passes over a hot spot in the Indian Ocean. Lava floods out and builds the Deccan.',
  '100': '100 million years ago India and Madagascar are still joined, far to the south. India breaks away about 88 million years ago and moves north.',
  '200': '200 million years ago India is still joined to Africa, Antarctica and Australia. There is no Indian Ocean yet.',
};
const RIVER_NOTES: Record<RiverTraceKey, string> = {
  ganga: 'The Ganga rises at Gangotri in the Himalaya and reaches the Bay of Bengal through the Sundarbans.',
  indus: 'The Indus rises near Mount Kailash in Tibet and reaches the Arabian Sea near Karachi.',
  nile: 'The Nile is fed by Lake Victoria and by Lake Tana in Ethiopia, and reaches the Mediterranean.',
  yangtze: 'The Yangtze rises on the Tibetan Plateau and reaches the East China Sea at Shanghai.',
  mekong: 'The Mekong rises in eastern Tibet and reaches the South China Sea through its delta in Vietnam.',
  amazon: 'The Amazon rises in the Andes of Peru and reaches the Atlantic in Brazil.',
};
const YEAR_NOTES: Record<number, string> = {
  [-267]: 'Five places with Ashoka’s inscriptions, his capital Pataliputra, and the port of Tamralipti. Dashed rings show rough reach, not borders.',
  1025: 'The Cholas at their height, reaching across the sea. Placed from inscriptions on stone and copper plates. Dashed rings show rough reach, not borders.',
  1325: 'The Delhi Sultanate near its widest. Placed from chronicles, mint towns and monuments. Dashed rings show rough reach, not borders.',
  1605: 'The Mughal empire at the end of Akbar’s reign. Placed from the Ain-i-Akbari. Dashed rings show rough reach, not borders.',
  1858: 'The Crown takes over from the East India Company and rules through its presidencies. The princely states were not under its direct rule.',
  1947: 'The Radcliffe Line divided Bengal and Punjab. The line here is the Bengal part, roughly drawn. The Punjab part is not shown.',
  1996: 'India and Bangladesh agree how to share the Ganga at Farakka.',
};

/** India's seasons as the weather department divides them, and the rain belt where the globe draws it. */
export function rainNote(month: number): string {
  const season =
    month <= 2 ? 'Winter, with dry winds off the land'
    : month <= 5 ? 'The hot season, before the monsoon'
    : month <= 9 ? 'South-west summer monsoon'
    : month <= 11 ? 'The monsoon is retreating, and the south-east coast gets its main rain'
    : 'North-east winter monsoon';
  const lat = Math.round(getItczLatitude(80, month));
  const belt = lat >= 9 ? `Over India the rain belt sits near ${lat}° north` : `The rain belt sits south of India, near ${Math.abs(lat) < 1 ? 'the equator' : `${Math.abs(lat)}° ${lat > 0 ? 'north' : 'south'}`}`;
  return `${season}. ${belt}.`;
}

/** The line under the question. `real` is the ocean's state this month, so "Normal" never passes for now. */
export function noteFor(v: GlobeView, real?: string): string {
  switch (v.lens) {
    case 'land':
      return `${AGE_NOTES[String(ageOf(v))] ?? ''}${typeof ageOf(v) === 'number' ? ' Amber lines are that time’s coasts, from GPlates.' : ''}`;
    case 'rain':
      return rainNote(v.month);
    case 'ocean':
      if (v.enso === 'el_nino') return v.atIndia ? 'El Niño makes a weak monsoon more likely. It is not a rule: several El Niño years had normal or better rain.' : 'The trade winds weaken and the warm water drifts east, away from Asia.';
      if (v.enso === 'la_nina') return v.atIndia ? 'La Niña usually helps the monsoon, though it is not a promise of good rain.' : 'Trade winds blow harder and push more warm water towards Asia.';
      return `Trade winds pile warm water up on the Asian side. Rain falls over the warm side.${real ? ` ${real}` : ''}`;
    case 'rivers':
      return v.river ? RIVER_NOTES[v.river] : 'Pick a river to follow it from source to sea.';
    case 'biomes':
      if (v.cover === 'soil') return 'Red marks clay-rich soil. The big patch in India is the Deccan, where old lava weathered into black soil.';
      if (v.cover === 'crops') return 'In India, each name sits on the district with the most land under that crop, in 2022–23. Tap one to read about it.';
      return 'Colours show what grows naturally, from desert to rainforest.';
    case 'people':
      return '';
    case 'history':
      return v.timeStop === 'history' ? YEAR_NOTES[v.year] ?? '' : 'Straits, passes and trade towns that shaped history. Tap one to read it.';
  }
}

/** One country's trade in a sentence or two, or an honest word when there are no figures. */
export function tradeNote(e: CountryEconomyData | null, iso3: string, side: 'sells' | 'buys', name: string): string {
  if (!e) return '';
  const t = e.countries[iso3]?.[side];
  if (!t) return `There are no trade figures for ${name}, so no lines are drawn.`;
  const top = t.with.slice(0, 3).map(([iso, share]) => `${e.meta.names[iso] ?? iso} ${fmtShare(share)}`);
  return `${fmtBillions(t.bn)} of goods in ${e.meta.trade_year}. ${side === 'sells' ? 'Biggest buyers' : 'Biggest sellers'}: ${top.join(', ')}.`;
}

/* ── Where everything lives ──────────────────────────────────────────────── */

/** Which topic holds each written section of cause and effect. */
export const SECTION_TOPIC: Record<string, LensKey> = {
  sec_p0_rotation_cells: 'rain',
  sec_p0_terrain_climate: 'rain',
  sec_p2_rain_shadows: 'rain',
  sec_p0_lithosphere_relief: 'land',
  sec_p2_asia_tectonic_spine: 'land',
  sec_p0_ocean_machinery: 'ocean',
  sec_p0_coupled_oscillations: 'ocean',
  sec_p1_pacific: 'ocean',
  sec_p1_atlantic: 'ocean',
  sec_p1_indian: 'ocean',
  sec_p1_southern: 'ocean',
  sec_p1_arctic: 'ocean',
  sec_p3_indus_system: 'rivers',
  sec_p3_gbm_system: 'rivers',
  sec_p3_east_se_asia: 'rivers',
  sec_p3_global_references: 'rivers',
  sec_p0_hydrology_chokepoints: 'people',
  sec_p4_subcontinent_synthesis: 'people',
  sec_p2_mountain_passes: 'history',
};

export const LESSON_TOPIC: Record<string, LensKey> = {
  lesson_farakka: 'rivers',
  lesson_cauvery: 'rivers',
  lesson_sundarbans_slr: 'rivers',
  lesson_delhi_air: 'rain',
  lesson_odisha_cyclones: 'rain',
  lesson_punjab_rice_trap: 'biomes',
  lesson_jamshedpur_steel: 'people',
  lesson_ashoka_edicts: 'history',
  lesson_radcliffe_1947: 'history',
  lesson_states_reorganisation: 'history',
};

const MONSOON = 'Monsoon and rain';
const HEAT = 'Heat and cold';
const STORMS = 'Storms';
const HIGH = 'Winds high above';
const CHANGE = 'Changing climate';
const SPACE = 'Sun and space weather';

type Home = [topic: LensKey, heading?: string];
const at = (home: Home, ids: string): [string, Home][] => ids.split(' ').map((id) => [id, home]);

/** Every phenomenon and explainer has one home. Order of headings here is the order shown. */
const HOME: Record<string, Home> = Object.fromEntries([
  ...at(['rain', MONSOON], 'ph_western_disturbances ph_itcz_monsoon_trough ph_monsoon_onset_kerala ph_monsoon_break_active ph_mascarene_high ph_tibetan_high ph_cloudburst ph_mcs ph_mango_showers ph_blossom_showers ph_ne_monsoon_coromandel ph_imd_onset_protocol ph_mjo ph_bsiso ph_atmospheric_rivers ph_somali_findlater_jet monsoon convectional-rain orographic-rain rain-shadow'),
  ...at(['rain', HEAT], 'ph_heat_dome ph_loo ph_heat_wave_imd ph_cold_wave_imd ph_temperature_inversion ph_october_heat ph_urban_heat_island ph_wet_bulb_35c ph_heat_action_plan latitude continentality altitude adiabatic'),
  ...at(['rain', STORMS], 'ph_bomb_cyclone ph_derecho ph_rapid_intensification ph_fujiwhara_effect ph_norwesters_kalbaisakhi ph_tornado_twister ph_nio_cyclone_naming tropical-cyclone temperate-cyclones haz_nio_cyclones'),
  ...at(['rain', HIGH], 'ph_stwj ph_polar_front_jet ph_tropical_easterly_jet ph_polar_vortex ph_ssw ph_qbo ph_ao ph_nao ph_sam trade-winds westerlies polar-easterlies polar-front hadley-cell subtropical-high coriolis subsidence'),
  ...at(['rain', CHANGE], 'ph_climate_tipping_points ph_carbon_sinks ph_blue_carbon ph_15c_exceedance_2024 ph_arctic_amplification ph_permafrost_thaw ph_sea_level_rise'),
  ...at(['rain', SPACE], 'ph_milankovitch_cycles ph_solar_cycle_25 ph_cme ph_geomagnetic_storm ph_gannon_superstorm_2024 ph_aurora_ovation ph_chandler_wobble'),
  ...at(['ocean'], 'ph_volta_do_mar ph_subtropical_gyres ph_thermohaline_conveyor ph_amoc_weakening ph_gulf_stream ph_coastal_upwelling ph_peru_humboldt_upwelling ph_somali_current ph_nio_monsoon_reversal ph_benguela_nino ph_agulhas_leakage ph_indonesian_throughflow ph_acc_west_wind_drift ph_equatorial_counter_current ph_ocean_mean_temperature ph_enso ph_el_nino ph_la_nina ph_triple_dip_la_nina ph_oni_roni ph_el_nino_modoki ph_iod ph_equinoo ph_pdo ph_amo ph_marine_heatwaves ph_coral_bleaching ph_ocean_acidification ph_dead_zones_hypoxia cold-current warm-current'),
  ...at(['land', 'How the land is made'], 'plate-tectonics subduction convergent divergent transform ring-of-fire tsunami haz_volcanoes'),
  ...at(['land', 'When the ground moves'], 'ph_glof_south_lhonak ph_joshimath_subsidence ph_landslides_himalaya_wg haz_seismic_india haz_landslides'),
  ...at(['rivers'], 'river-floodplain tides-deltas haz_floods haz_drought'),
  ...at(['biomes', 'Soil'], 'soil-texture soil-profile soil-groups permafrost'),
]);

/** Kinds of explainer that sort themselves: every landform is Land, every crop is Soil & plants, and so on. */
const KIND_HOME = (id: string, kind: string): Home | null => {
  if (id.startsWith('landform-')) return ['land', 'Landforms, A to Z'];
  if (kind === 'crop') return ['biomes', 'What India grows, and why'];
  if (kind === 'biome') return ['biomes', 'What grows naturally'];
  if (kind === 'bloc') return ['people', 'Groups of countries'];
  if (id.startsWith('corr_')) return ['people', 'Trade corridors'];
  if (id.startsWith('cp_')) return ['people', 'Straits and canals trade depends on'];
  if (id.startsWith('exception-')) return ['rain', 'Places that break the rules'];
  return null;
};

/** The topic a story, phenomenon or explainer belongs to. */
export const topicOf = (id: string): LensKey | null => {
  const kind = conceptIndex().find((c) => c.id === id)?.kind ?? '';
  return LESSON_TOPIC[id] ?? HOME[id]?.[0] ?? KIND_HOME(id, kind)?.[0] ?? null;
};

export interface Idea {
  id: string;
  title: string;
}
export interface IdeaGroup {
  heading: string;
  ideas: Idea[];
}

/** Names as a student would look them up: no code, and no bracketed second name. */
const plain = (s: string) => s.replace(/ \((?:WRB|CRB|OSR|BIS[^)]*)\)/g, '');

/** A topic's ideas under their headings, A to Z until someone puts them in a teaching order. */
export function ideasFor(lens: LensKey, phenomena: readonly { id: string; name: string }[]): IdeaGroup[] {
  const groups = new Map<string, Idea[]>();
  if (lens === 'rain') for (const h of [MONSOON, HEAT, STORMS, HIGH, CHANGE, SPACE]) groups.set(h, []);
  if (lens === 'land') for (const h of ['How the land is made', 'When the ground moves']) groups.set(h, []);
  if (lens === 'biomes') for (const h of ['Soil', 'What India grows, and why']) groups.set(h, []);
  const put = (id: string, title: string, home: Home | null | undefined) => {
    if (home?.[0] !== lens) return;
    const h = home[1] ?? 'Ideas in this topic';
    groups.set(h, [...(groups.get(h) ?? []), { id, title: plain(title) }]);
  };
  for (const p of phenomena) put(p.id, p.name, HOME[p.id]);
  for (const c of conceptIndex()) put(c.id, c.title, HOME[c.id] ?? KIND_HOME(c.id, c.kind));
  return [...groups]
    .filter(([, ideas]) => ideas.length)
    .map(([heading, ideas]) => ({ heading, ideas: ideas.sort((a, b) => a.title.localeCompare(b.title)) }));
}

/* ── Straight to a view, in everyday words (search) ──────────────────────── */

export type MapTool = 'outline' | 'measure' | 'true_area' | 'mercator' | 'day_night' | 'names' | 'puzzle';

export interface Jump {
  id: string;
  title: string;
  /** Other words someone might type. */
  words: string;
  lens?: LensKey;
  view?: Partial<GlobeView>;
  fly?: Fly;
  /** Opens "More on …" at this fold. */
  fold?: string;
  tool?: MapTool;
}

const jump = (id: string, lens: LensKey, title: string, words: string, view: Partial<GlobeView> = {}, fly?: Fly, fold?: string): Jump => ({ id, lens, title, words, view, fly, fold });

export const JUMPS: readonly Jump[] = [
  jump('winter-rain', 'rain', 'Chennai’s winter rain', 'november north east northeast monsoon tamil nadu retreating', { month: 11 }, [13, 80.3, 2.3]),
  jump('summer-monsoon', 'rain', 'The summer monsoon', 'july south west southwest rain rainy season', { month: 7 }, INDIA),
  jump('warming', 'rain', 'A warming climate, since 1950', 'global warming temperature carbon dioxide co2 climate change', {}, undefined, 'more-modern'),
  jump('el-nino-india', 'ocean', 'El Niño and the monsoon', 'elnino drought pacific warm water weak rain', { enso: 'el_nino', atIndia: true }, INDIA),
  jump('la-nina', 'ocean', 'La Niña', 'lanina pacific cool water', { enso: 'la_nina' }),
  jump('ice-age', 'land', 'The Ice Age, with lower seas', 'glacial land bridge sundaland sea level', ageView('ice'), [5, 98, 2.6]),
  jump('india-island', 'land', 'When India was an island', 'continental drift gondwana dinosaurs moving plates', ageView(66)),
  jump('deccan-lava', 'land', 'The Deccan lava floods', 'deccan traps volcano 66 million years ago dinosaurs basalt', ageView(66)),
  jump('pangaea', 'land', 'Pangaea, 200 million years ago', 'pangea gondwana supercontinent joined continents', ageView(200)),
  jump('plates', 'land', 'Plates, volcanoes and earthquakes', 'tectonic boundaries fault lines quake ring of fire', {}),
  jump('black-soil', 'biomes', 'Black soil', 'regur cotton soil deccan vertisol clay', { cover: 'soil' }, [19.5, 77, 2]),
  jump('soils', 'biomes', 'Soils of the world', 'red soil laterite alluvial sandy earth ground', { cover: 'soil' }),
  jump('forests', 'biomes', 'Forests, deserts and grasslands', 'biomes vegetation jungle rainforest savanna plants trees', { cover: 'plants' }),
  jump('crops', 'biomes', 'Where India’s crops grow', 'farming agriculture rice wheat cotton sugarcane food', { cover: 'crops' }, [21, 80, 2.1]),
  jump('india-sells', 'people', 'Who India sells to', 'exports trade buyers customers', { side: 'sells' }),
  jump('india-buys', 'people', 'Who India buys from', 'imports trade oil suppliers', { side: 'buys' }),
  jump('ashoka', 'history', 'Ashoka’s empire, 268 BCE', 'maurya mauryan ancient edicts pillars', yearView(-267), [24.5, 81, 2.3]),
  jump('cholas', 'history', 'The Cholas, 1025', 'chola rajendra south india sea', yearView(1025), [24.5, 81, 2.3]),
  jump('sultanate', 'history', 'The Delhi Sultanate, 1325', 'tughlaq medieval', yearView(1325), [24.5, 81, 2.3]),
  jump('mughals', 'history', 'The Mughals, 1605', 'mughal akbar empire', yearView(1605), [24.5, 81, 2.3]),
  jump('british', 'history', 'British India, 1858', 'crown raj colonial company presidencies 1857', yearView(1858), [24.5, 81, 2.3]),
  jump('partition', 'history', 'Partition, 1947', 'radcliffe line independence pakistan bengal punjab', yearView(1947), [24.5, 81, 2.3]),
  { id: 'outline', title: 'Outline map', words: 'blank map political borders only plain practice', tool: 'outline' },
  { id: 'measure', title: 'Measure a distance', words: 'how far km kilometres ruler', tool: 'measure' },
  { id: 'true-area', title: 'Map with true areas', words: 'equal area projection real size greenland', tool: 'true_area' },
  { id: 'mercator', title: 'Mercator map', words: 'projection navigation', tool: 'mercator' },
  { id: 'day-night', title: 'Day and night', words: 'sunrise sunset time zone sun', tool: 'day_night' },
  { id: 'names', title: 'Names and lines on the map', words: 'labels borders cities switch off hide show layers', tool: 'names' },
  { id: 'puzzle', title: 'Daily puzzle', words: 'today mystery place game on this day', tool: 'puzzle' },
];


/* ── Also show, from other topics ────────────────────────────────────────── */

export const THEME_LAYERS: { key: EarthSystemLayer; label: string; lens: LensKey }[] = [
  { key: 'tectonics', label: 'Plates and volcanoes', lens: 'land' },
  { key: 'wind_belts', label: 'Winds', lens: 'rain' },
  { key: 'orographic', label: 'Rain shadows', lens: 'rain' },
  { key: 'ocean_currents', label: 'Ocean currents', lens: 'ocean' },
  { key: 'rivers_basins', label: 'Great rivers', lens: 'rivers' },
  { key: 'historical_chokepoints', label: 'Straits, passes and trade towns', lens: 'history' },
];
