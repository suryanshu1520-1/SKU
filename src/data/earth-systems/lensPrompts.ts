import type { LensPromptSpec } from '../../types/earthSystems';

/**
 * Standalone prediction prompts for the Globe Lenses (outside full lessons).
 * Every answer_ref resolves in PREDICTION_ANSWERS (predictionAnswers.ts),
 * and every source_id resolves in SOURCES (sources.ts / sourcesLessons.ts).
 */
export const LENS_PROMPTS: readonly LensPromptSpec[] = [
  {
    id: 'lens_prompt_land_himalaya',
    lens_key: 'land',
    title: 'Where Two Continents Collide',
    prompt: {
      kind: 'drop-pin',
      instruction:
        'Drop a pin along the main continent–continent collision front where the Indian Plate underthrusts Eurasia, thickening the crust to ~70 km.',
      answer_ref: 'ans_lens_land_himalaya',
      tolerance: 4.5,
    },
    camera: { lat: 29.0, lon: 84.0, distance: 2.3 },
    reveal_summary:
      'Along the 2,400 km Himalayan arc (~28°N, 87°E), the northward-moving Indian Plate collides with Eurasia along the Main Himalayan Thrust, generating the highest relief on Earth.',
    source_ids: ['src_pb2002_morvel', 'src_usgs_nepal_2015', 'src_ncert_physical_ch12'],
  },
  {
    id: 'lens_prompt_rain_ghats',
    lens_key: 'rain',
    title: 'The Windward Wall of the SW Monsoon',
    prompt: {
      kind: 'drop-pin',
      instruction:
        'Drop a pin on the steep coastal escarpment that forces moist Arabian Sea SW winds upward in June–September, creating a sharp rain shadow behind it.',
      answer_ref: 'ans_lens_rain_ghats',
      tolerance: 3.5,
    },
    camera: { lat: 15.0, lon: 75.5, distance: 2.1 },
    reveal_summary:
      'The Western Ghats escarpment (~900–1,500 m) triggers >2,500 mm of orographic rain on the Konkan–Malabar coast while leaving the leeward Deccan plateau dry.',
    source_ids: ['src_ncert_physical_ch12', 'src_imd_enso_faq'],
  },
  {
    id: 'lens_prompt_rain_tamil_nadu',
    lens_key: 'rain',
    title: 'India’s Inverted Monsoon Calendar',
    prompt: {
      kind: 'shade-months',
      instruction:
        'Coastal Tamil Nadu sits in the SW monsoon rain shadow. Shade the months when the Coromandel coast receives its main annual rainfall.',
      answer_ref: 'ans_lens_rain_tamil_nadu',
    },
    camera: { lat: 11.2, lon: 79.5, distance: 2.0 },
    reveal_summary:
      'Between October and December, retreating north-easterly winds sweep across the Bay of Bengal and drop ~48% of Tamil Nadu’s annual rainfall along the Coromandel coast.',
    source_ids: ['src_ncert_physical_ch12', 'src_cwdt_sc_2018'],
  },
  {
    id: 'lens_prompt_ocean_somali',
    lens_key: 'ocean',
    title: 'The Ocean Current That Reverses Twice a Year',
    prompt: {
      kind: 'shade-months',
      instruction:
        'Unlike the Gulf Stream, the Somali Current reverses direction with the monsoon. Shade the months when it flows northeastward with intense cold coastal upwelling.',
      answer_ref: 'ans_lens_ocean_somali',
    },
    camera: { lat: 8.0, lon: 55.0, distance: 2.3 },
    reveal_summary:
      'From June to September, the strong Findlater (Somali) Jet drives the Somali Current northeastward along East Africa, pulling cold, nutrient-rich water to the surface off Somalia and Oman.',
    source_ids: ['src_noaa_ersst_ocean', 'src_ncep_winds_ltm'],
  },
  {
    id: 'lens_prompt_rivers_ganga',
    lens_key: 'rivers',
    title: 'Where the Ganga Splits Before the Sea',
    prompt: {
      kind: 'drop-pin',
      instruction:
        'Drop a pin near the delta apex where the Ganga bifurcates into the Bhagirathi–Hooghly distributary (West Bengal) and the main Padma channel (Bangladesh).',
      answer_ref: 'ans_lens_rivers_ganga',
      tolerance: 2.5,
    },
    camera: { lat: 24.5, lon: 88.0, distance: 2.0 },
    reveal_summary:
      'At Farakka/Murshidabad (~24.8°N, 87.9°E), just below the Rajmahal bend, the Ganga divides into the Hooghly channel toward Kolkata and the main Padma stem into Bangladesh.',
    source_ids: ['src_farakka_treaty_1996', 'src_hydrorivers_v1', 'src_cwc_2024_assessment'],
  },
  {
    id: 'lens_prompt_biomes_mangrove',
    lens_key: 'biomes',
    title: 'Forests Built by Silt and Tides',
    prompt: {
      kind: 'drop-pin',
      instruction:
        'Drop a pin on the largest contiguous tidal mangrove biome on Earth, anchored at the mouth of the Ganga–Brahmaputra–Meghna delta.',
      answer_ref: 'ans_lens_biomes_mangrove',
      tolerance: 2.5,
    },
    camera: { lat: 22.0, lon: 89.2, distance: 1.95 },
    reveal_summary:
      'The Sundarbans (~21.9°N, 89.0°E, ~10,000 km²) is a tidal mangrove ecosystem whose roots trap deltaic silt and buffer coastal settlements against Bay of Bengal cyclone surges.',
    source_ids: ['src_unesco_sundarbans', 'src_soilgrids_resolve_biomes'],
  },
  {
    id: 'lens_prompt_history_khyber',
    lens_key: 'history',
    title: 'The Mountain Gate of the Northwest Frontier',
    prompt: {
      kind: 'drop-pin',
      instruction:
        'Drop a pin on the historic mountain pass cutting through the Spin Ghar / Hindu Kush foothills between the Kabul valley and the Peshawar–Indus plains.',
      answer_ref: 'ans_lens_history_khyber',
      tolerance: 2.8,
    },
    camera: { lat: 34.0, lon: 71.0, distance: 2.0 },
    reveal_summary:
      'The Khyber Pass (34.09°N, 71.14°E) funneled overland trade, Mauryan edicts (Shahbazgarhi nearby), and armies between Central Asia and the Indo-Gangetic plains.',
    source_ids: ['src_habib_mughal_atlas_1982', 'src_sircar_ashoka_inscriptions'],
  },
];
