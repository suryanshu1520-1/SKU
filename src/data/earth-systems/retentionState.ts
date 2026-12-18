import type { MasteryLedger } from '../../components/globe/reasoningEngine';
import { CONCEPT_TO_MAP_SPOTS } from './conceptMapLinks';
import { ALL_LESSONS, LESSON_BY_ID, lessonsNear } from './lessons/index';
import { PHENOMENA_BY_ID, PHENOMENA_CATALOGUE } from './phenomenaCatalogue';

export interface ConceptMasteryRecord {
  conceptId: string;
  lastReviewedIso: string;
  half_life_days: number;
  reviewCount: number;
  easeFactor?: number;
  nextReviewIso?: string;
  lastQuality?: number;
}

export interface ExtendedMasteryLedger extends MasteryLedger {
  conceptRecords?: Record<string, ConceptMasteryRecord>;
}

const MS_PER_DAY = 86_400_000;

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Exponential forgetting curve: R(t) = exp(-ln(2) * elapsedDays / half_life_days), clamped to [0, 1].
 */
export function computeRetention(record: ConceptMasteryRecord, nowIso: string): number {
  const lastMs = Date.parse(record.lastReviewedIso);
  const nowMs = Date.parse(nowIso);
  if (!Number.isFinite(lastMs) || !Number.isFinite(nowMs)) return 0;
  if (record.half_life_days <= 0) return 0;
  const elapsedDays = Math.max(0, (nowMs - lastMs) / MS_PER_DAY);
  return clamp01(Math.exp((-Math.LN2 * elapsedDays) / record.half_life_days));
}

/**
 * SM-2-inspired spaced-repetition scheduler updating half-life and next due timestamp.
 */
export function scheduleNextReview(
  record: ConceptMasteryRecord,
  quality0to5: number,
  nowIso: string
): ConceptMasteryRecord {
  const q = Math.max(0, Math.min(5, Math.round(quality0to5)));
  const prevEf = record.easeFactor ?? 2.5;
  const nextEf = Math.max(1.3, prevEf + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));

  let nextHalfLife: number;
  if (q < 3) {
    nextHalfLife = Math.max(1, Number((record.half_life_days * 0.5).toFixed(2)));
  } else if (record.reviewCount === 0) {
    nextHalfLife = 3;
  } else if (record.reviewCount === 1) {
    nextHalfLife = 7;
  } else {
    nextHalfLife = Math.min(180, Number((record.half_life_days * nextEf).toFixed(2)));
  }

  const nowMs = Date.parse(nowIso);
  const safeNowMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  const intervalDays = q < 3 ? 1 : Math.max(1, Math.round(nextHalfLife));
  const nextReviewIso = new Date(safeNowMs + intervalDays * MS_PER_DAY).toISOString();

  return {
    conceptId: record.conceptId,
    lastReviewedIso: new Date(safeNowMs).toISOString(),
    half_life_days: nextHalfLife,
    reviewCount: record.reviewCount + 1,
    easeFactor: Number(nextEf.toFixed(3)),
    nextReviewIso,
    lastQuality: q,
  };
}

/**
 * Fog-of-the-unlearned opacity in [0, 1] for a globe coordinate:
 *   - 1 = completely unlearned / misty
 *   - 0 = nearby concepts & lessons mastered and retained
 */
export function fogOpacityForPlace(
  lat: number,
  lon: number,
  ledger: ExtendedMasteryLedger,
  nowIso: string = new Date().toISOString()
): number {
  const clearedSet = new Set(ledger.clearedConcepts ?? []);
  const sceneSet = new Set(ledger.completedScenes ?? []);
  const records = ledger.conceptRecords ?? {};

  const nearbyConcepts = new Set<string>();
  for (const [conceptId, spots] of Object.entries(CONCEPT_TO_MAP_SPOTS)) {
    for (const spot of spots) {
      if (haversineKm(lat, lon, spot.lat, spot.lon) <= 750) {
        nearbyConcepts.add(conceptId);
        break;
      }
    }
  }

  const nearbyLessons = lessonsNear(lat, lon, 600).map((entry) => entry.lesson);
  const totalLessonScenes = nearbyLessons.reduce((sum, l) => sum + l.scenes.length, 0);
  const completedNearbyScenes = nearbyLessons.reduce(
    (sum, l) => sum + l.scenes.filter((s) => sceneSet.has(s.id)).length,
    0
  );

  if (nearbyConcepts.size === 0 && totalLessonScenes === 0) {
    // Fallback to overall cleared progress if place sits far from curated spots/lessons
    return clearedSet.size === 0 && sceneSet.size === 0 ? 1 : 0.75;
  }

  let retentionSum = 0;
  let weightSum = 0;

  for (const conceptId of nearbyConcepts) {
    weightSum += 1;
    if (records[conceptId]) {
      retentionSum += computeRetention(records[conceptId], nowIso);
    } else if (clearedSet.has(conceptId)) {
      retentionSum += 1;
    }
  }

  if (totalLessonScenes > 0) {
    weightSum += 1;
    retentionSum += completedNearbyScenes / totalLessonScenes;
  }

  const masteryFraction = weightSum > 0 ? clamp01(retentionSum / weightSum) : 0;
  return clamp01(1 - masteryFraction);
}

export interface ArenaAutopsyTarget {
  conceptIds: string[];
  phenomenonIds: string[];
  lessonIds: string[];
  placeCoords?: [number, number];
}

interface KeywordRouteRule {
  keywords: string[];
  conceptIds: string[];
  phenomenonIds: string[];
  lessonIds: string[];
  placeCoords?: [number, number];
}

const AUTOPSY_RULES: readonly KeywordRouteRule[] = [
  {
    keywords: ['enso', 'el nino', 'el niño', 'la nina', 'la niña', 'walker', 'roni', 'oni'],
    conceptIds: ['el-nino', 'trade-winds', 'monsoon'],
    phenomenonIds: ['ph_enso', 'ph_el_nino', 'ph_la_nina'],
    lessonIds: ['lesson_punjab_rice_trap', 'lesson_cauvery'],
    placeCoords: [0, -145],
  },
  {
    keywords: ['iod', 'dipole', 'equinoo'],
    conceptIds: ['mode-iod', 'monsoon'],
    phenomenonIds: ['ph_iod', 'ph_equinoo'],
    lessonIds: ['lesson_cauvery'],
    placeCoords: [-4, 78],
  },
  {
    keywords: ['mjo', 'madden', 'bsiso', 'monsoon break', 'active spell'],
    conceptIds: ['mode-mjo', 'monsoon', 'itcz'],
    phenomenonIds: ['ph_mjo', 'ph_bsiso', 'ph_monsoon_break_active'],
    lessonIds: ['lesson_cauvery', 'lesson_odisha_cyclones'],
    placeCoords: [0, 85],
  },
  {
    keywords: ['jet stream', 'stwj', 'tropical easterly jet', 'western disturbance', 'westerlies'],
    conceptIds: ['jet-stream', 'temperate-cyclones', 'westerlies'],
    phenomenonIds: ['ph_stwj', 'ph_polar_front_jet', 'ph_tropical_easterly_jet', 'ph_western_disturbances'],
    lessonIds: ['lesson_delhi_air', 'lesson_punjab_rice_trap'],
    placeCoords: [28.61, 77.21],
  },
  {
    keywords: ['inversion', 'stubble', 'smog', 'aqi', 'caqm', 'delhi air', 'loo'],
    conceptIds: ['lapse-rate', 'subsidence'],
    phenomenonIds: ['ph_temperature_inversion', 'ph_loo', 'ph_urban_heat_island'],
    lessonIds: ['lesson_delhi_air'],
    placeCoords: [28.61, 77.21],
  },
  {
    keywords: ['cyclone', 'fujiwhara', 'rapid intensification', 'odisha', 'phailin', 'storm surge'],
    conceptIds: ['tropical-cyclone', 'coriolis'],
    phenomenonIds: ['ph_rapid_intensification', 'ph_fujiwhara_effect', 'ph_nio_cyclone_naming'],
    lessonIds: ['lesson_odisha_cyclones'],
    placeCoords: [20.3, 86.6],
  },
  {
    keywords: ['farakka', 'ganga', 'padma', 'hooghly', 'shared water', 'river treaty'],
    conceptIds: ['river-floodplain', 'tides-deltas'],
    phenomenonIds: ['ph_sea_level_rise'],
    lessonIds: ['lesson_farakka', 'lesson_sundarbans_slr'],
    placeCoords: [24.8, 87.93],
  },
  {
    keywords: ['cauvery', 'kaveri', 'coromandel', 'northeast monsoon', 'retreating monsoon', 'tribunal'],
    conceptIds: ['exception-tamil-nadu-winter-rain', 'orographic-rain', 'rain-shadow'],
    phenomenonIds: ['ph_ne_monsoon_coromandel', 'ph_monsoon_onset_kerala'],
    lessonIds: ['lesson_cauvery'],
    placeCoords: [11.4, 77.7],
  },
  {
    keywords: ['sundarbans', 'mangrove', 'blue carbon', 'sea level', 'slr', 'coral', 'bleaching'],
    conceptIds: ['tides-deltas', 'subsidence'],
    phenomenonIds: ['ph_blue_carbon', 'ph_sea_level_rise', 'ph_coral_bleaching'],
    lessonIds: ['lesson_sundarbans_slr'],
    placeCoords: [21.95, 88.85],
  },
  {
    keywords: ['glof', 'south lhonak', 'joshimath', 'landslide', 'wayanad', 'cloudburst', 'permafrost'],
    conceptIds: ['convergent', 'orographic-rain', 'permafrost', 'plate-IN'],
    phenomenonIds: ['ph_glof_south_lhonak', 'ph_joshimath_subsidence', 'ph_landslides_himalaya_wg', 'ph_cloudburst'],
    lessonIds: ['lesson_odisha_cyclones', 'lesson_sundarbans_slr'],
    placeCoords: [27.91, 88.2],
  },
  {
    keywords: ['hormuz', 'chabahar', 'malacca', 'bab el-mandeb', 'suez', 'chokepoint', 'indian ocean', 'port'],
    conceptIds: ['ocean-gyre', 'monsoon'],
    phenomenonIds: ['ph_somali_current', 'ph_volta_do_mar', 'ph_indonesian_throughflow'],
    lessonIds: ['lesson_hormuz', 'lesson_indian_ocean_ports'],
    placeCoords: [26.56, 56.25],
  },
  {
    keywords: ['ashoka', 'maurya', 'edict', 'kalinga', 'empire'],
    conceptIds: ['river-floodplain'],
    phenomenonIds: [],
    lessonIds: ['lesson_ashoka_edicts'],
    placeCoords: [25.61, 85.14],
  },
  {
    keywords: ['radcliffe', 'partition', 'indus', 'migration', 'border'],
    conceptIds: ['river-floodplain', 'temperate-cyclones'],
    phenomenonIds: ['ph_western_disturbances'],
    lessonIds: ['lesson_radcliffe_1947', 'lesson_partition_migration'],
    placeCoords: [31.52, 74.36],
  },
  {
    keywords: ['federal', 'states reorganisation', 'article 3', 'article 371', 'schedule', 'fifth schedule', 'sixth schedule'],
    conceptIds: ['plate-IN'],
    phenomenonIds: [],
    lessonIds: ['lesson_states_reorganisation'],
    placeCoords: [20.5, 78.5],
  },
  {
    keywords: ['steel', 'jamshedpur', 'chota nagpur', 'coal', 'iron', 'industry', 'singhbhum'],
    conceptIds: ['soil-groups'],
    phenomenonIds: [],
    lessonIds: ['lesson_jamshedpur_steel'],
    placeCoords: [22.8, 86.2],
  },
  {
    keywords: ['punjab', 'msp', 'groundwater', 'rice', 'green revolution', 'crop', 'soil', 'regur', 'vertisol'],
    conceptIds: ['soil-groups', 'soil-texture', 'monsoon'],
    phenomenonIds: ['ph_heat_wave_imd', 'ph_western_disturbances'],
    lessonIds: ['lesson_punjab_rice_trap'],
    placeCoords: [30.9, 75.85],
  },
  {
    keywords: ['solar', 'cme', 'geomagnetic', 'aurora', 'gannon', 'milankovitch', 'chandler'],
    conceptIds: ['latitude'],
    phenomenonIds: ['ph_cme', 'ph_geomagnetic_storm', 'ph_gannon_superstorm_2024', 'ph_milankovitch_cycles'],
    lessonIds: ['lesson_indian_ocean_ports'],
    placeCoords: [32.8, 78.9],
  },
  {
    keywords: ['upwelling', 'humboldt', 'benguela', 'gulf stream', 'amoc', 'agulhas', 'gyre', 'ocean current'],
    conceptIds: ['cold-current', 'warm-current', 'ocean-gyre', 'exception-atacama', 'exception-namib'],
    phenomenonIds: ['ph_coastal_upwelling', 'ph_peru_humboldt_upwelling', 'ph_amoc_weakening', 'ph_gulf_stream'],
    lessonIds: ['lesson_indian_ocean_ports'],
    placeCoords: [-12, -80],
  },
];

/**
 * Maps a missed Arena question's subject & topic tags deterministically to verifiable
 * Globe concepts, phenomena, lessons, and focus coordinates.
 */
export function mapArenaMissToGlobeTarget(
  subject: string,
  topicTags: string[]
): ArenaAutopsyTarget {
  const haystack = `${subject} ${topicTags.join(' ')}`.toLowerCase();
  const conceptSet = new Set<string>();
  const phenomenonSet = new Set<string>();
  const lessonSet = new Set<string>();
  let placeCoords: [number, number] | undefined;

  for (const rule of AUTOPSY_RULES) {
    if (rule.keywords.some((kw) => haystack.includes(kw))) {
      for (const c of rule.conceptIds) {
        if (CONCEPT_TO_MAP_SPOTS[c]) conceptSet.add(c);
      }
      for (const p of rule.phenomenonIds) {
        if (PHENOMENA_BY_ID[p]) phenomenonSet.add(p);
      }
      for (const l of rule.lessonIds) {
        if (LESSON_BY_ID[l]) lessonSet.add(l);
      }
      if (!placeCoords && rule.placeCoords) {
        placeCoords = rule.placeCoords;
      }
    }
  }

  // Also match phenomenon names or concept ids directly if topicTags hit them
  for (const p of PHENOMENA_CATALOGUE) {
    const normName = p.name.toLowerCase();
    if (topicTags.some((t) => t.trim().length >= 3 && normName.includes(t.trim().toLowerCase()))) {
      phenomenonSet.add(p.id);
      for (const c of p.linked_concept_ids) conceptSet.add(c);
      for (const l of p.linked_lesson_ids) lessonSet.add(l);
      if (!placeCoords) {
        placeCoords = [p.show_me_preset.camera.lat, p.show_me_preset.camera.lon];
      }
    }
  }

  // Fallback by broad subject so every miss returns a grounded target
  if (lessonSet.size === 0 && phenomenonSet.size === 0 && conceptSet.size === 0) {
    const s = subject.toLowerCase();
    if (s.includes('polity') || s.includes('governance')) {
      lessonSet.add('lesson_states_reorganisation');
      placeCoords = [28.61, 77.21];
    } else if (s.includes('history')) {
      lessonSet.add('lesson_ashoka_edicts');
      placeCoords = [25.61, 85.14];
    } else if (s.includes('econom') || s.includes('agri')) {
      lessonSet.add('lesson_jamshedpur_steel');
      conceptSet.add('soil-groups');
      placeCoords = [22.8, 86.2];
    } else {
      const fallbackLesson = ALL_LESSONS[0];
      lessonSet.add(fallbackLesson.id);
      conceptSet.add('monsoon');
      phenomenonSet.add('ph_enso');
      placeCoords = [24.8, 87.93];
    }
  }

  return {
    conceptIds: Array.from(conceptSet),
    phenomenonIds: Array.from(phenomenonSet),
    lessonIds: Array.from(lessonSet),
    placeCoords,
  };
}

export const ArenaAutopsyBridge = {
  mapArenaMissToGlobeTarget,
} as const;
