import { AUTHORED_LESSON_IDS, LESSON_BY_ID } from './lessons/index';

export interface MysteryPlacePuzzle {
  id: string;
  station_id: string;
  climate_summary: string;
  soil_wrb_usda: string;
  biome_num: number;
  ruler_1600_ce: string;
  primary_crop: string;
  answer: {
    name: string;
    lat: number;
    lon: number;
    iso3: string;
    tolerance_deg: number;
  };
  reveal_explanation: string;
  linked_lesson_id?: string;
  source_ids: string[];
}

export interface MysteryGuessEvaluation {
  correct: boolean;
  distanceDeg: number;
  distanceKm: number;
  scorePct: number;
  revealExplanation: string;
}

/**
 * 36 sourced cross-subject Mystery Place puzzles combining NASA POWER climate baselines,
 * SoilGrids WRB/USDA soil classes, RESOLVE biomes (1..16), 1600 CE historical polities,
 * and dominant crops. Every `station_id` resolves in `public/assets/globe/climate_stations.json`.
 */
export const MYSTERY_PLACES: readonly MysteryPlacePuzzle[] = [
  {
    id: 'mp_amritsar',
    station_id: 'stn_amritsar',
    climate_summary: 'Semi-arid/subtropical continental (~679 mm/yr): scorching May–Jun (34–36 °C mean, >49 °C extremes), Jul–Aug monsoon peak (345 mm), and cool winter with Jan–Mar Western Disturbance rain (~93 mm).',
    soil_wrb_usda: 'Fluvisols / Calcisols · Silty loam alluvium',
    biome_num: 15,
    ruler_1600_ce: 'Mughal Empire (Lahore Subah, Akbar)',
    primary_crop: 'Irrigated Paddy & Rabi Wheat',
    answer: { name: 'Amritsar (Upper Bari Doab, Punjab)', lat: 31.634, lon: 74.872, iso3: 'IND', tolerance_deg: 2.0 },
    reveal_explanation: 'Bari Doab alluvium between the Ravi and Beas rivers pairs winter Western Disturbance rain for wheat with canal/tubewell paddy that now strains Punjab aquifers.',
    linked_lesson_id: 'lesson_punjab_rice_trap',
    source_ids: ['src_nasa_power_climatology', 'src_isric_soilgrids', 'src_abulfazl_ain_i_akbari', 'src_cgwb_punjab_gw_2024'],
  },
  {
    id: 'mp_delhi',
    station_id: 'stn_delhi',
    climate_summary: 'Continental semi-arid (~751 mm/yr): ~13.6 °C Jan mean vs ~35.9 °C Jun mean, with ~75% of rain falling Jul–Sep and dry Nov–Dec surface inversions.',
    soil_wrb_usda: 'Fluvisols / Cambisols · Loam',
    biome_num: 15,
    ruler_1600_ce: 'Mughal Empire (Delhi Subah, Akbar)',
    primary_crop: 'Wheat, Mustard & Peri-urban Vegetables',
    answer: { name: 'New Delhi (Yamuna–Aravalli Corridor)', lat: 28.614, lon: 77.209, iso3: 'IND', tolerance_deg: 2.0 },
    reveal_explanation: 'Wedged where the Aravalli Ridge meets the Yamuna floodplain, Delhi traps post-monsoon NW plumes under shallow ~1,200 m November boundary layers.',
    linked_lesson_id: 'lesson_delhi_air',
    source_ids: ['src_nasa_power_climatology', 'src_isric_soilgrids', 'src_abulfazl_ain_i_akbari', 'src_liu_2022_jgr'],
  },
  {
    id: 'mp_jaisalmer',
    station_id: 'stn_jaisalmer',
    climate_summary: 'Hyper-arid hot desert (~234 mm/yr): Jul–Sep brief monsoon pulse (~185 mm), May–Jun mean 34–36 °C, near-zero rain Nov–Mar.',
    soil_wrb_usda: 'Arenosols / Calcisols · Sand',
    biome_num: 13,
    ruler_1600_ce: 'Bhati Rajputs of Jaisalmer (Mughal tributary frontier)',
    primary_crop: 'Bajra (Pearl Millet) & Guar',
    answer: { name: 'Jaisalmer (Western Thar Desert)', lat: 26.916, lon: 70.908, iso3: 'IND', tolerance_deg: 2.2 },
    reveal_explanation: 'Subtropical subsidence and monsoon winds running parallel to the Aravallis keep the western Thar arid on sandy Arenosols.',
    linked_lesson_id: 'lesson_punjab_rice_trap',
    source_ids: ['src_nasa_power_climatology', 'src_isric_soilgrids', 'src_icar_nbsslup_soils'],
  },
  {
    id: 'mp_bhuj',
    station_id: 'stn_bhuj',
    climate_summary: 'Arid coastal steppe (~489 mm/yr): warm winters (19 °C Jan), ~31 °C Jun, rain concentrated sharply in Jul–Aug (~336 mm).',
    soil_wrb_usda: 'Solonchaks / Calcisols · Sandy loam',
    biome_num: 13,
    ruler_1600_ce: 'Jadeja Rao of Kutch (autonomous frontier under Gujarat Mughal sphere)',
    primary_crop: 'Cotton, Groundnut & Cumin',
    answer: { name: 'Bhuj (Kutch Basin, Gujarat)', lat: 23.242, lon: 69.667, iso3: 'IND', tolerance_deg: 2.0 },
    reveal_explanation: 'Bordering the saline Rann of Kutch mudflats (Solonchaks) and the Gulf of Kachchh ports (Kandla/Mundra), Kutch bridges arid pastures and active fault zones.',
    linked_lesson_id: 'lesson_indian_ocean_ports',
    source_ids: ['src_nasa_power_climatology', 'src_isric_soilgrids', 'src_sagarmala_major_ports'],
  },
  {
    id: 'mp_leh',
    station_id: 'stn_leh',
    climate_summary: 'High-altitude cold desert (~259 mm/yr): sub-zero winters (−16 °C Jan mean), cool summers (+10 °C Jul), modest winter/spring snow & rare summer cloudbursts.',
    soil_wrb_usda: 'Leptosols / Cryosols · Sandy skeletal',
    biome_num: 10,
    ruler_1600_ce: 'Namgyal Dynasty of Ladakh (Sengge Namgyal era)',
    primary_crop: 'Grim (Naked Barley), Apricots & Sea Buckthorn',
    answer: { name: 'Leh (Upper Indus Valley, Ladakh)', lat: 34.153, lon: 77.577, iso3: 'IND', tolerance_deg: 2.0 },
    reveal_explanation: 'Sitting in the trans-Himalayan rain shadow of the Great Himalaya, Leh is a cold alpine desert watered by glacial snowmelt and occasional cloudbursts.',
    linked_lesson_id: 'lesson_states_reorganisation',
    source_ids: ['src_nasa_power_climatology', 'src_isric_soilgrids', 'src_lahdc_act_1997'],
  },
  {
    id: 'mp_srinagar',
    station_id: 'stn_srinagar',
    climate_summary: 'Temperate mountain valley (~771 mm/yr): −2.3 °C Jan mean, 19 °C Jul mean; Mar–Apr Western Disturbance peak (~220 mm) rivals Jul–Aug.',
    soil_wrb_usda: 'Cambisols / Luvisols · Silty clay loam (Karewa)',
    biome_num: 10,
    ruler_1600_ce: 'Mughal Empire (Kashmir Sarkar of Kabul Subah, Akbar)',
    primary_crop: 'Karewa Saffron, Apples & Temperate Paddy',
    answer: { name: 'Srinagar (Kashmir Valley)', lat: 34.084, lon: 74.797, iso3: 'IND', tolerance_deg: 1.8 },
    reveal_explanation: 'Pleistocene lacustrine Karewa terraces inside the Pir Panjal–Great Himalaya basin catch Mediterranean Western Disturbances for spring precipitation.',
    linked_lesson_id: 'lesson_radcliffe_1947',
    source_ids: ['src_nasa_power_climatology', 'src_isric_soilgrids', 'src_abulfazl_ain_i_akbari'],
  },
  {
    id: 'mp_shimla',
    station_id: 'stn_shimla',
    climate_summary: 'Humid subtropical highland (~1,093 mm/yr): 10.8 °C Jan mean, 30.2 °C Jun peak, strong Jul–Sep monsoon plus winter WD snow/rain.',
    soil_wrb_usda: 'Cambisols / Regosols · Clay loam',
    biome_num: 3,
    ruler_1600_ce: 'Western Himalayan Hill States (Keonthal / Bushahr)',
    primary_crop: 'Temperate Apples, Stone Fruits & Maize',
    answer: { name: 'Shimla (Lesser Himalaya, Himachal Pradesh)', lat: 31.105, lon: 77.173, iso3: 'IND', tolerance_deg: 1.8 },
    reveal_explanation: 'Situated along the Sutlej–Yamuna Himalayan water divide in subtropical pine/conifer forests, Shimla receives both summer monsoon and winter WD precipitation.',
    linked_lesson_id: 'lesson_radcliffe_1947',
    source_ids: ['src_nasa_power_climatology', 'src_resolve_ecoregions_2017'],
  },
  {
    id: 'mp_dehradun',
    station_id: 'stn_dehradun',
    climate_summary: 'Monsoon foothill valley (~1,295 mm/yr): 8.6 °C Jan mean, 26.1 °C Jun, intense Jul–Aug orographic rainfall along the Shiwalik–Mussoorie front.',
    soil_wrb_usda: 'Cambisols / Fluvisols · Loam',
    biome_num: 16,
    ruler_1600_ce: 'Garhwal Kingdom (Panwar Dynasty, Srinagar/Dehradun foothills)',
    primary_crop: 'Basmati Rice, Sugarcane & Litchi',
    answer: { name: 'Dehradun (Doon Valley, Uttarakhand)', lat: 30.317, lon: 78.032, iso3: 'IND', tolerance_deg: 1.8 },
    reveal_explanation: 'A structural intermontane “dun” valley between the Shiwalik range and Lesser Himalaya that channels heavy monsoon downpours between Ganga and Yamuna.',
    linked_lesson_id: 'lesson_states_reorganisation',
    source_ids: ['src_nasa_power_climatology', 'src_isric_soilgrids', 'src_reorg_acts_2000_2014'],
  },
  {
    id: 'mp_gangtok',
    station_id: 'stn_gangtok',
    climate_summary: 'Cool montane monsoon (~1,092 mm/yr at 1,800+ m ridge): −0.2 °C Jan mean, 13.6 °C Aug mean, heavy Jun–Sep monsoon.',
    soil_wrb_usda: 'Acrisols / Cambisols · Acidic sandy loam',
    biome_num: 10,
    ruler_1600_ce: 'Lepcha–Bhutia Highland Chiefdoms (pre-1642 Namgyal Chogyal)',
    primary_crop: 'Large Cardamom, Ginger & Terrace Maize',
    answer: { name: 'Gangtok (Eastern Himalaya, Sikkim)', lat: 27.339, lon: 88.607, iso3: 'IND', tolerance_deg: 1.8 },
    reveal_explanation: 'Direct Bay of Bengal moisture funnel meets steep Eastern Himalayan slopes above the Teesta valley, prone to landslides and upstream GLOFs.',
    linked_lesson_id: 'lesson_states_reorganisation',
    source_ids: ['src_nasa_power_climatology', 'src_ph_isro_south_lhonak'],
  },
  {
    id: 'mp_guwahati',
    station_id: 'stn_guwahati',
    climate_summary: 'Humid subtropical monsoon (~2,012 mm/yr): mild 14.6 °C Jan, 27.9 °C Jul–Aug, intense May–Sep rains (>1,700 mm) including pre-monsoon Bordoisila.',
    soil_wrb_usda: 'Fluvisols / Acrisols · Alluvial clay loam',
    biome_num: 16,
    ruler_1600_ce: 'Koch Hajo / Ahom Frontier along the Brahmaputra',
    primary_crop: 'Sali Rice, Tea & Jute',
    answer: { name: 'Guwahati (Brahmaputra Valley, Assam)', lat: 26.145, lon: 91.736, iso3: 'IND', tolerance_deg: 2.0 },
    reveal_explanation: 'Guwahati sits where the braided Brahmaputra squeezes past the Precambrian Shillong shelf, anchoring NW-2 river navigation and Assam’s tea–oil economy.',
    linked_lesson_id: 'lesson_farakka',
    source_ids: ['src_nasa_power_climatology', 'src_isric_soilgrids', 'src_tea_board_assam'],
  },
  {
    id: 'mp_cherrapunji',
    station_id: 'stn_cherrapunji_mawsynram',
    climate_summary: 'Extreme orographic escarpment (~3,043 mm grid avg; >11,000 mm gauge locally): cool 10.7 °C Jan, 22.4 °C Jul, massive May–Sep Bay of Bengal deluge.',
    soil_wrb_usda: 'Acrisols / Ferralsols · Heavily leached sandy clay loam',
    biome_num: 1,
    ruler_1600_ce: 'Khasi Syiemships (Meghalaya plateau polities)',
    primary_crop: 'Betel Leaf, Mandarin Oranges & Broomgrass',
    answer: { name: 'Cherrapunji / Mawsynram (Meghalaya Escarpment)', lat: 25.298, lon: 91.582, iso3: 'IND', tolerance_deg: 1.8 },
    reveal_explanation: 'Southerly Bay of Bengal winds funnel into V-shaped Khasi valleys and slam abruptly into the 1,400 m Shillong plateau wall, making it Earth’s wettest belt.',
    linked_lesson_id: 'lesson_farakka',
    source_ids: ['src_nasa_power_climatology', 'src_resolve_ecoregions_2017'],
  },
  {
    id: 'mp_imphal',
    station_id: 'stn_imphal',
    climate_summary: 'Cool subtropical intermontane basin (~1,350 mm/yr): 13.9 °C Jan, 24.2 °C Jul–Aug, Jun–Sep monsoon with moderate rain-shadow moderation vs Assam.',
    soil_wrb_usda: 'Fluvisols / Gleysols · Lacustrine clay loam',
    biome_num: 1,
    ruler_1600_ce: 'Kingdom of Manipur (Ningthouja Dynasty / Kangla)',
    primary_crop: 'Chak-Hao Black Rice & Loktak Wetland Vegetables',
    answer: { name: 'Imphal (Manipur Valley)', lat: 24.817, lon: 93.937, iso3: 'IND', tolerance_deg: 1.8 },
    reveal_explanation: 'An ancient drained lake basin drained southward by the Manipur/Chindwin system toward Myanmar, protected today under Article 371C hill–valley governance.',
    linked_lesson_id: 'lesson_states_reorganisation',
    source_ids: ['src_nasa_power_climatology', 'src_constitution_schedules_371'],
  },
  {
    id: 'mp_patna',
    station_id: 'stn_patna',
    climate_summary: 'Monsoon alluvial plain (~994 mm/yr): 15.6 °C Jan, 35.0 °C May–Jun, 80% rain in Jun–Sep, dry winter.',
    soil_wrb_usda: 'Fluvisols / Cambisols · Silt loam',
    biome_num: 16,
    ruler_1600_ce: 'Mughal Empire (Bihar Subah, Akbar)',
    primary_crop: 'Paddy, Wheat, Maize & Makhana',
    answer: { name: 'Patna (Middle Ganga–Son Confluence)', lat: 25.594, lon: 85.138, iso3: 'IND', tolerance_deg: 2.0 },
    reveal_explanation: 'Ancient Pataliputra anchored Mauryan imperial river trade where the Son, Gandak, and Ghaghara join the Ganga along NW-1.',
    linked_lesson_id: 'lesson_ashoka_edicts',
    source_ids: ['src_nasa_power_climatology', 'src_ashoka_edicts_corpus', 'src_abulfazl_ain_i_akbari'],
  },
  {
    id: 'mp_kolkata',
    station_id: 'stn_kolkata',
    climate_summary: 'Tropical wet–dry delta (~1,565 mm/yr): 17.3 °C Jan, 31.5 °C May, strong Apr–May Kalbaisakhi + 1,150 mm Jun–Sep monsoon.',
    soil_wrb_usda: 'Fluvisols / Gleysols · Silty clay alluvium',
    biome_num: 16,
    ruler_1600_ce: 'Mughal Bengal Subah (Satgaon–Hooghly delta)',
    primary_crop: 'Aman/Boro Rice & Jute',
    answer: { name: 'Kolkata (Hooghly Distributary, West Bengal)', lat: 22.573, lon: 88.364, iso3: 'IND', tolerance_deg: 1.8 },
    reveal_explanation: 'Built along the silting Bhagirathi–Hooghly arm of the Ganga delta; maintaining river draft for Kolkata–Haldia Port motivated the 1975 Farakka Barrage.',
    linked_lesson_id: 'lesson_farakka',
    source_ids: ['src_nasa_power_climatology', 'src_farakka_feeder_cwc', 'src_goi_act_1858'],
  },
  {
    id: 'mp_sundarbans',
    station_id: 'stn_sundarbans',
    climate_summary: 'Tidal tropical delta (~1,832 mm/yr): 19.0 °C Jan, 30.3 °C May, intense Jul–Sep rain and Oct–Nov Bay cyclones.',
    soil_wrb_usda: 'Gleysols / Solonchaks · Saline tidal clay',
    biome_num: 14,
    ruler_1600_ce: 'Baro-Bhuyan Chiefdoms / Mughal Bengal Frontier',
    primary_crop: 'Salt-tolerant Paddy & Tidal Aquaculture',
    answer: { name: 'Sundarbans (Ganga–Brahmaputra–Meghna Delta)', lat: 21.95, lon: 88.85, iso3: 'IND', tolerance_deg: 1.8 },
    reveal_explanation: 'World’s largest contiguous mangrove forest (Biome 14), buffering Bengal from cyclone storm surges while storing blue carbon under rising seas.',
    linked_lesson_id: 'lesson_sundarbans_slr',
    source_ids: ['src_nasa_power_climatology', 'src_unesco_sundarbans', 'src_ph_noaa_blue_carbon'],
  },
  {
    id: 'mp_jamshedpur',
    station_id: 'stn_jamshedpur',
    climate_summary: 'Sub-humid plateau monsoon (~1,476 mm/yr): 16.5 °C Jan, 32.7 °C May, ~1,100 mm Jun–Sep rain feeding Subarnarekha.',
    soil_wrb_usda: 'Lixisols / Acrisols · Red gravelly clay loam',
    biome_num: 2,
    ruler_1600_ce: 'Singhbhum / Dhalbhum Regional Chiefdoms (Jharkhand forest frontier)',
    primary_crop: 'Rainfed Paddy, Millets & Lac',
    answer: { name: 'Jamshedpur (Singhbhum / Chota Nagpur Plateau)', lat: 22.805, lon: 86.203, iso3: 'IND', tolerance_deg: 1.8 },
    reveal_explanation: 'Sitting at the Subarnarekha–Kharkai confluence between Noamundi iron ore, Jharia coking coal, and Kolkata rail/port access, Singhbhum birthed India’s first integrated steel plant.',
    linked_lesson_id: 'lesson_jamshedpur_steel',
    source_ids: ['src_nasa_power_climatology', 'src_gsi_singhbhum_iron_coal', 'src_min_steel_tatasteel'],
  },
  {
    id: 'mp_bhubaneswar',
    station_id: 'stn_bhubaneswar',
    climate_summary: 'Coastal monsoon (~1,573 mm/yr): 19.2 °C Dec, 32.6 °C May, heavy Jun–Sep rain plus 164 mm Oct post-monsoon cyclone peak.',
    soil_wrb_usda: 'Fluvisols / Plinthosols · Deltaic loam & coastal laterite',
    biome_num: 16,
    ruler_1600_ce: 'Mughal Odisha Subah / Gajapati-Khurda Lineage',
    primary_crop: 'Paddy, Pulses & Coconut',
    answer: { name: 'Bhubaneswar–Cuttack (Mahanadi Delta, Odisha)', lat: 20.296, lon: 85.825, iso3: 'IND', tolerance_deg: 1.8 },
    reveal_explanation: 'Adjacent to Ashoka’s Dhauli Rock Edict (post-261 BCE Kalinga war) and the Mahanadi cyclone landfall corridor where OSDMA cut storm deaths from 1999 to Phailin 2013.',
    linked_lesson_id: 'lesson_odisha_cyclones',
    source_ids: ['src_nasa_power_climatology', 'src_imd_odisha_1999_phailin', 'src_sircar_ashoka_inscriptions'],
  },
  {
    id: 'mp_nagpur',
    station_id: 'stn_nagpur',
    climate_summary: 'Tropical savanna (~1,234 mm/yr): 20.0 °C Jan, intense 36.7 °C May mean (47+ °C peaks), ~1,040 mm Jun–Sep SW monsoon.',
    soil_wrb_usda: 'Vertisols · Deep black smectite clay (Regur)',
    biome_num: 2,
    ruler_1600_ce: 'Gond Kingdom of Deogarh',
    primary_crop: 'Cotton, Soyabean & Mandarin Oranges',
    answer: { name: 'Nagpur (Vidarbha / Eastern Deccan)', lat: 21.146, lon: 79.088, iso3: 'IND', tolerance_deg: 2.0 },
    reveal_explanation: 'Moisture-retentive Deccan basalt Vertisols (Black Regur) support rainfed cotton across Vidarbha, governed with special Article 371(2) development boards.',
    linked_lesson_id: 'lesson_states_reorganisation',
    source_ids: ['src_nasa_power_climatology', 'src_icar_nbsslup_soils', 'src_constitution_schedules_371'],
  },
  {
    id: 'mp_mumbai',
    station_id: 'stn_mumbai',
    climate_summary: 'Tropical monsoon coast (~2,508 mm/yr): warm year-round (23–31 °C), extreme Jun–Sep rainfall (~2,320 mm) against windward escarpment, dry Dec–Apr.',
    soil_wrb_usda: 'Cambisols / Plinthosols · Coastal sandy clay',
    biome_num: 1,
    ruler_1600_ce: 'Mughal Gujarat–Konkan Maritime Frontier / Portuguese Bassein–Bombay',
    primary_crop: 'Kharif Rice, Alphonso Mango & Fisheries',
    answer: { name: 'Mumbai (Konkan Coast, Maharashtra)', lat: 19.076, lon: 72.878, iso3: 'IND', tolerance_deg: 1.8 },
    reveal_explanation: 'Natural deep-water harbour shielded from the Deccan behind the Western Ghats, forcing moisture-laden SW monsoon winds sharply upward.',
    linked_lesson_id: 'lesson_indian_ocean_ports',
    source_ids: ['src_nasa_power_climatology', 'src_sagarmala_major_ports', 'src_goi_act_1858'],
  },
  {
    id: 'mp_bengaluru',
    station_id: 'stn_bengaluru',
    climate_summary: 'Moderate tropical plateau (~842 mm/yr at ~900 m): mild 20–28 °C all year, bimodal May pre-monsoon + Sep–Oct peak (292 mm).',
    soil_wrb_usda: 'Lixisols / Luvisols · Red sandy loam',
    biome_num: 15,
    ruler_1600_ce: 'Yelahanka Kempegowda / Vijayanagara Nayaka Sphere',
    primary_crop: 'Ragi (Finger Millet), Mulberry & Peri-urban Floriculture',
    answer: { name: 'Bengaluru (Southern Maidan Plateau, Karnataka)', lat: 12.972, lon: 77.595, iso3: 'IND', tolerance_deg: 1.8 },
    reveal_explanation: 'Elevated ~900 m plateau in the Western Ghats rain shadow cools summer nights and links the Kaveri–Pennar water divide to India’s IT/aerospace capital.',
    linked_lesson_id: 'lesson_cauvery',
    source_ids: ['src_nasa_power_climatology', 'src_cwdt_sc_2018', 'src_meity_bengaluru_it'],
  },
  {
    id: 'mp_chennai',
    station_id: 'stn_chennai',
    climate_summary: 'Tropical wet–dry Coromandel anomaly (~1,253 mm/yr): 24–31.5 °C all year; relatively dry SW monsoon summer, then >60% rain in Oct–Dec (~790 mm) from NE monsoon.',
    soil_wrb_usda: 'Fluvisols / Vertisols · Coastal alluvial clay loam',
    biome_num: 2,
    ruler_1600_ce: 'Vijayanagara Empire (Chandragiri–Aravidu) / Damarla Nayakas',
    primary_crop: 'Samba Paddy & Groundnut',
    answer: { name: 'Chennai (Coromandel Coast, Tamil Nadu)', lat: 13.083, lon: 80.271, iso3: 'IND', tolerance_deg: 1.8 },
    reveal_explanation: 'Sitting in the Western Ghats SW-monsoon rain shadow, Chennai peaks in Oct–Dec when retreating NE monsoon winds cross the warm Bay of Bengal.',
    linked_lesson_id: 'lesson_cauvery',
    source_ids: ['src_nasa_power_climatology', 'src_ncert_physical_ch12', 'src_stein_vijayanagara_1989'],
  },
  {
    id: 'mp_kochi',
    station_id: 'stn_kochi',
    climate_summary: 'Equatorial-like tropical monsoon (~2,652 mm/yr): narrow 25.9–29.4 °C range, early ~1 June monsoon burst, heavy Jun–Aug plus Oct–Nov retreating showers.',
    soil_wrb_usda: 'Plinthosols / Ferralsols · Acidic lateritic clay loam',
    biome_num: 1,
    ruler_1600_ce: 'Kingdom of Cochin (Perumpadappu Swaroopam)',
    primary_crop: 'Coconut, Black Pepper, Rubber & Cardamom',
    answer: { name: 'Kochi (Malabar Coast, Kerala)', lat: 9.931, lon: 76.267, iso3: 'IND', tolerance_deg: 1.8 },
    reveal_explanation: 'Gateway of India’s ~1 June SW monsoon onset and ancient spice trade, where deeply leached Plinthosols/laterites anchor Malabar pepper and coconut gardens.',
    linked_lesson_id: 'lesson_indian_ocean_ports',
    source_ids: ['src_nasa_power_climatology', 'src_ph_imd_monsoon_onset', 'src_whe_periplus'],
  },
  {
    id: 'mp_port_blair',
    station_id: 'stn_port_blair',
    climate_summary: 'Maritime tropical (~2,567 mm/yr): steady 27.0–29.4 °C, heavy rain May–Nov under both SW onset and Bay depressions.',
    soil_wrb_usda: 'Cambisols / Acrisols · Tropical island loam',
    biome_num: 1,
    ruler_1600_ce: 'Indigenous Andamanese Peoples (uncolonised maritime archipelago)',
    primary_crop: 'Coconut, Arecanut & Spices',
    answer: { name: 'Port Blair (Andaman & Nicobar Islands)', lat: 11.623, lon: 92.726, iso3: 'IND', tolerance_deg: 2.0 },
    reveal_explanation: 'Submerged extension of the Arakan Yoma Burma-plate arc overlooking the northern Malacca approach, anchoring India’s tri-service Andaman Command.',
    linked_lesson_id: 'lesson_indian_ocean_ports',
    source_ids: ['src_nasa_power_climatology', 'src_mea_quad_anc_2024'],
  },
  {
    id: 'mp_kavaratti',
    station_id: 'stn_kavaratti',
    climate_summary: 'Tropical coral-atoll monsoon (~1,718 mm/yr): narrow 27.4–29.3 °C, May–Sep SW monsoon peak, first Indian station chain for IMD Kerala onset.',
    soil_wrb_usda: 'Arenosols · Coralline calcareous sand',
    biome_num: 1,
    ruler_1600_ce: 'Arakkal Kingdom of Kannur (Ali Rajas)',
    primary_crop: 'Coconut & Skipjack Tuna Fisheries',
    answer: { name: 'Kavaratti (Lakshadweep Coral Atolls)', lat: 10.567, lon: 72.642, iso3: 'IND', tolerance_deg: 2.0 },
    reveal_explanation: 'Coral atolls atop the Chagos–Laccadive volcanic ridge face severe marine-heatwave coral bleaching and sea-level rise.',
    linked_lesson_id: 'lesson_sundarbans_slr',
    source_ids: ['src_nasa_power_climatology', 'src_ph_noaa_crw_bleaching'],
  },

  // ================= GLOBAL & NEIGHBOURHOOD UPSC SITES (25..36) =================
  {
    id: 'mp_atacama',
    station_id: 'stn_atacama_antofagasta',
    climate_summary: 'Hyper-arid coastal desert (~9 mm/yr!): cool ocean-moderated 14.8–21.5 °C despite ~23°S latitude, almost zero precipitation all 12 months.',
    soil_wrb_usda: 'Solonchaks / Calcisols · Nitrate-rich desert sand',
    biome_num: 13,
    ruler_1600_ce: 'Spanish Viceroyalty of Peru',
    primary_crop: 'Oasis Olives & Lithium/Copper Mining Heartland',
    answer: { name: 'Antofagasta (Atacama Desert, Chile)', lat: -23.65, lon: -70.4, iso3: 'CHL', tolerance_deg: 3.0 },
    reveal_explanation: 'Triple aridity lock: cold Humboldt upwelling suppresses evaporation, the SE Pacific subtropical high subsides aloft, and the Andes block Amazon moisture.',
    source_ids: ['src_nasa_power_climatology', 'src_noaa_pmel_elnino', 'src_resolve_ecoregions_2017'],
  },
  {
    id: 'mp_namib',
    station_id: 'stn_namib_walvis_bay',
    climate_summary: 'Hyper-arid coastal fog desert (~79 mm/yr): remarkably cool 15.1–19.6 °C year-round at ~23°S under persistent marine advection fog.',
    soil_wrb_usda: 'Arenosols / Gypsisols · Coastal dune sand',
    biome_num: 13,
    ruler_1600_ce: 'Nama & Topnaar Pastoral Communities',
    primary_crop: 'Marine Pelagic Fisheries & Coastal Grazing',
    answer: { name: 'Walvis Bay (Namib Desert, Namibia)', lat: -22.958, lon: 14.505, iso3: 'NAM', tolerance_deg: 3.0 },
    reveal_explanation: 'Cold Benguela Current upwelling chills moist Atlantic air into coastal fog that feeds specialised beetles without producing rain.',
    source_ids: ['src_nasa_power_climatology', 'src_ph_benguela_nino_2021', 'src_resolve_ecoregions_2017'],
  },
  {
    id: 'mp_patagonia',
    station_id: 'stn_patagonia_rio_gallegos',
    climate_summary: 'Cold mid-latitude steppe (~407 mm/yr): 0.9 °C Jul (winter) to 12.2 °C Jan (summer), windy all year with modest spread-out showers.',
    soil_wrb_usda: 'Kastanozems / Regosols · Gravelly steppe loam',
    biome_num: 8,
    ruler_1600_ce: 'Tehuelche (Aonikenk) Hunter-Gatherer Confederacies',
    primary_crop: 'Extensive Sheep Wool Grazing',
    answer: { name: 'Río Gallegos (Patagonia, Argentina)', lat: -51.623, lon: -69.217, iso3: 'ARG', tolerance_deg: 3.0 },
    reveal_explanation: 'Southern Hemisphere mid-latitude exception: Roaring Forties westerlies drop rain on Chile and descend bone-dry into the eastern Andean rain shadow.',
    source_ids: ['src_nasa_power_climatology', 'src_resolve_ecoregions_2017'],
  },
  {
    id: 'mp_gobi',
    station_id: 'stn_gobi_dalanzadgad',
    climate_summary: 'Extreme continental cold desert (~126 mm/yr): −14.8 °C Jan vs +21.4 °C Jul (36 °C annual range!), slight Jun–Aug shower bump.',
    soil_wrb_usda: 'Calcisols / Arenosols · Stony desert loam',
    biome_num: 13,
    ruler_1600_ce: 'Northern Yuan / Khalkha Mongol Khanates',
    primary_crop: 'Nomadic Camel & Goat Pastoralism',
    answer: { name: 'Dalanzadgad (Gobi Desert, Mongolia)', lat: 43.571, lon: 104.425, iso3: 'MNG', tolerance_deg: 3.5 },
    reveal_explanation: 'Extreme continentality thousands of kilometres from oceans combined with the Himalayan–Tibetan moisture wall produces freezing winters and arid basins.',
    source_ids: ['src_nasa_power_climatology', 'src_resolve_ecoregions_2017'],
  },
  {
    id: 'mp_sahara',
    station_id: 'stn_sahara_tamanrasset',
    climate_summary: 'Subtropical highland desert (~141 mm/yr): 10.2 °C Jan vs 27.4 °C Jul, rare late-summer convective bursts.',
    soil_wrb_usda: 'Leptosols / Arenosols · Desert reg & dune sand',
    biome_num: 13,
    ruler_1600_ce: 'Kel Ahaggar Tuareg Confederation (Trans-Saharan Caravan Route)',
    primary_crop: 'Date Palms & Oasis Millet',
    answer: { name: 'Tamanrasset (Ahaggar Highlands, Sahara, Algeria)', lat: 22.785, lon: 5.523, iso3: 'DZA', tolerance_deg: 3.5 },
    reveal_explanation: 'Parked directly beneath the sinking limb of the northern Hadley cell (~23°N), keeping skies cloud-free and rainfall sparse.',
    source_ids: ['src_nasa_power_climatology', 'src_resolve_ecoregions_2017'],
  },
  {
    id: 'mp_bandar_abbas',
    station_id: 'stn_bandar_abbas',
    climate_summary: 'Hyper-arid coastal choke-strait (~115 mm/yr): mild 19.4 °C Jan, fierce 34.5 °C Jul–Aug (>45 °C peaks) with extreme coastal humidity, slight winter rain.',
    soil_wrb_usda: 'Calcisols / Solonchaks · Saline coastal sandy loam',
    biome_num: 13,
    ruler_1600_ce: 'Safavid Empire (Shah Abbas I) & Portuguese Ormuz Fortress',
    primary_crop: 'Dates, Citrus & Maritime Hydrocarbon Transit',
    answer: { name: 'Bandar Abbas (Strait of Hormuz, Iran)', lat: 27.183, lon: 56.267, iso3: 'IRN', tolerance_deg: 2.5 },
    reveal_explanation: 'Guarding the ~39 km Strait of Hormuz carrying ~20% of global oil/LNG, this Persian Gulf shore is also an extreme 35 °C wet-bulb heat-humidity hotspot.',
    linked_lesson_id: 'lesson_hormuz',
    source_ids: ['src_nasa_power_climatology', 'src_eia_hormuz_2024', 'src_ph_columbia_wetbulb_2020'],
  },
  {
    id: 'mp_cairo',
    station_id: 'stn_cairo',
    climate_summary: 'Hot subtropical river-oasis desert (~60 mm/yr): 12.1 °C Jan vs 29.9 °C Jul–Aug, zero summer rain, minor Nov–Mar Mediterranean showers.',
    soil_wrb_usda: 'Fluvisols · Exotic Nilotic alluvial silt',
    biome_num: 13,
    ruler_1600_ce: 'Ottoman Empire (Eyalet of Egypt)',
    primary_crop: 'Long-Staple Cotton, Wheat & Clover (Nile Irrigated)',
    answer: { name: 'Cairo (Nile Delta Apex, Egypt)', lat: 30.044, lon: 31.236, iso3: 'EGY', tolerance_deg: 2.5 },
    reveal_explanation: 'An exotic perennial river fed by Ethiopian Blue Nile monsoon rains creates fertile Fluvisols inside the Saharan desert belt just south of the Suez link.',
    linked_lesson_id: 'lesson_hormuz',
    source_ids: ['src_nasa_power_climatology', 'src_isric_soilgrids', 'src_sca_suez_2021'],
  },
  {
    id: 'mp_lisbon',
    station_id: 'stn_lisbon',
    climate_summary: 'Mediterranean climate (~541 mm/yr): mild 12.8 °C Jan, dry warm 20.5 °C Aug, rain concentrated in Nov–Mar winter westerlies.',
    soil_wrb_usda: 'Luvisols / Cambisols · Mediterranean loam',
    biome_num: 12,
    ruler_1600_ce: 'Kingdom of Portugal (Iberian Union under Philip II of Portugal, Philip III of Spain)',
    primary_crop: 'Olives, Cork Oak & Wine Grapes',
    answer: { name: 'Lisbon (Tagus Estuary, Portugal)', lat: 38.722, lon: -9.139, iso3: 'PRT', tolerance_deg: 2.5 },
    reveal_explanation: 'Hot dry summers under the Azores subtropical high and wet winter westerlies define the Mediterranean regime—and launched Vasco da Gama’s 1497 voyage.',
    linked_lesson_id: 'lesson_indian_ocean_ports',
    source_ids: ['src_nasa_power_climatology', 'src_brit_gama', 'src_resolve_ecoregions_2017'],
  },
  {
    id: 'mp_london',
    station_id: 'stn_london',
    climate_summary: 'Marine west-coast temperate (~709 mm/yr): mild 4.1 °C Jan to 17.6 °C Jul despite 51.5°N latitude, even year-round frontal rainfall.',
    soil_wrb_usda: 'Luvisols / Cambisols · Clay loam',
    biome_num: 4,
    ruler_1600_ce: 'Kingdom of England (Elizabeth I, EIC Charter 1600)',
    primary_crop: 'Winter Wheat, Barley & Dairy Pasture',
    answer: { name: 'London (Thames Basin, UK)', lat: 51.507, lon: -0.128, iso3: 'GBR', tolerance_deg: 2.5 },
    reveal_explanation: 'Warm North Atlantic Drift currents and prevailing westerlies keep NW Europe ~10–15 °C milder in winter than continental interiors at the same latitude.',
    source_ids: ['src_nasa_power_climatology', 'src_ph_noaa_gulf_stream', 'src_resolve_ecoregions_2017'],
  },
  {
    id: 'mp_manaus',
    station_id: 'stn_manaus',
    climate_summary: 'Equatorial tropical rainforest (~1,956 mm/yr): flat 26.0–29.2 °C year-round, heavy convective rains Dec–May under bimodal ITCZ crossings.',
    soil_wrb_usda: 'Ferralsols / Acrisols · Deeply weathered acidic oxisol',
    biome_num: 1,
    ruler_1600_ce: 'Indigenous Amazonian Riverine Polities (Manaos / Rio Negro)',
    primary_crop: 'Cassava, Brazil Nuts & Agroforestry Cocoa',
    answer: { name: 'Manaus (Rio Negro–Amazon Confluence, Brazil)', lat: -3.119, lon: -60.022, iso3: 'BRA', tolerance_deg: 3.0 },
    reveal_explanation: 'Situated near the equator inside Earth’s largest rainforest carbon sink, where nutrient cycles reside in living biomass rather than leached Ferralsols.',
    source_ids: ['src_nasa_power_climatology', 'src_isric_soilgrids', 'src_ph_gcb_2024_essd'],
  },
  {
    id: 'mp_singapore',
    station_id: 'stn_singapore',
    climate_summary: 'Equatorial maritime (~2,367 mm/yr): uniform 25.9–28.1 °C all 12 months, rain >150 mm every month peaking Nov–Jan.',
    soil_wrb_usda: 'Acrisols / Ferralsols · Humid tropical clay',
    biome_num: 1,
    ruler_1600_ce: 'Johor–Riau Sultanate (Singapura Strait Entrepôt)',
    primary_crop: 'Maritime Transshipment & Urban Hydroponics',
    answer: { name: 'Singapore (Strait of Malacca)', lat: 1.352, lon: 103.82, iso3: 'SGP', tolerance_deg: 2.2 },
    reveal_explanation: 'Anchoring the southern exit of the Malacca Strait—where India’s Andaman & Nicobar Command and Indonesia’s Sabang sit at the western entrance—and host to QBO station 48698.',
    linked_lesson_id: 'lesson_indian_ocean_ports',
    source_ids: ['src_nasa_power_climatology', 'src_ph_nasa_gsfc_qbo', 'src_mea_indonesia_sabang_2018'],
  },
  {
    id: 'mp_vladivostok',
    station_id: 'stn_vladivostok',
    climate_summary: 'East-coast continental monsoon (~765 mm/yr): −9.5 °C Jan vs +21.5 °C Aug at 43°N (far colder than Lisbon at 38°N), summer-peaked rain.',
    soil_wrb_usda: 'Cambisols / Luvisols · Forest loam',
    biome_num: 4,
    ruler_1600_ce: 'Jurchen / Early Qing Maritime Manchuria Frontier',
    primary_crop: 'Soyabeans, Oats & Pacific Timber/Port Hub',
    answer: { name: 'Vladivostok (Sea of Japan / Chennai Maritime Corridor)', lat: 43.116, lon: 131.885, iso3: 'RUS', tolerance_deg: 3.0 },
    reveal_explanation: 'Demonstrates the classic west-coast vs east-coast climatic asymmetry (continental winter cold outflow vs Lisbon’s mild ocean air) and anchors the proposed Chennai–Vladivostok corridor.',
    linked_lesson_id: 'lesson_indian_ocean_ports',
    source_ids: ['src_nasa_power_climatology', 'src_resolve_ecoregions_2017'],
  },
];

// Validate linked_lesson_ids at module evaluation if needed by callers
for (const puzzle of MYSTERY_PLACES) {
  if (puzzle.linked_lesson_id && !AUTHORED_LESSON_IDS.has(puzzle.linked_lesson_id)) {
    throw new Error(`MysteryPlace '${puzzle.id}' cites unknown lesson '${puzzle.linked_lesson_id}'`);
  }
}

function hashDateStr(dateStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateStr.length; i += 1) {
    h ^= dateStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministic daily puzzle selector keyed by YYYY-MM-DD UTC date string.
 */
export function getDailyMysteryPlace(dateStr?: string): MysteryPlacePuzzle {
  const key = dateStr ?? new Date().toISOString().slice(0, 10);
  const idx = hashDateStr(key) % MYSTERY_PLACES.length;
  return MYSTERY_PLACES[idx];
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
 * Evaluates a user pin `[lat, lon]` against the puzzle's target coordinate & degree tolerance.
 */
export function evaluateMysteryGuess(
  puzzle: MysteryPlacePuzzle,
  guess: [number, number]
): MysteryGuessEvaluation {
  const [gLat, gLon] = guess;
  const dLat = gLat - puzzle.answer.lat;
  let dLon = Math.abs(gLon - puzzle.answer.lon);
  if (dLon > 180) dLon = 360 - dLon;
  const distanceDeg = Number(Math.hypot(dLat, dLon).toFixed(2));
  const distanceKm = Math.round(haversineKm(gLat, gLon, puzzle.answer.lat, puzzle.answer.lon));
  const correct = distanceDeg <= puzzle.answer.tolerance_deg;
  const scorePct = correct
    ? Math.max(75, Math.round(100 - (distanceDeg / Math.max(0.5, puzzle.answer.tolerance_deg)) * 20))
    : Math.max(5, Math.round(100 - distanceDeg * 4));

  return {
    correct,
    distanceDeg,
    distanceKm,
    scorePct,
    revealExplanation: puzzle.reveal_explanation,
  };
}
