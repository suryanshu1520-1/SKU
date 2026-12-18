import type { LessonDefinition } from '../../../types/earthSystems';

export const PUNJAB_RICE_TRAP_LESSON: LessonDefinition = {
  id: 'lesson_punjab_rice_trap',
  family: 'food_and_farm',
  short_name: 'Punjab rice trap',
  minutes: 12,
  title: 'Punjab’s Rice Trap: Canals, MSP & Falling Aquifers',
  subtitle:
    'How a semi-arid wheat-and-maize plain became India’s rice bowl — and how free power, MSP procurement, and the 2009 water law locked in groundwater mining.',
  region: 'Punjab–Haryana Sutlej–Beas Alluvial Plain (Northwest India)',
  hook_stat:
    'Punjab averages only about 550 mm of rain a year — far below paddy’s ~1,200–1,500 mm water need — pushing groundwater extraction to about 156% of annual recharge.',
  format: 'lesson',
  authoring: {
    version: 1,
    author_role: 'curriculum',
    evidence_checked_at: '2026-12-18',
    tags: ['agriculture', 'msp', 'groundwater', 'green-revolution', 'upsc-gs3'],
  },
  nodes: [
    {
      id: 'node_punjab_semi_arid_climate',
      label: 'Semi-Arid Monsoon Margin (~550 mm Rain)',
      discipline: 'physical',
      lat: 30.8,
      lon: 75.5,
      feature_ref: 'feat_sw_monsoon',
      summary:
        'Lying at the western tail of the Bay of Bengal monsoon branch, Punjab averages about 550 mm of rain (more in the sub-montane north-east, less in the south-west)—suited naturally to wheat, maize, millets, and cotton rather than flooded rice.',
    },
    {
      id: 'node_punjab_alluvial_aquifer',
      label: 'Deep Indo-Gangetic Alluvial Aquifer',
      discipline: 'physical',
      lat: 30.6,
      lon: 75.8,
      feature_ref: 'feat_river_sutlej',
      summary:
        'Thick Quaternary river sands hold vast groundwater recharged slowly by Himalayan snowmelt rivers and monsoon seepage—now extracted at about 156% of recharge.',
    },
    {
      id: 'node_punjab_green_revolution',
      label: 'Green Revolution & Bhakra–Canal Package (1966)',
      discipline: 'history',
      lat: 30.9,
      lon: 75.85,
      summary:
        'HYV seeds, Bhakra–Nangal canals, and rural electrification turned food-deficit India food-secure by the 1970s, expanding paddy from ~2.3 lakh ha (1960) to >30 lakh ha.',
    },
    {
      id: 'node_punjab_msp_procurement',
      label: 'Open-Ended MSP Procurement & Free Tubewell Power',
      discipline: 'economy',
      lat: 30.3,
      lon: 75.6,
      summary:
        'Guaranteed FCI/state buying at MSP (₹2,441/qtl common paddy 2026–27) plus unmetered farm electricity removes price and water-cost signals, locking out maize and pulses.',
    },
    {
      id: 'node_punjab_subsoil_act_2009',
      label: 'Punjab Preservation of Subsoil Water Act (2009)',
      discipline: 'polity',
      lat: 30.73,
      lon: 76.78,
      summary:
        'Statute barring paddy nurseries before 10 May and transplanting before a notified date (10 June in the 2009 Act; notified earlier, from 1 June, in 2025) to align paddy with monsoon rains—saving pre-monsoon evaporation but compressing the October harvest and stubble burning.',
    },
    {
      id: 'node_punjab_diversification',
      label: 'Crop Diversification & Direct Seeded Rice (DSR)',
      discipline: 'economy',
      lat: 31.1,
      lon: 75.3,
      summary:
        'Policy options—maize/pulses MSP procurement, Direct Seeded Rice, and metered power subsidies—struggle without assured market parity with paddy.',
    },
  ],
  edges: [
    {
      id: 'edge_punjab_climate_aquifer',
      source: 'node_punjab_semi_arid_climate',
      relation: 'limits_natural_recharge_of',
      target: 'node_punjab_alluvial_aquifer',
      kind: 'constrains',
      from_discipline: 'physical',
      to_discipline: 'physical',
      strength: 'necessary',
      confidence: 'established',
      evidence: [
        { source_id: 'src_cgwb_punjab_gw_2024', span: 'Punjab stage of groundwater extraction about 156% across assessment units', kind: 'primary' },
      ],
    },
    {
      id: 'edge_punjab_gr_msp',
      source: 'node_punjab_green_revolution',
      relation: 'institutionalised_procurement_through',
      target: 'node_punjab_msp_procurement',
      kind: 'enables',
      from_discipline: 'history',
      to_discipline: 'economy',
      strength: 'necessary',
      valid_from: 1966,
      confidence: 'established',
      evidence: [
        { source_id: 'src_regsus_2026', span: 'Rice–wheat shift driven by HYV, tubewells, and assured procurement', kind: 'secondary' },
        { source_id: 'src_cacp_msp_paddy_2025', span: 'Open-ended paddy procurement and power subsidy nexus', kind: 'primary' },
      ],
    },
    {
      id: 'edge_punjab_msp_aquifer',
      source: 'node_punjab_msp_procurement',
      relation: 'drives_tubewell_overdraft_of',
      target: 'node_punjab_alluvial_aquifer',
      kind: 'causes',
      from_discipline: 'economy',
      to_discipline: 'physical',
      strength: 'necessary',
      valid_from: 1975,
      confidence: 'established',
      evidence: [
        { source_id: 'src_cgwb_punjab_gw_2024', span: '111 of 153 blocks over-exploited, driven by paddy tubewell pumping', kind: 'primary' },
      ],
    },
    {
      id: 'edge_punjab_msp_diversify',
      source: 'node_punjab_msp_procurement',
      relation: 'crowds_out_low_water_crops_in',
      target: 'node_punjab_diversification',
      kind: 'constrains',
      from_discipline: 'economy',
      to_discipline: 'economy',
      strength: 'necessary',
      valid_from: 1990,
      confidence: 'established',
      evidence: [
        { source_id: 'src_cacp_msp_paddy_2025', span: 'Relative risk-return superiority of assured paddy MSP', kind: 'primary' },
      ],
    },
    {
      id: 'edge_punjab_act_aquifer',
      source: 'node_punjab_subsoil_act_2009',
      relation: 'delays_transplanting_to_curb_loss_from',
      target: 'node_punjab_alluvial_aquifer',
      kind: 'governs',
      from_discipline: 'polity',
      to_discipline: 'physical',
      strength: 'contributing',
      valid_from: 2009,
      confidence: 'established',
      evidence: [
        { source_id: 'src_liu_2022_jgr', span: '2009 Act shifted transplanting into June monsoon onset', kind: 'secondary' },
      ],
    },
  ],
  scenes: [
    {
      id: 'punjab_s1_hook',
      title: '1 · Growing a Delta Crop on Semi-Arid Plains',
      narration:
        'West Bengal and Odisha grow paddy under 1,500–2,000 mm of monsoon rain. Punjab averages about 550 mm — yet delivers India’s largest share of central-pool rice by pumping deep aquifers faster than rain refills them.',
      camera: { lat: 30.8, lon: 75.5, distance: 2.0 },
      time: { stop: 'modern', year: 2024, month: 7, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_sutlej', 'feat_river_beas'],
      sources: [{ source_id: 'src_cgwb_punjab_gw_2024', kind: 'primary' }],
    },
    {
      id: 'punjab_s2_shade_months',
      title: '2 · Predict: Punjab’s Paddy Calendar',
      narration:
        'Unlike wheat (a winter Rabi crop), paddy is grown across the hot summer–monsoon months. Shade the months when paddy stands in Punjab’s fields from transplanting to harvest.',
      camera: { lat: 30.6, lon: 75.7, distance: 2.0 },
      time: { stop: 'modern', year: 2024, month: 8, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'wind_belts'],
      highlight: ['feat_sw_monsoon'],
      prompt: {
        kind: 'shade-months',
        instruction: 'Shade the months (Jan–Dec) covering Punjab’s Kharif paddy season from June transplanting to October harvest.',
        answer_ref: 'ans_punjab_paddy_months',
      },
      sources: [
        { source_id: 'src_ie_2025_paddy_date', kind: 'secondary' },
        { source_id: 'src_liu_2022_jgr', kind: 'secondary' },
      ],
    },
    {
      id: 'punjab_s3_history',
      title: '3 · From Wheat Bowl to Rice–Wheat Monoculture',
      narration:
        'In 1960 Punjab grew barely 2.3 lakh hectares of rice. After 1966, HYV wheat–rice rotations, tubewells, and Food Corporation of India depots turned paddy into a zero-market-risk Kharif staple exceeding 30 lakh hectares.',
      camera: { lat: 30.9, lon: 75.8, distance: 1.95 },
      time: { stop: 'history', year: 1966, month: 7, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_sutlej'],
      sources: [{ source_id: 'src_regsus_2026', kind: 'secondary' }],
    },
    {
      id: 'punjab_s4_break_msp',
      title: '4 · Break It: What Holds the Trap Shut?',
      narration:
        'Farmers know water tables are falling — tubewell bores keep getting deeper. Which single institutional node, if removed, shifts crop economics back toward maize, pulses, cotton, and millets?',
      camera: { lat: 30.5, lon: 75.6, distance: 2.0 },
      time: { stop: 'modern', year: 2025, month: 6, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry'],
      highlight: [],
      active_break_node: 'node_punjab_msp_procurement',
      prompt: {
        kind: 'remove-node',
        instruction: 'Pick the economic policy node that locks Punjab farmers into water-intensive paddy.',
        answer_ref: 'ans_punjab_remove_msp',
        options: [
          { id: 'node_punjab_msp_procurement', label: 'Open-Ended MSP Procurement & Free Tubewell Power' },
          { id: 'node_punjab_subsoil_act_2009', label: '2009 Subsoil Water Act' },
          { id: 'node_punjab_semi_arid_climate', label: 'Semi-Arid Monsoon Climate' },
        ],
      },
      sources: [{ source_id: 'src_cacp_msp_paddy_2025', kind: 'primary' }],
    },
    {
      id: 'punjab_s5_polity',
      title: '5 · One Law Solved Water, Created Smoke',
      narration:
        'The 2009 Subsoil Water Act barred early May transplanting (when pan evaporation is highest), cutting peak May water demand — yet pushing harvest into late October, leaving 20–25 days before wheat sowing and worsening November smog in Delhi.',
      camera: { lat: 29.8, lon: 76.4, distance: 2.1 },
      time: { stop: 'modern', year: 2024, month: 11, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'wind_belts'],
      highlight: ['feat_himalayas_barrier'],
      sources: [
        { source_id: 'src_liu_2022_jgr', kind: 'secondary' },
        { source_id: 'src_ht_2026_phased_paddy', kind: 'secondary' },
      ],
    },
    {
      id: 'punjab_s6_recall',
      title: '6 · Recall: Aligning Subsidies With Hydrology',
      narration:
        'Connect ecology and fiscal policy: sustainable diversification requires shifting eastern India (water-surplus Bihar/Odisha/Assam) into paddy procurement while pricing electricity or rewarding water-saving pulses/oilseeds in Punjab.',
      camera: { lat: 30.8, lon: 75.6, distance: 2.2 },
      time: { stop: 'modern', year: 2026, month: 6, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_sutlej', 'feat_river_beas'],
    },
  ],
  mains_prompt: {
    question:
      'Analyse how Green Revolution procurement policies, free farm power, and the 2009 Subsoil Water Act created intertwined groundwater and air-pollution crises in northwest India, and suggest viable diversification levers. (150 words)',
    word_limit: 150,
    key_points: [
      'Hydrological mismatch: semi-arid Punjab (about 550 mm rain) grows water-intensive paddy, driving CGWB extraction to about 156% with 111 of 153 blocks over-exploited.',
      'Incentive lock-in: open-ended FCI procurement at MSP + unmetered free electricity make paddy risk-free vs maize, pulses, or cotton.',
      'Policy trade-off: 2009 Subsoil Water Act curbed May evaporation but compressed the Oct–Nov rice-to-wheat window, intensifying stubble burning.',
      'Way forward: assured procurement/price deficiency for pulses/oilseeds/maize, Direct Benefit Transfer for power, DSR, and shifting procurement eastwards.',
    ],
  },
};
