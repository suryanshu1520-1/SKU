export interface ConceptMapSpot {
  label: string;
  lat: number;
  lon: number;
  kind: 'feature' | 'biome' | 'soil' | 'place';
  feature_id?: string;
  biome_num?: number;
  wrb_soil?: string;
  lesson_id?: string;
  note: string;
}

/**
 * Bidirectional index linking glossary concepts (globeConcepts.ts & knowledge-base.json)
 * to map spots: spatial features, biome classes (1..16), WRB soils (1..30), and lessons.
 */
export const CONCEPT_TO_MAP_SPOTS: Record<string, ConceptMapSpot[]> = {
  latitude: [
    { label: 'Amazon Equatorial Rainforest', lat: -3.5, lon: -62.0, kind: 'biome', biome_num: 1, note: 'High year-round insolation at 0°–10° drives perennial convection.' },
    { label: 'Arctic Coastal Tundra', lat: 70.0, lon: 140.0, kind: 'biome', biome_num: 11, note: 'Oblique sun and polar night keep permafrost frozen.' },
  ],
  itcz: [
    { label: 'ITCZ Rain Belt', lat: 5.0, lon: 75.0, kind: 'feature', feature_id: 'feat_itcz', note: 'Trade-wind convergence trough swinging north to ~25°N over India in July.' },
    { label: 'Sahel Savanna Transition', lat: 13.0, lon: 10.0, kind: 'biome', biome_num: 7, note: 'Single summer wet pulse as the ITCZ reaches its northernmost limit.' },
    { label: 'Congo Equatorial Basin', lat: 0.0, lon: 22.0, kind: 'biome', biome_num: 1, wrb_soil: 'Ferralsols', note: 'Bimodal equatorial ITCZ crossing keeps rainforests humid all year.' },
  ],
  'convectional-rain': [
    { label: 'Amazon Convection Engine', lat: -4.0, lon: -63.0, kind: 'biome', biome_num: 1, wrb_soil: 'Ferralsols', note: 'Intense afternoon solar heating lifts humid air into towering cumulonimbus.' },
    { label: 'Indo-Pacific Warm Pool', lat: -2.0, lon: 120.0, kind: 'feature', feature_id: 'feat_enso_warm_pool', note: 'Warmest open-ocean SSTs (>28 °C) drive deep tropical convection.' },
  ],
  'hadley-cell': [
    { label: 'Hadley Circulation Cell', lat: 18.0, lon: 65.0, kind: 'feature', feature_id: 'feat_hadley_cell', note: 'Rising branch over ITCZ and sinking desert branch near 30°N/S.' },
    { label: 'Sahara Desert Belt', lat: 23.0, lon: 12.0, kind: 'biome', biome_num: 13, wrb_soil: 'Arenosols', note: 'Subsiding dry Hadley limb creates the world’s largest hot desert.' },
  ],
  'subtropical-high': [
    { label: 'Sahara–Arabian High Belt', lat: 24.0, lon: 25.0, kind: 'feature', feature_id: 'feat_hadley_cell', biome_num: 13, wrb_soil: 'Calcisols', note: 'Persistent ~30°N subsidence suppresses cloud formation.' },
    { label: 'Thar Desert (Western Rajasthan)', lat: 26.9, lon: 71.0, kind: 'biome', biome_num: 13, wrb_soil: 'Arenosols', note: 'Upper-level subtropical subsidence caps summer monsoon convection.' },
    { label: 'Mediterranean Scrub Belt', lat: 37.5, lon: 15.0, kind: 'biome', biome_num: 12, note: 'Poleward shift of subtropical high brings hot dry summers.' },
  ],
  adiabatic: [
    { label: 'Western Ghats Windward–Leeward Slope', lat: 17.9, lon: 73.7, kind: 'feature', feature_id: 'feat_western_ghats_barrier', lesson_id: 'lesson_cauvery', note: 'Moist adiabatic ascent cools and rains on Konkan; dry descent warms Deccan.' },
    { label: 'Alps Föhn Corridor', lat: 46.8, lon: 8.5, kind: 'feature', feature_id: 'feat_alps_barrier', note: 'Adiabatic warming on lee slopes creates rapid snow-melting Föhn winds.' },
  ],
  subsidence: [
    { label: 'Azores / Subtropical High Subsidence', lat: 30.0, lon: -30.0, kind: 'feature', feature_id: 'feat_hadley_cell', note: 'Broad atmospheric sinking warms and dries air, creating horse latitudes.' },
    { label: 'Lakshadweep Subsiding Volcanic Atolls', lat: 10.6, lon: 72.6, kind: 'place', wrb_soil: 'Arenosols', lesson_id: 'lesson_sundarbans_slr', note: 'Geological thermal subsidence of volcanic seamounts topped by coral atolls.' },
  ],
  'lapse-rate': [
    { label: 'Himalayan Altitudinal Zonation', lat: 28.0, lon: 86.9, kind: 'feature', feature_id: 'feat_himalayas_barrier', biome_num: 10, note: '~6.5 °C cooling per km builds subtropical-to-alpine belts.' },
    { label: 'Delhi November Inversion Lid', lat: 28.6, lon: 77.2, kind: 'place', lesson_id: 'lesson_delhi_air', note: 'Radiative winter cooling reverses the surface lapse rate, trapping PM2.5.' },
  ],
  'soil-texture': [
    { label: 'Deccan Black Cotton Clay (Vertisols)', lat: 19.5, lon: 76.5, kind: 'soil', wrb_soil: 'Vertisols', biome_num: 2, note: 'High clay fraction (>40%) retains moisture for rainfed cotton.' },
    { label: 'Indo-Gangetic Alluvial Silt Loam', lat: 26.5, lon: 82.0, kind: 'soil', wrb_soil: 'Fluvisols', biome_num: 16, note: 'Balanced silt-loam texture drives India’s rice–wheat heartland.' },
    { label: 'Thar Aeolian Sand', lat: 26.8, lon: 70.5, kind: 'soil', wrb_soil: 'Arenosols', biome_num: 13, note: 'Coarse sand drains fast, restricting rainfed crops to bajra and guar.' },
  ],
  'soil-profile': [
    { label: 'Ganga Khadar Floodplain Profile', lat: 25.6, lon: 85.1, kind: 'soil', wrb_soil: 'Fluvisols', feature_id: 'feat_river_ganga', note: 'Stratified young alluvium lacking mature B horizons.' },
    { label: 'Western Ghats Laterite Profile', lat: 12.5, lon: 75.0, kind: 'soil', wrb_soil: 'Plinthosols', biome_num: 1, note: 'Deeply leached silica leaves iron–aluminium oxide duricrusts.' },
  ],
  'soil-groups': [
    { label: 'Deccan Regur (Vertisols)', lat: 19.0, lon: 75.5, kind: 'soil', wrb_soil: 'Vertisols', note: 'Shrink-swell smectite clays weathered from Deccan basalt.' },
    { label: 'Eurasian Steppe Chernozems', lat: 49.0, lon: 35.0, kind: 'soil', wrb_soil: 'Chernozems', biome_num: 8, note: 'Humus-rich black earth underpinning global wheat granaries.' },
    { label: 'Siberian Taiga Podzols', lat: 62.0, lon: 105.0, kind: 'soil', wrb_soil: 'Podzols', biome_num: 6, note: 'Acidic ash-grey leached soils under needle-leaf taiga.' },
    { label: 'Peninsular Red Lixisols', lat: 13.0, lon: 77.6, kind: 'soil', wrb_soil: 'Lixisols', biome_num: 15, note: 'Iron-rich crystalline red soils supporting ragi and groundnut.' },
    { label: 'Rann of Kutch Solonchaks', lat: 24.0, lon: 70.0, kind: 'soil', wrb_soil: 'Solonchaks', biome_num: 9, note: 'Evaporitic high-salinity tidal mudflats.' },
  ],
  'trade-winds': [
    { label: 'Pacific Trade Wind & Walker Axis', lat: 0.0, lon: -140.0, kind: 'feature', feature_id: 'feat_walker_circulation', note: 'NE/SE trades pile warm water in the West Pacific Warm Pool.' },
    { label: 'North Atlantic Trade Belt', lat: 18.0, lon: -40.0, kind: 'feature', feature_id: 'feat_hadley_cell', note: 'Historical westward sailing conveyor to the Americas.' },
  ],
  westerlies: [
    { label: 'North Atlantic Westerlies → Europe', lat: 50.0, lon: -15.0, kind: 'feature', feature_id: 'feat_gulf_stream', biome_num: 4, note: 'Westerlies carry North Atlantic Drift warmth across Western Europe.' },
    { label: 'Roaring Forties & Antarctic Circumpolar', lat: -50.0, lon: 60.0, kind: 'feature', feature_id: 'feat_acc_current', note: 'Unbroken Southern Ocean westerlies drive the ACC.' },
    { label: 'Patagonian Andean Rain Shadow', lat: -45.5, lon: -69.0, kind: 'feature', feature_id: 'feat_andes_barrier', biome_num: 8, note: 'Westerlies dump rain on Chile and dry out Patagonia.' },
  ],
  'polar-easterlies': [
    { label: 'Arctic Tundra & Polar Front Margin', lat: 71.0, lon: 110.0, kind: 'biome', biome_num: 11, wrb_soil: 'Cryosols', note: 'Cold dense outflow meeting westerlies near 60°N.' },
  ],
  'polar-front': [
    { label: 'North Atlantic Storm Track', lat: 55.0, lon: -25.0, kind: 'feature', feature_id: 'feat_gulf_stream', biome_num: 4, note: 'Baroclinic waves along the polar front breed extratropical cyclones.' },
  ],
  'jet-stream': [
    { label: 'Himalayan–Tibetan Jet Split', lat: 30.0, lon: 80.0, kind: 'feature', feature_id: 'feat_tibetan_plateau', lesson_id: 'lesson_delhi_air', note: 'Subtropical westerly jet sits south of Himalaya in winter and jumps north before monsoon onset.' },
    { label: 'Western Disturbance Conduit', lat: 33.0, lon: 74.0, kind: 'feature', feature_id: 'feat_himalayas_barrier', note: 'Jet steers Mediterranean depressions into NW India rabi wheat belts.' },
  ],
  coriolis: [
    { label: 'Somali Current Cross-Equatorial Turn', lat: 5.0, lon: 50.0, kind: 'feature', feature_id: 'feat_somali_current', note: 'SE trades cross the equator and deflect right into the SW monsoon.' },
    { label: 'Bay of Bengal Cyclone Spin', lat: 17.0, lon: 87.0, kind: 'biome', biome_num: 14, lesson_id: 'lesson_odisha_cyclones', note: 'Coriolis spin off >5°N powers cyclonic eye wall rotation.' },
  ],
  monsoon: [
    { label: 'Southwest Summer Monsoon', lat: 14.0, lon: 68.0, kind: 'feature', feature_id: 'feat_sw_monsoon', lesson_id: 'lesson_punjab_rice_trap', note: 'Moist Indian Ocean cross-equatorial inflow (Jun–Sep).' },
    { label: 'Northeast Winter Monsoon', lat: 12.0, lon: 82.0, kind: 'feature', feature_id: 'feat_ne_monsoon', lesson_id: 'lesson_cauvery', note: 'Dry continental outflow picking up Bay moisture for Tamil Nadu.' },
    { label: 'Hippalus Monsoon Sailing Route', lat: 12.0, lon: 62.0, kind: 'feature', feature_id: 'hist_hippalus_monsoon_trade', note: 'Seasonal wind reversal powered ancient Red Sea–Malabar dhows.' },
    { label: 'Gangetic Monsoon Moist Forest', lat: 26.5, lon: 82.0, kind: 'biome', biome_num: 16, wrb_soil: 'Cambisols', note: 'Sal and moist deciduous forests shaped by seasonal monsoon rain.' },
  ],
  'orographic-rain': [
    { label: 'Western Ghats Escarpment', lat: 14.0, lon: 74.8, kind: 'feature', feature_id: 'feat_western_ghats_barrier', biome_num: 1, wrb_soil: 'Plinthosols', note: 'Forced uplift drops >3,000 mm on Konkan–Malabar coast.' },
    { label: 'Mawsynram–Cherrapunji Funnel', lat: 25.3, lon: 91.6, kind: 'biome', biome_num: 1, wrb_soil: 'Acrisols', note: 'Shillong plateau escarpment creates Earth’s wettest rain belt.' },
    { label: 'Himalayan Foothill Barrier', lat: 28.0, lon: 85.0, kind: 'feature', feature_id: 'feat_himalayas_barrier', note: 'Orographic interception feeds Ganga–Brahmaputra headwaters.' },
  ],
  'rain-shadow': [
    { label: 'Deccan Rain Shadow & Thorn Scrub', lat: 19.0, lon: 76.0, kind: 'feature', feature_id: 'feat_deccan_rainshadow', biome_num: 15, wrb_soil: 'Vertisols', note: 'Leeward Maharashtra–Karnataka drops to 500–700 mm semi-arid scrub.' },
    { label: 'Taklamakan & Gobi Rain Shadow', lat: 39.0, lon: 83.0, kind: 'feature', feature_id: 'feat_taklamakan_gobi_rainshadow', biome_num: 13, note: 'Tibetan–Himalayan wall blocks Indian Ocean moisture.' },
    { label: 'Patagonian East-Coast Desert', lat: -46.0, lon: -69.0, kind: 'feature', feature_id: 'feat_andes_barrier', biome_num: 8, note: 'Leeward of Southern Andes under prevailing westerlies.' },
  ],
  continentality: [
    { label: 'Gobi & Central Asian Interior', lat: 43.0, lon: 103.0, kind: 'feature', feature_id: 'feat_taklamakan_gobi_rainshadow', biome_num: 13, note: 'Extreme seasonal temperature range far from oceanic moderation.' },
    { label: 'Siberian Taiga Belt', lat: 62.0, lon: 105.0, kind: 'biome', biome_num: 6, wrb_soil: 'Podzols', note: 'Harshest winter cold poles in northern continental interiors.' },
  ],
  altitude: [
    { label: 'Tibetan Plateau High Plain', lat: 32.5, lon: 88.5, kind: 'feature', feature_id: 'feat_tibetan_plateau', biome_num: 10, wrb_soil: 'Cryosols', note: '>4,500 m elevation halves surface pressure and drives cold alpine climate.' },
    { label: 'Karakoram–Pamir Peaks', lat: 36.5, lon: 75.5, kind: 'feature', feature_id: 'feat_karakoram_pamir', biome_num: 10, note: 'Glaciated roof feeding Indus and Tarim basins.' },
  ],
  'cold-current': [
    { label: 'Humboldt Current → Atacama', lat: -22.0, lon: -72.0, kind: 'feature', feature_id: 'feat_humboldt_current', biome_num: 13, note: 'Cold upwelling chills coastal air, locking Atacama aridity & rich anchoveta.' },
    { label: 'Benguela Current → Namib', lat: -23.0, lon: 13.5, kind: 'feature', feature_id: 'feat_benguela_current', biome_num: 13, note: 'Upwelling spawns Namib coastal advection fog and fisheries.' },
    { label: 'Canary Current', lat: 23.0, lon: -18.0, kind: 'feature', feature_id: 'feat_canary_current', note: 'Reinforces western Saharan coastal dryness.' },
    { label: 'California Current', lat: 34.0, lon: -122.0, kind: 'feature', feature_id: 'feat_california_current', biome_num: 12, note: 'Cool coastal upwelling fog alongside Mediterranean California.' },
  ],
  'warm-current': [
    { label: 'Gulf Stream & North Atlantic Drift', lat: 38.0, lon: -65.0, kind: 'feature', feature_id: 'feat_gulf_stream', biome_num: 4, note: 'Carries tropical Atlantic heat to keep NW Europe mild.' },
    { label: 'Kuroshio Current', lat: 31.0, lon: 134.0, kind: 'feature', feature_id: 'feat_kuroshio_current', biome_num: 4, note: 'Warm western Pacific boundary current nourishing Japanese fisheries.' },
    { label: 'Agulhas Current', lat: -30.0, lon: 33.0, kind: 'feature', feature_id: 'feat_agulhas_current', note: 'Feeds warm Indian Ocean eddies into the South Atlantic.' },
  ],
  'ocean-gyre': [
    { label: 'Somali Current Seasonal Reversal', lat: 7.0, lon: 53.0, kind: 'feature', feature_id: 'feat_somali_current', note: 'North Indian Ocean reverses gyre direction twice yearly with the monsoon.' },
    { label: 'Brazil Current (South Atlantic Gyre)', lat: -22.0, lon: -38.0, kind: 'feature', feature_id: 'feat_brazil_current', note: 'Western boundary limb of the anticlockwise South Atlantic gyre.' },
  ],
  'el-nino': [
    { label: 'Pacific Walker Circulation', lat: 0.0, lon: -150.0, kind: 'feature', feature_id: 'feat_walker_circulation', note: 'El Niño weakens Pacific trades and shifts convection eastward, suppressing Indian monsoon rain.' },
    { label: 'Indo-Pacific Warm Pool', lat: -2.0, lon: 125.0, kind: 'feature', feature_id: 'feat_enso_warm_pool', note: 'Eastward warm-water slosh triggers drought in Indonesia and Australia.' },
  ],
  'temperate-cyclones': [
    { label: 'Mediterranean Winter Storm Track', lat: 38.0, lon: 15.0, kind: 'biome', biome_num: 12, note: 'Winter shift of westerlies brings frontal rains across Mediterranean & West Asia.' },
    { label: 'Punjab–Kashmir Western Disturbances', lat: 32.0, lon: 74.5, kind: 'feature', feature_id: 'feat_river_indus', lesson_id: 'lesson_punjab_rice_trap', note: 'Extratropical troughs water India’s winter rabi wheat belt.' },
  ],
  'tropical-cyclone': [
    { label: 'Odisha Bay of Bengal Landfall Corridor', lat: 20.3, lon: 86.6, kind: 'biome', biome_num: 14, lesson_id: 'lesson_odisha_cyclones', note: 'Warm >28 °C post-monsoon Bay waters fuel Oct–Nov severe cyclones.' },
    { label: 'Sundarbans Mangrove Surge Shield', lat: 21.9, lon: 89.0, kind: 'biome', biome_num: 14, lesson_id: 'lesson_sundarbans_slr', note: 'Intertidal roots dampen cyclone storm surges.' },
  ],
  permafrost: [
    { label: 'Siberian Permafrost & Cryosols', lat: 68.0, lon: 125.0, kind: 'biome', biome_num: 11, wrb_soil: 'Cryosols', note: 'Permanently frozen ground storing vulnerable Arctic carbon.' },
    { label: 'Tibetan Alpine Permafrost', lat: 34.0, lon: 91.0, kind: 'feature', feature_id: 'feat_tibetan_plateau', wrb_soil: 'Cryosols', note: 'High-altitude permafrost stabilizing Tibetan headwater wetlands.' },
  ],
  'river-floodplain': [
    { label: 'Ganga–Farakka Alluvial Plain', lat: 24.8, lon: 87.9, kind: 'feature', feature_id: 'feat_river_ganga', wrb_soil: 'Fluvisols', lesson_id: 'lesson_farakka', note: 'Seasonal monsoon flooding replenishes Khadar alluvial silt.' },
    { label: 'Nile Floodplain', lat: 26.0, lon: 32.7, kind: 'feature', feature_id: 'feat_river_nile', wrb_soil: 'Fluvisols', note: 'Blue Nile monsoon pulses historically nourished Egyptian delta silt.' },
    { label: 'Mekong Floodplain & Tonle Sap', lat: 12.5, lon: 104.5, kind: 'feature', feature_id: 'feat_river_mekong', biome_num: 9, note: 'Monsoon flood pulse reverses Tonle Sap flow.' },
  ],
  'tides-deltas': [
    { label: 'Sundarbans Ganga–Brahmaputra Delta', lat: 22.0, lon: 89.5, kind: 'feature', feature_id: 'feat_river_meghna', biome_num: 14, wrb_soil: 'Gleysols', lesson_id: 'lesson_sundarbans_slr', note: 'Macro-tides and Himalayan sediment maintain mangrove islands.' },
    { label: 'Indus Delta', lat: 24.1, lon: 67.6, kind: 'feature', feature_id: 'feat_river_indus', biome_num: 14, note: 'Upstream barrage diversions restrict delta sediment and mangrove health.' },
  ],
  'plate-tectonics': [
    { label: 'Alpine–Himalayan Collision Belt', lat: 30.0, lon: 80.0, kind: 'feature', feature_id: 'feat_alpine_himalayan_belt', note: 'Active continent–continent convergence from Mediterranean to SE Asia.' },
    { label: 'Pacific Ring of Fire', lat: 20.0, lon: 145.0, kind: 'feature', feature_id: 'feat_pacific_ring_of_fire', note: 'Circum-Pacific subduction trenches and volcanic arcs.' },
  ],
  convergent: [
    { label: 'Himalayan Collision Front', lat: 28.5, lon: 84.5, kind: 'feature', feature_id: 'feat_himalayas_barrier', note: 'Indian Plate driving beneath Eurasia at ~45 mm/yr.' },
    { label: 'Zagros Collision Belt', lat: 31.5, lon: 50.5, kind: 'feature', feature_id: 'feat_zagros_urals_interface', note: 'Arabian Plate crumpling Iranian plateau sediments.' },
  ],
  divergent: [
    { label: 'Mid-Atlantic Spreading Ridge', lat: 25.0, lon: -45.0, kind: 'feature', feature_id: 'feat_mid_atlantic_ridge', note: 'New basaltic seafloor generated between Americas and Africa/Eurasia.' },
    { label: 'East African Rift Valley', lat: -3.0, lon: 36.0, kind: 'feature', feature_id: 'feat_east_african_rift', note: 'Continental crust pulling apart along the Afar–Kenyan rift.' },
  ],
  transform: [
    { label: 'San Andreas / NE Pacific Transform Margin', lat: 36.0, lon: -120.5, kind: 'feature', feature_id: 'feat_pacific_ring_of_fire', note: 'Lateral strike-slip plate friction triggering shallow earthquakes.' },
  ],
  subduction: [
    { label: 'Andes Peru–Chile Subduction', lat: -20.0, lon: -70.5, kind: 'feature', feature_id: 'feat_andes_barrier', note: 'Dense Nazca oceanic slab sinking under South America.' },
    { label: 'Cascades Subduction Arc', lat: 45.0, lon: -122.0, kind: 'feature', feature_id: 'feat_cascades_barrier', note: 'Juan de Fuca slab feeding Cascade volcanoes and megathrust quakes.' },
  ],
  'ring-of-fire': [
    { label: 'Circum-Pacific Subduction Ring', lat: 35.4, lon: 138.7, kind: 'feature', feature_id: 'feat_pacific_ring_of_fire', note: 'Hosts ~75% of Earth’s active volcanoes and ~90% of earthquakes.' },
  ],
  tsunami: [
    { label: 'Sumatra–Andaman Subduction Trench (2004)', lat: 3.3, lon: 96.0, kind: 'feature', feature_id: 'feat_indian_ocean_ridge', note: 'Mw 9.1 rupture displaced Indian Ocean water across 14 countries.' },
  ],
  'exception-atacama': [
    { label: 'Atacama Hyper-Arid Coast', lat: -23.6, lon: -69.5, kind: 'feature', feature_id: 'feat_humboldt_current', biome_num: 13, note: 'Cold Humboldt upwelling + subtropical high + Andean rain shadow.' },
  ],
  'exception-namib': [
    { label: 'Namib Coastal Fog Desert', lat: -24.5, lon: 15.0, kind: 'feature', feature_id: 'feat_benguela_current', biome_num: 13, note: 'Cold Benguela upwelling creates persistent coastal advection fog.' },
  ],
  'exception-patagonia': [
    { label: 'Patagonia Leeward Cold Desert', lat: -45.5, lon: -69.0, kind: 'feature', feature_id: 'feat_andes_barrier', biome_num: 8, note: 'Mid-latitude east-coast desert formed in the Andean rain shadow.' },
  ],
  'exception-thar': [
    { label: 'Thar Desert & Parallel Aravallis', lat: 26.9, lon: 71.0, kind: 'biome', biome_num: 13, wrb_soil: 'Arenosols', note: 'SW monsoon winds run parallel to the Aravallis without forced lift.' },
  ],
  'exception-ladakh': [
    { label: 'Ladakh Trans-Himalayan Cold Desert', lat: 34.1, lon: 77.6, kind: 'feature', feature_id: 'feat_karakoram_pamir', biome_num: 10, note: 'Great Himalayan rain shadow blocks summer monsoon; winter snow from Western Disturbances.' },
  ],
  'exception-tamil-nadu-winter-rain': [
    { label: 'Coromandel Northeast Monsoon Coast', lat: 13.1, lon: 80.3, kind: 'feature', feature_id: 'feat_ne_monsoon', lesson_id: 'lesson_cauvery', note: 'Dry in SW monsoon shadow; peaks Oct–Dec off warm Bay of Bengal.' },
  ],
  'exception-horn-of-africa': [
    { label: 'Somali Coast Upwelling & Aridity', lat: 6.5, lon: 47.0, kind: 'feature', feature_id: 'feat_somali_current', biome_num: 15, note: 'Parallel monsoon winds and cold coastal upwelling keep equatorial Somalia dry.' },
  ],
  'exception-mediterranean': [
    { label: 'Mediterranean Winter-Rain Rim', lat: 37.5, lon: 15.0, kind: 'biome', biome_num: 12, note: 'Dry subtropical high in summer; stormy westerlies in winter.' },
  ],
  'exception-cherrapunji-mawsynram': [
    { label: 'Meghalaya Southern Escarpment Funnel', lat: 25.3, lon: 91.6, kind: 'biome', biome_num: 1, wrb_soil: 'Acrisols', note: 'Bay of Bengal monsoon trapped by steep Khasi–Jaintia scarp.' },
  ],
  'exception-gobi': [
    { label: 'Gobi–Taklamakan Continental Basin', lat: 41.0, lon: 95.0, kind: 'feature', feature_id: 'feat_taklamakan_gobi_rainshadow', biome_num: 13, note: 'Extreme distance from oceans plus Himalayan–Tibetan barrier.' },
  ],
  'exception-western-europe-mildness': [
    { label: 'North Atlantic Drift Mild Coast', lat: 53.0, lon: -4.0, kind: 'feature', feature_id: 'feat_gulf_stream', biome_num: 4, note: 'Warm current + westerlies keep NW Europe ice-free at 50°–65°N.' },
  ],
  'mode-iod': [
    { label: 'Western–Eastern Indian Ocean Dipole Poles', lat: -5.0, lon: 75.0, kind: 'feature', feature_id: 'feat_sw_monsoon', note: 'Positive IOD boosts East African rain and can offset El Niño over India.' },
  ],
  'mode-mjo': [
    { label: 'Equatorial Indian Ocean–Maritime Continent MJO', lat: 0.0, lon: 85.0, kind: 'feature', feature_id: 'feat_itcz', note: '30–60 day eastward convective pulse driving active/break monsoon spells.' },
  ],
  'plate-IN': [
    { label: 'Indian Plate Collision Zone', lat: 28.0, lon: 82.0, kind: 'feature', feature_id: 'feat_himalayas_barrier', note: 'Drifting NE ~5 cm/yr, lifting Himalaya and driving Zone IV–V seismicity.' },
  ],
  'plate-BU': [
    { label: 'Andaman–Burma Subduction Sliver', lat: 11.5, lon: 93.0, kind: 'feature', feature_id: 'feat_indian_ocean_ridge', lesson_id: 'lesson_indian_ocean_ports', note: 'Indian oceanic plate subducting beneath Burma plate fuels Barren Island & 2004 tsunami.' },
  ],
};

// Build reverse lookups once at module load
const FEATURE_TO_CONCEPTS = new Map<string, Set<string>>();
const BIOME_TO_CONCEPTS = new Map<number, Set<string>>();
const SOIL_TO_CONCEPTS = new Map<string, Set<string>>();

for (const [conceptId, spots] of Object.entries(CONCEPT_TO_MAP_SPOTS)) {
  for (const spot of spots) {
    if (spot.feature_id) {
      let set = FEATURE_TO_CONCEPTS.get(spot.feature_id);
      if (!set) {
        set = new Set();
        FEATURE_TO_CONCEPTS.set(spot.feature_id, set);
      }
      set.add(conceptId);
    }
    if (spot.biome_num !== undefined) {
      let set = BIOME_TO_CONCEPTS.get(spot.biome_num);
      if (!set) {
        set = new Set();
        BIOME_TO_CONCEPTS.set(spot.biome_num, set);
      }
      set.add(conceptId);
    }
    if (spot.wrb_soil) {
      const key = spot.wrb_soil.trim().toLowerCase();
      let set = SOIL_TO_CONCEPTS.get(key);
      if (!set) {
        set = new Set();
        SOIL_TO_CONCEPTS.set(key, set);
      }
      set.add(conceptId);
    }
  }
}

export function getSpotsForConcept(conceptId: string): ConceptMapSpot[] {
  return CONCEPT_TO_MAP_SPOTS[conceptId] ?? [];
}

export function getConceptsForFeature(featureId: string): string[] {
  return Array.from(FEATURE_TO_CONCEPTS.get(featureId) ?? []);
}

export function getConceptsForBiome(biomeNum: number): string[] {
  return Array.from(BIOME_TO_CONCEPTS.get(biomeNum) ?? []);
}

export function getConceptsForSoil(wrbName: string): string[] {
  return Array.from(SOIL_TO_CONCEPTS.get(wrbName.trim().toLowerCase()) ?? []);
}
