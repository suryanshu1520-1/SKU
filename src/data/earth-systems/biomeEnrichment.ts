export interface BiomeProtectedArea {
  name: string;
  country_iso3: string;
  lat: number;
  lon: number;
  type: 'tiger_reserve' | 'national_park' | 'biosphere' | 'ramsar';
}

export interface BiomeEnrichment {
  num: number;
  name: string;
  signature_flora: string[];
  signature_fauna: string[];
  protected_areas: BiomeProtectedArea[];
  primary_threats: string[];
  source_ids: string[];
}

/**
 * Depth enrichment for all 16 terrestrial biome classes in globeBiomes.ts (1..14 RESOLVE biomes
 * plus 15 Dry Scrub/Thorn Forest and 16 Moist Deciduous / Monsoon Forest).
 */
export const BIOME_ENRICHMENT: Record<number, BiomeEnrichment> = {
  1: {
    num: 1,
    name: 'Tropical and subtropical moist broadleaf forests',
    signature_flora: ['Dipterocarps', 'Mahogany & Rosewood', 'Ebony', 'Strangler Figs & Lianas', 'Orchids & Myristica Swamp Trees'],
    signature_fauna: ['Lion-tailed Macaque', 'Great Indian Hornbill', 'Bengal Tiger (NE India)', 'Asian Elephant', 'Orangutan & Jaguar'],
    protected_areas: [
      { name: 'Silent Valley National Park (Nilgiri Biosphere)', country_iso3: 'IND', lat: 11.13, lon: 76.43, type: 'national_park' },
      { name: 'Periyar Tiger Reserve', country_iso3: 'IND', lat: 9.46, lon: 77.24, type: 'tiger_reserve' },
      { name: 'Namdapha Tiger Reserve', country_iso3: 'IND', lat: 27.49, lon: 96.39, type: 'tiger_reserve' },
      { name: 'Jaú National Park (Amazon)', country_iso3: 'BRA', lat: -1.9, lon: -61.6, type: 'national_park' },
    ],
    primary_threats: ['Plantation conversion (oil palm, rubber, monoculture timber)', 'Linear highway/hydropower fragmentation', 'Slope landslides under extreme monsoon cloudbursts'],
    source_ids: ['src_resolve_ecoregions_2017', 'src_ntca_tiger_reserves', 'src_fsi_isfr_biomes'],
  },
  2: {
    num: 2,
    name: 'Tropical and subtropical dry broadleaf forests',
    signature_flora: ['Teak (Tectona grandis)', 'Sal (Shorea robusta)', 'Tendu (Diospyros melanoxylon)', 'Palash (Butea monosperma)', 'Bamboo'],
    signature_fauna: ['Bengal Tiger', 'Barasingha (Hard-ground Swamp Deer)', 'Sloth Bear', 'Indian Gaur', 'Chital & Sambar'],
    protected_areas: [
      { name: 'Kanha Tiger Reserve', country_iso3: 'IND', lat: 22.33, lon: 80.61, type: 'tiger_reserve' },
      { name: 'Bandipur Tiger Reserve', country_iso3: 'IND', lat: 11.67, lon: 76.63, type: 'tiger_reserve' },
      { name: 'Panna Tiger Reserve', country_iso3: 'IND', lat: 24.72, lon: 80.02, type: 'tiger_reserve' },
      { name: 'Satpura Tiger Reserve', country_iso3: 'IND', lat: 22.5, lon: 78.25, type: 'tiger_reserve' },
    ],
    primary_threats: ['Summer anthropogenic crown fires and invasive Lantana camara', 'Mining and linear rail/highway corridors in central India', 'Overgrazing and fuelwood extraction'],
    source_ids: ['src_resolve_ecoregions_2017', 'src_ntca_tiger_reserves', 'src_fsi_isfr_biomes'],
  },
  3: {
    num: 3,
    name: 'Tropical and subtropical coniferous forests',
    signature_flora: ['Chir Pine (Pinus roxburghii)', 'Khasi Pine (Pinus kesiya)', 'Blue Pine (Pinus wallichiana)', 'Oak understorey'],
    signature_fauna: ['Himalayan Goral', 'Barking Deer (Muntjac)', 'Kalij Pheasant', 'Resplendent Quetzal (Mesoamerica)'],
    protected_areas: [
      { name: 'Corbett Tiger Reserve (Siwalik–Bhabar pine transition)', country_iso3: 'IND', lat: 29.53, lon: 78.77, type: 'tiger_reserve' },
      { name: 'Rajaji Tiger Reserve', country_iso3: 'IND', lat: 30.05, lon: 78.18, type: 'tiger_reserve' },
      { name: 'Monarch Butterfly Biosphere Reserve', country_iso3: 'MEX', lat: 19.61, lon: -100.28, type: 'biosphere' },
    ],
    primary_threats: ['Resin-rich chir pine needle litter fuelling severe spring forest fires', 'Chir pine replacing native broadleaved banj-oak moisture belts', 'Road widening and hillside slope instability'],
    source_ids: ['src_resolve_ecoregions_2017', 'src_fsi_isfr_biomes', 'src_ntca_tiger_reserves'],
  },
  4: {
    num: 4,
    name: 'Temperate broadleaf and mixed forests',
    signature_flora: ['Banj & Kharsu Oak (Quercus)', 'Rhododendron arboreum', 'Walnut & Chestnut', 'European Beech & Sugar Maple'],
    signature_fauna: ['Himalayan Black Bear', 'Red Panda (Eastern Himalaya)', 'Monal Pheasant', 'Eurasian Lynx'],
    protected_areas: [
      { name: 'Great Himalayan National Park', country_iso3: 'IND', lat: 31.73, lon: 77.58, type: 'national_park' },
      { name: 'Khangchendzonga Biosphere Reserve', country_iso3: 'IND', lat: 27.67, lon: 88.33, type: 'biosphere' },
      { name: 'Białowieża Forest National Park', country_iso3: 'POL', lat: 52.72, lon: 23.85, type: 'national_park' },
    ],
    primary_threats: ['Orchard and hill-town expansion', 'Warming isotherms pushing oak–rhododendron belts upslope', 'Historical clearance for temperate agriculture'],
    source_ids: ['src_resolve_ecoregions_2017', 'src_fsi_isfr_biomes'],
  },
  5: {
    num: 5,
    name: 'Temperate conifer forests',
    signature_flora: ['Himalayan Deodar (Cedrus deodara)', 'Silver Fir & Spruce', 'Chilgoza Pine', 'Douglas Fir & Coast Redwood'],
    signature_fauna: ['Hangul (Kashmir Stag)', 'Himalayan Musk Deer', 'Western Tragopan', 'Spotted Owl'],
    protected_areas: [
      { name: 'Dachigam National Park (Hangul habitat)', country_iso3: 'IND', lat: 34.14, lon: 75.04, type: 'national_park' },
      { name: 'Valley of Flowers / Nanda Devi Biosphere', country_iso3: 'IND', lat: 30.73, lon: 79.63, type: 'biosphere' },
      { name: 'Olympic National Park', country_iso3: 'USA', lat: 47.8, lon: -123.6, type: 'national_park' },
    ],
    primary_threats: ['Commercial softwood logging and road corridors', 'Bark beetle outbreaks and warming-linked wildfire intensity', 'Hydropower reservoir submergence in narrow Himalayan valleys'],
    source_ids: ['src_resolve_ecoregions_2017', 'src_fsi_isfr_biomes'],
  },
  6: {
    num: 6,
    name: 'Boreal forests and taiga',
    signature_flora: ['Siberian Larch (Larix)', 'Black & White Spruce', 'Scots Pine', 'Birch & Bog Mosses'],
    signature_fauna: ['Siberian (Amur) Tiger', 'Woodland Caribou / Reindeer', 'Wolverine', 'Great Grey Owl'],
    protected_areas: [
      { name: 'Sikhote-Alin Nature Reserve', country_iso3: 'RUS', lat: 45.35, lon: 136.15, type: 'biosphere' },
      { name: 'Wood Buffalo National Park', country_iso3: 'CAN', lat: 59.4, lon: -112.9, type: 'national_park' },
    ],
    primary_threats: ['Permafrost thaw releasing CO2/methane and slumping forests', 'Megafires amplified by Arctic heatwaves', 'Industrial pulp logging and tar-sands/pipeline corridors'],
    source_ids: ['src_resolve_ecoregions_2017', 'src_ipcc_ar6_slr_srocc'],
  },
  7: {
    num: 7,
    name: 'Tropical and subtropical grasslands, savannas and shrublands',
    signature_flora: ['Acacia & Baobab', 'Themeda & Elephant Grass', 'Cerrado Sclerophyll Shrubs', 'Terai Tall Saccharum Grasses'],
    signature_fauna: ['African Lion, Cheetah & Wildebeest', 'Greater One-Horned Rhinoceros (Terai-Dooars)', 'Bengal Florican', 'Maned Wolf'],
    protected_areas: [
      { name: 'Kaziranga National Park & Tiger Reserve', country_iso3: 'IND', lat: 26.66, lon: 93.36, type: 'tiger_reserve' },
      { name: 'Manas Tiger Reserve', country_iso3: 'IND', lat: 26.72, lon: 90.95, type: 'tiger_reserve' },
      { name: 'Serengeti National Park', country_iso3: 'TZA', lat: -2.33, lon: 34.83, type: 'national_park' },
      { name: 'Emas National Park (Cerrado)', country_iso3: 'BRA', lat: -18.1, lon: -52.9, type: 'national_park' },
    ],
    primary_threats: ['Soybean and pasture expansion (Cerrado)', 'Woody shrub encroachment from fire suppression', 'Flood-regime alteration & poaching along riverine Terai grasslands'],
    source_ids: ['src_resolve_ecoregions_2017', 'src_ntca_tiger_reserves'],
  },
  8: {
    num: 8,
    name: 'Temperate grasslands, savannas and shrublands',
    signature_flora: ['Feather Grass (Stipa)', 'Big Bluestem & Buffalo Grass', 'Tussock Grasses'],
    signature_fauna: ['Saiga Antelope', 'Przewalski’s Horse', 'Black-footed Ferret & Bison', 'Great Bustard'],
    protected_areas: [
      { name: 'Saryarka Steppe and Lakes', country_iso3: 'KAZ', lat: 50.43, lon: 69.19, type: 'national_park' },
      { name: 'Grasslands National Park', country_iso3: 'CAN', lat: 49.1, lon: -107.4, type: 'national_park' },
    ],
    primary_threats: ['Near-complete conversion to mechanized wheat, maize, and soybean croplands', 'Overgrazing and steppe desertification', 'Fence barriers blocking migratory ungulates'],
    source_ids: ['src_resolve_ecoregions_2017'],
  },
  9: {
    num: 9,
    name: 'Flooded grasslands and savannas',
    signature_flora: ['Phumdi Floating Biomass (Loktak)', 'Salt-tolerant Suaeda & Sporobolus (Rann)', 'Papyrus & Victoria Water Lily'],
    signature_fauna: ['Sangai (Brow-antlered Deer, Manipur)', 'Indian Wild Ass (Khur)', 'Greater & Lesser Flamingos', 'Jaguar & Giant Otter (Pantanal)'],
    protected_areas: [
      { name: 'Keibul Lamjao National Park (Loktak Ramsar)', country_iso3: 'IND', lat: 24.49, lon: 93.81, type: 'ramsar' },
      { name: 'Indian Wild Ass Sanctuary (Little Rann of Kutch)', country_iso3: 'IND', lat: 23.4, lon: 71.2, type: 'biosphere' },
      { name: 'Keoladeo National Park (Bharatpur Ramsar)', country_iso3: 'IND', lat: 27.16, lon: 77.52, type: 'ramsar' },
      { name: 'Pantanal Matogrossense', country_iso3: 'BRA', lat: -17.65, lon: -57.4, type: 'ramsar' },
    ],
    primary_threats: ['Barrage alteration of seasonal flood pulses (Ithai Barrage on Loktak)', 'Salt-pan & aquaculture encroachment', 'Drought intensification and invasive water hyacinth'],
    source_ids: ['src_resolve_ecoregions_2017', 'src_ramsar_wetlands'],
  },
  10: {
    num: 10,
    name: 'Montane grasslands and shrublands',
    signature_flora: ['Alpine Sedges & Cushions (Bugyals/Margs)', 'Brahma Kamal (Saussurea)', 'Caragana Cold-Desert Shrub', 'Nilgiri Shola–Strobilanthes'],
    signature_fauna: ['Snow Leopard', 'Kiang (Tibetan Wild Ass)', 'Nilgiri Tahr (W Ghats)', 'Black-necked Crane & Himalayan Ibex'],
    protected_areas: [
      { name: 'Hemis National Park (Ladakh)', country_iso3: 'IND', lat: 33.98, lon: 77.45, type: 'national_park' },
      { name: 'Eravikulam National Park (Shola–Grassland)', country_iso3: 'IND', lat: 10.2, lon: 77.05, type: 'national_park' },
      { name: 'Nanda Devi National Park', country_iso3: 'IND', lat: 30.42, lon: 79.82, type: 'biosphere' },
    ],
    primary_threats: ['Rapid alpine warming shrinking permafrost and snowfields', 'Invasive exotic wattle/pine plantations in Nilgiri shola grasslands', 'Free-ranging dog predation and unregulated high-altitude tourism'],
    source_ids: ['src_resolve_ecoregions_2017', 'src_icimod_hkh_glaciers_2023', 'src_fsi_isfr_biomes'],
  },
  11: {
    num: 11,
    name: 'Tundra',
    signature_flora: ['Reindeer Lichens (Cladonia)', 'Sphagnum Moss', 'Dwarf Arctic Willow & Birch', 'Cottongrass'],
    signature_fauna: ['Polar Bear', 'Arctic Fox', 'Muskox & Migratory Barren-ground Caribou', 'Snowy Owl'],
    protected_areas: [
      { name: 'Wrangel Island Reserve', country_iso3: 'RUS', lat: 71.23, lon: -179.4, type: 'national_park' },
      { name: 'Arctic National Wildlife Refuge', country_iso3: 'USA', lat: 69.5, lon: -143.5, type: 'national_park' },
    ],
    primary_threats: ['Arctic amplification warming 3–4× global average', 'Thawing thermokarst slumps and shrubification', 'Hydrocarbon drilling and trans-Arctic shipping disruption'],
    source_ids: ['src_resolve_ecoregions_2017', 'src_ipcc_ar6_slr_srocc'],
  },
  12: {
    num: 12,
    name: 'Mediterranean forests, woodlands and scrub',
    signature_flora: ['Cork & Holm Oak', 'Olive & Wild Grape', 'Maquis/Chaparral/Fynbos Sclerophylls', 'Proteas & Eucalyptus'],
    signature_fauna: ['Iberian Lynx', 'California Condor', 'Barbary Macaque', 'Cape Mountain Zebra'],
    protected_areas: [
      { name: 'Doñana National Park', country_iso3: 'ESP', lat: 37.0, lon: -6.45, type: 'ramsar' },
      { name: 'Cape Floral Region Protected Areas', country_iso3: 'ZAF', lat: -33.97, lon: 18.41, type: 'biosphere' },
    ],
    primary_threats: ['Extreme summer megafires amplified by prolonged drought', 'Coastal urbanisation and vineyard/almond groundwater overdraft', 'Invasive fire-prone grasses'],
    source_ids: ['src_resolve_ecoregions_2017', 'src_ipcc_ar6_slr_srocc'],
  },
  13: {
    num: 13,
    name: 'Deserts and xeric shrublands: true deserts',
    signature_flora: ['Khejri (Prosopis cineraria)', 'Rohida (Tecomella)', 'Cacti & Euphorbias', 'Welwitschia (Namib fog)'],
    signature_fauna: ['Great Indian Bustard (critically endangered)', 'Chinkara & Desert Fox', 'Bactrian Camel (Gobi/Nubra)', 'Oryx'],
    protected_areas: [
      { name: 'Desert National Park (Jaisalmer)', country_iso3: 'IND', lat: 26.82, lon: 70.61, type: 'national_park' },
      { name: 'Karakoram Wildlife Sanctuary (Ladakh Cold Desert)', country_iso3: 'IND', lat: 34.85, lon: 77.75, type: 'biosphere' },
      { name: 'Namib-Naukluft Park', country_iso3: 'NAM', lat: -24.5, lon: 15.3, type: 'national_park' },
    ],
    primary_threats: ['Overhead powerlines and fencing threatening Great Indian Bustard flight paths', 'Canal irrigation salinisation (Indira Gandhi Canal)', 'Unplanned mega-solar siting over natural grasslands'],
    source_ids: ['src_resolve_ecoregions_2017', 'src_fsi_isfr_biomes'],
  },
  14: {
    num: 14,
    name: 'Mangroves',
    signature_flora: ['Sundari (Heritiera fomes)', 'Rhizophora (prop roots)', 'Avicennia (pneumatophores)', 'Nipa Palm'],
    signature_fauna: ['Royal Bengal Tiger (Sundarbans swimming ecotype)', 'Estuarine / Saltwater Crocodile (Bhitarkanika)', 'Olive Ridley Sea Turtle (Gahirmatha)', 'Fishing Cat & Gangetic/Irrawaddy Dolphin'],
    protected_areas: [
      { name: 'Sundarbans Tiger Reserve & Biosphere', country_iso3: 'IND', lat: 21.95, lon: 88.88, type: 'tiger_reserve' },
      { name: 'Bhitarkanika Mangroves (Ramsar)', country_iso3: 'IND', lat: 20.72, lon: 86.87, type: 'ramsar' },
      { name: 'Pichavaram Mangrove Forest', country_iso3: 'IND', lat: 11.43, lon: 79.77, type: 'ramsar' },
      { name: 'Coringa Wildlife Sanctuary (Godavari Delta)', country_iso3: 'IND', lat: 16.82, lon: 82.34, type: 'ramsar' },
    ],
    primary_threats: ['Relative sea-level rise + upstream freshwater diversion increasing salinity', 'Aquaculture shrimp-pond clearing and embankment poldering', 'Severe Bay of Bengal cyclone wave erosion'],
    source_ids: ['src_resolve_ecoregions_2017', 'src_unesco_sundarbans_bengal', 'src_ramsar_wetlands', 'src_ntca_tiger_reserves'],
  },
  15: {
    num: 15,
    name: 'Deserts and xeric shrublands: dry scrub and thorn forest',
    signature_flora: ['Babul (Vachellia nilotica)', 'Khair (Senegalia catechu)', 'Ber (Ziziphus)', 'Khejri & Capparis decidua'],
    signature_fauna: ['Asiatic Lion (Gir)', 'Indian Grey Wolf', 'Blackbuck & Chinkara', 'Caracal & Lesser Florican'],
    protected_areas: [
      { name: 'Gir National Park & Wildlife Sanctuary', country_iso3: 'IND', lat: 21.13, lon: 70.79, type: 'national_park' },
      { name: 'Ranthambore Tiger Reserve (Aravalli–Vindhya scrub)', country_iso3: 'IND', lat: 26.02, lon: 76.5, type: 'tiger_reserve' },
      { name: 'Blackbuck National Park, Velavadar (Bhal grasslands)', country_iso3: 'IND', lat: 22.04, lon: 72.02, type: 'national_park' },
      { name: 'Tal Chhapar Sanctuary', country_iso3: 'IND', lat: 27.8, lon: 74.43, type: 'national_park' },
    ],
    primary_threats: ['Misclassification as "wastelands" leading to diversion for industry and Prosopis juliflora invasion', 'Overgrazing and fragmentation of wolf–bustard–blackbuck open-savanna corridors', 'Groundwater depletion under Deccan rain-shadow cash crops'],
    source_ids: ['src_resolve_ecoregions_2017', 'src_ntca_tiger_reserves', 'src_fsi_isfr_biomes'],
  },
  16: {
    num: 16,
    name: 'Tropical and subtropical moist broadleaf forests: moist deciduous (monsoon) forest',
    signature_flora: ['Sal (Shorea robusta)', 'Moist Teak', 'Mahua & Kusum', 'Arjun & Semal (Bombax ceiba)'],
    signature_fauna: ['Bengal Tiger', 'Asian Elephant', 'Barasingha', 'Indian Pangolin & Gharial (in Terai rivers)'],
    protected_areas: [
      { name: 'Simlipal Tiger Reserve & Biosphere', country_iso3: 'IND', lat: 21.85, lon: 86.35, type: 'tiger_reserve' },
      { name: 'Dudhwa Tiger Reserve (Terai moist sal)', country_iso3: 'IND', lat: 28.49, lon: 80.68, type: 'tiger_reserve' },
      { name: 'Nagarahole Tiger Reserve', country_iso3: 'IND', lat: 12.03, lon: 76.12, type: 'tiger_reserve' },
      { name: 'Valmiki Tiger Reserve', country_iso3: 'IND', lat: 27.32, lon: 84.15, type: 'tiger_reserve' },
    ],
    primary_threats: ['Historical conversion of Gangetic moist deciduous plains to rice–wheat farmland', 'Human–elephant conflict along fragmented Terai and Odisha–Jharkhand corridors', 'Invasive weed proliferation and seasonal surface fires'],
    source_ids: ['src_resolve_ecoregions_2017', 'src_ntca_tiger_reserves', 'src_fsi_isfr_biomes'],
  },
};

export function getBiomeEnrichment(num: number): BiomeEnrichment | undefined {
  return BIOME_ENRICHMENT[num];
}
