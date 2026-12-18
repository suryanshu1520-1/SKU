import type { LessonDefinition } from '../../../types/earthSystems';

export const PARTITION_MIGRATION_LESSON: LessonDefinition = {
  id: 'lesson_partition_migration',
  family: 'people_moving',
  short_name: '1947 migration',
  minutes: 12,
  title: '1947 Partition Migration: Flows Across the Indus & Bengal',
  subtitle:
    'How transport arteries, river valleys, and boundary uncertainty shaped one of history’s largest rapid human displacements — and reshaped India’s urban map.',
  region: 'Punjab Corridor (Lahore–Amritsar–Delhi) & Bengal Delta',
  hook_stat:
    'Roughly 14–15 million people crossed the new Radcliffe borders around 1947 (Census 1951 counted ~7.29 million displaced persons entering India alone) — concentrated sharply along rail and Grand Trunk axes.',
  format: 'lesson',
  authoring: {
    version: 1,
    author_role: 'curriculum',
    evidence_checked_at: '2026-12-18',
    tags: ['partition', 'migration', 'demography', 'urbanisation', 'upsc-gs1'],
  },
  nodes: [
    {
      id: 'node_partition_gt_rail_corridor',
      label: 'Grand Trunk Road & North Western Railway Axis',
      discipline: 'physical',
      lat: 31.3,
      lon: 75.1,
      feature_ref: 'feat_river_indus',
      summary:
        'Flat Indo-Gangetic topography funneled roads, railways, and foot columns (kafilas) directly across the Ravi–Sutlej plain between West Punjab, East Punjab, and Delhi.',
    },
    {
      id: 'node_partition_radcliffe_announcement',
      label: 'Delayed Radcliffe Award (17 Aug 1947)',
      discipline: 'history',
      lat: 31.6,
      lon: 74.6,
      summary:
        'Announced two days after independence, leaving millions uncertain which state their district belonged to and triggering sudden, violent two-way flight across Punjab.',
    },
    {
      id: 'node_partition_punjab_exchange',
      label: 'Rapid Two-Way Punjab Exodus (Aug–Nov 1947)',
      discipline: 'history',
      lat: 31.55,
      lon: 74.6,
      summary:
        'Within months, ~10 million crossed Punjab in both directions via Lahore–Amritsar and Montgomery–Ferozepur, alongside heavy mortality estimated by Hill et al. (2008).',
    },
    {
      id: 'node_partition_bengal_protracted',
      label: 'Multi-Decade Eastern Bengal Flows (1947–1971)',
      discipline: 'history',
      lat: 23.2,
      lon: 88.6,
      feature_ref: 'feat_river_ganga',
      summary:
        'Unlike Punjab’s sudden 1947 near-total exchange, displacement across riverine Bengal unfolded in waves (1947, 1950, 1964, 1971) into Kolkata, Tripura, and Assam.',
    },
    {
      id: 'node_partition_rehab_urban',
      label: 'Rehabilitation Policy, Land Evacuee Pool & New Cities',
      discipline: 'polity',
      lat: 28.61,
      lon: 77.21,
      summary:
        'Ministry of Rehabilitation + Evacuee Property laws resettled rural families on East Punjab farms and urban refugees in Delhi, Faridabad, Chandigarh, and Ulhasnagar.',
    },
    {
      id: 'node_partition_economic_shift',
      label: 'Agricultural & Urban Transformation',
      discipline: 'economy',
      lat: 30.7,
      lon: 76.7,
      summary:
        'Canal-colony farmers brought irrigated-farming skill to East Punjab/Haryana (precursor to the Green Revolution), while displaced traders transformed Delhi’s commercial economy.',
    },
  ],
  edges: [
    {
      id: 'edge_partition_corridor_punjab',
      source: 'node_partition_gt_rail_corridor',
      relation: 'channeled_mass_foot_and_rail_columns',
      target: 'node_partition_punjab_exchange',
      kind: 'enables',
      from_discipline: 'physical',
      to_discipline: 'history',
      strength: 'necessary',
      valid_from: 1947,
      confidence: 'established',
      evidence: [
        { source_id: 'src_hill_partition_flows_2008', span: 'Concentration of 1947 Punjab flows along rail and GT Road corridors', kind: 'secondary' },
      ],
    },
    {
      id: 'edge_partition_award_punjab',
      source: 'node_partition_radcliffe_announcement',
      relation: 'triggered_panic_and_sudden_flight_in',
      target: 'node_partition_punjab_exchange',
      kind: 'causes',
      from_discipline: 'history',
      to_discipline: 'history',
      strength: 'necessary',
      valid_from: 1947,
      confidence: 'established',
      evidence: [
        { source_id: 'src_radcliffe_punjab_1947', span: '17 August 1947 publication', kind: 'primary' },
        { source_id: 'src_census_1951_displaced', span: '1951 Census displaced persons count', kind: 'primary' },
      ],
    },
    {
      id: 'edge_partition_award_bengal',
      source: 'node_partition_radcliffe_announcement',
      relation: 'initiated_protracted_cross_delta_waves_in',
      target: 'node_partition_bengal_protracted',
      kind: 'causes',
      from_discipline: 'history',
      to_discipline: 'history',
      strength: 'contributing',
      valid_from: 1947,
      confidence: 'established',
      evidence: [
        { source_id: 'src_census_1951_displaced', span: 'West vs East Pakistan refugee arrivals 1947–1951', kind: 'primary' },
      ],
    },
    {
      id: 'edge_partition_punjab_rehab',
      source: 'node_partition_punjab_exchange',
      relation: 'required_evacuee_land_and_township_policy',
      target: 'node_partition_rehab_urban',
      kind: 'causes',
      from_discipline: 'history',
      to_discipline: 'polity',
      strength: 'necessary',
      valid_from: 1947,
      confidence: 'established',
      evidence: [
        { source_id: 'src_census_1951_displaced', span: 'Resettlement across East Punjab, Delhi, and new townships', kind: 'primary' },
      ],
    },
    {
      id: 'edge_partition_rehab_economy',
      source: 'node_partition_rehab_urban',
      relation: 'reshaped_farming_and_urban_commerce_in',
      target: 'node_partition_economic_shift',
      kind: 'enables',
      from_discipline: 'polity',
      to_discipline: 'economy',
      strength: 'contributing',
      valid_from: 1950,
      confidence: 'established',
      evidence: [
        { source_id: 'src_hill_partition_flows_2008', span: 'Post-1947 demographic and agrarian restructuring of East Punjab', kind: 'secondary' },
      ],
    },
  ],
  scenes: [
    {
      id: 'partmig_s1_hook',
      title: '1 · 15 Million Across Two Frontiers',
      narration:
        'In 1947, Partition uprooted ~14–15 million people across the Indian subcontinent. Yet the western and eastern borders behaved completely differently: Punjab saw an explosive 4-month near-total exchange, while Bengal saw multi-decade waves.',
      camera: { lat: 29.0, lon: 79.0, distance: 2.7 },
      time: { stop: 'history', year: 1947, month: 9, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_indus', 'feat_river_ganga'],
      sources: [{ source_id: 'src_census_1951_displaced', kind: 'primary' }],
    },
    {
      id: 'partmig_s2_draw_flow',
      title: '2 · Predict: Draw the Main Punjab Exodus Axis',
      narration:
        'Refugees moved where roads, rails, and water existed—not across the Karakoram or deep Thar. Draw the primary 1947 migration corridor linking West Punjab’s canal colonies (Lyallpur, Lahore) through East Punjab to Delhi.',
      camera: { lat: 30.6, lon: 75.2, distance: 2.1 },
      time: { stop: 'history', year: 1947, month: 9, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_ravi', 'feat_river_sutlej'],
      prompt: {
        kind: 'draw-line',
        instruction:
          'Draw the 1947 Punjab migration corridor from Lyallpur & Lahore through Amritsar and Jalandhar toward Delhi.',
        answer_ref: 'ans_partition_punjab_flow',
        tolerance: 1.5,
        line_hint: {
          start_label: 'Lyallpur / Lahore (31.5°N, 73.1–74.3°E)',
          end_label: 'Delhi (28.6°N, 77.2°E)',
          expected_points_min: 3,
        },
      },
      sources: [{ source_id: 'src_hill_partition_flows_2008', kind: 'secondary' }],
    },
    {
      id: 'partmig_s3_crossing_pin',
      title: '3 · Predict: The Densest Border Crossing',
      narration:
        'Just 50 km apart on the flat Bari Doab lay two historic cities linked by the Grand Trunk Road and main railway. Drop a pin on the Lahore–Amritsar crossing where kafilas and refugee trains collided in August–November 1947.',
      camera: { lat: 31.6, lon: 74.6, distance: 1.85 },
      time: { stop: 'history', year: 1947, month: 8, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_ravi'],
      prompt: {
        kind: 'drop-pin',
        instruction: 'Drop a pin at the Lahore–Amritsar border crossing (Wagah–Attari corridor).',
        answer_ref: 'ans_partition_lahore_amritsar_pin',
        tolerance: 2.5,
      },
      sources: [{ source_id: 'src_hill_partition_flows_2008', kind: 'secondary' }],
    },
    {
      id: 'partmig_s4_east_west_contrast',
      title: '4 · Why Bengal Moved Differently From Punjab',
      narration:
        'In the east, braided delta rivers slowed rapid mass treks and Mahatma Gandhi’s peace fasts in Calcutta plus the 1950 Nehru–Liaquat Pact damped immediate violence—yielding periodic waves through 1950, 1964, and 1971 into West Bengal, Tripura, and Assam.',
      camera: { lat: 23.6, lon: 88.9, distance: 2.1 },
      time: { stop: 'history', year: 1950, month: 4, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_ganga', 'feat_river_brahmaputra'],
      sources: [{ source_id: 'src_census_1951_displaced', kind: 'primary' }],
    },
    {
      id: 'partmig_s5_polity_economy',
      title: '5 · Rehabilitation, Land Pools & New Cities',
      narration:
        'Evacuee property pools let India resettle West Punjab canal-colony cultivators onto East Punjab lands (raising productivity), while planned refugee townships—Faridabad, Rajpura, Nilokheri, Chandigarh, and South Delhi colonies—remade urban North India.',
      camera: { lat: 29.4, lon: 76.8, distance: 2.1 },
      time: { stop: 'history', year: 1951, month: 3, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry'],
      highlight: [],
      sources: [{ source_id: 'src_census_1951_displaced', kind: 'primary' }],
    },
    {
      id: 'partmig_s6_recall',
      title: '6 · Recall: Geography Shapes Migration Corridors',
      narration:
        'From 1947 rail corridors to modern Bihar–Punjab agricultural trains and Kerala–GCC air corridors, human movement consistently follows transport arteries, wage/safety differentials, and kin networks.',
      camera: { lat: 28.6, lon: 77.2, distance: 2.5 },
      time: { stop: 'modern', year: 2024, month: 1, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_indus', 'feat_river_ganga'],
    },
  ],
  mains_prompt: {
    question:
      'Compare the spatial and temporal patterns of the 1947 Partition migrations across Punjab and Bengal, and assess how rehabilitation reshaped India’s post-independence urban and agrarian geography. (150 words)',
    word_limit: 150,
    key_points: [
      'Punjab: rapid, near-complete two-way exchange (~Aug–Nov 1947) concentrated along GT Road and North Western Railway (Lahore–Amritsar–Delhi).',
      'Bengal: protracted multi-decade waves (1947, 1950, 1964, 1971) shaped by deltaic geography, Nehru–Liaquat Pact (1950), into West Bengal, Tripura, and Assam.',
      'Policy: Ministry of Rehabilitation, Evacuee Property administration, graded land allotment in East Punjab.',
      'Long-term impact: Delhi/Kolkata rapid expansion, new townships (Faridabad, Chandigarh), and transfer of West Punjab canal-farming skills.',
    ],
  },
};
