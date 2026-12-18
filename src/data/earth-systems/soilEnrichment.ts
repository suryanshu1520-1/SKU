export interface UsdaSoilEnrichment {
  id: number;
  name: string;
  drainage: string;
  water_retention: string;
  workability: string;
  suitable_crops: string[];
  crop_rationale: string;
  source_ids: string[];
}

export interface WrbSoilEnrichment {
  id: number;
  name: string;
  diagnostic_story: string;
  parent_material: string;
  climate_regime: string;
  india_analogs: string[];
  suitable_crops: string[];
  crop_rationale: string;
  source_ids: string[];
}

export interface NcertSoilClass {
  id: string;
  name: string;
  local_names: string[];
  wrb_groups: string[];
  parent_rock: string;
  /** Five NCERT Class 11 soil-forming factors. */
  formation_factors: {
    parent_material: string;
    topography: string;
    climate: string;
    biological_activity: string;
    time: string;
  };
  india_distribution: string;
  crops_and_rationale: Array<{ crop: string; rationale: string }>;
  source_ids: string[];
}

/**
 * All 12 USDA texture classes matching public/assets/globe/soil/soil.json (`usda` 1..12).
 */
export const USDA_SOIL_ENRICHMENT: UsdaSoilEnrichment[] = [
  {
    id: 1,
    name: 'Clay',
    drainage: 'Very slow; prone to surface waterlogging during monsoon bursts',
    water_retention: 'Very high available and total water capacity; high CEC',
    workability: 'Heavy: sticky when wet, hard and deeply cracked when dry ("self-ploughing" in smectite clays)',
    suitable_crops: ['Cotton', 'Paddy Rice', 'Soybean', 'Wheat (residual moisture)'],
    crop_rationale: 'High clay (>40%) retains moisture through dry spells for deep-rooted cotton and ponds water well for puddled paddy.',
    source_ids: ['src_usda_soil_taxonomy', 'src_isric_soilgrids'],
  },
  {
    id: 2,
    name: 'Silty clay',
    drainage: 'Slow; retains standing irrigation water well',
    water_retention: 'High water and nutrient retention',
    workability: 'Moderately heavy; forms clods if tilled wet',
    suitable_crops: ['Paddy Rice', 'Jute', 'Sugarcane'],
    crop_rationale: 'Riverine deltaic silty clays stay saturated for Kharif paddy and humid-delta jute.',
    source_ids: ['src_usda_soil_taxonomy', 'src_isric_soilgrids'],
  },
  {
    id: 3,
    name: 'Sandy clay',
    drainage: 'Slow to moderate',
    water_retention: 'Moderate-high; sand skeleton slightly eases compaction',
    workability: 'Firm when dry, moderately plastic when wet',
    suitable_crops: ['Cotton', 'Sorghum (Jowar)', 'Sugarcane', 'Groundnut (irrigated)'],
    crop_rationale: 'Coarser quartz sand fraction prevents total sealing while clay holds monsoon moisture.',
    source_ids: ['src_usda_soil_taxonomy', 'src_isric_soilgrids'],
  },
  {
    id: 4,
    name: 'Clay loam',
    drainage: 'Moderate; balanced pore spectrum',
    water_retention: 'High plant-available moisture without prolonged anoxia',
    workability: 'Good with timely tillage near field capacity',
    suitable_crops: ['Wheat', 'Rice', 'Sugarcane', 'Cotton', 'Maize'],
    crop_rationale: 'Balances 27–40% clay nutrient binding with enough sand/silt aeration for cereal root respiration.',
    source_ids: ['src_usda_soil_taxonomy', 'src_isric_soilgrids'],
  },
  {
    id: 5,
    name: 'Silty clay loam',
    drainage: 'Moderate to slow; flat floodplain texture',
    water_retention: 'High plant-available water',
    workability: 'Smooth; crust-prone if organic matter is depleted',
    suitable_crops: ['Rice', 'Wheat', 'Jute', 'Mustard'],
    crop_rationale: 'Dominates alluvial floodplains where high moisture capacity feeds double-cropped rice–wheat rotations.',
    source_ids: ['src_usda_soil_taxonomy', 'src_isric_soilgrids'],
  },
  {
    id: 6,
    name: 'Sandy clay loam',
    drainage: 'Moderate to well drained',
    water_retention: 'Moderate; holds enough water for rainfed crops between showers',
    workability: 'Easy to work across a wide moisture window',
    suitable_crops: ['Maize', 'Ragi (Finger Millet)', 'Groundnut', 'Coffee (hill shade)', 'Tea'],
    crop_rationale: 'Common in red/lateritic Peninsular uplands where drainage protects roots from rot while clay retains nutrients.',
    source_ids: ['src_usda_soil_taxonomy', 'src_isric_soilgrids'],
  },
  {
    id: 7,
    name: 'Loam',
    drainage: 'Well drained yet moisture-retentive',
    water_retention: 'Optimal plant-available water per unit depth',
    workability: 'Ideal friable tilth; the agricultural benchmark texture',
    suitable_crops: ['Wheat', 'Sugarcane', 'Maize', 'Vegetables', 'Pulses', 'Horticulture'],
    crop_rationale: 'Balanced sand, silt, and clay supplies simultaneous aeration, root penetration, and nutrient exchange.',
    source_ids: ['src_usda_soil_taxonomy', 'src_isric_soilgrids'],
  },
  {
    id: 8,
    name: 'Silt loam',
    drainage: 'Moderate; wind-blown loess and river terrace texture',
    water_retention: 'Highest plant-available water capacity among medium textures',
    workability: 'Friable, though susceptible to sheet erosion on slopes',
    suitable_crops: ['Wheat', 'Saffron (Karewa silt)', 'Maize', 'Soybean', 'Apples'],
    crop_rationale: 'Fine silt pores hold capillary water tightly for winter wheat and Kashmir Karewa saffron corms.',
    source_ids: ['src_usda_soil_taxonomy', 'src_isric_soilgrids'],
  },
  {
    id: 9,
    name: 'Sandy loam',
    drainage: 'Well to somewhat excessively drained',
    water_retention: 'Low-moderate; warms quickly in spring',
    workability: 'Very easy to till; low draft requirement',
    suitable_crops: ['Groundnut', 'Potato', 'Bajra (Pearl Millet)', 'Pulses', 'Citrus'],
    crop_rationale: 'Loose aeration allows groundnut pegs to penetrate soil easily and prevents tuber waterlogging.',
    source_ids: ['src_usda_soil_taxonomy', 'src_isric_soilgrids'],
  },
  {
    id: 10,
    name: 'Silt',
    drainage: 'Moderate-slow; easily compacted without organic matter',
    water_retention: 'High capillary moisture',
    workability: 'Powdery when dry, slick when wet',
    suitable_crops: ['Winter Wheat', 'Barley', 'Temperate Vegetables'],
    crop_rationale: 'Stores winter snowmelt or monsoon moisture efficiently in loess and lacustrine basins.',
    source_ids: ['src_usda_soil_taxonomy', 'src_isric_soilgrids'],
  },
  {
    id: 11,
    name: 'Loamy sand',
    drainage: 'Rapid; high infiltration rate',
    water_retention: 'Low; requires frequent light rains or drip irrigation',
    workability: 'Effortless tillage; low nutrient buffering (low CEC)',
    suitable_crops: ['Bajra (Pearl Millet)', 'Moth Bean', 'Guar', 'Watermelon', 'Date Palm'],
    crop_rationale: 'Suited to deep-rooted arid Kharif millets and legumes adapted to brief monsoon pulses.',
    source_ids: ['src_usda_soil_taxonomy', 'src_isric_soilgrids'],
  },
  {
    id: 12,
    name: 'Sand',
    drainage: 'Excessive; water percolates rapidly below root zone',
    water_retention: 'Very low; prone to wind erosion',
    workability: 'Loose single-grain structure; minimal fertility without manure',
    suitable_crops: ['Date Palm (oases)', 'Coconut (coastal dunes)', 'Casuarina shelterbelts', 'Bajra'],
    crop_rationale: 'Only deep phreatophytes, coastal palms with high water tables, or short-cycle desert millets thrive without irrigation.',
    source_ids: ['src_usda_soil_taxonomy', 'src_isric_soilgrids'],
  },
];

/**
 * All 30 WRB Reference Soil Groups matching public/assets/globe/soil/soil.json (`wrb` 1..30).
 */
export const WRB_SOIL_ENRICHMENT: WrbSoilEnrichment[] = [
  {
    id: 1,
    name: 'Acrisols',
    diagnostic_story: 'Strongly weathered acid soils with clay illuviation (argic B horizon) and low base saturation (<50%).',
    parent_material: 'Acidic crystalline rocks, old alluvial terraces, and siliceous sediments',
    climate_regime: 'Humid tropical and subtropical climates with intense leaching',
    india_analogs: ['Red and Yellow Soils (acidic leached zones)', 'Northeast Hill & Western Ghats foothill soils'],
    suitable_crops: ['Tea', 'Rubber', 'Oil Palm', 'Pineapple', 'Cashew'],
    crop_rationale: 'Acid-tolerant plantation crops (tea needs pH 4.5–5.5) thrive where aluminium toxicity limits unlimed cereals.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids', 'src_icar_nbsslup_soils'],
  },
  {
    id: 2,
    name: 'Albeluvisols',
    diagnostic_story: 'Bleached albic horizon tonguing into a clay-enriched argic subsoil (renamed Retisols in WRB 2014/2022).',
    parent_material: 'Glacial till, coversands, and loamy Pleistocene deposits',
    climate_regime: 'Cool temperate to boreal humid forest belts (Eurasia & North America)',
    india_analogs: ['Rare outside high cool temperate Himalayan pockets'],
    suitable_crops: ['Rye', 'Oats', 'Forage Grasses', 'Conifer Forestry'],
    crop_rationale: 'Cool seasons and seasonal subsoil wetness favour hardy grains, pasture, and timber.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids'],
  },
  {
    id: 3,
    name: 'Alisols',
    diagnostic_story: 'Very acid soils rich in exchangeable aluminium with high-activity clays migrated into subsoil.',
    parent_material: 'Weathered basic/intermediate rocks and old sedimentary terraces',
    climate_regime: 'Humid tropical, subtropical, and warm temperate mountains',
    india_analogs: ['Humid NE India & Western Ghats high-rainfall hill slopes'],
    suitable_crops: ['Tea', 'Coffee', 'Rubber', 'Cinchona'],
    crop_rationale: 'High Al saturation restricts arable cereals without liming, favouring acid-loving estate perennials.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids'],
  },
  {
    id: 4,
    name: 'Andosols',
    diagnostic_story: 'Dark, porous volcanic-ash soils dominated by short-range-order allophane/imogolite minerals.',
    parent_material: 'Volcanic tephra, pumice, and pyroclastic ash',
    climate_regime: 'Humid volcanic arcs (Java, Japan, Andes, East African Rift, Pacific NW)',
    india_analogs: ['Barren Island volcanic tephra pocket (very localized)'],
    suitable_crops: ['Arabica Coffee', 'Tea', 'Horticultural Vegetables', 'Paddy (terraced Java)'],
    crop_rationale: 'High porosity and organic accumulation store abundant water and nutrients, supporting dense populations in Java.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids'],
  },
  {
    id: 5,
    name: 'Arenosols',
    diagnostic_story: 'Deep sandy soils (>1 m loamy sand or coarser) with minimal horizon development.',
    parent_material: 'Aeolian desert dunes, coastal barrier sands, weathered quartzose sandstone',
    climate_regime: 'Arid deserts (Thar, Sahara, Kalahari) and humid coastal sand belts',
    india_analogs: ['Arid Soils (Thar desert dunes)', 'Coastal sandy beaches'],
    suitable_crops: ['Bajra (Pearl Millet)', 'Guar', 'Date Palm', 'Coconut (coastal)'],
    crop_rationale: 'Rapid infiltration requires drought-adapted deep-rooted millets or irrigated desert palms.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids', 'src_icar_nbsslup_soils'],
  },
  {
    id: 6,
    name: 'Calcisols',
    diagnostic_story: 'Soils with secondary calcium carbonate accumulation (calcic or petrocalcic kankar layer).',
    parent_material: 'Calcareous alluvium, loess, and arid-zone colluvium',
    climate_regime: 'Arid and semi-arid regions where evaporation exceeds leaching',
    india_analogs: ['Arid & Semi-Arid Western Rajasthan / Bhangar Kankar zones'],
    suitable_crops: ['Wheat (irrigated)', 'Cotton', 'Mustard', 'Cumin', 'Olives'],
    crop_rationale: 'Calcareous kankar retains base nutrients; with canal water (Indira Gandhi Canal), wheat and cotton yield well.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids', 'src_icar_nbsslup_soils'],
  },
  {
    id: 7,
    name: 'Cambisols',
    diagnostic_story: 'Young-to-moderately developed soils showing structural weathering and colour change (cambic B) without strong clay migration.',
    parent_material: 'Medium-to-fine alluvium, colluvium, and weathered bedrock on gentle slopes',
    climate_regime: 'Temperate, subtropical monsoon plains, and mountain valleys globally',
    india_analogs: ['Alluvial Soils (older stable plains)', 'Himalayan & Peninsular brown soils'],
    suitable_crops: ['Wheat', 'Rice', 'Sugarcane', 'Maize', 'Apples (Himalayan valleys)'],
    crop_rationale: 'Good mineral reserves and moderate structure make Cambisols India’s workhorse agricultural soils.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids', 'src_icar_nbsslup_soils'],
  },
  {
    id: 8,
    name: 'Chernozems',
    diagnostic_story: 'Deep black steppe soils rich in humus (>25 cm mollic horizon) and secondary carbonates below.',
    parent_material: 'Calcareous loess under temperate steppe grasses',
    climate_regime: 'Continental mid-latitude grasslands (Ukraine, Eurasian steppe, North American prairies)',
    india_analogs: ['None (NCERT Black Regur is Vertisol, distinct from cold-steppe Chernozem)'],
    suitable_crops: ['Spring & Winter Wheat', 'Maize', 'Sunflower', 'Sugar Beet'],
    crop_rationale: 'Deep humus, neutral pH, and granular structure underpin the world’s premier wheat granaries.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids'],
  },
  {
    id: 9,
    name: 'Cryosols',
    diagnostic_story: 'Permafrost-affected soils with cryoturbation (frost-churned horizons) within 1–2 m.',
    parent_material: 'Glacial drift, tundra peat, and frost-shattered colluvium',
    climate_regime: 'Arctic tundra and high alpine permafrost zones (>4,500 m Trans-Himalaya)',
    india_analogs: ['High-altitude Ladakh / Karakoram permafrost zones'],
    suitable_crops: ['None (grazing lichen/sedge tundra only)'],
    crop_rationale: 'Short frost-free season and frozen subsoil preclude arable cropping; thawing releases soil carbon.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids'],
  },
  {
    id: 10,
    name: 'Durisols',
    diagnostic_story: 'Arid soils cemented by secondary silica into a hardpan (duripan).',
    parent_material: 'Silica-rich alluvium and volcanic tuff in dry basins',
    climate_regime: 'Arid/semi-arid basins (Australia, SW USA, South Africa)',
    india_analogs: ['Rare; localized arid hardpans'],
    suitable_crops: ['Extensive Pastoral Grazing'],
    crop_rationale: 'Shallow silica hardpans block root penetration unless mechanically ripped for irrigated orchards.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids'],
  },
  {
    id: 11,
    name: 'Ferralsols',
    diagnostic_story: 'Deeply weathered, red/yellow tropical soils dominated by kaolinite and iron–aluminium oxides (low CEC).',
    parent_material: 'Ancient Precambrian shields weathered over millions of years',
    climate_regime: 'Humid equatorial tropics (Amazon, Congo, Brazilian Cerrado, humid SE Asia)',
    india_analogs: ['Laterite Soils (deeply weathered Peninsular pockets)'],
    suitable_crops: ['Oil Palm', 'Rubber', 'Cassava', 'Soybean (with lime & P in Cerrado)', 'Coffee'],
    crop_rationale: 'Intense silica leaching leaves stable micro-aggregates suited to deep perennials; cereals need lime and phosphorus.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids', 'src_icar_nbsslup_soils'],
  },
  {
    id: 12,
    name: 'Fluvisols',
    diagnostic_story: 'Young stratified soils formed in recent river, lake, or tidal delta deposits.',
    parent_material: 'Holocene fluvial, lacustrine, and marine alluvium',
    climate_regime: 'Floodplains and deltas globally (Indo-Gangetic, Nile, Mekong, Amazon)',
    india_analogs: ['Alluvial Soils (Khadar active floodplains & Sundarbans–Godavari deltas)'],
    suitable_crops: ['Paddy Rice', 'Jute', 'Sugarcane', 'Wheat', 'Vegetables'],
    crop_rationale: 'Annual silt replenishment restores mineral fertility for intensive multi-crop floodplain agriculture.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids', 'src_icar_nbsslup_soils'],
  },
  {
    id: 13,
    name: 'Gleysols',
    diagnostic_story: 'Wetland soils saturated with groundwater long enough to reduce iron (blue-grey gley colours).',
    parent_material: 'Unconsolidated deltaic, estuarine, and marsh sediments',
    climate_regime: 'Low-lying river deltas, coastal marshes, and high-water-table basins',
    india_analogs: ['Peaty & Marshy Soils (Kuttanad, Sundarbans, coastal deltas)'],
    suitable_crops: ['Deep-water / Pokkali Rice', 'Jute', 'Aquaculture'],
    crop_rationale: 'Anaerobic waterlogged conditions favour flood-adapted paddy varieties and coastal brackish rice-shrimp systems.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids', 'src_icar_nbsslup_soils'],
  },
  {
    id: 14,
    name: 'Gypsisols',
    diagnostic_story: 'Arid soils with secondary gypsum (calcium sulfate) accumulation.',
    parent_material: 'Gypsiferous sediments and evaporitic lake beds',
    climate_regime: 'Hyper-arid and arid basins (West Asia, Sahara, western Rajasthan evaporite pockets)',
    india_analogs: ['Arid Soils (gypsiferous interdunal basins of Bikaner–Jaisalmer)'],
    suitable_crops: ['Date Palm', 'Salt-tolerant Barley', 'Guar (with careful irrigation)'],
    crop_rationale: 'Gypsum dissolution under heavy flood irrigation causes ground subsidence; drip irrigation is essential.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids'],
  },
  {
    id: 15,
    name: 'Histosols',
    diagnostic_story: 'Organic peat and muck soils (>40 cm thick) formed where waterlogging/cold halts decomposition.',
    parent_material: 'Partially decomposed wetland sedges, mosses, and mangrove/swamp litter',
    climate_regime: 'Boreal peatlands (Siberia, Canada) and tropical peat swamps (Sumatra, Borneo, Kerala Kari)',
    india_analogs: ['Peaty and Marshy Soils (Kerala Kari, Sundarbans organic pockets)'],
    suitable_crops: ['Paddy (reclaimed Kerala Kari)', 'Oil Palm (peat drainage causes severe CO2 & haze risk)'],
    crop_rationale: 'High organic carbon makes drained tropical peatlands highly flammable and major carbon-emission hotspots.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids', 'src_icar_nbsslup_soils'],
  },
  {
    id: 16,
    name: 'Kastanozems',
    diagnostic_story: 'Chestnut-brown semi-arid steppe soils with humus surface and shallower carbonate accumulation than Chernozems.',
    parent_material: 'Loess and calcareous grassland sediments',
    climate_regime: 'Semi-arid short-grass steppes (Kazakhstan, US Great Plains west, Pampas margin)',
    india_analogs: ['Limited to dry NW semi-arid transitions'],
    suitable_crops: ['Hard Red Wheat', 'Barley', 'Sorghum', 'Extensive Ranching'],
    crop_rationale: 'Fertile topsoil needs moisture conservation (dryland fallow) or supplemental irrigation.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids'],
  },
  {
    id: 17,
    name: 'Leptosols',
    diagnostic_story: 'Very shallow (<25 cm) or extremely gravelly soils directly over hard rock.',
    parent_material: 'Steep mountain slopes, resistant quartzite/granite ridges, limestone karst',
    climate_regime: 'High mountains (Himalaya, Andes, Tibetan Plateau) and eroded arid hills',
    india_analogs: ['Forest & Mountain Soils (steep Himalayan slopes)', 'Shallow Aravalli skeletal soils'],
    suitable_crops: ['Terraced Millets', 'Buckwheat', 'Orchard Forestry (contour terraced)'],
    crop_rationale: 'Shallow rooting depth and high erosion hazard favour terracing, pasture, and protective forest cover.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids', 'src_icar_nbsslup_soils'],
  },
  {
    id: 18,
    name: 'Lixisols',
    diagnostic_story: 'Strongly weathered tropical/subtropical soils with clay accumulation in subsoil and high base saturation.',
    parent_material: 'Ancient gneiss, granite, and reworked colluvium',
    climate_regime: 'Seasonally dry tropics (Indian Peninsula, African savannas, NE Brazil)',
    india_analogs: ['Red and Yellow Soils (Peninsular Dharwar/granite belts)'],
    suitable_crops: ['Groundnut', 'Ragi', 'Maize', 'Tobacco', 'Pulses', 'Cashew'],
    crop_rationale: 'High base saturation supports diverse Kharif crops despite low organic matter and surface crusting.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids', 'src_icar_nbsslup_soils'],
  },
  {
    id: 19,
    name: 'Luvisols',
    diagnostic_story: 'Fertile soils with clay washed into the subsoil (argic horizon) and high base status (>50%).',
    parent_material: 'Unconsolidated loess, till, and older alluvial fans',
    climate_regime: 'Temperate plains (Europe, US Midwest, E China) and sub-humid Indian plains',
    india_analogs: ['Alluvial Soils (older Bhangar terraces)', 'Red/Brown loams'],
    suitable_crops: ['Wheat', 'Maize', 'Apples', 'Grapes', 'Sugar Beet'],
    crop_rationale: 'High nutrient availability and favourable physical structure make Luvisols premier temperate farmland.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids', 'src_icar_nbsslup_soils'],
  },
  {
    id: 20,
    name: 'Nitisols',
    diagnostic_story: 'Deep, well-drained dusky-red tropical soils with shiny "nutty" polyhedral structure.',
    parent_material: 'Basic volcanic basalt and ultramafic rocks',
    climate_regime: 'Humid-to-subhumid tropical highlands (East Africa, Deccan basalt fringes)',
    india_analogs: ['Red–Black transitional soils on Western Ghats/Deccan margins'],
    suitable_crops: ['Arabica Coffee', 'Tea', 'Banana', 'Spices'],
    crop_rationale: 'Deep stable structure allows deep rooting and drainage for high-value highland plantation crops.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids'],
  },
  {
    id: 21,
    name: 'Phaeozems',
    diagnostic_story: 'Dark, humus-rich prairie soils leached of surface carbonates (wetter cousin of Chernozems).',
    parent_material: 'Loess and glacial sediments under tallgrass prairie or humid woodland',
    climate_regime: 'Sub-humid temperate plains (US Corn Belt, Argentine Pampas, NE China)',
    india_analogs: ['Localized humic Terai/foothill meadows'],
    suitable_crops: ['Maize', 'Soybean', 'Wheat'],
    crop_rationale: 'High humus plus adequate rain sustains global maize and soybean production without heavy irrigation.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids'],
  },
  {
    id: 22,
    name: 'Planosols',
    diagnostic_story: 'Coarse bleached topsoil abruptly overlying a dense, slowly permeable clay pan.',
    parent_material: 'Flat alluvial/lacustrine terraces with alternating wet-dry seasons',
    climate_regime: 'Subhumid monsoon/seasonal plains with flat micro-relief',
    india_analogs: ['Poorly drained older alluvial depression pockets'],
    suitable_crops: ['Bunded Paddy Rice', 'Pasture'],
    crop_rationale: 'Perched water above the clay pan makes paddy cultivation viable while dry-season hardness limits upland roots.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids'],
  },
  {
    id: 23,
    name: 'Plinthosols',
    diagnostic_story: 'Iron-rich clay soils that irreversibly harden into brick-like ironstone (plinthite/laterite) on drying.',
    parent_material: 'Weathered basalt, gneiss, and coastal sediments under alternating wet/dry monsoon',
    climate_regime: 'Humid monsoon tropics with distinct dry season (Konkan, Malabar, NE hills)',
    india_analogs: ['Laterite Soils (Buchanan 1807 Malabar type locality)'],
    suitable_crops: ['Cashew', 'Tapioca (Cassava)', 'Rubber', 'Tea/Coffee (with manuring)'],
    crop_rationale: 'Intense monsoon desilication leaves Fe/Al oxides; hard duricrusts suit hardy tree crops and quarry bricks.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids', 'src_icar_nbsslup_soils'],
  },
  {
    id: 24,
    name: 'Podzols',
    diagnostic_story: 'Ash-grey leached E horizon above a dark humus/iron spodic subsoil formed under acidic needle litter.',
    parent_material: 'Coarse siliceous sands and glacial outwash',
    climate_regime: 'Cold boreal taiga and humid cool mountains',
    india_analogs: ['Sub-alpine conifer forest soils in high Himalaya (~2,500–3,500 m)'],
    suitable_crops: ['Conifer Timber (Taiga)', 'Blueberries', 'Oats/Potatoes (heavily limed)'],
    crop_rationale: 'Severe acidity and nutrient leaching restrict arable farming, preserving boreal softwood forestry.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids'],
  },
  {
    id: 25,
    name: 'Regosols',
    diagnostic_story: 'Weakly developed mineral soils in unconsolidated material (not sandy, alluvial, or shallow).',
    parent_material: 'Eroding slopes, loess mantles, and freshly deposited colluvium',
    climate_regime: 'All climate zones, especially semi-arid uplands and eroding foothill belts',
    india_analogs: ['Arid / Eroded Siwalik & Deccan pediment soils'],
    suitable_crops: ['Millets', 'Pulses', 'Oilseeds', 'Pastoral Grazing'],
    crop_rationale: 'Low organic matter and thin profiles demand contour bunding and drought-hardy dryland crops.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids'],
  },
  {
    id: 26,
    name: 'Solonchaks',
    diagnostic_story: 'High soluble-salt soils (salic horizon) with white salt crusts in dry seasons.',
    parent_material: 'Saline marine/lacustrine sediments or canal-irrigated plains with rising water tables',
    climate_regime: 'Arid coastal marshes (Rann of Kutch) and over-irrigated semi-arid plains (SW Punjab/Haryana)',
    india_analogs: ['Saline Soils (Usara / Reh / Kallar / Rann of Kutch)'],
    suitable_crops: ['Salt-tolerant Rice (CSR varieties)', 'Barley', 'Halophytic fodder'],
    crop_rationale: 'Osmotic stress excludes most crops unless leached with gypsum/subsurface drainage.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids', 'src_icar_nbsslup_soils'],
  },
  {
    id: 27,
    name: 'Solonetz',
    diagnostic_story: 'Sodic/alkaline soils with >15% exchangeable sodium dispersing clay into hard columnar subsoil.',
    parent_material: 'Sodium-rich alluvium and weathered sodic sediments',
    climate_regime: 'Semi-arid plains with poor drainage (parts of Indo-Gangetic Usar lands)',
    india_analogs: ['Saline/Alkaline Soils (Usar / Rakkar sodic pockets in UP & Haryana)'],
    suitable_crops: ['Reclaimed Paddy–Wheat (after gypsum application)', 'Karnal Grass'],
    crop_rationale: 'High pH (>8.5) and dispersed clay block infiltration until Ca from gypsum displaces Na.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids', 'src_icar_nbsslup_soils'],
  },
  {
    id: 28,
    name: 'Stagnosols',
    diagnostic_story: 'Soils with mottled subsurface zones caused by perched rainwater stagnation (surface-water gley).',
    parent_material: 'Silty/clayey plains with slow internal drainage',
    climate_regime: 'Humid temperate and seasonal monsoon plains',
    india_analogs: ['Poorly drained lowland rice tracts in eastern India'],
    suitable_crops: ['Paddy Rice', 'Wetland Pasture'],
    crop_rationale: 'Seasonal surface saturation suits flooded Kharif rice but delays winter Rabi sowing.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids'],
  },
  {
    id: 29,
    name: 'Umbrisols',
    diagnostic_story: 'Dark, humus-rich acid topsoils formed in cool, humid mountain climates.',
    parent_material: 'Siliceous mountain colluvium and weathered metamorphic rock',
    climate_regime: 'Cool humid mid-to-high mountains (Middle Himalaya, Western Ghats high peaks, Andes)',
    india_analogs: ['Forest and Mountain Soils (humid Himalayan temperate oak belt & Nilgiri shola grasslands)'],
    suitable_crops: ['Tea (Darjeeling/Nilgiris)', 'Cardamom', 'Temperate Fruit', 'Potato'],
    crop_rationale: 'Cool temperatures slow decomposition, accumulating rich acid humus ideal for hill tea and spices.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids', 'src_icar_nbsslup_soils'],
  },
  {
    id: 30,
    name: 'Vertisols',
    diagnostic_story: 'Heavy (>30% clay) shrink-swell smectite clays that crack deeply when dry and self-churn when wet.',
    parent_material: 'Basic volcanic rocks (Deccan Trap flood basalt) and calcareous lacustrine clay',
    climate_regime: 'Tropical/subtropical with sharp wet and dry seasons (Deccan Plateau, Sudan Gezira, Texas)',
    india_analogs: ['Black Soils / Regur (Maharashtra, MP, Gujarat, Telangana, N Karnataka)'],
    suitable_crops: ['Cotton', 'Soybean', 'Jowar (Sorghum)', 'Tur/Gram Pulses', 'Sugarcane (irrigated)'],
    crop_rationale: 'High moisture retention sustains cotton and soybean across dry breaks, while summer cracks aerate the subsoil.',
    source_ids: ['src_iuss_wrb_2022', 'src_isric_soilgrids', 'src_icar_nbsslup_soils'],
  },
];

/**
 * All 8 NCERT Indian Soil Orders mapped to WRB Reference Groups, parent rock,
 * 5 NCERT soil-forming factors, and crop-soil rationale.
 */
export const NCERT_SOIL_TAXONOMY: NcertSoilClass[] = [
  {
    id: 'ncert_alluvial',
    name: 'Alluvial Soils',
    local_names: ['Khadar (new flood silt)', 'Bhangar (older upland terraces with kankar)'],
    wrb_groups: ['Fluvisols', 'Cambisols', 'Luvisols', 'Calcisols'],
    parent_rock: 'Himalayan and Peninsular river-borne silt, sand, and clay deposited in the Indo-Gangetic–Brahmaputra foredeep and eastern coastal deltas',
    formation_factors: {
      parent_material: 'Freshly eroded Himalayan micaceous, calcareous, and feldspathic sediments (rich in potash, deficient in nitrogen & phosphorus)',
      topography: 'Nearly flat depositional plains and low-gradient coastal deltas favouring slow sheet flow',
      climate: 'Monsoon summer flood pulses replenish Khadar silt annually while winter dryness concentrates kankar nodules in Bhangar',
      biological_activity: 'Intensive agrarian turnover and marsh reeds in Terai belts; low natural humus due to rapid warm oxidation',
      time: 'Young Holocene soils (Khadar) with weak horizons grading into older Pleistocene Bhangar terraces',
    },
    india_distribution: '~40% of India’s land area: Indus–Ganga–Brahmaputra plains, narrow Gujarat corridor, and Mahanadi–Godavari–Krishna–Kaveri deltas.',
    crops_and_rationale: [
      { crop: 'Rice', rationale: 'Flat silty clay loams hold ponded monsoon/canal water across Eastern UP, Bihar, Bengal, and eastern deltas.' },
      { crop: 'Wheat', rationale: 'Fertile, friable loams with assured winter canal/tubewell moisture drive Punjab–Haryana–UP Rabi harvests.' },
      { crop: 'Sugarcane & Jute', rationale: 'Deep moisture-retentive plains suit year-long cane in UP; fresh delta silt supports jute in Bengal.' },
    ],
    source_ids: ['src_icar_nbsslup_soils', 'src_ncert_india_physical', 'src_isric_soilgrids'],
  },
  {
    id: 'ncert_black_regur',
    name: 'Black Soils (Regur)',
    local_names: ['Regur', 'Black Cotton Soil', 'Tropical Chernozem (informal NCERT usage)'],
    wrb_groups: ['Vertisols'],
    parent_rock: 'Cretaceous Deccan Trap basaltic lava flows (~66 Ma Réunion plume flood basalts)',
    formation_factors: {
      parent_material: 'Iron- and magnesium-rich mafic basalt weathers into 2:1 expanding montmorillonite (smectite) clay minerals',
      topography: 'Plateau lava plains and broad basaltic valleys (deep in river valleys, shallower on upper slopes)',
      climate: 'Alternating wet monsoon and intense dry summer drives shrink-swell slickensides and deep desiccation cracks ("self-ploughing")',
      biological_activity: 'Fine organic-clay complexes and root turnover coat clay peds dark grey-black (titaniferous magnetite + humus)',
      time: 'Mature plateau soils equilibrated over Cenozoic weathering cycles',
    },
    india_distribution: 'Deccan plateau: Maharashtra, Madhya Pradesh, Gujarat, Andhra Pradesh, Telangana, and parts of Tamil Nadu.',
    crops_and_rationale: [
      { crop: 'Cotton', rationale: 'Exceptional moisture retention carries rainfed cotton through dry monsoon breaks without irrigation.' },
      { crop: 'Soybean & Jowar', rationale: 'Clay-rich lime, iron, and magnesia reserves support Madhya Pradesh–Maharashtra soybean and Deccan sorghum.' },
      { crop: 'Gram & Sugarcane', rationale: 'Residual post-monsoon moisture sustains winter chickpea; irrigated tracts support high-tonnage cane.' },
    ],
    source_ids: ['src_icar_nbsslup_soils', 'src_ncert_india_physical', 'src_gsi_mineral_belts'],
  },
  {
    id: 'ncert_red_yellow',
    name: 'Red and Yellow Soils',
    local_names: ['Red Loam', 'Chalaka / Dubba (local Peninsular terms)'],
    wrb_groups: ['Lixisols', 'Acrisols', 'Cambisols'],
    parent_rock: 'Archaean and Proterozoic crystalline granites, gneisses, and Dharwar schists',
    formation_factors: {
      parent_material: 'Iron-bearing crystalline metamorphic rocks release ferric oxides upon weathering (red when anhydrous, yellow when hydrated)',
      topography: 'Undulating Peninsular uplands, piedmont zones, and Eastern/Western Ghats rain-shadow flanks',
      climate: 'Low-to-moderate seasonal rainfall (600–1,200 mm) prevents extreme lateritic silica stripping',
      biological_activity: 'Scrub and dry deciduous litter yields low nitrogen, phosphorus, and humus',
      time: 'Very old weathered cratonic surfaces with variable erosion rejuvenation',
    },
    india_distribution: 'Eastern and southern Deccan Plateau: Tamil Nadu, Karnataka, southern Maharashtra, Telangana, Andhra Pradesh, Odisha, Chhattisgarh, and NE hill piedmonts.',
    crops_and_rationale: [
      { crop: 'Ragi & Millets', rationale: 'Well-drained sandy-clay-loam red soils prevent root rot and fit rainfed Karnataka–Tamil Nadu ragi.' },
      { crop: 'Groundnut & Pulses', rationale: 'Friable surface layers let groundnut pegs penetrate cleanly while symbiotic nodules fix missing nitrogen.' },
      { crop: 'Tobacco & Oilseeds', rationale: 'Moderate moisture and rapid drainage favour flue-cured Virginia tobacco in coastal Andhra.' },
    ],
    source_ids: ['src_icar_nbsslup_soils', 'src_ncert_india_physical', 'src_isric_soilgrids'],
  },
  {
    id: 'ncert_laterite',
    name: 'Laterite Soils',
    local_names: ['Laterite (from Latin "later" = brick)', 'Murram'],
    wrb_groups: ['Plinthosols', 'Ferralsols', 'Acrisols'],
    parent_rock: 'Basalt, charnockite, and gneissic uplands under intense tropical leaching',
    formation_factors: {
      parent_material: 'Desilicated residual iron and aluminium sesquioxides left behind after base cations and silica wash away',
      topography: 'Elevated plateau caps and humid Western/Eastern Ghats foothills',
      climate: 'High temperature combined with heavy seasonal monsoon rain (>200 cm) alternating with a sharp dry season',
      biological_activity: 'Warm tropical bacteria rapidly mineralize leaf litter, leaving low natural humus outside shaded forests',
      time: 'Long-term Cenozoic tropical weathering creating hardened duricrust caps',
    },
    india_distribution: 'Karnataka, Kerala, Tamil Nadu, Madhya Pradesh, Odisha, Maharashtra (Ratnagiri/Konkan), and Assam hills.',
    crops_and_rationale: [
      { crop: 'Cashew & Tapioca', rationale: 'Hardy tree/root crops tolerate acidic, nutrient-poor gravelly laterite slopes across Konkan, Goa, and Kerala.' },
      { crop: 'Tea, Coffee & Rubber', rationale: 'Deep well-drained acidic slopes prevent waterlogging when enriched with organic mulch and manure.' },
    ],
    source_ids: ['src_icar_nbsslup_soils', 'src_ncert_india_physical', 'src_isric_soilgrids'],
  },
  {
    id: 'ncert_arid',
    name: 'Arid Soils',
    local_names: ['Desert Soil', 'Marusthali Sandy Soil'],
    wrb_groups: ['Arenosols', 'Calcisols', 'Gypsisols', 'Regosols'],
    parent_rock: 'Aeolian quartzose sand sheets, ancient alluvium, and Aravalli wash',
    formation_factors: {
      parent_material: 'Coarse quartz-dominated windblown sands high in phosphate and soluble salts, low in nitrogen and humus',
      topography: 'Dunes, interdunal flats, and pediment plains west of the Aravallis',
      climate: 'High insolation and <250–400 mm annual rain prevent leaching, forming subsurface calcium-carbonate (kankar) pans',
      biological_activity: 'Sparse xerophytic scrub limits organic matter buildup',
      time: 'Quaternary dune reworking paired with older Pleistocene calcic/gypsic pans',
    },
    india_distribution: 'Western Rajasthan (Thar), southern Haryana, southwestern Punjab, and northern Gujarat.',
    crops_and_rationale: [
      { crop: 'Bajra, Guar & Moth Bean', rationale: 'Fast-maturing Kharif crops complete growth on brief monsoon pulses in loose sandy soil.' },
      { crop: 'Wheat, Cotton & Mustard (irrigated)', rationale: 'Indira Gandhi Canal water unlocks inherent phosphate fertility once kankar-impeded drainage is managed.' },
    ],
    source_ids: ['src_icar_nbsslup_soils', 'src_ncert_india_physical', 'src_isric_soilgrids'],
  },
  {
    id: 'ncert_saline',
    name: 'Saline Soils (Usara)',
    local_names: ['Usara', 'Reh', 'Kallar', 'Khar / Kari (coastal)'],
    wrb_groups: ['Solonchaks', 'Solonetz'],
    parent_rock: 'Alluvial or deltaic sediments enriched in sodium, potassium, and magnesium salts',
    formation_factors: {
      parent_material: 'Marine salt-spray deposits or capillary salt rise from brackish groundwater',
      topography: 'Flat poorly drained depressions, tidal flats (Rann of Kutch), and canal-command troughs',
      climate: 'Dry-season evaporation pulls dissolved salts upward to form white surface efflorescence',
      biological_activity: 'High osmotic stress and pH limit microbial decomposition and natural vegetation to halophytes',
      time: 'Rapid anthropogenic salinisation within decades under over-irrigation without drainage (SW Punjab/Haryana, Western UP)',
    },
    india_distribution: 'Western Gujarat (Rann of Kutch), Sundarbans and eastern coastal deltas, plus canal-irrigated belts of Punjab, Haryana, and UP.',
    crops_and_rationale: [
      { crop: 'Salt-Tolerant Rice & Barley', rationale: 'After gypsum amendment (for sodic Solonetz) and flushing, hardy cultivars reclaim productive output.' },
    ],
    source_ids: ['src_icar_nbsslup_soils', 'src_ncert_india_physical', 'src_isric_soilgrids'],
  },
  {
    id: 'ncert_peaty_marshy',
    name: 'Peaty and Marshy Soils',
    local_names: ['Kari (Kerala)', 'Dal-dal / Peat'],
    wrb_groups: ['Histosols', 'Gleysols'],
    parent_rock: 'Waterlogged estuarine, lagoonal, and backwater organic-rich sediments',
    formation_factors: {
      parent_material: 'Dense submerged vegetative biomass mixed with fine anaerobic deltaic clay',
      topography: 'Below-sea-level or tidal coastal depressions (Kuttanad) and marshy flood basins',
      climate: 'Heavy monsoon rainfall and high humidity keep soils waterlogged and anaerobic year-round',
      biological_activity: 'Slow anaerobic decomposition accumulates up to 40–50% organic matter alongside iron-sulfide acidity',
      time: 'Holocene lagoonal infilling and mangrove peat accretion',
    },
    india_distribution: 'Kottayam & Alappuzha districts (Kerala), coastal Odisha, Sundarbans (West Bengal), and northern Bihar marshes.',
    crops_and_rationale: [
      { crop: 'Pokkali / Kuttanad Paddy', rationale: 'Below-sea-level bunded polders cycle monsoon freshwater paddy with brackish shrimp culture to buffer acidity.' },
    ],
    source_ids: ['src_icar_nbsslup_soils', 'src_ncert_india_physical', 'src_isric_soilgrids'],
  },
  {
    id: 'ncert_forest_mountain',
    name: 'Forest and Mountain Soils',
    local_names: ['Brown Hill Soil', 'Sub-alpine Podzol', 'Karewa Lacustrine Silt (Kashmir valley)'],
    wrb_groups: ['Umbrisols', 'Leptosols', 'Cambisols', 'Podzols'],
    parent_rock: 'Himalayan sedimentary/metamorphic colluvium, Pleistocene Karewa lake clays, and Western Ghats charnockites',
    formation_factors: {
      parent_material: 'Frost-shattered bedrock colluvium on steep slopes; glacial-lacustrine silt in intermontane basins',
      topography: 'Steep gradients control soil depth (thin immature Leptosols on ridges, deep loams in valleys)',
      climate: 'Altitudinal lapse-rate zones shift soils from humid broadleaf loams to acidic conifer Podzols and alpine meadows',
      biological_activity: 'Cool temperatures preserve acidic raw humus (low bases) under oak, pine, and deodar forests',
      time: 'Continuously rejuvenated by slope creep, landslides, and Quaternary glacial retreat',
    },
    india_distribution: 'Himalayan belt (J&K, Ladakh, Himachal, Uttarakhand, Sikkim, Arunachal) and high Western/Eastern Ghats ridges.',
    crops_and_rationale: [
      { crop: 'Apples & Temperate Fruit', rationale: 'Deep, well-drained valley loams with winter chilling hours sustain Himachal and Kashmir orchards.' },
      { crop: 'Saffron (Karewas)', rationale: 'Well-drained Pleistocene Karewa silt-clay terraces in Pampore provide ideal aeration for autumn corms.' },
      { crop: 'Tea & Cardamom', rationale: 'Acidic humic mountain slopes in Darjeeling, Sikkim, and Nilgiris match camellia and cardamom root needs.' },
    ],
    source_ids: ['src_icar_nbsslup_soils', 'src_ncert_india_physical', 'src_isric_soilgrids'],
  },
];

export const USDA_BY_ID: Readonly<Record<number, UsdaSoilEnrichment>> = Object.fromEntries(
  USDA_SOIL_ENRICHMENT.map((u) => [u.id, u])
);

export const WRB_BY_NAME: Readonly<Record<string, WrbSoilEnrichment>> = Object.fromEntries(
  WRB_SOIL_ENRICHMENT.map((w) => [w.name.toLowerCase(), w])
);

export function getUsdaSoilEnrichment(idOrName: number | string): UsdaSoilEnrichment | undefined {
  if (typeof idOrName === 'number') return USDA_BY_ID[idOrName];
  const key = idOrName.trim().toLowerCase();
  return USDA_SOIL_ENRICHMENT.find((u) => u.name.toLowerCase() === key);
}

export function getWrbSoilEnrichment(idOrName: number | string): WrbSoilEnrichment | undefined {
  if (typeof idOrName === 'number') return WRB_SOIL_ENRICHMENT.find((w) => w.id === idOrName);
  return WRB_BY_NAME[idOrName.trim().toLowerCase()];
}

export function getNcertSoilsForWrb(wrbName: string): NcertSoilClass[] {
  const key = wrbName.trim().toLowerCase();
  return NCERT_SOIL_TAXONOMY.filter((n) => n.wrb_groups.some((w) => w.toLowerCase() === key));
}
