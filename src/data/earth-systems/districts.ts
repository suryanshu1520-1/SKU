/**
 * District profiles for India. Values come from public/assets/globe/districts.json and outlines from
 * public/assets/globe/districts/<state>.json, both built by scripts/globe/build_district_profiles.py.
 * The wording and the Schedule listings and puzzles live here.
 */

export interface DistrictHealth {
  women_literate: number | null;
  improved_sanitation: number | null;
  institutional_births: number | null;
  stunted: number | null;
  wasted: number | null;
  underweight: number | null;
  women_anaemic: number | null;
}

export type DistrictTable = 'health' | 'water' | 'work' | 'crops' | 'jobs' | 'firms';

export interface DistrictTwin {
  code: number;
  /** Root-mean-square distance in standard deviations over the eight measures. */
  gap: number;
}

export interface District {
  code: number;
  name: string;
  state: string;
  at: [number, number];
  /** [south, north, west, east] of the outline. */
  box: [number, number, number, number];
  health: DistrictHealth | null;
  survey_period: string | null;
  water: { total: number; safe: number; semi_critical: number; critical: number; over_exploited: number; saline: number } | null;
  work: { days: number; wage: number; households: number } | null;
  crops: { name: string; ha: number; share: number }[] | null;
  /** Shares of people aged 15 and over (NEET: 15 to 29). Null where the survey's own error is too large. */
  jobs: {
    lfpr: number | null;
    ur: number | null;
    neet: number | null;
    women: number | null;
    /** The survey gives one figure for several districts: the others' codes, or names since dissolved. */
    with?: (number | string)[];
    /** Fewer than 250 households surveyed. */
    small?: boolean;
  } | null;
  /** Small businesses outside farming and construction; per_worker is value added in rupees a year. */
  firms: { count: number | null; workers: number | null; women: number; per_worker: number | null } | null;
  /** One District One Product listings. */
  products: string[] | null;
  /** Night-light brightness, latest year over first. */
  lights: number | null;
  twins: DistrictTwin[];
  /** A newer district: what it was cut from, and the tables that have no row for it. */
  cut_from?: number[];
  gaps?: DistrictTable[];
  /** Newer districts that have no row of their own in a table, so this one's row may include them. */
  also_covers?: Partial<Record<DistrictTable, number[]>>;
  /** Tables left out because the district has since lost over half its land, or was redrawn. */
  dropped?: DistrictTable[];
  lost_to?: number[];
  /** The official outline takes in land the surveys did not cover. */
  wider?: boolean;
}

export type MiddleKey = keyof DistrictHealth | 'days' | 'lfpr' | 'ur';

export interface DistrictData {
  meta: {
    states: Record<string, { file: string; middle: Record<MiddleKey, number | null> }>;
    twin_pool: number;
    /** Night lights: years compared, and the same ratio for all of India. */
    lights: { from: number; to: number; india: number };
    /** Standard deviation of each look-alike measure, in TWIN_MEASURES order. */
    spread: number[];
    literacy_stunting: { r: number; slope: number; intercept: number; points: number[] };
  };
  districts: District[];
}

/** One state's outlines: district code -> rings of lon, lat, lon, lat… */
export type StateOutlines = Record<string, number[][]>;

const cache = new Map<string, Promise<unknown>>();

function load<T>(path: string): Promise<T> {
  let p = cache.get(path) as Promise<T> | undefined;
  if (!p) {
    p = fetch(`/assets/globe/${path}`).then((r) => {
      if (!r.ok) throw new Error(`${path} ${r.status}`);
      return r.json() as Promise<T>;
    });
    // A failed download can be tried again on the next tap
    p.catch(() => cache.delete(path));
    cache.set(path, p);
  }
  return p;
}

export const loadDistricts = () => load<DistrictData>('districts.json');

/** Name, state, latitude, longitude: all the search box needs (build_district_names.py). */
export type DistrictNameRow = [name: string, state: string, lat: number, lon: number];

export const loadDistrictNames = () => load<{ districts: DistrictNameRow[] }>('district_names.json').then((d) => d.districts);

function inRing(lon: number, lat: number, r: number[]) {
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    if (r[i + 1] > lat !== r[j + 1] > lat && lon < ((r[j] - r[i]) * (lat - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) inside = !inside;
  }
  return inside;
}

export const inOutline = (rings: number[][], lat: number, lon: number) => rings.some((r) => inRing(lon, lat, r));

/** Districts whose bounding box holds the point: the only ones whose outlines need checking. */
export function candidates(data: DistrictData, lat: number, lon: number): District[] {
  return data.districts.filter(({ box: [s, n, w, e] }) => lat >= s && lat <= n && lon >= w && lon <= e);
}

export interface FoundDistrict {
  data: DistrictData;
  d: District;
  rings: number[][];
}

/** The district at a point, loading only the outlines of the states it could be in. */
export async function findDistrict(lat: number, lon: number): Promise<FoundDistrict | null> {
  if (lat < 6 || lat > 38 || lon < 68 || lon > 98) return null;
  const data = await loadDistricts();
  const near = candidates(data, lat, lon);
  const files = [...new Set(near.map((d) => data.meta.states[d.state].file))];
  const shapes = Object.assign({}, ...(await Promise.all(files.map((f) => load<StateOutlines>(`districts/${f}.json`))))) as StateOutlines;
  const d = near.find((x) => inOutline(shapes[x.code], lat, lon));
  return d ? { data, d, rings: shapes[d.code] } : null;
}

export const districtByCode = (data: DistrictData, code: number) => data.districts.find((d) => d.code === code) ?? null;

/** The middle value across a state's districts, or null where fewer than five have one. Derived, not a published average. */
export const stateMiddle = (data: DistrictData, state: string, key: MiddleKey): number | null => data.meta.states[state]?.middle[key] ?? null;

export const TWIN_MEASURES = [
  'women who can read',
  'homes with a proper toilet',
  'births in a health facility',
  'children too short for their age',
  'children too thin for their height',
  'children underweight',
  'women with anaemia',
  'groundwater blocks over-drawn',
];

export function twinValues(d: District): number[] | null {
  const h = d.health;
  if (!h || !d.water) return null;
  const v = [h.women_literate, h.improved_sanitation, h.institutional_births, h.stunted, h.wasted, h.underweight, h.women_anaemic, (100 * d.water.over_exploited) / d.water.total];
  return v.some((x) => x === null) ? null : (v as number[]);
}

/** The measure on which two look-alikes sit furthest apart, scaled by how much districts vary on it. */
export function twinDifference(data: DistrictData, d: District, twin: District) {
  const mine = twinValues(d);
  const theirs = twinValues(twin);
  if (!mine || !theirs) return null;
  let i = 0;
  const gap = (k: number) => Math.abs(mine[k] - theirs[k]) / data.meta.spread[k];
  for (let k = 1; k < mine.length; k++) if (gap(k) > gap(i)) i = k;
  return { measure: TWIN_MEASURES[i], here: mine[i], there: theirs[i] };
}

// ── How it is governed ──
// The orders name districts as they were in 1950, 1975, 1977, 2003, 2007 and 2018. Matching them to today's
// districts is our reading, so the wording says "listed", and says so where a match is not safe.
const FIFTH_WHOLE = new Set([
  // Odisha
  365, 373, 363, 370, 366, 364,
  // Jharkhand (Khunti was cut from Ranchi)
  339, 606, 336, 331, 342, 335, 327, 343, 341, 340, 326, 337, 333,
  // Chhattisgarh: Surguja, Koria, Bastar and Dantewada as they were in 2003, with Kanker, Korba and Jashpur
  389, 648, 649, 384, 760, 374, 643, 637, 376, 642, 636, 381, 383, 380,
  // Madhya Pradesh (Alirajpur was cut from Jhabua)
  412, 639, 415, 404, 393,
  // Himachal Pradesh, Gujarat, Rajasthan
  21, 19, 444, 88, 99, 629,
]);
const FIFTH_PART: Record<number, string> = {
  371: 'Kuchinda tahsil',
  361: 'Keonjhar, Telkoi, Champua and Barbil tahsils',
  359: 'Khondmals, Balliguda and G. Udayagiri tahsils',
  353: 'R. Udayagiri tahsil, with Guma and Rayagada blocks',
  354: 'most of Surada tahsil',
  358: 'Thuamul Rampur and Lanjigarh blocks',
  346: 'Nilgiri block',
  338: 'Rabda and Bakoria panchayats of Satbarwa block',
  328: 'Bhandaria block',
  330: 'Sunderpahari and Boarijor blocks',
  375: 'the Kota revenue circle',
  734: 'the Marwahi and Gaurela blocks',
  386: 'Dharamjaigarh, Gharghoda, Tamnar, Lailunga and Kharsia blocks',
  646: 'Dondi block',
  761: 'Chowki, Manpur and Mohla blocks',
  645: 'Gariaband, Mainpur and Chhura blocks',
  377: 'Nagri (Sihawa) block',
  403: 'Sardarpur, Dhar, Kukshi, Dharampuri, Gandhwani and Manawar tahsils',
  414: 'Bhagwanpura, Segaon, Bhikangaon, Jhirniya, Khargone and Maheshwar tahsils',
  405: 'Khalwa block',
  397: 'Khaknar block',
  423: 'Sailana and Bajna tahsils',
  394: 'Bhainsdehi and Shahpur tahsils and most of Betul tahsil',
  428: 'Lakhnadon, Ghansaur and Kurai tahsils',
  392: 'Baihar tahsil',
  409: 'Kesla block',
  390: 'Pushprajgarh, Anuppur, Jaithari and Kotma tahsils',
  429: 'Jaitpur, Sohagpur and Jaisinghnagar tahsils',
  436: 'Pali block',
  433: 'Kusmi block',
  431: 'Karahal block',
  399: 'Tamia and Jamai tahsils, Harrai block, Bichhua tahsil and other villages',
  785: 'villages in the old Pandhurna tahsil',
  16: 'Pangi tehsil and Bharmour sub-tehsil',
  459: 'Mahuva, Mandvi, Mangrol and Bardoli among its talukas',
  641: 'Uchchhal, Vyara, Nizar, Songadh and Valod talukas',
  442: 'Valia and Jhagadia talukas',
  452: 'Dediapada, Sagbara and Nandod talukas and Tilakwada',
  462: 'Dharampur, Pardi and Umbergaon talukas',
  453: 'Bansda and Chikhli talukas',
  445: 'Jhalod, Dahod, Limkheda and Devgadh Baria talukas',
  669: 'Santrampur taluka',
  668: 'Chhota Udepur and Naswadi talukas',
  458: 'Khedbrahma and Vijaynagar talukas',
  672: 'Bhiloda and Meghraj talukas',
  117: 'Kotra, Jhadol, Kherwara, Rishabhdeo and Gogunda tehsils, Girwa block and other villages',
  777: 'Salumbar, Sarada and Lasadia tehsils',
  112: 'villages in Kumbhalgarh and Nathdwara tehsils',
  95: 'villages in Bari Sadri tehsil',
  111: 'villages in Bali tehsil',
  115: 'Abu Road tehsil and villages in Pindwara tehsil',
};
// Maharashtra's order lists tahsils; the copy we have is incomplete, so only the districts are named
const FIFTH_SOME = new Set([497, 665, 487, 474, 486, 478, 466, 490, 485, 468, 500, 475, 473]);
// Andhra Pradesh and Telangana: the 1950 orders list villages of the districts of that time
const FIFTH_VILLAGES = new Set([501, 680, 684, 699, 694, 720, 687, 688, 522, 690, 509, 519, 743, 521, 520, 744, 745, 505, 746, 791, 523, 748, 517, 790]);
const FIFTH_STATES = new Set(['Andhra Pradesh', 'Telangana', 'Chhattisgarh', 'Madhya Pradesh', 'Jharkhand', 'Gujarat', 'Himachal Pradesh', 'Maharashtra', 'Odisha', 'Rajasthan']);

const SIXTH: Record<number, string> = {
  274: 'Khasi Hills', 279: 'Khasi Hills', 740: 'Khasi Hills', 658: 'Khasi Hills', 276: 'Khasi Hills',
  275: 'Jaintia Hills', 657: 'Jaintia Hills',
  273: 'Garo Hills', 656: 'Garo Hills', 277: 'Garo Hills', 663: 'Garo Hills', 278: 'Garo Hills',
  299: 'North Cachar Hills (Dima Hasao)', 292: 'Karbi Anglong', 710: 'Karbi Anglong',
};
const BODOLAND = new Set([294, 612, 616, 617, 756]);
/** Articles that give a north-eastern hill state its own terms, outside both Schedules. */
const OWN_ARTICLE: Record<string, string> = { Nagaland: '371A', Manipur: '371C', Sikkim: '371F', 'Arunachal Pradesh': '371H', Mizoram: '371G' };

export function governance(d: District): { text: string; source_id: string } {
  const sixth = 'src_sixth_schedule';
  if (SIXTH[d.code]) return { text: `Within the ${SIXTH[d.code]} autonomous district, which has its own elected council under the Sixth Schedule.`, source_id: sixth };
  if (BODOLAND.has(d.code)) return { text: 'In the Bodoland region, which has its own elected council under the Sixth Schedule.', source_id: sixth };
  if (d.code === 264) return { text: 'Home to two autonomous councils under the Sixth Schedule: Lai and Chakma.', source_id: sixth };
  if (d.code === 267) return { text: 'Home to the Mara autonomous council under the Sixth Schedule.', source_id: sixth };
  if (d.state === 'Tripura') return { text: 'Tripura’s tribal areas have their own council under the Sixth Schedule. It follows villages, not districts, so we do not say how much of this district it covers.', source_id: sixth };
  if (OWN_ARTICLE[d.state]) return { text: `Under neither the Fifth nor the Sixth Schedule. ${d.state} has its own provisions in Article ${OWN_ARTICLE[d.state]}.`, source_id: 'src_constitution_art3_art371' };

  const fifth =
    d.state === 'Rajasthan' ? 'src_fifth_rajasthan_2018' : d.state === 'Madhya Pradesh' || d.state === 'Chhattisgarh' ? 'src_fifth_2003' : 'src_fifth_schedule_areas';
  if (FIFTH_WHOLE.has(d.code)) return { text: 'The whole district is listed as a Scheduled Area under the Fifth Schedule.', source_id: fifth };
  if (FIFTH_PART[d.code]) return { text: `Part of it is listed as a Scheduled Area under the Fifth Schedule: ${FIFTH_PART[d.code]}.`, source_id: fifth };
  if (FIFTH_SOME.has(d.code)) return { text: 'Part of it is listed as a Scheduled Area under the Fifth Schedule.', source_id: fifth };
  if (FIFTH_VILLAGES.has(d.code))
    return { text: 'Its older district had Scheduled Areas under the Fifth Schedule. The order lists villages as they were in 1950, so we do not say how much of today’s district is covered.', source_id: fifth };
  if (FIFTH_STATES.has(d.state)) return { text: 'No part of it is listed as a Scheduled Area.', source_id: fifth };
  return { text: `${d.state} has no Scheduled Areas under the Fifth Schedule.`, source_id: fifth };
}

const TABLE_NAME: Record<DistrictTable, string> = { health: 'health survey', water: 'groundwater table', work: 'MGNREGA table', crops: 'crop table', jobs: 'jobs survey', firms: 'business survey' };

export function listOf(items: string[]) {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** When a district's figures were collected for a different shape on the map, say so. */
export function splitNote(data: DistrictData, d: District): string | null {
  const names = (codes: number[]) => listOf(codes.map((c) => districtByCode(data, c)?.name ?? '').filter(Boolean));
  const tables = (t: DistrictTable[]) => listOf(t.map((k) => TABLE_NAME[k]));
  const out: string[] = [];
  if (d.state === 'Delhi') return 'Delhi redrew all its districts in December 2025. Older figures no longer fit them, so we leave them out.';
  if (d.code === 522 || d.code === 686) out.push('Warangal and Hanumakonda were redrawn in 2021, so the older health figures no longer fit and are left out.');
  else if (d.state === 'Rajasthan' && d.dropped) out.push(`Rajasthan undid nine new districts in December 2024 and ${d.name} got land back. The jobs and business surveys used the old borders, so we leave them out.`);
  else if (d.dropped) out.push(`${d.name} has given over half its old area to ${names(d.lost_to ?? [])}. The ${tables(d.dropped)} still ${d.dropped.length > 1 ? 'describe' : 'describes'} the old shape, so we leave ${d.dropped.length > 1 ? 'them' : 'it'} out.`);
  if (d.cut_from && d.gaps) out.push(`${d.name} is a newer district, cut from ${names(d.cut_from)}. The ${tables(d.gaps)} ${d.gaps.length > 1 ? 'have' : 'has'} no row for it, so it has no figure of its own there.`);
  const kids = d.also_covers;
  if (kids?.health) out.push(`Health figures here are for the older, larger ${d.name}, before ${names(kids.health)} ${kids.health.length > 1 ? 'were' : 'was'} cut from it.`);
  const rest = (['water', 'work', 'crops', 'jobs', 'firms'] as const).filter((k) => kids?.[k]);
  if (rest.length) out.push(`The ${tables(rest)} ${rest.length > 1 ? 'have' : 'has'} no separate row for ${names([...new Set(rest.flatMap((k) => kids![k]!))])}, so the figures here may include land that has since moved.`);
  if (d.code === 9 || d.code === 6) out.push('Ladakh was divided into more districts in April 2026. Their outlines are not published yet, so this is the older shape.');
  if (d.wider) out.push('The outline follows the official map of India. The figures cover only the part that was surveyed.');
  if (d.code === 568) out.push('Chennai was enlarged in 2018. Its health figures may describe the older, smaller district.');
  return out.length ? out.join(' ') : null;
}

/** The districts that share one survey figure with this one. */
export function sharedWith(data: DistrictData, d: District): string | null {
  const w = d.jobs?.with;
  if (!w) return null;
  if (w.length > 5) return `one figure for ${w.length + 1} districts together`;
  return w.length ? `one figure together with ${listOf(w.map((x) => (typeof x === 'string' ? x : districtByCode(data, x)?.name ?? '')).filter(Boolean))}` : null;
}

/** 2,04,329 -> "about 2 lakh". Survey estimates are not exact enough for more. */
export function aboutCount(n: number) {
  if (n >= 1e5) return `about ${(n / 1e5).toFixed(n < 1e6 ? 1 : 0).replace(/\.0$/, '')} lakh`;
  return `about ${(Math.round(n / 1000) * 1000).toLocaleString('en-IN')}`;
}

export const DISTRICT_SOURCE_IDS = [
  'src_nfhs5_districts', 'src_plfs_2025', 'src_mgnrega_2025_26', 'src_asuse_2025', 'src_odop_2025', 'src_viirs_nightlights',
  'src_crop_seasons_des', 'src_cgwb_2025', 'src_lgd_districts',
];

// ── Find the exception ──

export interface ExceptionPuzzle {
  id: string;
  pattern: string;
  question: string;
  chart: 'literacy_stunting' | 'punjab_rice_water';
  xLabel: string;
  yLabel: string;
  /** Short words for the two numbers when they sit under a district's name. */
  xShort: string;
  yShort: string;
  /** District codes offered, and the one furthest from the line. */
  choices: number[];
  answer: number;
  reveal: string;
  why: string[];
  /** An exam-style prompt written by us, not a past question. */
  write: string;
  source_ids: string[];
}

export const EXCEPTION_PUZZLES: ExceptionPuzzle[] = [
  {
    id: 'ex_west_khasi',
    pattern: 'Across India, districts where more women can read tend to have fewer children who are too short for their age (stunted).',
    question: 'One of these has far more stunting than its literacy would suggest. Which?',
    chart: 'literacy_stunting',
    xLabel: 'Women who can read, %',
    yLabel: 'Children stunted, %',
    xShort: 'read',
    yShort: 'stunted',
    choices: [279, 36, 362, 364],
    answer: 279,
    reveal: '87% of women can read, yet 59% of children under five are stunted. Of 706 districts, none sits further above the line.',
    why: [
      'Food: a study in West Khasi Hills found only about 1 household in 5 was food secure, despite a rich variety of local foods.',
      'Care: 42% of births here took place in a health facility.',
      'So reading alone may not be enough when food and care are short. These are leads to test, not proof of cause.',
    ],
    write: 'Female literacy is necessary but not sufficient for child nutrition. Discuss with examples.',
    source_ids: ['src_nfhs5_districts', 'src_chyne_2017_khasi'],
  },
  {
    id: 'ex_muktsar',
    pattern: 'In Punjab, districts that give more of their cropped land to rice tend to have more blocks where groundwater is over-drawn.',
    question: 'One of these grows a lot of rice, yet has no over-drawn block. Which?',
    chart: 'punjab_rice_water',
    xLabel: 'Rice, % of cropped area',
    yLabel: 'Blocks over-drawn, %',
    xShort: 'rice',
    yShort: 'over-drawn',
    choices: [41, 39, 38, 36],
    answer: 39,
    reveal: 'Rice covers 42% of its cropped area, yet all 4 of its blocks are rated safe.',
    why: [
      'Too much water, not too little: a study found groundwater rising about half a metre a year in Lambi and Malout blocks between 2005 and 2011.',
      'The same study describes that shallow groundwater as saline, with fields waterlogged.',
      '“Safe” compares water drawn with water refilled. It does not mean the water is good, or that farms are fine.',
    ],
    write: 'Punjab’s groundwater problem is not one problem but two. Explain.',
    source_ids: ['src_cgwb_2025', 'src_crop_seasons_des', 'src_surinaidu_2016_muktsar'],
  },
  {
    id: 'ex_jagatsinghapur',
    pattern: 'Across India, districts where more women can read tend to have fewer children who are too short for their age (stunted).',
    question: 'One of these does much better than its literacy would suggest. Which?',
    chart: 'literacy_stunting',
    xLabel: 'Women who can read, %',
    yLabel: 'Children stunted, %',
    xShort: 'read',
    yShort: 'stunted',
    choices: [28, 355, 363, 278],
    answer: 355,
    reveal: '13% of children under five are stunted. The line would predict about 29% for a district where 85% of women can read.',
    why: [
      'Odisha is one of four states studied for cutting stunting between 2006 and 2016. Better household conditions, health and nutrition services, and mothers’ own health explained much of the change.',
      'That is state-wide evidence. It does not say why this district does better than Koraput in the same state, where 43% of children are stunted.',
      'What would you check first: income, services, or who lives where?',
    ],
    write: 'State averages hide more than they show. Illustrate with child nutrition in Odisha.',
    source_ids: ['src_nfhs5_districts', 'src_avula_2022_stunting'],
  },
];

export interface PuzzleChart {
  points: number[];
  slope: number;
  intercept: number;
  xy: (d: District) => [number, number] | null;
}

function riceWater(d: District): [number, number] | null {
  if (!d.crops || !d.water) return null;
  return [d.crops.find((c) => c.name === 'Rice')?.share ?? 0, (100 * d.water.over_exploited) / d.water.total];
}

export function puzzleChart(data: DistrictData, chart: ExceptionPuzzle['chart']): PuzzleChart {
  if (chart === 'literacy_stunting') {
    const { points, slope, intercept } = data.meta.literacy_stunting;
    return {
      points,
      slope,
      intercept,
      xy: (d) => (d.health && d.health.women_literate !== null && d.health.stunted !== null ? [d.health.women_literate, d.health.stunted] : null),
    };
  }
  const pts = data.districts.filter((d) => d.state === 'Punjab').map(riceWater).filter((p): p is [number, number] => p !== null);
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p[0], 0) / n;
  const my = pts.reduce((s, p) => s + p[1], 0) / n;
  const slope = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
  return { points: pts.flat(), slope, intercept: my - slope * mx, xy: riceWater };
}

export function dailyException(date: Date): number {
  // One a day in turn, by the student's own calendar day
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000) % EXCEPTION_PUZZLES.length;
}
