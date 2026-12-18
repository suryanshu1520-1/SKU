import type { LessonDefinition } from '../../../types/earthSystems';

export const SUNDARBANS_SLR_LESSON: LessonDefinition = {
  id: 'lesson_sundarbans_slr',
  family: 'changing_climate',
  short_name: 'Sundarbans SLR',
  minutes: 12,
  title: 'Sundarbans & Sea-Level Rise: Delta Sediment vs Rising Seas',
  subtitle:
    'Why a tidal delta survives only when river silt and mangrove roots build land as fast as seas rise and mud compacts — and what happens when dams or embankments break that balance.',
  region: 'Sundarbans & Ganga–Brahmaputra–Meghna Delta (West Bengal & Bangladesh)',
  hook_stat:
    'IPCC AR6 puts global sea-level rise at ~3.7 mm/yr (2006–2018), while NCCR shoreline data show >60% of West Bengal’s coast eroding, and the delta itself is sinking by roughly another 2.5 mm a year.',
  format: 'lesson',
  authoring: {
    version: 1,
    author_role: 'curriculum',
    evidence_checked_at: '2026-12-18',
    tags: ['sea-level-rise', 'sundarbans', 'mangroves', 'blue-carbon', 'upsc-gs1-gs3'],
  },
  nodes: [
    {
      id: 'node_sundarbans_global_slr',
      label: 'Thermal Expansion & Ice-Sheet Sea-Level Rise',
      discipline: 'physical',
      lat: 21.5,
      lon: 89.2,
      summary:
        'Ocean warming and Greenland/Antarctic melt accelerated global mean sea-level rise to ~3.7 mm/yr (IPCC AR6), amplified in the Bengal delta by sediment compaction.',
    },
    {
      id: 'node_sundarbans_gbm_sediment',
      label: 'Ganga–Brahmaputra–Meghna Silt Supply',
      discipline: 'physical',
      lat: 23.8,
      lon: 89.5,
      feature_ref: 'feat_river_ganga',
      summary:
        'Himalayan erosion delivers massive suspended silt down the Ganga–Brahmaputra; when floodwaters spread over tidal islands, vertical accretion offsets sea-level rise.',
    },
    {
      id: 'node_sundarbans_mangrove_belt',
      label: 'Sundarbans Mangrove Bio-Shield (~10,000 km²)',
      discipline: 'physical',
      lat: 21.95,
      lon: 88.95,
      summary:
        'Aerial pneumatophores (Heritiera fomes / Sundari, Rhizophora) trap tidal silt, store dense blue carbon, and damp Bay of Bengal cyclone storm surges.',
    },
    {
      id: 'node_sundarbans_colonial_polders',
      label: '19th-Century Island Embankments & Farakka Diversion',
      discipline: 'history',
      lat: 22.1,
      lon: 88.4,
      summary:
        'Colonial zamindari embankments (polders) shut seasonal tides out of inhabited islands—stopping natural silt deposition while upstream barrages trap sediment.',
    },
    {
      id: 'node_sundarbans_crz_policy',
      label: 'CRZ Notification, Biosphere Reserve & UNESCO Protection',
      discipline: 'polity',
      lat: 22.0,
      lon: 88.8,
      summary:
        'CRZ-IA protects ecologically sensitive mangroves, Wildlife Protection Act 1972 protects Sundarbans Tiger Reserve, and the Indian (1987) and Bangladeshi (1997) Sundarbans are listed separately as UNESCO World Heritage Sites, each managed by its own government.',
    },
    {
      id: 'node_sundarbans_livelihoods',
      label: 'Islands Erosion, Salinity & Climate Migration',
      discipline: 'economy',
      lat: 21.65,
      lon: 88.08,
      summary:
        'Submerging outer islands (Ghoramara, Lohachara, Sagar edges) salinise paddy ponds and push seasonal labour migration toward Kolkata and southern cities.',
    },
  ],
  edges: [
    {
      id: 'edge_sundarbans_slr_livelihoods',
      source: 'node_sundarbans_global_slr',
      relation: 'drives_chronic_shoreline_retreat_in',
      target: 'node_sundarbans_livelihoods',
      kind: 'causes',
      from_discipline: 'physical',
      to_discipline: 'economy',
      strength: 'necessary',
      valid_from: 1990,
      confidence: 'established',
      evidence: [
        { source_id: 'src_ipcc_ar6_slr_srocc', span: 'AR6 WG1 sea-level acceleration and deltaic relative SLR', kind: 'primary' },
        { source_id: 'src_nccr_shoreline_sundarbans', span: '>60% West Bengal shoreline erosion (NCCR)', kind: 'primary' },
      ],
    },
    {
      id: 'edge_sundarbans_sediment_mangrove',
      source: 'node_sundarbans_gbm_sediment',
      relation: 'feeds_tidal_accretion_under',
      target: 'node_sundarbans_mangrove_belt',
      kind: 'enables',
      from_discipline: 'physical',
      to_discipline: 'physical',
      strength: 'necessary',
      confidence: 'established',
      evidence: [
        { source_id: 'src_unesco_sundarbans', span: 'Active GBM delta tidal sediment and mangrove dynamics', kind: 'secondary' },
      ],
    },
    {
      id: 'edge_sundarbans_mangrove_livelihoods',
      source: 'node_sundarbans_mangrove_belt',
      relation: 'buffers_cyclone_surge_and_erosion_for',
      target: 'node_sundarbans_livelihoods',
      kind: 'enables',
      from_discipline: 'physical',
      to_discipline: 'economy',
      strength: 'necessary',
      valid_from: 1900,
      confidence: 'established',
      evidence: [
        { source_id: 'src_unesco_sundarbans', span: 'Mangrove wave attenuation and nursery fisheries', kind: 'secondary' },
      ],
    },
    {
      id: 'edge_sundarbans_polders_sediment',
      source: 'node_sundarbans_colonial_polders',
      relation: 'starves_polder_interiors_of_accretion_from',
      target: 'node_sundarbans_gbm_sediment',
      kind: 'constrains',
      from_discipline: 'history',
      to_discipline: 'physical',
      strength: 'contributing',
      valid_from: 1870,
      confidence: 'established',
      evidence: [
        { source_id: 'src_ipcc_ar6_slr_srocc', span: 'SROCC embankment-induced sediment starvation in Asian megadeltas', kind: 'primary' },
      ],
    },
    {
      id: 'edge_sundarbans_crz_mangrove',
      source: 'node_sundarbans_crz_policy',
      relation: 'prohibits_clearing_of',
      target: 'node_sundarbans_mangrove_belt',
      kind: 'governs',
      from_discipline: 'polity',
      to_discipline: 'physical',
      strength: 'necessary',
      valid_from: 1991,
      confidence: 'established',
      evidence: [
        { source_id: 'src_unesco_sundarbans', span: 'Statutory protection of Sundarbans Biosphere & National Park', kind: 'secondary' },
      ],
    },
  ],
  scenes: [
    {
      id: 'sundarbans_s1_hook',
      title: '1 · A Delta Racing the Ocean',
      narration:
        'A delta is not solid rock—it is mud built by Himalayan rivers. Where global seas rise ~3.7 mm/yr and the delta mud sinks by roughly another 2.5 mm/yr, outer Sundarbans islands like Ghoramara and Sagar lose ground unless silt keeps building them up.',
      camera: { lat: 21.8, lon: 88.8, distance: 1.95 },
      time: { stop: 'modern', year: 2024, month: 5, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_ganga', 'feat_river_brahmaputra'],
      sources: [
        { source_id: 'src_ipcc_ar6_slr_srocc', kind: 'primary' },
        { source_id: 'src_nccr_shoreline_sundarbans', kind: 'primary' },
      ],
    },
    {
      id: 'sundarbans_s2_sediment_allocate',
      title: '2 · Predict: Concrete Walls vs Living Silt',
      narration:
        'Can concrete embankments alone save a sinking delta, or must natural river sediment + mangrove root trapping do the bulk of vertical land building? Set the share of long-term delta resilience that must come from natural sediment & mangrove accretion.',
      camera: { lat: 22.0, lon: 89.0, distance: 1.9 },
      time: { stop: 'modern', year: 2025, month: 8, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_ganga'],
      prompt: {
        kind: 'allocate',
        instruction:
          'Allocate the share of long-term Sundarbans resilience coming from natural sediment + mangrove accretion (vs hard concrete seawalls alone).',
        answer_ref: 'ans_sundarbans_sediment_budget',
        allocation_total: 100,
        allocation_unit: '% natural sediment & mangrove accretion',
      },
      sources: [{ source_id: 'src_ipcc_ar6_slr_srocc', kind: 'primary' }],
    },
    {
      id: 'sundarbans_s3_history_polders',
      title: '3 · The Polder Trap (1870s–Present)',
      narration:
        'Starting in the 19th century, islands were ringed with mud embankments so rice could be farmed year-round. Keeping tides out kept river silt out too—leaving island interiors sitting lower than high-tide river channels outside.',
      camera: { lat: 22.1, lon: 88.4, distance: 1.85 },
      time: { stop: 'history', year: 1875, month: 8, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_ganga'],
      sources: [{ source_id: 'src_ipcc_ar6_slr_srocc', kind: 'primary' }],
    },
    {
      id: 'sundarbans_s4_break_mangrove',
      title: '4 · Break It: Strip the Mangrove Buffer',
      narration:
        'During Cyclones Amphan (2020) and Remal (2024), mangrove belts absorbed storm-surge energy before waves hit Kolkata’s approaches. Which node, if cleared, immediately leaves outer islands exposed to surge breach and erosion?',
      camera: { lat: 21.9, lon: 89.0, distance: 1.9 },
      time: { stop: 'modern', year: 2024, month: 5, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'wind_belts'],
      highlight: ['feat_ne_monsoon'],
      active_break_node: 'node_sundarbans_mangrove_belt',
      prompt: {
        kind: 'remove-node',
        instruction: 'Select the biological shield whose loss exposes coastal settlements to storm surge and salinisation.',
        answer_ref: 'ans_sundarbans_mangrove_shield',
        options: [
          { id: 'node_sundarbans_mangrove_belt', label: 'Sundarbans Mangrove Bio-Shield' },
          { id: 'node_sundarbans_crz_policy', label: 'CRZ Notification & UNESCO Status' },
          { id: 'node_sundarbans_colonial_polders', label: '19th-Century Island Embankments' },
        ],
      },
      sources: [{ source_id: 'src_unesco_sundarbans', kind: 'secondary' }],
    },
    {
      id: 'sundarbans_s5_polity',
      title: '5 · CRZ, Blue Carbon & Transboundary Adaptation',
      narration:
        'Two-fifths of the Sundarbans lie in India (West Bengal CRZ-IA, Biosphere Reserve) and three-fifths in Bangladesh. Restoring tidal sediment exchange, salt-tolerant paddy, and mangrove blue-carbon corridors requires cross-border coordination.',
      camera: { lat: 22.0, lon: 89.3, distance: 2.0 },
      time: { stop: 'modern', year: 2025, month: 12, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_ganga', 'feat_river_meghna'],
      sources: [
        { source_id: 'src_unesco_sundarbans', kind: 'secondary' },
        { source_id: 'src_gorai_bangladesh_salinity', kind: 'secondary' },
      ],
    },
    {
      id: 'sundarbans_s6_recall',
      title: '6 · Recall: Relative Sea-Level Rise',
      narration:
        'Always separate eustatic global sea-level rise from relative delta sea-level rise: in the Sundarbans, upstream water/sediment diversion, polder subsidence, and cyclone surges multiply the global ocean trend.',
      camera: { lat: 21.8, lon: 88.9, distance: 2.2 },
      time: { stop: 'modern', year: 2025, month: 5, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_ganga'],
    },
  ],
  mains_prompt: {
    question:
      'Why is relative sea-level rise in the Sundarbans significantly faster than the global average, and why do mangrove restoration and sediment management outperform hard concrete seawalls alone? (150 words)',
    word_limit: 150,
    key_points: [
      'Relative SLR combines global ocean rise (~3.7 mm/yr, IPCC AR6) with delta mud compaction and embankment-induced sediment starvation.',
      'NCCR data show >60% of West Bengal’s coastline eroding (Ghoramara, Sagar), salinising freshwater ponds and driving livelihood migration.',
      'Hard polders block natural tidal silt deposition, leaving interiors below high-tide level and prone to catastrophic cyclone breaches.',
      'Mangroves trap suspended GBM silt (vertical accretion), store dense blue carbon, and attenuate cyclone storm surges under CRZ-IA & India–Bangladesh cooperation.',
    ],
  },
};
