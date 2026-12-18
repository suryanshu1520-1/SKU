import type { LessonDefinition } from '../../../types/earthSystems';

export const RADCLIFFE_1947_LESSON: LessonDefinition = {
  id: 'lesson_radcliffe_1947',
  family: 'lines_on_map',
  short_name: 'Radcliffe 1947',
  minutes: 12,
  title: 'The Radcliffe Line (1947): Borders Across Rivers & Canals',
  subtitle:
    'How five weeks of boundary-making across the Indus and Bengal plains sliced integrated canal colonies, railway lines, and river basins.',
  region: 'Punjab & Bengal Boundary Commissions (August 1947)',
  hook_stat:
    'Published on 17 August 1947 — two days after independence — the Radcliffe Award cut across the Bari Doab and Sutlej canal systems built as a single British-era hydraulic grid.',
  format: 'lesson',
  authoring: {
    version: 1,
    author_role: 'curriculum',
    evidence_checked_at: '2026-12-18',
    tags: ['partition', 'radcliffe-line', 'indus-waters', 'borders', 'upsc-gs1-gs2'],
  },
  nodes: [
    {
      id: 'node_radcliffe_punjab_doabs',
      label: 'Five-River Alluvial Doabs & Gentle Gradient',
      discipline: 'physical',
      lat: 31.4,
      lon: 74.3,
      feature_ref: 'feat_river_indus',
      summary:
        'Flat Indo-Gangetic alluvium crossed by Ravi, Beas, and Sutlej offers no sharp mountain watershed between Lahore and Amritsar.',
    },
    {
      id: 'node_radcliffe_canal_grid',
      label: 'Unified British Canal Colonies (1885–1930s)',
      discipline: 'economy',
      lat: 31.1,
      lon: 73.9,
      summary:
        'Barrages and link canals moved snowmelt water across doabs to settle Lyallpur, Montgomery, and Bari Doab farmlands as one engineered basin.',
    },
    {
      id: 'node_radcliffe_commission',
      label: 'Punjab & Bengal Boundary Commissions (17 Aug 1947)',
      discipline: 'polity',
      lat: 31.6,
      lon: 74.6,
      summary:
        'Chaired by Sir Cyril Radcliffe under terms citing contiguous religious majorities plus "other factors" (communication lines, canal headworks, economic disruption).',
    },
    {
      id: 'node_radcliffe_canal_headworks',
      label: 'Madhopur (Ravi) & Ferozepur (Sutlej) Headworks',
      discipline: 'economy',
      lat: 31.8,
      lon: 75.2,
      feature_ref: 'feat_river_sutlej',
      summary:
        'Headworks controlling downstream Pakistani canals fell inside Indian East Punjab, turning irrigation gates into immediate cross-border leverage.',
    },
    {
      id: 'node_radcliffe_gurdaspur_corridor',
      label: 'Gurdaspur Eastern Tehsils & J&K Link',
      discipline: 'history',
      lat: 32.15,
      lon: 75.45,
      summary:
        'Awarding Pathankot, Gurdaspur, and Batala tehsils to India preserved an overland corridor from East Punjab into Jammu and Kashmir.',
    },
    {
      id: 'node_radcliffe_indus_treaty',
      label: '1948 Standstill Lapse → 1960 Indus Waters Treaty',
      discipline: 'polity',
      lat: 30.9,
      lon: 74.5,
      summary:
        'After East Punjab briefly halted Dipalpur/UBDC water in April 1948, World Bank mediation produced the 1960 IWT splitting Eastern vs Western rivers.',
    },
  ],
  edges: [
    {
      id: 'edge_radcliffe_doab_canals',
      source: 'node_radcliffe_punjab_doabs',
      relation: 'enabled_inter_doab_weir_engineering',
      target: 'node_radcliffe_canal_grid',
      kind: 'enables',
      from_discipline: 'physical',
      to_discipline: 'economy',
      strength: 'necessary',
      valid_from: 1885,
      confidence: 'established',
      evidence: [
        { source_id: 'src_chester_radcliffe_2009', span: 'Upper Bari Doab and Triple Canal integrated irrigation system', kind: 'secondary' },
      ],
    },
    {
      id: 'edge_radcliffe_commission_gurdaspur',
      source: 'node_radcliffe_commission',
      relation: 'assigned_eastern_gurdaspur_and_amritsar',
      target: 'node_radcliffe_gurdaspur_corridor',
      kind: 'causes',
      from_discipline: 'polity',
      to_discipline: 'history',
      strength: 'necessary',
      valid_from: 1947,
      confidence: 'established',
      evidence: [
        { source_id: 'src_radcliffe_punjab_1947', span: 'Punjab Boundary Commission Award, 17 August 1947', kind: 'primary' },
      ],
    },
    {
      id: 'edge_radcliffe_commission_headworks',
      source: 'node_radcliffe_commission',
      relation: 'severed_upstream_weirs_from_downstream_canals',
      target: 'node_radcliffe_canal_headworks',
      kind: 'causes',
      from_discipline: 'polity',
      to_discipline: 'economy',
      strength: 'necessary',
      valid_from: 1947,
      confidence: 'established',
      evidence: [
        { source_id: 'src_radcliffe_punjab_1947', span: 'Ferozepur and Madhopur placed in East Punjab', kind: 'primary' },
        { source_id: 'src_chester_radcliffe_2009', span: 'Ferozepur salience and canal headworks deliberations', kind: 'secondary' },
      ],
    },
    {
      id: 'edge_radcliffe_headworks_canals',
      source: 'node_radcliffe_canal_headworks',
      relation: 'controls_dry_season_canal_supply',
      target: 'node_radcliffe_canal_grid',
      kind: 'constrains',
      from_discipline: 'economy',
      to_discipline: 'economy',
      strength: 'necessary',
      valid_from: 1948,
      confidence: 'established',
      evidence: [
        { source_id: 'src_iwt_1960_text', span: '1960 treaty allocating the Eastern rivers to India and the Western rivers to Pakistan', kind: 'primary' },
      ],
    },
    {
      id: 'edge_radcliffe_headworks_treaty',
      source: 'node_radcliffe_canal_headworks',
      relation: 'necessitated_basin_partition_treaty',
      target: 'node_radcliffe_indus_treaty',
      kind: 'causes',
      from_discipline: 'economy',
      to_discipline: 'polity',
      strength: 'necessary',
      valid_from: 1960,
      confidence: 'established',
      evidence: [
        { source_id: 'src_iwt_1960_text', span: 'Indus Waters Treaty 1960 dividing three Eastern & three Western rivers', kind: 'primary' },
      ],
    },
  ],
  scenes: [
    {
      id: 'radcliffe_s1_hook',
      title: '1 · A Line Drawn Across Flat Alluvium',
      narration:
        'On 17 August 1947, two days after Independence, the Radcliffe Award revealed a border drawn across flat river doabs in Punjab and the Ganga delta in Bengal — with zero natural mountain frontier between Lahore and Amritsar.',
      camera: { lat: 31.3, lon: 74.6, distance: 2.0 },
      time: { stop: 'history', year: 1947, month: 8, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_indus', 'feat_river_ravi', 'feat_river_sutlej'],
      sources: [{ source_id: 'src_radcliffe_punjab_1947', kind: 'primary' }],
    },
    {
      id: 'radcliffe_s2_draw_line',
      title: '2 · Predict: Draw the Punjab Radcliffe Line',
      narration:
        'Trace the border from Pathankot/Gurdaspur south-west between Lahore and Amritsar down toward Ferozepur and Fazilka along the Sutlej, then compare your trace with the 1947 award.',
      camera: { lat: 31.2, lon: 74.6, distance: 1.9 },
      time: { stop: 'history', year: 1947, month: 8, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_ravi', 'feat_river_sutlej'],
      prompt: {
        kind: 'draw-line',
        instruction:
          'Draw the 1947 Punjab boundary from Gurdaspur/Pathankot between Lahore and Amritsar down to Ferozepur–Fazilka.',
        answer_ref: 'ans_radcliffe_punjab_line',
        tolerance: 1.2,
        line_hint: {
          start_label: 'Pathankot / Gurdaspur (32.3°N, 75.4°E)',
          end_label: 'Fazilka / Bahawalpur border (30.0°N, 73.8°E)',
          expected_points_min: 3,
        },
      },
      sources: [{ source_id: 'src_radcliffe_punjab_1947', kind: 'primary' }],
    },
    {
      id: 'radcliffe_s3_other_factors',
      title: '3 · "Other Factors": Gurdaspur & Murshidabad',
      narration:
        'Radcliffe’s mandate weighed contiguous majorities alongside "other factors": in Punjab, eastern Gurdaspur linked Pathankot to J&K; in Bengal, Muslim-majority Murshidabad went to India to keep the Hooghly-Kolkata river system intact.',
      camera: { lat: 28.5, lon: 81.5, distance: 2.6 },
      time: { stop: 'history', year: 1947, month: 8, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_ganga', 'feat_river_ravi'],
      sources: [
        { source_id: 'src_radcliffe_1947', kind: 'primary' },
        { source_id: 'src_chester_radcliffe_2009', kind: 'secondary' },
      ],
    },
    {
      id: 'radcliffe_s4_break_headworks',
      title: '4 · Break It: Severing the Canal Grid',
      narration:
        'British engineers built the Punjab canals as one basin. Identify which node turned an administrative line into an international water crisis in April 1948 when East Punjab halted downstream canal supplies.',
      camera: { lat: 31.4, lon: 74.8, distance: 1.9 },
      time: { stop: 'history', year: 1948, month: 4, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_ravi', 'feat_river_sutlej'],
      active_break_node: 'node_radcliffe_canal_headworks',
      prompt: {
        kind: 'remove-node',
        instruction: 'Pick the node whose transfer across the border directly cut downstream Pakistani canal colonies.',
        answer_ref: 'ans_radcliffe_headworks',
        options: [
          { id: 'node_radcliffe_canal_headworks', label: 'Madhopur & Ferozepur Canal Headworks' },
          { id: 'node_radcliffe_gurdaspur_corridor', label: 'Gurdaspur Eastern Tehsils' },
          { id: 'node_radcliffe_punjab_doabs', label: 'Alluvial Doab Plain' },
        ],
      },
      sources: [{ source_id: 'src_iwt_1960_text', kind: 'primary' }],
    },
    {
      id: 'radcliffe_s5_polity',
      title: '5 · From Canal Dispute to the 1960 Treaty',
      narration:
        'Because engineering could not follow a demographic line, World Bank mediation (1951–1960) produced the 1960 Indus Waters Treaty — partitioning whole rivers (Eastern to India, Western to Pakistan) rather than sharing individual canals.',
      camera: { lat: 31.8, lon: 73.8, distance: 2.2 },
      time: { stop: 'history', year: 1960, month: 9, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_indus', 'feat_river_jhelum', 'feat_river_chenab', 'feat_river_sutlej'],
      sources: [{ source_id: 'src_iwt_1960_text', kind: 'primary' }],
    },
    {
      id: 'radcliffe_s6_recall',
      title: '6 · Recall: Rivers Outlive Cartography',
      narration:
        'Whether at Ferozepur on the Sutlej or Farakka on the Ganga, the 1947 Radcliffe lines left upstream headworks and downstream deltas in different countries — turning colonial infrastructure into permanent diplomacy.',
      camera: { lat: 28.0, lon: 81.0, distance: 2.6 },
      time: { stop: 'modern', year: 2025, month: 5, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_indus', 'feat_river_ganga'],
    },
  ],
  mains_prompt: {
    question:
      'Examine how the 1947 Radcliffe Awards in Punjab and Bengal subordinated river-basin unity to political cartography, and trace the long-term institutional consequences for India’s water diplomacy. (150 words)',
    word_limit: 150,
    key_points: [
      'Awarded 17 Aug 1947 across flat alluvial plains using demographic majorities plus "other factors" (Madhopur/Ferozepur headworks, Gurdaspur–J&K link, Murshidabad–Hooghly link).',
      'Severed integrated British-era Indus canal colonies from upstream weirs, triggering the April 1948 stoppage and the 1960 Indus Waters Treaty.',
      'Placed Farakka in India while the Padma flowed to East Pakistan/Bangladesh, leading to the 1975 barrage and 1996 Ganga Water Treaty.',
      'Demonstrates why political lines across river basins require durable treaty architecture (and remain vulnerable, e.g., IWT 2025 abeyance / Farakka 2026 lapse).',
    ],
  },
};
