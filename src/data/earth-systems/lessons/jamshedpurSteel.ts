import type { LessonDefinition } from '../../../types/earthSystems';

export const JAMSHEDPUR_STEEL_LESSON: LessonDefinition = {
  id: 'lesson_jamshedpur_steel',
  family: 'industry',
  short_name: 'Jamshedpur steel',
  minutes: 12,
  title: 'Chota Nagpur to Jamshedpur: Why Steel Sits Here',
  subtitle:
    'How Precambrian craton iron ore, Gondwana coking coal, river water, and colonial rail lines converged at Sakchi — and why Schedule V governance sits beside heavy industry.',
  region: 'Chota Nagpur Plateau & Singhbhum–Odisha Mineral Belt (Jharkhand–Odisha)',
  hook_stat:
    'Making 1 tonne of steel in a blast furnace takes roughly 1.4 tonnes of iron ore, about 0.8 tonnes of coal (mostly coking coal) and limestone — pulling plants to where heavy minerals meet water and rail.',
  format: 'lesson',
  authoring: {
    version: 1,
    author_role: 'curriculum',
    evidence_checked_at: '2026-12-18',
    tags: ['industrial-location', 'weber-triangle', 'chota-nagpur', 'fifth-schedule', 'upsc-gs1-gs3'],
  },
  nodes: [
    {
      id: 'node_jamshedpur_singhbhum_iron',
      label: 'Singhbhum–Odisha Hematite Belt (Noamundi / Gorumahisani)',
      discipline: 'physical',
      lat: 22.15,
      lon: 85.48,
      summary:
        'Precambrian Banded Hematite Quartzite (60–65% Fe) in West Singhbhum and Mayurbhanj–Keonjhar provides high-grade iron ore ~70–120 km south of Sakchi.',
    },
    {
      id: 'node_jamshedpur_jharia_coal',
      label: 'Damodar Valley Gondwana Coking Coal (Jharia / Bokaro)',
      discipline: 'physical',
      lat: 23.75,
      lon: 86.42,
      summary:
        'Permian Gondwana rift-basin strata hold nearly all of India’s prime metallurgical coking coal ~160–180 km north of Jamshedpur.',
    },
    {
      id: 'node_jamshedpur_sakchi_water_rail',
      label: 'Sakchi (Jamshedpur, 1907) & Bengal–Nagpur Rail',
      discipline: 'history',
      lat: 22.8,
      lon: 86.2,
      summary:
        'Selected in 1907 at the perennial Subarnarekha–Kharkai confluence beside the Kalimati (Tatanagar) railway connecting ore, coal, and Kolkata port.',
    },
    {
      id: 'node_jamshedpur_steel_cluster',
      label: 'Integrated Steel & Heavy Engineering Cluster',
      discipline: 'economy',
      lat: 22.81,
      lon: 86.18,
      summary:
        'Weight-losing Weberian triangle anchored TISCO (first ingot 1912), later joined by Bokaro, Rourkela, Durgapur, and Burnpur across the Chota Nagpur belt.',
    },
    {
      id: 'node_jamshedpur_fifth_schedule',
      label: 'Fifth Schedule, PESA 1996 & Forest Rights',
      discipline: 'polity',
      lat: 22.5,
      lon: 85.8,
      summary:
        'Singhbhum falls under the Constitution’s Fifth Schedule (Scheduled Areas) and PESA 1996, balancing mineral leases and land acquisition against tribal Gram Sabha rights.',
    },
  ],
  edges: [
    {
      id: 'edge_jamshedpur_iron_site',
      source: 'node_jamshedpur_singhbhum_iron',
      relation: 'supplies_high_grade_hematite_to',
      target: 'node_jamshedpur_sakchi_water_rail',
      kind: 'enables',
      from_discipline: 'physical',
      to_discipline: 'history',
      strength: 'necessary',
      valid_from: 1907,
      confidence: 'established',
      evidence: [
        { source_id: 'src_gsi_singhbhum_iron_coal', span: 'Gorumahisani & Noamundi Singhbhum iron belt', kind: 'primary' },
        { source_id: 'src_min_steel_tatasteel', span: '1904 Gorumahisani ore find by P. N. Bose; 1907 Sakchi site survey for Dorabji Tata by Weld, Srinivas Rao & Perin', kind: 'primary' },
      ],
    },
    {
      id: 'edge_jamshedpur_coal_site',
      source: 'node_jamshedpur_jharia_coal',
      relation: 'supplies_metallurgical_coking_coal_to',
      target: 'node_jamshedpur_sakchi_water_rail',
      kind: 'enables',
      from_discipline: 'physical',
      to_discipline: 'history',
      strength: 'necessary',
      valid_from: 1907,
      confidence: 'established',
      evidence: [
        { source_id: 'src_ibm_minerals_iron_coal', span: 'Jharia prime coking coal reserve concentration', kind: 'primary' },
      ],
    },
    {
      id: 'edge_jamshedpur_site_cluster',
      source: 'node_jamshedpur_sakchi_water_rail',
      relation: 'anchored_weight_losing_smelting_at',
      target: 'node_jamshedpur_steel_cluster',
      kind: 'enables',
      from_discipline: 'history',
      to_discipline: 'economy',
      strength: 'necessary',
      valid_from: 1912,
      confidence: 'established',
      evidence: [
        { source_id: 'src_min_steel_tatasteel', span: 'Subarnarekha–Kharkai water + Kalimati rail + 1912 ingot', kind: 'primary' },
      ],
    },
    {
      id: 'edge_jamshedpur_coal_cluster',
      source: 'node_jamshedpur_jharia_coal',
      relation: 'limits_domestic_blast_furnace_expansion',
      target: 'node_jamshedpur_steel_cluster',
      kind: 'constrains',
      from_discipline: 'physical',
      to_discipline: 'economy',
      strength: 'contributing',
      valid_from: 1956,
      confidence: 'established',
      evidence: [
        { source_id: 'src_ibm_minerals_iron_coal', span: 'Domestic coking coal deficit driving seaborne imports', kind: 'primary' },
      ],
    },
    {
      id: 'edge_jamshedpur_schedule5_governs',
      source: 'node_jamshedpur_fifth_schedule',
      relation: 'regulates_land_and_mining_leases_for',
      target: 'node_jamshedpur_steel_cluster',
      kind: 'governs',
      from_discipline: 'polity',
      to_discipline: 'economy',
      strength: 'contributing',
      valid_from: 1950,
      confidence: 'established',
      evidence: [
        { source_id: 'src_constitution_art3_art371', span: 'Fifth Schedule: Scheduled Areas and Tribes Advisory Councils', kind: 'primary' },
      ],
    },
  ],
  scenes: [
    {
      id: 'jamshedpur_s1_hook',
      title: '1 · Weight-Losing Geography',
      narration:
        'Why wasn’t India’s first major steel plant built in Mumbai or Delhi, where the buyers lived? Because smelting 1 tonne of steel burns roughly 2.5 tonnes of heavy ore, coking coal, and limestone — pulling steel to the raw-material triangle.',
      camera: { lat: 22.8, lon: 86.2, distance: 2.1 },
      time: { stop: 'history', year: 1907, month: 12, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_ganga'],
      sources: [{ source_id: 'src_min_steel_tatasteel', kind: 'primary' }],
    },
    {
      id: 'jamshedpur_s2_geology',
      title: '2 · Two Geological Ages, One Triangle',
      narration:
        'Precambrian iron formations in Singhbhum–Odisha (60–65% Fe) sit barely 100–200 km south of Permian Gondwana coal seams in the Damodar rift valley (Jharia, Bokaro), with Sundargarh limestone close west.',
      camera: { lat: 22.9, lon: 85.9, distance: 2.0 },
      time: { stop: 'deep_time', year: 1907, month: 12, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'tectonics'],
      highlight: [],
      sources: [{ source_id: 'src_gsi_singhbhum_iron_coal', kind: 'primary' }],
    },
    {
      id: 'jamshedpur_s3_pick_site',
      title: '3 · Predict: Pick the Steel Plant Site',
      narration:
        'In 1907 Tata’s prospectors (C. M. Weld, Srinivas Rao and C. P. Perin), following P. N. Bose’s 1904 iron-ore find at Gorumahisani, hunted for a site with perennial cooling water between Jharia coal (north) and Gorumahisani/Noamundi iron ore (south), right on the railway to Kolkata port. Drop a pin at the optimal site.',
      camera: { lat: 22.7, lon: 86.0, distance: 1.9 },
      time: { stop: 'history', year: 1907, month: 12, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: [],
      prompt: {
        kind: 'drop-pin',
        instruction: 'Drop a pin at Sakchi (Jamshedpur) at the Subarnarekha–Kharkai confluence.',
        answer_ref: 'ans_jamshedpur_site_pin',
        tolerance: 2.2,
      },
      sources: [{ source_id: 'src_min_steel_tatasteel', kind: 'primary' }],
    },
    {
      id: 'jamshedpur_s4_break_coal',
      title: '4 · Break It: The Coking Coal Bottleneck',
      narration:
        'While India has vast hematite iron ore across several states, one metallurgical input is tightly concentrated in a single river valley — and its depletion forces coastal plants to import from Australia. Which node is the bottleneck?',
      camera: { lat: 23.4, lon: 86.2, distance: 2.0 },
      time: { stop: 'modern', year: 2024, month: 6, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: [],
      active_break_node: 'node_jamshedpur_jharia_coal',
      prompt: {
        kind: 'remove-node',
        instruction: 'Pick the mineral node whose scarcity creates India’s primary steel-input import dependence.',
        answer_ref: 'ans_jamshedpur_coking_coal',
        options: [
          { id: 'node_jamshedpur_jharia_coal', label: 'Damodar Valley Prime Coking Coal (Jharia)' },
          { id: 'node_jamshedpur_singhbhum_iron', label: 'Singhbhum–Odisha Hematite Iron Ore' },
          { id: 'node_jamshedpur_sakchi_water_rail', label: 'Subarnarekha–Kharkai Water & Rail' },
        ],
      },
      sources: [{ source_id: 'src_ibm_minerals_iron_coal', kind: 'primary' }],
    },
    {
      id: 'jamshedpur_s5_polity',
      title: '5 · Fifth Schedule & Resource Governance',
      narration:
        'Chota Nagpur’s mineral belt overlaps Ho, Santhal, Munda, and Oraon homelands protected under the Fifth Schedule and PESA 1996 (requiring Gram Sabha consultation) — explaining why Jharkhand split from Bihar in 2000 and why mineral royalties and rehabilitation dominate state politics.',
      camera: { lat: 22.6, lon: 85.6, distance: 2.0 },
      time: { stop: 'modern', year: 2000, month: 11, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry'],
      highlight: [],
      sources: [{ source_id: 'src_constitution_art3_art371', kind: 'primary' }],
    },
    {
      id: 'jamshedpur_s6_recall',
      title: '6 · Recall: Inland Triangles vs Coastal Plants',
      narration:
        'Contrast inland Chota Nagpur steel (Jamshedpur, Bokaro, Rourkela built on domestic coal + ore) with modern coastal plants (Visakhapatnam, Paradip, Kalinganagar-port links) built to receive imported Australian coking coal.',
      camera: { lat: 21.8, lon: 86.4, distance: 2.3 },
      time: { stop: 'modern', year: 2025, month: 6, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: [],
    },
  ],
  mains_prompt: {
    question:
      'Explain the geographical and geological factors that anchored India’s early integrated steel belt in Chota Nagpur (Jamshedpur), and discuss why modern steel capacity is shifting toward coastal locations. (150 words)',
    word_limit: 150,
    key_points: [
      'Weight-losing Weberian triangle: Singhbhum–Odisha hematite (~70–120 km south), Jharia/Bokaro prime coking coal (~180 km north), Sundargarh limestone.',
      'Perennial Subarnarekha–Kharkai water and Bengal–Nagpur Railway connectivity to Kolkata port (Sakchi 1907).',
      'Governance overlay: Fifth Schedule, PESA 1996, and forest clearance norms shape land acquisition and tribal benefit-sharing.',
      'Coastal shift (Visakhapatnam, Paradip, Hazira): domestic coking-coal deficit and high-ash coal drive reliance on imported Australian coking coal and export shipping.',
    ],
  },
};
