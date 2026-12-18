import type { LessonDefinition } from '../../../types/earthSystems';

export const ODISHA_CYCLONES_LESSON: LessonDefinition = {
  id: 'lesson_odisha_cyclones',
  family: 'hazards',
  short_name: 'Odisha cyclones',
  minutes: 12,
  title: 'Odisha Cyclones: 1999 to Phailin 2013',
  subtitle:
    'Why the Bay of Bengal breeds post-monsoon super cyclones — and how early warning, shelters, and OSDMA cut deaths from ~10,000 to double digits.',
  region: 'Bay of Bengal & Odisha Delta Coast (Paradip–Gopalpur)',
  hook_stat:
    'The October 1999 Super Cyclone killed ~9,887 people in Odisha; fourteen years later, Phailin (2013), rated Category 5 by the US Joint Typhoon Warning Center, saw ~1 million evacuated and ~21–44 fatalities.',
  format: 'lesson',
  authoring: {
    version: 1,
    author_role: 'curriculum',
    evidence_checked_at: '2026-12-18',
    tags: ['cyclones', 'bay-of-bengal', 'disaster-management', 'osdma', 'upsc-gs1-gs3'],
  },
  nodes: [
    {
      id: 'node_odisha_warm_bay',
      label: 'Bay of Bengal Post-Monsoon Warm Pool (>28 °C)',
      discipline: 'physical',
      lat: 15.5,
      lon: 88.5,
      feature_ref: 'feat_ne_monsoon',
      summary:
        'River runoff freshens Bay surface waters, limiting vertical mixing so high SSTs (>27–29 °C) and low wind shear fuel rapid cyclone intensification in Oct–Nov.',
    },
    {
      id: 'node_odisha_concave_shelf',
      label: 'Shallow Mahanadi Delta Shelf & Storm Surge',
      discipline: 'physical',
      lat: 20.27,
      lon: 86.67,
      summary:
        'Gentle continental shelf off Paradip–Kendrapara–Balasore piles wind-driven seawater into 5–7 m storm surges when cyclones track NW into the concave coast.',
    },
    {
      id: 'node_odisha_1999_disaster',
      label: '1999 Super Cyclone (05B) — ~9,887 Fatalities',
      discipline: 'history',
      lat: 20.2,
      lon: 86.6,
      summary:
        'Hit Paradip on 29 Oct 1999 (~260 km/h winds), stalling over coastal Odisha with collapsed telecoms, few concrete shelters, and no dedicated disaster agency.',
    },
    {
      id: 'node_odisha_osdma_ndma',
      label: 'OSDMA (1999), DM Act (2005) & IMD Doppler Network',
      discipline: 'polity',
      lat: 20.29,
      lon: 85.82,
      summary:
        'Odisha founded OSDMA in Dec 1999; Parliament enacted DM Act 2005 (NDMA/NDRF); IMD deployed coastal Doppler radars and 120-hr track/surge advisories.',
    },
    {
      id: 'node_odisha_shelters_evac',
      label: '800+ Cyclone Shelters & Community Evacuation',
      discipline: 'economy',
      lat: 19.3,
      lon: 84.9,
      summary:
        'Multipurpose elevated shelters, reinforced power/saline embankments, and pre-landfall evacuations of ~1 million for Phailin (2013) and 1.2 million or more for Fani (2019).',
    },
  ],
  edges: [
    {
      id: 'edge_odisha_bay_surge',
      source: 'node_odisha_warm_bay',
      relation: 'drives_intense_cyclones_onto',
      target: 'node_odisha_concave_shelf',
      kind: 'causes',
      from_discipline: 'physical',
      to_discipline: 'physical',
      strength: 'necessary',
      confidence: 'established',
      evidence: [
        { source_id: 'src_imd_odisha_1999_phailin', span: 'Post-monsoon Bay of Bengal cyclogenesis and NW tracks', kind: 'primary' },
      ],
    },
    {
      id: 'edge_odisha_shelf_1999',
      source: 'node_odisha_concave_shelf',
      relation: 'amplified_storm_surge_loss_in',
      target: 'node_odisha_1999_disaster',
      kind: 'causes',
      from_discipline: 'physical',
      to_discipline: 'history',
      strength: 'necessary',
      valid_from: 1999,
      confidence: 'established',
      evidence: [
        { source_id: 'src_imd_odisha_1999_phailin', span: '29 Oct 1999 landfall near Paradip with 5–7 m storm surge', kind: 'primary' },
      ],
    },
    {
      id: 'edge_odisha_1999_osdma',
      source: 'node_odisha_1999_disaster',
      relation: 'prompted_institutional_shift_to_preparedness',
      target: 'node_odisha_osdma_ndma',
      kind: 'causes',
      from_discipline: 'history',
      to_discipline: 'polity',
      strength: 'necessary',
      valid_from: 1999,
      confidence: 'established',
      evidence: [
        { source_id: 'src_ndma_osdma_cyclones', span: 'OSDMA established December 1999', kind: 'primary' },
        { source_id: 'src_dm_act_2005', span: 'Disaster Management Act 2005 creating NDMA/SDMA/NDRF', kind: 'primary' },
      ],
    },
    {
      id: 'edge_odisha_osdma_shelters',
      source: 'node_odisha_osdma_ndma',
      relation: 'built_shelters_and_last_mile_warning',
      target: 'node_odisha_shelters_evac',
      kind: 'enables',
      from_discipline: 'polity',
      to_discipline: 'economy',
      strength: 'necessary',
      valid_from: 2005,
      confidence: 'established',
      evidence: [
        { source_id: 'src_ndma_osdma_cyclones', span: '800+ cyclone shelters and ~1 million evacuated for Phailin 2013', kind: 'primary' },
      ],
    },
  ],
  scenes: [
    {
      id: 'odisha_s1_hook',
      title: '1 · Same Sea, Different Outcome',
      narration:
        'In October 1999 a super cyclone killed ~9,887 people along Odisha’s coast. In October 2013, Very Severe Cyclonic Storm Phailin struck almost as hard — yet ~1 million people evacuated in time and deaths dropped by more than 99%.',
      camera: { lat: 18.5, lon: 86.5, distance: 2.2 },
      time: { stop: 'modern', year: 2013, month: 10, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'wind_belts'],
      highlight: ['feat_ne_monsoon'],
      sources: [
        { source_id: 'src_imd_odisha_1999_phailin', kind: 'primary' },
        { source_id: 'src_ndma_osdma_cyclones', kind: 'primary' },
      ],
    },
    {
      id: 'odisha_s2_physics',
      title: '2 · Why the Bay Breeds October Monsters',
      narration:
        'Freshwater from the Ganga, Brahmaputra, and Mahanadi forms a warm, buoyant top layer in the Bay of Bengal, suppressing cool-water mixing. After the SW monsoon recedes in October–November, vertical wind shear drops and sea temperatures stay above 28 °C.',
      camera: { lat: 15.5, lon: 88.5, distance: 2.3 },
      time: { stop: 'modern', year: 2013, month: 10, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'ocean_currents', 'wind_belts'],
      highlight: ['feat_ne_monsoon', 'feat_river_ganga'],
      sources: [{ source_id: 'src_imd_odisha_1999_phailin', kind: 'primary' }],
    },
    {
      id: 'odisha_s3_draw_track',
      title: '3 · Predict: Draw the Cyclone Track',
      narration:
        'Post-monsoon depressions spin up near the Andaman Sea (>5°N so Coriolis turns them) and ride subtropical easterlies north-westward. Draw the track toward the Odisha coast.',
      camera: { lat: 16.5, lon: 88.0, distance: 2.2 },
      time: { stop: 'modern', year: 2013, month: 10, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'wind_belts'],
      highlight: [],
      prompt: {
        kind: 'draw-line',
        instruction:
          'Draw a post-monsoon cyclone track from the Andaman Sea across the central Bay of Bengal to landfall on the Odisha coast.',
        answer_ref: 'ans_odisha_cyclone_track',
        tolerance: 3.0,
        line_hint: {
          start_label: 'Andaman Sea / East Bay (~12.5°N, 92.5°E)',
          end_label: 'Odisha coast (19.3–20.3°N, 85–86.6°E)',
          expected_points_min: 3,
        },
      },
      sources: [{ source_id: 'src_imd_odisha_1999_phailin', kind: 'primary' }],
    },
    {
      id: 'odisha_s4_paradip_pin',
      title: '4 · Predict: Where the 1999 Surge Hit Hardest',
      narration:
        'The 1999 Super Cyclone stalled over the low-lying Mahanadi delta, pushing a 5–7 m wall of seawater inland. Drop a pin on the central Odisha delta port where it made landfall on 29 October 1999.',
      camera: { lat: 20.0, lon: 86.2, distance: 1.9 },
      time: { stop: 'history', year: 1999, month: 10, enso: 'la_nina', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: [],
      prompt: {
        kind: 'drop-pin',
        instruction: 'Drop a pin at Paradip / Mahanadi delta coast where the 1999 Super Cyclone came ashore.',
        answer_ref: 'ans_odisha_paradip_pin',
        tolerance: 2.5,
      },
      sources: [{ source_id: 'src_imd_odisha_1999_phailin', kind: 'primary' }],
    },
    {
      id: 'odisha_s5_polity',
      title: '5 · Institutional Turn: OSDMA & DM Act 2005',
      narration:
        '1999 forced a shift from post-disaster relief to proactive preparedness: Odisha created OSDMA in December 1999, Parliament passed the Disaster Management Act 2005 (NDMA, SDMAs, NDRF), and IMD upgraded Doppler radar and 120-hour cone forecasts.',
      camera: { lat: 20.3, lon: 85.8, distance: 2.0 },
      time: { stop: 'modern', year: 2005, month: 12, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry'],
      highlight: [],
      sources: [
        { source_id: 'src_ndma_osdma_cyclones', kind: 'primary' },
        { source_id: 'src_dm_act_2005', kind: 'primary' },
      ],
    },
    {
      id: 'odisha_s6_economy',
      title: '6 · Lives Saved, Assets Still Exposed',
      narration:
        'Over 800 multipurpose cyclone shelters, community volunteers, and early evacuations saved lives during Phailin (2013), Fani (2019), and Dana (2024). Yet power grids, crops, and coastal housing remain vulnerable as warmer oceans drive rapid intensification.',
      camera: { lat: 19.8, lon: 86.0, distance: 2.1 },
      time: { stop: 'modern', year: 2024, month: 10, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'ocean_currents'],
      highlight: [],
    },
  ],
  mains_prompt: {
    question:
      'Why is the Odisha coast disproportionately vulnerable to post-monsoon tropical cyclones, and how did India’s disaster governance transform outcomes between 1999 and Phailin (2013)? (150 words)',
    word_limit: 150,
    key_points: [
      'Physical drivers: Bay of Bengal freshwater stratification maintains >28 °C SSTs, low Oct–Nov wind shear, and shallow Mahanadi delta shelf amplifying 5–7 m storm surges.',
      '1999 Super Cyclone (~9,887 deaths) exposed lack of forecasting lead time, shelters, and statutory coordination.',
      'Institutional reform: OSDMA (Dec 1999), Disaster Management Act 2005 (NDMA/SDMA/NDRF), IMD Doppler radar & 120-hour warnings.',
      'Last-mile execution: 800+ multipurpose shelters and ~1 million evacuated before Phailin (2013), cutting mortality by >99% while economic infrastructure resilience remains a work in progress.',
    ],
  },
};
