import { INDIA_CORE_SAMPLES } from './coreSampleIndia';
import { AUTHORED_LESSON_IDS, LESSON_BY_ID } from './lessons/index';
import { PHENOMENA_BY_ID } from './phenomenaCatalogue';

export type NewsPlacePinTargetKind = 'lesson' | 'core_sample' | 'phenomenon' | 'atlas';

export interface BriefHeadlineItem {
  id?: string;
  headline: string;
  summary?: string;
  regions?: string[];
  tags?: string[];
  published_at?: string;
}

export interface NewsPlacePin {
  pin_id: string;
  brief_item_id?: string;
  headline: string;
  place_name: string;
  lat: number;
  lon: number;
  iso3?: string;
  target_kind: NewsPlacePinTargetKind;
  target_id: string;
  matched_terms: string[];
}

interface GazetteerEntry {
  id: string;
  place_name: string;
  aliases: string[];
  lat: number;
  lon: number;
  iso3?: string;
  target_kind: NewsPlacePinTargetKind;
  target_id: string;
}

/**
 * Deterministic, timeless geographic gazetteer mapping Indian states, cities, rivers,
 * maritime chokepoints, countries, and Earth-system hazards to verified globe targets.
 */
export const NEWS_GAZETTEER: readonly GazetteerEntry[] = [
  // === Core Samples, Cities & Indian States ===
  {
    id: 'gz_delhi',
    place_name: 'Delhi-NCR',
    aliases: ['delhi', 'new delhi', 'ncr', 'caqm', 'yamuna'],
    lat: 28.614,
    lon: 77.209,
    iso3: 'IND',
    target_kind: 'lesson',
    target_id: 'lesson_delhi_air',
  },
  {
    id: 'gz_punjab',
    place_name: 'Punjab (Sutlej–Beas Doab)',
    aliases: ['punjab', 'amritsar', 'ludhiana', 'chandigarh', 'stubble burning', 'paddy msp'],
    lat: 31.15,
    lon: 75.34,
    iso3: 'IND',
    target_kind: 'lesson',
    target_id: 'lesson_punjab_rice_trap',
  },
  {
    id: 'gz_farakka',
    place_name: 'Farakka & Murshidabad',
    aliases: ['farakka', 'murshidabad', 'hooghly', 'padma', 'ganga water treaty'],
    lat: 24.805,
    lon: 87.934,
    iso3: 'IND',
    target_kind: 'lesson',
    target_id: 'lesson_farakka',
  },
  {
    id: 'gz_sundarbans',
    place_name: 'Sundarbans Delta',
    aliases: ['sundarbans', 'sagar island', 'blue carbon', 'mangrove'],
    lat: 21.95,
    lon: 88.85,
    iso3: 'IND',
    target_kind: 'lesson',
    target_id: 'lesson_sundarbans_slr',
  },
  {
    id: 'gz_kolkata',
    place_name: 'Kolkata & West Bengal',
    aliases: ['kolkata', 'west bengal', 'haldia', 'kalbaisakhi'],
    lat: 22.573,
    lon: 88.364,
    iso3: 'IND',
    target_kind: 'core_sample',
    target_id: 'cs_sundarbans_bengal_estuary',
  },
  {
    id: 'gz_cauvery',
    place_name: 'Kaveri Basin (Karnataka–Tamil Nadu)',
    aliases: ['kaveri', 'cauvery', 'kodagu', 'thanjavur', 'mettur', 'cwma'],
    lat: 11.4,
    lon: 77.7,
    iso3: 'IND',
    target_kind: 'lesson',
    target_id: 'lesson_cauvery',
  },
  {
    id: 'gz_bengaluru',
    place_name: 'Bengaluru (Karnataka)',
    aliases: ['bengaluru', 'bangalore', 'karnataka'],
    lat: 12.972,
    lon: 77.595,
    iso3: 'IND',
    target_kind: 'core_sample',
    target_id: 'cs_cauvery_south',
  },
  {
    id: 'gz_chennai',
    place_name: 'Chennai & Tamil Nadu',
    aliases: ['chennai', 'tamil nadu', 'coromandel', 'ennore'],
    lat: 13.083,
    lon: 80.271,
    iso3: 'IND',
    target_kind: 'phenomenon',
    target_id: 'ph_ne_monsoon_coromandel',
  },
  {
    id: 'gz_odisha',
    place_name: 'Odisha & Mahanadi Delta',
    aliases: ['odisha', 'bhubaneswar', 'paradip', 'mahanadi', 'chilika', 'puri'],
    lat: 20.296,
    lon: 85.825,
    iso3: 'IND',
    target_kind: 'lesson',
    target_id: 'lesson_odisha_cyclones',
  },
  {
    id: 'gz_jamshedpur',
    place_name: 'Jamshedpur & Chota Nagpur',
    aliases: ['jamshedpur', 'jharkhand', 'singhbhum', 'chota nagpur', 'damodar', 'jharia'],
    lat: 22.805,
    lon: 86.203,
    iso3: 'IND',
    target_kind: 'lesson',
    target_id: 'lesson_jamshedpur_steel',
  },
  {
    id: 'gz_mumbai',
    place_name: 'Mumbai & Vidarbha (Maharashtra)',
    aliases: ['mumbai', 'maharashtra', 'vidarbha', 'nagpur', 'jnpa', 'konkan', 'godavari'],
    lat: 19.076,
    lon: 72.878,
    iso3: 'IND',
    target_kind: 'core_sample',
    target_id: 'cs_deccan_vidarbha_mumbai',
  },
  {
    id: 'gz_kutch',
    place_name: 'Kutch, Ahmedabad & Gujarat',
    aliases: ['kutch', 'bhuj', 'kandla', 'mundra', 'ahmedabad', 'gujarat', 'sir creek', 'narmada'],
    lat: 23.242,
    lon: 69.667,
    iso3: 'IND',
    target_kind: 'core_sample',
    target_id: 'cs_kutch_thar_arid',
  },
  {
    id: 'gz_rajasthan',
    place_name: 'Rajasthan & Thar Desert',
    aliases: ['rajasthan', 'jaipur', 'jaisalmer', 'jodhpur', 'thar', 'aravalli', 'luni'],
    lat: 26.912,
    lon: 75.787,
    iso3: 'IND',
    target_kind: 'core_sample',
    target_id: 'cs_kutch_thar_arid',
  },
  {
    id: 'gz_ladakh_kashmir',
    place_name: 'Kashmir & Ladakh (Indus Headwaters)',
    aliases: ['ladakh', 'leh', 'kashmir', 'srinagar', 'indus waters treaty', 'jhelum', 'chenab', 'indus'],
    lat: 34.153,
    lon: 77.577,
    iso3: 'IND',
    target_kind: 'core_sample',
    target_id: 'cs_kashmir_ladakh_himalaya',
  },
  {
    id: 'gz_uttarakhand',
    place_name: 'Uttarakhand & Joshimath',
    aliases: ['joshimath', 'uttarakhand', 'dehradun', 'chamoli', 'kalapani'],
    lat: 30.55,
    lon: 79.56,
    iso3: 'IND',
    target_kind: 'phenomenon',
    target_id: 'ph_joshimath_subsidence',
  },
  {
    id: 'gz_sikkim_teesta',
    place_name: 'Sikkim & Teesta Basin',
    aliases: ['sikkim', 'gangtok', 'south lhonak', 'teesta', 'glof'],
    lat: 27.91,
    lon: 88.2,
    iso3: 'IND',
    target_kind: 'phenomenon',
    target_id: 'ph_glof_south_lhonak',
  },
  {
    id: 'gz_assam_ne',
    place_name: 'Assam, Brahmaputra & Northeast',
    aliases: ['assam', 'guwahati', 'brahmaputra', 'meghalaya', 'shillong', 'manipur', 'imphal', 'arunachal', 'nagaland', 'mizoram', 'tripura'],
    lat: 26.145,
    lon: 91.736,
    iso3: 'IND',
    target_kind: 'core_sample',
    target_id: 'cs_northeast_assam',
  },
  {
    id: 'gz_kerala_wayanad',
    place_name: 'Kerala & Wayanad (Western Ghats)',
    aliases: ['kerala', 'kochi', 'wayanad', 'western ghats', 'thiruvananthapuram', 'monsoon onset'],
    lat: 11.46,
    lon: 76.13,
    iso3: 'IND',
    target_kind: 'phenomenon',
    target_id: 'ph_landslides_himalaya_wg',
  },
  {
    id: 'gz_bihar_patna',
    place_name: 'Bihar & Middle Ganga',
    aliases: ['bihar', 'patna', 'kosi', 'ganga', 'gandak'],
    lat: 25.594,
    lon: 85.138,
    iso3: 'IND',
    target_kind: 'lesson',
    target_id: 'lesson_ashoka_edicts',
  },
  {
    id: 'gz_andhra_telangana',
    place_name: 'Andhra Pradesh & Telangana (Krishna–Godavari)',
    aliases: ['andhra pradesh', 'telangana', 'hyderabad', 'visakhapatnam', 'krishna river', 'polavaram', 'states reorganisation'],
    lat: 17.385,
    lon: 78.487,
    iso3: 'IND',
    target_kind: 'lesson',
    target_id: 'lesson_states_reorganisation',
  },
  {
    id: 'gz_andaman_lakshadweep',
    place_name: 'Andaman, Nicobar & Lakshadweep',
    aliases: ['andaman', 'nicobar', 'port blair', 'lakshadweep', 'kavaratti'],
    lat: 11.623,
    lon: 92.726,
    iso3: 'IND',
    target_kind: 'lesson',
    target_id: 'lesson_indian_ocean_ports',
  },

  // === Maritime Chokepoints & Strategic Ports ===
  {
    id: 'gz_hormuz',
    place_name: 'Strait of Hormuz & Chabahar',
    aliases: ['hormuz', 'chabahar', 'persian gulf', 'instc', 'bandar abbas', 'iran'],
    lat: 26.56,
    lon: 56.25,
    iso3: 'IRN',
    target_kind: 'lesson',
    target_id: 'lesson_hormuz',
  },
  {
    id: 'gz_red_sea_suez',
    place_name: 'Red Sea, Bab el-Mandeb & Suez',
    aliases: ['red sea', 'bab el-mandeb', 'suez', 'imec', 'egypt', 'cairo'],
    lat: 12.6,
    lon: 43.3,
    iso3: 'EGY',
    target_kind: 'lesson',
    target_id: 'lesson_hormuz',
  },
  {
    id: 'gz_malacca_sabang',
    place_name: 'Malacca Strait & Sabang',
    aliases: ['malacca', 'sabang', 'singapore', 'indonesia', 'quad', 'indo-pacific'],
    lat: 2.5,
    lon: 101.2,
    iso3: 'SGP',
    target_kind: 'lesson',
    target_id: 'lesson_indian_ocean_ports',
  },
  {
    id: 'gz_hambantota_lanka',
    place_name: 'Hambantota & Sri Lanka',
    aliases: ['hambantota', 'colombo', 'sri lanka', 'trincomalee'],
    lat: 6.12,
    lon: 81.12,
    iso3: 'LKA',
    target_kind: 'lesson',
    target_id: 'lesson_indian_ocean_ports',
  },
  {
    id: 'gz_gwadar_pak',
    place_name: 'Gwadar & Pakistan',
    aliases: ['gwadar', 'cpec', 'pakistan', 'lahore', 'karachi', 'radcliffe'],
    lat: 25.12,
    lon: 62.33,
    iso3: 'PAK',
    target_kind: 'lesson',
    target_id: 'lesson_radcliffe_1947',
  },

  // === South Asia & Major Global Countries (Atlas) ===
  {
    id: 'gz_bangladesh',
    place_name: 'Bangladesh',
    aliases: ['bangladesh', 'dhaka', 'teesta treaty', 'chittagong', 'bay of bengal'],
    lat: 23.81,
    lon: 90.413,
    iso3: 'BGD',
    target_kind: 'atlas',
    target_id: 'BGD',
  },
  {
    id: 'gz_nepal',
    place_name: 'Nepal',
    aliases: ['nepal', 'kathmandu', 'kalapani', 'sugauli'],
    lat: 27.717,
    lon: 85.324,
    iso3: 'NPL',
    target_kind: 'atlas',
    target_id: 'NPL',
  },
  {
    id: 'gz_bhutan',
    place_name: 'Bhutan',
    aliases: ['bhutan', 'thimphu'],
    lat: 27.473,
    lon: 89.639,
    iso3: 'BTN',
    target_kind: 'atlas',
    target_id: 'BTN',
  },
  {
    id: 'gz_maldives',
    place_name: 'Maldives',
    aliases: ['maldives', 'malé', 'malé atoll', 'hulhumalé'],
    lat: 4.175,
    lon: 73.509,
    iso3: 'MDV',
    target_kind: 'atlas',
    target_id: 'MDV',
  },
  {
    id: 'gz_afghanistan',
    place_name: 'Afghanistan',
    aliases: ['afghanistan', 'kabul', 'khyber'],
    lat: 34.555,
    lon: 69.208,
    iso3: 'AFG',
    target_kind: 'atlas',
    target_id: 'AFG',
  },
  {
    id: 'gz_myanmar',
    place_name: 'Myanmar',
    aliases: ['myanmar', 'yangon', 'kaladan', 'rohingya'],
    lat: 16.841,
    lon: 96.174,
    iso3: 'MMR',
    target_kind: 'atlas',
    target_id: 'MMR',
  },
  {
    id: 'gz_china',
    place_name: 'China (Yarlung Tsangpo / LAC)',
    aliases: ['china', 'beijing', 'yarlung tsangpo', 'medog', 'mcmahon'],
    lat: 31.2,
    lon: 104.0,
    iso3: 'CHN',
    target_kind: 'atlas',
    target_id: 'CHN',
  },
  {
    id: 'gz_japan',
    place_name: 'Japan',
    aliases: ['japan', 'tokyo'],
    lat: 35.676,
    lon: 139.65,
    iso3: 'JPN',
    target_kind: 'atlas',
    target_id: 'JPN',
  },
  {
    id: 'gz_vietnam',
    place_name: 'Vietnam',
    aliases: ['vietnam', 'hanoi', 'mekong'],
    lat: 21.028,
    lon: 105.834,
    iso3: 'VNM',
    target_kind: 'atlas',
    target_id: 'VNM',
  },
  {
    id: 'gz_thailand',
    place_name: 'Thailand',
    aliases: ['thailand', 'bangkok'],
    lat: 13.756,
    lon: 100.502,
    iso3: 'THA',
    target_kind: 'atlas',
    target_id: 'THA',
  },
  {
    id: 'gz_brazil',
    place_name: 'Brazil',
    aliases: ['brazil', 'amazon', 'manaus'],
    lat: -3.119,
    lon: -60.022,
    iso3: 'BRA',
    target_kind: 'atlas',
    target_id: 'BRA',
  },
  {
    id: 'gz_united_kingdom',
    place_name: 'United Kingdom',
    aliases: ['united kingdom', 'britain', 'london'],
    lat: 51.507,
    lon: -0.128,
    iso3: 'GBR',
    target_kind: 'atlas',
    target_id: 'GBR',
  },
  {
    id: 'gz_russia',
    place_name: 'Russia',
    aliases: ['russia', 'vladivostok', 'moscow'],
    lat: 43.116,
    lon: 131.885,
    iso3: 'RUS',
    target_kind: 'atlas',
    target_id: 'RUS',
  },

  // === Phenomena Anchors ===
  {
    id: 'gz_enso',
    place_name: 'Equatorial Pacific (Niño 3.4)',
    aliases: ['el nino', 'el niño', 'la nina', 'la niña', 'enso', 'roni'],
    lat: 0,
    lon: -145,
    target_kind: 'phenomenon',
    target_id: 'ph_enso',
  },
  {
    id: 'gz_iod',
    place_name: 'Indian Ocean Dipole',
    aliases: ['indian ocean dipole', 'iod'],
    lat: -4,
    lon: 78,
    target_kind: 'phenomenon',
    target_id: 'ph_iod',
  },
  {
    id: 'gz_coral_bleaching',
    place_name: 'Lakshadweep & Global Reefs',
    aliases: ['coral bleaching', 'marine heatwave', 'heatwaves'],
    lat: 10.6,
    lon: 72.6,
    iso3: 'IND',
    target_kind: 'phenomenon',
    target_id: 'ph_coral_bleaching',
  },
  {
    id: 'gz_solar_storm',
    place_name: 'Hanle / Polar Auroral Oval',
    aliases: ['solar storm', 'geomagnetic storm', 'coronal mass ejection', 'solar cycle', 'aurora'],
    lat: 32.8,
    lon: 78.9,
    iso3: 'IND',
    target_kind: 'phenomenon',
    target_id: 'ph_gannon_superstorm_2024',
  },
];

// Validate targets at module load
const CORE_SAMPLE_IDS = new Set(INDIA_CORE_SAMPLES.map((c) => c.id));
for (const entry of NEWS_GAZETTEER) {
  if (entry.target_kind === 'lesson' && !AUTHORED_LESSON_IDS.has(entry.target_id)) {
    throw new Error(`NEWS_GAZETTEER '${entry.id}' references unknown lesson '${entry.target_id}'`);
  }
  if (entry.target_kind === 'core_sample' && !CORE_SAMPLE_IDS.has(entry.target_id)) {
    throw new Error(`NEWS_GAZETTEER '${entry.id}' references unknown core sample '${entry.target_id}'`);
  }
  if (entry.target_kind === 'phenomenon' && !PHENOMENA_BY_ID[entry.target_id]) {
    throw new Error(`NEWS_GAZETTEER '${entry.id}' references unknown phenomenon '${entry.target_id}'`);
  }
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesTerm(text: string, alias: string): boolean {
  const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(alias.toLowerCase())}([^a-z0-9]|$)`, 'i');
  return pattern.test(text);
}

/**
 * Deterministic gazetteer matcher mapping Daily Brief headlines, summaries, region tags,
 * and topic tags to verified globe pins (`lesson`, `core_sample`, `phenomenon`, `atlas`).
 */
export function matchBriefHeadlineToGlobePins(items: readonly BriefHeadlineItem[]): NewsPlacePin[] {
  const pins: NewsPlacePin[] = [];

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const searchBlob = [
      item.headline,
      item.summary ?? '',
      ...(item.regions ?? []),
      ...(item.tags ?? []),
    ]
      .join(' ')
      .toLowerCase();

    const seenPlaceForItem = new Set<string>();

    for (const entry of NEWS_GAZETTEER) {
      const matched = entry.aliases.filter((alias) => matchesTerm(searchBlob, alias));
      if (matched.length === 0) continue;
      if (seenPlaceForItem.has(entry.id)) continue;
      seenPlaceForItem.add(entry.id);

      pins.push({
        pin_id: `${item.id ?? `brief_${i}`}_${entry.id}`,
        brief_item_id: item.id,
        headline: item.headline,
        place_name: entry.place_name,
        lat: entry.lat,
        lon: entry.lon,
        iso3: entry.iso3,
        target_kind: entry.target_kind,
        target_id: entry.target_id,
        matched_terms: matched,
      });
    }
  }

  return pins;
}
