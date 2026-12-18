import type { LessonDefinition } from '../../../types/earthSystems';

export const INDIAN_OCEAN_PORTS_LESSON: LessonDefinition = {
  id: 'lesson_indian_ocean_ports',
  family: 'ports_and_power',
  short_name: 'Indian Ocean ports',
  minutes: 12,
  title: 'Indian Ocean Ports: Hambantota, Gwadar, Chabahar & Sabang',
  subtitle:
    'Why deep-water ports along the east–west Suez–Malacca sea lane sit where they do — and how India balances maritime chokepoints, debt ports, and corridors.',
  region: 'Northern Indian Ocean Rim (Arabian Sea, Sri Lanka & Andaman–Malacca Arc)',
  hook_stat:
    'Roughly 80% of China’s seaborne oil imports and ~40% of global seaborne crude pass the Suez–Hambantota–Malacca trunk lane—driving port competition from Gwadar to Sabang.',
  format: 'lesson',
  authoring: {
    version: 1,
    author_role: 'curriculum',
    evidence_checked_at: '2026-12-18',
    tags: ['maritime-security', 'indian-ocean', 'ports', 'malacca', 'upsc-gs2'],
  },
  nodes: [
    {
      id: 'node_ports_trunk_lane',
      label: 'Suez–Malacca East–West Trunk Sea Lane',
      discipline: 'physical',
      lat: 6.0,
      lon: 81.0,
      feature_ref: 'hist_hippalus_monsoon_trade',
      summary:
        'Deep-water great-circle maritime highway sweeping past Socotra, Minicoy, southern Sri Lanka (Dondra Head), and Great Nicobar into the Malacca mouth.',
    },
    {
      id: 'node_ports_malacca_bottleneck',
      label: 'Strait of Malacca (~2.8 km Phillips Channel)',
      discipline: 'physical',
      lat: 1.43,
      lon: 102.89,
      feature_ref: 'hist_malacca_strait',
      summary:
        'Narrowest choke (~2.8 km) between Sumatra and Singapore carrying ~25–30% of global seaborne trade and most East Asian Gulf oil.',
    },
    {
      id: 'node_ports_gwadar_hambantota',
      label: 'Gwadar (CPEC) & Hambantota (99-Yr Concession)',
      discipline: 'economy',
      lat: 6.12,
      lon: 81.12,
      summary:
        'Gwadar (~400 km from Hormuz) anchors overland CPEC bypass ambitions; Hambantota (~6 nm off the main lane, leased 99 years in 2017) sits directly on India’s southern flank.',
    },
    {
      id: 'node_ports_india_vizhinjam_chabahar',
      label: 'Vizhinjam, Colombo West, Chabahar & Sabang Network',
      discipline: 'polity',
      lat: 5.89,
      lon: 95.32,
      summary:
        'India pairs domestic transshipment hubs (Vizhinjam 20 m draft) with Colombo West Terminal, Chabahar (Gulf of Oman), and Indonesia’s Sabang (~90 nm from Great Nicobar).',
    },
    {
      id: 'node_ports_anc_quad',
      label: 'Andaman & Nicobar Command (2001) & Quad IPMDA',
      discipline: 'polity',
      lat: 11.67,
      lon: 92.74,
      summary:
        'India’s sole tri-service theatre command at Port Blair overlooks the Six & Ten Degree Channels, paired with Quad satellite Maritime Domain Awareness.',
    },
  ],
  edges: [
    {
      id: 'edge_ports_lane_malacca',
      source: 'node_ports_trunk_lane',
      relation: 'converges_into_chokepoint',
      target: 'node_ports_malacca_bottleneck',
      kind: 'enables',
      from_discipline: 'physical',
      to_discipline: 'physical',
      strength: 'necessary',
      confidence: 'established',
      evidence: [
        { source_id: 'src_eia_hormuz_2024', span: 'Malacca Strait throughput and Phillips Channel constriction', kind: 'primary' },
      ],
    },
    {
      id: 'edge_ports_malacca_gwadar',
      source: 'node_ports_malacca_bottleneck',
      relation: 'drives_bypass_and_bunkering_investments_at',
      target: 'node_ports_gwadar_hambantota',
      kind: 'enables',
      from_discipline: 'physical',
      to_discipline: 'economy',
      strength: 'contributing',
      valid_from: 2013,
      confidence: 'established',
      evidence: [
        { source_id: 'src_cpec_gwadar_official', span: 'CPEC Gwadar corridor bypassing Malacca', kind: 'secondary' },
        { source_id: 'src_sri_lanka_hambantota_2017', span: '2017 Hambantota 99-year port concession', kind: 'secondary' },
      ],
    },
    {
      id: 'edge_ports_gwadar_india_response',
      source: 'node_ports_gwadar_hambantota',
      relation: 'prompts_counter_connectivity_at',
      target: 'node_ports_india_vizhinjam_chabahar',
      kind: 'causes',
      from_discipline: 'economy',
      to_discipline: 'polity',
      strength: 'contributing',
      valid_from: 2016,
      confidence: 'established',
      evidence: [
        { source_id: 'src_mea_chabahar_2024', span: 'Chabahar terminal partnership 72 km west of Gwadar', kind: 'primary' },
        { source_id: 'src_mea_indonesia_sabang_2018', span: 'India–Indonesia Sabang port connectivity 2018', kind: 'primary' },
        { source_id: 'src_mea_sagarmala_ports_2024', span: 'Vizhinjam deep-draft transshipment terminal', kind: 'primary' },
      ],
    },
    {
      id: 'edge_ports_anc_governs_malacca_approach',
      source: 'node_ports_anc_quad',
      relation: 'monitors_maritime_approaches_to',
      target: 'node_ports_malacca_bottleneck',
      kind: 'governs',
      from_discipline: 'polity',
      to_discipline: 'physical',
      strength: 'contributing',
      valid_from: 2001,
      confidence: 'established',
      evidence: [
        { source_id: 'src_mea_quad_anc_2024', span: 'Andaman & Nicobar Command (2001) & Quad IPMDA', kind: 'primary' },
      ],
    },
  ],
  scenes: [
    {
      id: 'ports_s1_hook',
      title: '1 · Ports Sit Where Sea Lanes Pinch',
      narration:
        'Look at a map of Indian Ocean ports—Gwadar, Chabahar, Vizhinjam, Colombo, Hambantota, Sabang. None are random. Every major port sits either beside a chokepoint mouth or within 10 nautical miles of the Suez–Malacca trunk lane.',
      camera: { lat: 10.0, lon: 78.0, distance: 2.8 },
      time: { stop: 'modern', year: 2025, month: 3, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'ocean_currents', 'historical_chokepoints'],
      highlight: ['hist_malacca_strait', 'hist_hormuz_strait', 'hist_hippalus_monsoon_trade'],
      sources: [{ source_id: 'src_eia_hormuz_2024', kind: 'primary' }],
    },
    {
      id: 'ports_s2_western_flank',
      title: '2 · Western Flank: Gwadar vs Chabahar (72 km Apart)',
      narration:
        'On the Makran coast east of Hormuz sit two deep-water ports barely 72 km apart: Gwadar (linking Pakistan’s CPEC overland toward Xinjiang) and Chabahar (India’s gateway to Afghanistan and INSTC bypassing Pakistan).',
      camera: { lat: 25.2, lon: 61.5, distance: 2.0 },
      time: { stop: 'modern', year: 2024, month: 5, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'historical_chokepoints'],
      highlight: ['hist_hormuz_strait'],
      sources: [
        { source_id: 'src_cpec_gwadar_official', kind: 'secondary' },
        { source_id: 'src_mea_chabahar_2024', kind: 'primary' },
      ],
    },
    {
      id: 'ports_s3_southern_tip',
      title: '3 · Southern Tip: Hambantota, Colombo & Vizhinjam',
      narration:
        'Southern Sri Lanka lies 6–10 nautical miles from the east–west shipping highway. Hambantota’s 2017 99-year lease raised dual-use concerns, while India backed Colombo West Terminal and commissioned its own 20-m deep Vizhinjam transshipment hub.',
      camera: { lat: 7.5, lon: 79.0, distance: 2.0 },
      time: { stop: 'modern', year: 2024, month: 10, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'ocean_currents', 'historical_chokepoints'],
      highlight: ['hist_hippalus_monsoon_trade'],
      sources: [
        { source_id: 'src_sri_lanka_hambantota_2017', kind: 'secondary' },
        { source_id: 'src_mea_sagarmala_ports_2024', kind: 'primary' },
      ],
    },
    {
      id: 'ports_s4_sabang_pin',
      title: '4 · Predict: Place the Andaman–Malacca Gateway Port',
      narration:
        'In May 2018 India and Indonesia agreed to develop port connectivity at Weh Island, Aceh—just ~90 nautical miles south-east of Great Nicobar at the northern mouth of Malacca. Drop a pin on Sabang.',
      camera: { lat: 6.5, lon: 94.5, distance: 2.0 },
      time: { stop: 'modern', year: 2018, month: 5, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'historical_chokepoints'],
      highlight: ['hist_malacca_strait'],
      prompt: {
        kind: 'drop-pin',
        instruction: 'Drop a pin at Sabang (northern tip of Sumatra) opposite Great Nicobar.',
        answer_ref: 'ans_ports_sabang_pin',
        tolerance: 2.8,
      },
      sources: [{ source_id: 'src_mea_indonesia_sabang_2018', kind: 'primary' }],
    },
    {
      id: 'ports_s5_break_malacca',
      title: '5 · Break It: The Malacca Dilemma',
      narration:
        'Why do overland pipelines and Makran ports get built at huge cost despite rugged mountains? Remove the chokepoint node whose closure forces East Asian shipping onto long detours through Sunda or Lombok straits.',
      camera: { lat: 2.5, lon: 102.0, distance: 2.3 },
      time: { stop: 'modern', year: 2025, month: 3, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'historical_chokepoints'],
      highlight: ['hist_malacca_strait', 'hist_sunda_strait', 'hist_lombok_strait'],
      active_break_node: 'node_ports_malacca_bottleneck',
      prompt: {
        kind: 'remove-node',
        instruction: 'Select the strait whose constriction drives bypass corridor investments across the Indian Ocean.',
        answer_ref: 'ans_ports_malacca_choke',
        options: [
          { id: 'node_ports_malacca_bottleneck', label: 'Strait of Malacca (2.8 km Phillips Channel)' },
          { id: 'node_ports_gwadar_hambantota', label: 'Gwadar & Hambantota Ports' },
          { id: 'node_ports_anc_quad', label: 'Andaman & Nicobar Command' },
        ],
      },
      sources: [{ source_id: 'src_eia_hormuz_2024', kind: 'primary' }],
    },
    {
      id: 'ports_s6_recall',
      title: '6 · Recall: Corridors & Maritime Domain Awareness',
      narration:
        'Connect port geography to strategy: India uses Andaman & Nicobar Command, Quad IPMDA, Vizhinjam/Vadhavan, Chabahar (INSTC), and IMEC to balance dual-use ports along the Indian Ocean rim.',
      camera: { lat: 12.0, lon: 80.0, distance: 2.8 },
      time: { stop: 'modern', year: 2025, month: 6, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'historical_chokepoints'],
      highlight: ['hist_hormuz_strait', 'hist_malacca_strait'],
      sources: [
        { source_id: 'src_mea_instc_imec_2023', kind: 'primary' },
        { source_id: 'src_mea_quad_anc_2024', kind: 'primary' },
      ],
    },
  ],
  mains_prompt: {
    question:
      'Analyse the strategic and economic logic behind major port developments around the northern Indian Ocean (Gwadar, Chabahar, Hambantota, Vizhinjam, and Sabang), and examine India’s multi-modal corridor response. (150 words)',
    word_limit: 150,
    key_points: [
      'Trunk sea-lane geometry: Suez–Malacca highway carries ~40% of global seaborne crude and ~80% of China’s oil imports through Malacca.',
      'Chokepoint bypass & presence: Gwadar (CPEC Malacca bypass), Hambantota (6 nm off trunk lane, 2017 concession) raise dual-use security concerns.',
      'India’s counter-network: Chabahar (Gulf of Oman/INSTC), Vizhinjam & Vadhavan (domestic deep-draft transshipment), Colombo West Terminal, Sabang (Aceh–Nicobar).',
      'Maritime governance & corridors: Andaman & Nicobar Command, Quad IPMDA, SAGAR/MAHASAGAR vision, and IMEC.',
    ],
  },
};
