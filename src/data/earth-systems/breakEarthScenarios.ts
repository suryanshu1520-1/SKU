/**
 * Curated Break-the-Earth counterfactual scenarios runnable across the main globe's
 * typed_causal_edges via `breakTheEarth(scenario.removedNodeIds, allModuleTypedEdges)`.
 */
export interface BreakEarthScenario {
  id: string;
  title: string;
  subtitle: string;
  removedNodeIds: string[];
  expectedImpactSummary: string;
  camera: { lat: number; lon: number; distance: number };
  source_ids: string[];
}

export const MAIN_GLOBE_BREAK_SCENARIOS: readonly BreakEarthScenario[] = [
  {
    id: 'break_remove_himalaya',
    title: 'Remove the Himalayan Barrier',
    subtitle: 'Collapse the 2,400 km India–Eurasia orogenic wall along the northern edge of South Asia.',
    removedNodeIds: ['feat_himalayas_barrier'],
    expectedImpactSummary:
      'Breaks the Taklamakan–Gobi rain shadow, removes monsoon-snowmelt headwaters feeding the Ganga, and eliminates high trans-Himalayan saddles (Nathu La, Kathmandu–Kerung, Paro–Chumbi).',
    camera: { lat: 28.5, lon: 84.0, distance: 2.35 },
    source_ids: ['src_ncert_india_physical', 'src_boos_kuang_2010', 'src_cwc_2024_assessment'],
  },
  {
    id: 'break_close_hormuz',
    title: 'Close the Strait of Hormuz',
    subtitle: 'Block the 39 km Musandam–Zagros maritime bottleneck at the mouth of the Persian Gulf.',
    removedNodeIds: ['hist_hormuz_strait'],
    expectedImpactSummary:
      'Severs Persian Gulf petroleum and LNG maritime transit (~20% of global supply) and disrupts Arabian Sea dhow-to-Malacca shipping corridors and ancient Dilmun–Meluhha maritime exchange.',
    camera: { lat: 26.5, lon: 56.2, distance: 2.0 },
    source_ids: ['src_eia_world_chokepoints', 'src_usgs_tectonics_plate', 'src_kenoyer_harappa_indus'],
  },
  {
    id: 'break_flatten_western_ghats',
    title: 'Flatten the Western Ghats',
    subtitle: 'Lower the 1,600 km Sahyadri passive-margin escarpment along peninsular India’s Arabian Sea coast.',
    removedNodeIds: ['feat_western_ghats_barrier'],
    expectedImpactSummary:
      'Eliminates forced windward adiabatic rainout along Konkan–Malabar and removes the leeward Deccan Plateau rain shadow, altering Peninsular east-flowing river catchments.',
    camera: { lat: 14.5, lon: 75.5, distance: 2.15 },
    source_ids: ['src_ncert_india_physical', 'src_cwdt_sc_2018'],
  },
  {
    id: 'break_disrupt_somali_current',
    title: 'Disrupt the Somali Current',
    subtitle: 'Halt the seasonal monsoon reversal and coastal upwelling jet off the Horn of Africa.',
    removedNodeIds: ['feat_somali_current'],
    expectedImpactSummary:
      'Weakens western Arabian Sea upwelling productivity and disrupts the seasonal current-assisted sailing corridor connecting Aden, East Africa, Malabar, and Malacca.',
    camera: { lat: 9.0, lon: 55.0, distance: 2.4 },
    source_ids: ['src_schott_somali_current', 'src_whe_periplus'],
  },
  {
    id: 'break_close_malacca',
    title: 'Close the Strait of Malacca',
    subtitle: 'Seal the 800 km Malay–Sumatra maritime funnel linking the Indian Ocean and South China Sea.',
    removedNodeIds: ['hist_malacca_strait'],
    expectedImpactSummary:
      'Forces deep-draft tankers and bulk carriers to bypass via the Lombok Strait and diverts regional traffic southward through the Sunda Strait.',
    camera: { lat: 2.0, lon: 103.0, distance: 2.2 },
    source_ids: ['src_eia_world_chokepoints', 'src_chola_leiden_plates'],
  },
  {
    id: 'break_remove_tibetan_plateau',
    title: 'Flatten the Tibetan Plateau',
    subtitle: 'Remove the 4,500 m elevated thermal engine and Third Pole headwater dome north of the Himalaya.',
    removedNodeIds: ['feat_tibetan_plateau'],
    expectedImpactSummary:
      'Removes eastern Tibetan glacial sources feeding the Yangtze and Mekong, weakens the Brahmaputra northern flank, and weakens seasonal monsoon thermal-low and winter-cooling forcing.',
    camera: { lat: 31.5, lon: 89.0, distance: 2.5 },
    source_ids: ['src_boos_kuang_2010', 'src_ncert_india_physical', 'src_hydrorivers_v1'],
  },
  {
    id: 'break_slow_amoc',
    title: 'Weaken the AMOC Conveyor',
    subtitle: 'Suppress North Atlantic subpolar deep-water sinking across the Greenland–Iceland–UK sill.',
    removedNodeIds: ['feat_amoc'],
    expectedImpactSummary:
      'Disrupts cold deep overflow across the GIUK Gap and weakens northern thermal stabilization of the Intertropical Convergence Zone, shifting tropical rainbelts southward.',
    camera: { lat: 52.0, lon: -28.0, distance: 2.8 },
    source_ids: ['src_noaa_amoc_ocean', 'src_ncert_physical_ch12'],
  },
];
