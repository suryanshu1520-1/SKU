import type { LensKey } from './globeLenses';
import type { LatLon } from './globeMeasure';
import { haversineKm } from './globeAtlas';

/** What the globe does when a guess is checked: the answer is something seen, not only read. */
export interface GuessAct {
  fly?: [lat: number, lon: number, distance: number];
  month?: number;
  enso?: 'el_nino' | 'la_nina' | 'neutral';
  barrier?: 'western_ghats' | 'himalayas';
  river?: 'indus' | 'nile';
  biome?: number;
  layers?: ('tectonics' | 'wind_belts' | 'ocean_currents')[];
  projection?: 'equalArea' | 'mercator';
  measure?: [LatLon, LatLon];
}

export interface GuessQuestion {
  id: string;
  lens: LensKey | 'map';
  ask: string;
  options: [string, string, string];
  answer: 0 | 1 | 2;
  why: string;
  /** What to look at once the globe has moved. */
  look: string;
  act: GuessAct;
  /** Where it belongs: [lat, lon, km]. A reading of a place inside one of these ends with it. */
  near?: [lat: number, lon: number, km: number][];
  source_id: string;
}

export const GUESSES: GuessQuestion[] = [
  {
    // The first question anyone is asked: its answer is the month control itself
    id: 'chennai-november',
    lens: 'rain',
    ask: 'Most of India gets its heaviest rain around July. When does Chennai?',
    options: ['July', 'November', 'Spread evenly'],
    answer: 1,
    why: 'Summer winds cross the land before they reach Chennai, so they bring it less. In October and November the wind turns and comes off the Bay of Bengal, loaded with rain.',
    look: 'The month has moved to November and the winds have turned. Drag it yourself.',
    act: { month: 11, fly: [13, 80.3, 2.3], layers: ['wind_belts'] },
    near: [[13.05, 80.2, 120]],
    source_id: 'src_nasa_power_climatology',
  },
  {
    id: 'himalaya-volcanoes',
    lens: 'land',
    ask: 'The Himalaya is still rising, yet it has almost no volcanoes. Why?',
    options: ['The plates are pulling apart', 'Two continents are colliding', 'The range is too old'],
    answer: 1,
    why: 'India and Asia are both continental crust, too light to sink far. The crust crumples and thickens instead of melting its way up.',
    look: 'Follow the red line: volcano marks thin out along it.',
    act: { fly: [30, 84, 2], layers: ['tectonics'] },
    near: [[34, 76, 200], [30.5, 80, 280], [28, 85, 280], [27.8, 90, 250], [28.5, 94.5, 220]],
    source_id: 'src_usgs_tectonics_plate',
  },
  {
    id: 'new-ocean',
    lens: 'land',
    ask: 'Where on land could a new ocean open one day?',
    options: ['The Andes', 'The Himalaya', 'East Africa'],
    answer: 2,
    why: 'East Africa is being pulled apart along its Rift Valley. The Red Sea began the same way.',
    look: 'The Red Sea and the Rift Valley lakes line up.',
    act: { fly: [4, 37, 2.1], layers: ['tectonics'] },
    near: [[-3, 36, 800], [9, 40, 600], [20, 38.5, 700]],
    source_id: 'src_usgs_tectonics_plate',
  },
  {
    id: 'january-rain-belt',
    lens: 'rain',
    ask: 'It is January. Where has the tropical rain belt gone?',
    options: ['South of the equator', 'Over north India', 'It stays put all year'],
    answer: 0,
    why: 'The rain belt follows the overhead sun, which is south of the equator in January. Winds over most of India now blow from the land, and are dry.',
    look: 'The month is now January. Slide back to July and watch the arrows turn.',
    act: { month: 1, fly: [2, 78, 2.6], layers: ['wind_belts'] },
    near: [[9, 77, 350], [0, 78, 900]],
    source_id: 'src_ncert_india_physical',
  },
  {
    id: 'ghats-dry-side',
    lens: 'rain',
    ask: 'The south-west monsoon meets the Western Ghats. Which side gets less rain?',
    options: ['The sea side', 'The inland side', 'Both get the same'],
    answer: 1,
    why: 'Air climbs the sea side, cools and drops its rain. Coming down inland it warms and dries: a rain shadow.',
    look: 'The cross-section follows the air over the hills.',
    act: { month: 7, barrier: 'western_ghats', fly: [15, 75.5, 1.7] },
    near: [[18.5, 74, 180], [15, 74.8, 200], [12, 75.8, 180]],
    source_id: 'src_wmo_global_climatology',
  },
  {
    id: 'el-nino-water',
    lens: 'ocean',
    ask: 'In an El Niño, which way does the Pacific’s warm water shift?',
    options: ['West, towards Indonesia', 'It sinks where it is', 'East, towards South America'],
    answer: 2,
    why: 'The trade winds weaken, so warm water piled up near Indonesia moves back east. The rain goes with it: floods in Peru, drought in Indonesia.',
    look: 'The dial is on El Niño. Try La Niña and compare.',
    act: { enso: 'el_nino', layers: ['ocean_currents'] },
    near: [[0, -120, 3500], [0, -170, 3000], [-3, 120, 1000]],
    source_id: 'src_noaa_pmel_elnino',
  },
  {
    id: 'peru-fish',
    lens: 'ocean',
    ask: 'Cold water rises from the deep off Peru. What does it bring?',
    options: ['Plenty of fish', 'Heavy rain', 'Warm winters'],
    answer: 0,
    why: 'Deep water carries nutrients up into the light, where plankton feed on them and fish feed on plankton.',
    look: 'The cold current is the blue line along the coast.',
    act: { enso: 'neutral', fly: [-12, -82, 2.1], layers: ['ocean_currents'] },
    near: [[-8, -79.5, 500], [-14, -77, 500]],
    source_id: 'src_ph_noaa_upwelling',
  },
  {
    id: 'indus-or-brahmaputra',
    lens: 'rivers',
    ask: 'The Indus and the Brahmaputra both rise in Tibet. Which one reaches the Arabian Sea?',
    options: ['The Indus', 'The Brahmaputra', 'Both of them'],
    answer: 0,
    why: 'The Indus runs north-west and turns down through Pakistan to the Arabian Sea. The Brahmaputra runs east, bends round the Himalaya and ends in the Bay of Bengal.',
    look: 'The Indus is lit from its mouth to its source.',
    act: { river: 'indus', fly: [30, 73, 2.1] },
    near: [[31, 81, 250], [30, 71, 450], [29.3, 88, 250], [26.5, 92.5, 300]],
    source_id: 'src_ncert_india_physical',
  },
  {
    id: 'nile-flood',
    lens: 'rivers',
    ask: 'Egypt gets almost no rain. What made the Nile flood every summer?',
    options: ['Storms over the Sahara', 'Rain on the Ethiopian Highlands', 'Melting snow'],
    answer: 1,
    why: 'Summer monsoon rain in Ethiopia swells the Blue Nile, which carries water and silt north. Since 1970 the Aswan High Dam has held the flood back.',
    look: 'The Nile is lit. Its eastern branch climbs into Ethiopia.',
    act: { river: 'nile', fly: [17, 33, 2.4] },
    near: [[30.5, 31, 250], [26, 32.5, 350], [21, 31, 400], [11.5, 38, 350]],
    source_id: 'src_brit_nile_hydrology',
  },
  {
    id: 'ladakh-desert',
    lens: 'biomes',
    ask: 'Ladakh is a desert. What keeps the rain away?',
    options: ['A cold sea current', 'Sinking tropical air', 'Mountains in the way'],
    answer: 2,
    why: 'The Himalaya takes the monsoon’s rain first, so Ladakh sits in its rain shadow, high and cold.',
    look: 'The cross-section follows the air over the Himalaya.',
    act: { barrier: 'himalayas', fly: [31, 80, 1.9] },
    near: [[34.2, 77.6, 220]],
    source_id: 'src_ncert_india_physical',
  },
  {
    id: 'atacama-coast',
    lens: 'biomes',
    ask: 'Which desert lies beside the sea, dried by a cold current?',
    options: ['The Atacama', 'The Gobi', 'The Thar'],
    answer: 0,
    why: 'Cold water off Chile chills the air above it. Cool air stays low and holds little water, so fog forms but rain rarely does.',
    look: 'The desert is a thin strip along the coast.',
    act: { biome: 13, fly: [-22, -70, 2], layers: ['ocean_currents'] },
    near: [[-23.5, -69.8, 500]],
    source_id: 'src_noaa_amoc_ocean',
  },
  {
    id: 'malacca-closed',
    lens: 'history',
    ask: 'If the Strait of Malacca closed, which way would the biggest loaded tankers go?',
    options: ['Through the Sunda Strait', 'Through the Lombok Strait', 'Round the south of Australia'],
    answer: 1,
    why: 'Lombok is deep enough for them. Sunda is closer but too shallow for the largest ships.',
    look: 'Lombok is the gap just east of Bali.',
    act: { fly: [-5, 110, 1.9] },
    near: [[2.5, 101.3, 450], [-8.6, 115.8, 200]],
    source_id: 'src_eia_world_chokepoints',
  },
  {
    id: 'muziris-wind',
    lens: 'history',
    ask: 'Two thousand years ago, what carried ships straight from Arabia to Kerala?',
    options: ['The south-west monsoon wind', 'A steady warm current', 'Rowers, hugging the coast'],
    answer: 0,
    why: 'In summer the wind blows across the Arabian Sea towards India. In winter it turns round and blows them home.',
    look: 'It is July. The arrows point from Arabia to India.',
    act: { month: 7, fly: [13, 62, 2.2], layers: ['wind_belts'] },
    near: [[10.2, 76, 200], [14, 60, 900]],
    source_id: 'src_whe_periplus',
  },
  {
    id: 'greenland-india',
    lens: 'map',
    ask: 'Greenland looks bigger than India on many flat maps. Which is really bigger?',
    options: ['Greenland', 'India', 'About the same'],
    answer: 1,
    why: 'India covers about 33 lakh sq km and Greenland about 22 lakh. Many flat maps stretch land near the poles.',
    look: 'This map now keeps true areas. Compare them again.',
    act: { projection: 'equalArea', fly: [75, 20, 4.5] },
    source_id: 'src_factbook_areas',
  },
  {
    id: 'delhi-new-york',
    lens: 'map',
    ask: 'What does the shortest route from Delhi to New York pass near?',
    options: ['The Arctic', 'The middle of the Atlantic', 'Southern Europe'],
    answer: 0,
    why: 'On a sphere the shortest path arcs up past the Arctic Circle. Real flights stray from it for wind and closed airspace.',
    look: 'The solid line is the shortest. Switch to the globe and it straightens.',
    act: { measure: [[28.6, 77.2], [40.7, -74]], fly: [75, 2, 4.5] },
    source_id: 'src_usgs_map_projections',
  },
];

/** A topic's own questions, in the order they are asked. */
export const questionsFor = (lens: LensKey | 'map') => GUESSES.filter((q) => q.lens === lens);

/** The next one worth asking: not answered yet if there is one, otherwise simply the following one. */
export function nextQuestion(lens: LensKey | 'map', after?: string): GuessQuestion | null {
  const list = questionsFor(lens);
  const i = list.findIndex((q) => q.id === after);
  const onwards = [...list.slice(i + 1), ...list.slice(0, Math.max(0, i))];
  const done = readGuesses();
  return onwards.find((q) => done[q.id] === undefined) ?? onwards[0] ?? null;
}

/** The question that belongs to this point: the one whose area it sits deepest inside. */
export function guessNear(lat: number, lon: number): GuessQuestion | null {
  let best: GuessQuestion | null = null;
  let depth = 1;
  for (const q of GUESSES)
    for (const [a, b, km] of q.near ?? []) {
      const d = haversineKm(lat, lon, a, b) / km;
      if (d < depth) [best, depth] = [q, d];
    }
  return best;
}

const KEY = 'tark.globe.guesses';

export function readGuesses(): Record<string, number> {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

export function saveGuess(id: string, pick: number) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...readGuesses(), [id]: pick }));
  } catch {
    /* private mode */
  }
}
