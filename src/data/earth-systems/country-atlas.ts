/**
 * Country atlas dossiers: India and the 11 ASEAN members.
 *
 * Content status: DRAFT. Written from general reference knowledge and kept qualitative
 * (rankings, named regions, partner countries); no dollar values or percentages.
 * Verify before treating as authoritative: trade partners against DGCI&S / WITS / UN Comtrade,
 * crop rankings against FAOSTAT, Indian minerals against IBM / GSI yearbooks.
 * See docs/globe/GLOBE_ACTION_ITEMS.md §4.
 */

export interface AtlasPlace {
  name: string;
  lat: number;
  lon: number;
}

export interface GrowItem {
  item: string;
  where: AtlasPlace[];
  /** Why it grows there, in the exam's own vocabulary. */
  why: string;
  standing?: string;
}

export interface ResourceItem {
  item: string;
  where: AtlasPlace[];
  note: string;
}

export interface TradeLine {
  item: string;
  note?: string;
}

export interface CountryAtlas {
  iso3: string;
  name: string;
  group: 'India' | 'ASEAN';
  capital: AtlasPlace;
  glance: { oneLine: string; government: string; currency: string; languages: string; joined?: string };
  land: { relief: string[]; rivers: string[]; climate: string[]; hazards: string[] };
  grows: GrowItem[];
  resources: ResourceItem[];
  exports: TradeLine[];
  imports: TradeLine[];
  /** Biggest buyers of its goods, biggest first (ISO3). */
  sellsTo: string[];
  /** Biggest suppliers, biggest first (ISO3). */
  buysFrom: string[];
  indiaLink: string[];
  examHooks: string[];
}

const P = (name: string, lat: number, lon: number): AtlasPlace => ({ name, lat, lon });

export const COUNTRY_ATLAS: CountryAtlas[] = [
  /* ------------------------------------------------------------------ */
  {
    iso3: 'IND',
    name: 'India',
    group: 'India',
    capital: P('New Delhi', 28.61, 77.21),
    glance: {
      oneLine:
        'A peninsula pushed into Asia by a moving plate: the Himalaya wall in the north, the monsoon in between, and three seas around a plateau older than the mountains.',
      government: 'Federal parliamentary republic: 28 states and 8 union territories',
      currency: 'Indian rupee (INR)',
      languages: '22 scheduled languages; Hindi and English for the Union',
    },
    land: {
      relief: [
        'Himalaya in parallel ranges: Trans-Himalaya, Greater (Himadri), Lesser (Himachal) and Shiwalik',
        'Northern Plains, from Bhabar and Terai at the foothills to older Bhangar and newer Khadar alluvium',
        'Peninsular Plateau: Deccan lava (basalt), Malwa and Chotanagpur, with the Western and Eastern Ghats as its rims',
        'Thar Desert in the west; coastal plains of Konkan, Malabar, Coromandel and the Northern Circars',
        'Islands: Andaman & Nicobar (a drowned mountain arc) and Lakshadweep (coral atolls)',
      ],
      rivers: [
        'Himalayan rivers are perennial, fed by snow and glaciers: Indus, Ganga, Brahmaputra',
        'Peninsular rivers are rain-fed and seasonal. Most flow east into deltas (Mahanadi, Godavari, Krishna, Kaveri)',
        'Narmada and Tapi flow west through rift valleys and form estuaries, not deltas',
      ],
      climate: [
        'Tropical monsoon: the south-west monsoon (June–Sept) brings most of the rain; the north-east monsoon (Oct–Dec) wets Tamil Nadu',
        'Western Disturbances bring winter rain to the north-west, which the rabi wheat depends on',
        'Rain shadow east of the Western Ghats, and the extreme orographic rain of Mawsynram–Cherrapunji',
        'Continentality: Delhi’s summers and winters are far more extreme than Mumbai’s on the coast',
      ],
      hazards: [
        'Earthquakes: Seismic Zone V covers the North-East, J&K, Himachal, Uttarakhand, the Rann of Kutch and the Andamans',
        'Cyclones: mostly from the Bay of Bengal in Oct–Nov and May, striking Odisha, Andhra Pradesh and West Bengal',
        'Floods on the Brahmaputra and the Kosi ("Sorrow of Bihar"); droughts in the rain-shadow Deccan and Rajasthan',
        'Himalayan landslides, cloudbursts and glacial-lake outburst floods (GLOFs)',
      ],
    },
    grows: [
      {
        item: 'Rice',
        where: [P('West Bengal', 23.0, 87.9), P('Uttar Pradesh', 26.8, 81.0), P('Punjab', 30.9, 75.8), P('Andhra Pradesh–Telangana', 16.5, 80.6)],
        why: 'A kharif crop that needs standing water: heavy monsoon rain in the east, canal irrigation in Punjab.',
        standing: 'Second-largest producer; the world’s largest rice exporter',
      },
      {
        item: 'Wheat',
        where: [P('Uttar Pradesh', 27.5, 80.5), P('Punjab', 30.7, 75.5), P('Madhya Pradesh', 23.5, 77.5), P('Haryana', 29.2, 76.3)],
        why: 'A rabi crop: cool winters, Western Disturbance showers and canal/tube-well irrigation in the north-west.',
        standing: 'Second-largest producer',
      },
      {
        item: 'Cotton',
        where: [P('Gujarat (Saurashtra)', 22.3, 71.2), P('Maharashtra (Vidarbha)', 20.7, 78.0), P('Telangana', 17.9, 79.1)],
        why: 'Black (regur) soil of the Deccan lava holds moisture; needs about 210 frost-free days and bright sunshine at picking.',
        standing: 'Among the two largest producers',
      },
      {
        item: 'Sugarcane',
        where: [P('Western Uttar Pradesh', 29.5, 77.7), P('Maharashtra (Kolhapur–Pune)', 17.5, 74.5), P('Karnataka', 16.2, 75.3)],
        why: 'A thirsty, long-duration tropical crop: hot, humid and irrigated. The peninsula gets better sugar recovery than the north.',
        standing: 'Among the two largest producers (with Brazil)',
      },
      {
        item: 'Tea',
        where: [P('Assam (Brahmaputra valley)', 26.7, 94.2), P('Darjeeling', 27.04, 88.27), P('Nilgiris', 11.4, 76.7)],
        why: 'Well-drained hill slopes, heavy and evenly spread rain, acidic soil; frost-free.',
        standing: 'Second-largest producer',
      },
      {
        item: 'Coffee',
        where: [P('Kodagu (Coorg)', 12.4, 75.7), P('Chikkamagaluru', 13.3, 75.8), P('Wayanad', 11.7, 76.1)],
        why: 'Shade-grown on the Western Ghats between 600 and 1,600 m. India grows both arabica and robusta.',
      },
      {
        item: 'Jute',
        where: [P('Hooghly basin, West Bengal', 22.9, 88.4), P('Bihar (Purnia)', 25.8, 87.5), P('Assam', 26.3, 92.0)],
        why: 'Delta alluvium renewed by yearly floods, plus plenty of soft water for retting.',
        standing: 'Largest producer',
      },
      {
        item: 'Spices',
        where: [P('Idukki: pepper and cardamom', 9.85, 77.0), P('Guntur: chilli', 16.3, 80.4), P('Unjha: cumin', 23.8, 72.4)],
        why: 'Humid Western Ghats for pepper and cardamom; dry, sunny north-west for seed spices.',
        standing: 'Largest producer and exporter of spices',
      },
      {
        item: 'Millets',
        where: [P('Rajasthan: bajra', 26.9, 73.0), P('Karnataka: ragi', 13.0, 77.0), P('Maharashtra: jowar', 18.5, 75.5)],
        why: 'Hardy, short-season crops for low rainfall and poor soils. India proposed the International Year of Millets, 2023.',
        standing: 'Largest producer',
      },
      {
        item: 'Natural rubber',
        where: [P('Kottayam, Kerala', 9.6, 76.5)],
        why: 'Equatorial-type warmth and rain over 200 cm, on the laterite slopes of Kerala.',
      },
      {
        item: 'Milk',
        where: [P('Anand, Gujarat (Amul)', 22.55, 72.95), P('Uttar Pradesh', 27.0, 80.0), P('Rajasthan', 26.5, 74.0)],
        why: 'The Operation Flood cooperatives of 1970 turned scattered smallholder herds into a national grid.',
        standing: 'Largest producer',
      },
      {
        item: 'Shrimp & fish',
        where: [P('Bhimavaram, Andhra Pradesh', 16.54, 81.52), P('Kerala coast', 9.9, 76.2)],
        why: 'Brackish delta ponds for farmed shrimp; the upwelling Arabian Sea for sardine and mackerel.',
        standing: 'Second-largest fish producer',
      },
    ],
    resources: [
      {
        item: 'Coal',
        where: [P('Jharia', 23.75, 86.42), P('Raniganj', 23.6, 87.1), P('Korba', 22.35, 82.7), P('Talcher', 20.95, 85.2)],
        note: 'Gondwana coal in the rift valleys of the Damodar, Mahanadi and Son; Tertiary coal in the North-East. Second-largest producer.',
      },
      {
        item: 'Iron ore',
        where: [P('Keonjhar–Barbil, Odisha', 22.1, 85.4), P('Bailadila, Chhattisgarh', 18.7, 81.2), P('Ballari, Karnataka', 15.1, 76.9)],
        note: 'High-grade haematite in the Dharwar rocks, the oldest part of the peninsula.',
      },
      {
        item: 'Bauxite',
        where: [P('Panchpatmali, Koraput', 18.8, 82.9)],
        note: 'Laterite cappings on the Eastern Ghats plateaus feed NALCO’s aluminium smelters.',
      },
      {
        item: 'Petroleum & gas',
        where: [P('Mumbai High', 19.4, 71.3), P('Digboi', 27.4, 95.6), P('Barmer', 25.75, 71.4), P('Krishna–Godavari basin', 16.0, 82.0)],
        note: 'Digboi in Assam (1901) is the oldest working refinery. Jamnagar in Gujarat is the world’s largest refining complex. India still imports most of its crude.',
      },
      {
        item: 'Power stations',
        where: [
          P('Vindhyachal (coal)', 24.1, 82.67), P('Mundra (coal)', 22.82, 69.55), P('Ratnagiri (gas)', 17.56, 73.17), P('Koyna (hydro)', 17.46, 73.68),
          P('Nathpa Jhakri (hydro)', 31.56, 77.98), P('Kudankulam (nuclear)', 8.17, 77.71), P('Tarapur (nuclear)', 19.83, 72.66),
        ],
        note: 'Coal stations sit on the coalfields (Vindhyachal, 4,760 MW) or at ports that land imported coal (Mundra, 4,620 MW). Dams use steep falls in the Western Ghats (Koyna, 1,956 MW) and the Himalaya (Nathpa Jhakri, 1,500 MW). Nuclear plants need plenty of cooling water, so several stand by the sea (Kudankulam, 2,000 MW). Sizes from the World Resources Institute’s 2021 database.',
      },
      {
        item: 'Mica',
        where: [P('Koderma', 24.47, 85.6), P('Nellore', 14.44, 79.99)],
        note: 'Found in pegmatite veins. India has long been a leading producer of sheet mica.',
      },
      {
        item: 'Uranium & thorium',
        where: [P('Jaduguda (uranium)', 22.65, 86.35), P('Chavara (monazite sands)', 8.98, 76.55)],
        note: 'Kerala’s beach sands are rich in thorium, the basis of the three-stage nuclear programme.',
      },
      {
        item: 'Lithium (inferred)',
        where: [P('Reasi, J&K', 33.08, 74.83)],
        note: 'GSI reported an inferred resource in 2023, a first for India. It is not yet mined.',
      },
    ],
    exports: [
      { item: 'Refined petroleum products', note: 'Imported crude refined at Jamnagar and re-exported' },
      { item: 'Engineering goods', note: 'Vehicles, auto parts, machinery' },
      { item: 'Electronics', note: 'Smartphones are the fastest-growing export under the PLI scheme' },
      { item: 'Pharmaceuticals', note: '"Pharmacy of the world": generic medicines and vaccines' },
      { item: 'Gems & jewellery', note: 'Surat cuts and polishes most of the world’s diamonds' },
      { item: 'Rice, spices, marine products' },
      { item: 'Textiles & apparel', note: 'Tiruppur knitwear, Surat synthetics' },
      { item: 'IT & business services', note: 'Not goods, but India’s biggest export earner' },
    ],
    imports: [
      { item: 'Crude oil', note: 'The largest import by far. Russia became a top supplier after 2022' },
      { item: 'Gold', note: 'Mostly via Switzerland and the UAE' },
      { item: 'Electronics & components', note: 'Largely from China' },
      { item: 'Coal & coke', note: 'Coking coal from Australia; thermal coal from Indonesia' },
      { item: 'Edible oils', note: 'Palm oil from Indonesia and Malaysia; soy and sunflower oil' },
      { item: 'Fertilisers', note: 'Urea, DAP and potash' },
      { item: 'Rough diamonds', note: 'Cut in Surat and re-exported' },
      { item: 'Pulses', note: 'From Canada, Myanmar and Mozambique' },
    ],
    sellsTo: ['USA', 'ARE', 'NLD', 'CHN', 'GBR', 'SGP', 'SAU', 'BGD'],
    buysFrom: ['CHN', 'RUS', 'ARE', 'USA', 'SAU', 'IRQ', 'IDN', 'SGP', 'CHE'],
    indiaLink: [
      'Act East Policy (2014), which grew out of Look East (1991): ASEAN is the centre of India’s Indo-Pacific vision.',
      'ASEAN-India goods FTA (2010); Comprehensive Strategic Partnership (2022).',
      'The Andaman & Nicobar Islands sit closer to Myanmar, Thailand and Indonesia than to mainland India; Indira Point is about 150 km from Aceh.',
      'Connectivity: Kaladan multi-modal project (Mizoram–Sittwe) and the India–Myanmar–Thailand Trilateral Highway.',
    ],
    examHooks: [
      'Why the peninsular rivers make deltas but the Narmada and Tapi make estuaries (rift valleys, hard rock, west-facing slope).',
      'Rabi vs kharif: which rain each depends on, and why Punjab grows both.',
      'Black soil and cotton; laterite and plantation crops; alluvium and rice and wheat.',
      'Gondwana vs Tertiary coal, and why coal-based industry clusters on the Chotanagpur plateau.',
      'Cyclones: why the Bay of Bengal produces far more than the Arabian Sea.',
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    iso3: 'IDN',
    name: 'Indonesia',
    group: 'ASEAN',
    capital: P('Jakarta', -6.2, 106.85),
    glance: {
      oneLine: 'The world’s largest archipelago state, strung along the Ring of Fire across the equator. Its volcanic soils feed one of the world’s most crowded islands, Java.',
      government: 'Presidential republic. The capital is moving to Nusantara in East Kalimantan',
      currency: 'Rupiah (IDR)',
      languages: 'Bahasa Indonesia',
      joined: 'Founding member, 1967',
    },
    land: {
      relief: [
        'Over 17,000 islands; the main ones are Sumatra, Java, Kalimantan (Borneo), Sulawesi and Papua',
        'The Sunda Shelf in the west and the Sahul Shelf in the east, with Wallacea’s deep straits between them',
        'Puncak Jaya (Carstensz Pyramid) in Papua is the highest island peak on Earth',
      ],
      rivers: ['Kapuas (Kalimantan), the longest; Mahakam; Musi (Sumatra)', 'Lake Toba fills the caldera of a supervolcano'],
      climate: [
        'Equatorial (Köppen Af): hot and wet all year, with convection rain most afternoons',
        'The ITCZ crosses twice a year. Eastern islands such as Nusa Tenggara have a drier season',
        'El Niño brings drought and forest fires, which send haze over Malaysia and Singapore',
      ],
      hazards: [
        'Subduction volcanoes: Krakatoa (1883), Tambora (1815, the "year without a summer"), Merapi',
        'Earthquakes and tsunamis: Sumatra–Andaman, 2004',
        'Peatland fires and transboundary haze',
      ],
    },
    grows: [
      {
        item: 'Oil palm',
        where: [P('Riau, Sumatra', 0.5, 101.4), P('Central Kalimantan', -1.6, 113.4)],
        why: 'Equatorial heat and rain all year, flat lowlands, and cleared rainforest and peat.',
        standing: 'Largest producer and exporter of palm oil',
      },
      {
        item: 'Rice',
        where: [P('Java', -7.0, 110.4), P('South Sulawesi', -4.5, 119.9)],
        why: 'Rich young volcanic soils and terraced irrigation, as in Bali’s subak system.',
        standing: 'Among the top producers; still imports in bad years',
      },
      {
        item: 'Natural rubber',
        where: [P('South Sumatra', -3.3, 104.0), P('Jambi', -1.6, 103.6)],
        why: 'A tree of the equatorial forest, mostly grown by smallholders.',
        standing: 'Second-largest producer',
      },
      {
        item: 'Coffee',
        where: [P('Lampung (robusta)', -5.0, 105.0), P('Aceh Gayo (arabica)', 4.6, 96.9)],
        why: 'Volcanic highlands with cool nights for arabica; lowland robusta further south.',
      },
      {
        item: 'Cocoa',
        where: [P('Sulawesi', -2.0, 120.5)],
        why: 'Hot, humid lowlands with shade trees.',
      },
      {
        item: 'Nutmeg & cloves',
        where: [P('Banda Islands, Maluku', -4.53, 129.9)],
        why: 'These were the "Spice Islands" that drew the Portuguese and the Dutch East India Company.',
      },
    ],
    resources: [
      {
        item: 'Coal',
        where: [P('East Kalimantan', -0.5, 117.0), P('South Sumatra', -3.7, 103.8)],
        note: 'The world’s largest exporter of thermal coal; India is a major buyer.',
      },
      {
        item: 'Nickel',
        where: [P('Morowali, Sulawesi', -2.3, 121.9)],
        note: 'The largest producer. It banned raw-ore exports in 2020 so the ore is processed at home for steel and EV batteries ("downstreaming").',
      },
      {
        item: 'Tin',
        where: [P('Bangka–Belitung', -2.1, 106.1)],
        note: 'Part of the South-East Asian tin belt that also runs through Malaysia and Thailand.',
      },
      {
        item: 'Copper & gold',
        where: [P('Grasberg, Papua', -4.06, 137.12)],
        note: 'One of the world’s largest copper and gold mines.',
      },
      {
        item: 'Natural gas',
        where: [P('Tangguh LNG, Papua', -2.4, 133.2), P('Natuna Sea', 4.0, 108.0)],
        note: 'Exported as LNG.',
      },
    ],
    exports: [
      { item: 'Coal' },
      { item: 'Palm oil' },
      { item: 'Iron, steel & ferro-nickel', note: 'The result of nickel downstreaming' },
      { item: 'Natural gas (LNG)' },
      { item: 'Rubber, garments, footwear' },
    ],
    imports: [
      { item: 'Refined petroleum & crude' },
      { item: 'Machinery & electronics' },
      { item: 'Wheat & soybeans', note: 'It cannot grow wheat in the equatorial heat' },
      { item: 'Iron & steel inputs' },
    ],
    sellsTo: ['CHN', 'USA', 'JPN', 'IND', 'MYS'],
    buysFrom: ['CHN', 'SGP', 'JPN', 'USA', 'MYS'],
    indiaLink: [
      'A maritime neighbour: Indira Point (Great Nicobar) is about 150 km from Aceh.',
      'India buys Indonesian coal and palm oil; Indonesia buys Indian beef (carabeef), sugar and refined products.',
      'Shared Ramayana and Buddhist heritage: Prambanan and Borobudur in Java.',
      'Fellow member of G20 and IORA; Indonesia joined BRICS in 2025.',
    ],
    examHooks: [
      'The Wallace Line: why Asian and Australian animals stop on either side of the Lombok Strait.',
      'Straits of Malacca, Sunda and Lombok: shipping chokepoints that bypass one another.',
      'Toba supervolcano and Krakatoa; why volcanic soils are so fertile.',
      'The Equator crosses Sumatra, Kalimantan and Sulawesi: the equatorial climate type.',
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    iso3: 'MYS',
    name: 'Malaysia',
    group: 'ASEAN',
    capital: P('Kuala Lumpur', 3.14, 101.69),
    glance: {
      oneLine: 'Two halves across the South China Sea: a peninsula on the Strait of Malacca, and Sabah and Sarawak on Borneo. Plantations, tin and chips.',
      government: 'Federal constitutional monarchy; the king is elected from nine rulers',
      currency: 'Ringgit (MYR)',
      languages: 'Malay (Bahasa Malaysia)',
      joined: 'Founding member, 1967',
    },
    land: {
      relief: [
        'The Titiwangsa Range forms the peninsula’s granite spine',
        'Mount Kinabalu in Sabah, a granite peak',
        'Limestone karst, as in the Gunung Mulu caves of Sarawak',
      ],
      rivers: ['Rajang (Sarawak), the longest', 'Pahang, the longest in the peninsula'],
      climate: [
        'Equatorial. The NE monsoon (Nov–Mar) floods the east coast of the peninsula',
        'The SW monsoon is weaker because Sumatra shelters the west coast',
      ],
      hazards: ['East-coast monsoon floods', 'Haze from Indonesian fires'],
    },
    grows: [
      {
        item: 'Oil palm',
        where: [P('Sabah', 5.4, 117.0), P('Johor', 2.0, 103.3), P('Sarawak', 2.5, 112.5)],
        why: 'Equatorial lowlands. Rubber estates were replanted with oil palm from the 1960s.',
        standing: 'Second-largest producer and exporter of palm oil',
      },
      {
        item: 'Natural rubber',
        where: [P('Kedah', 5.9, 100.6), P('Negeri Sembilan', 2.7, 102.2)],
        why: 'Brought from Brazil via Kew Gardens in the 1870s. Malaysia now leads in rubber gloves rather than raw rubber.',
      },
      {
        item: 'Rice',
        where: [P('Kedah–Perlis ("rice bowl")', 6.1, 100.4)],
        why: 'The flat, irrigated Muda plain in the drier north-west.',
      },
      {
        item: 'Pepper',
        where: [P('Sarawak', 1.5, 111.0)],
        why: 'Equatorial hill soils; Sarawak pepper is a known label.',
      },
      {
        item: 'Tea',
        where: [P('Cameron Highlands', 4.47, 101.38)],
        why: 'Altitude cools the equator: a hill station at about 1,500 m.',
      },
    ],
    resources: [
      {
        item: 'Oil & gas',
        where: [P('Bintulu LNG, Sarawak', 3.2, 113.0), P('Offshore Terengganu', 5.5, 104.5)],
        note: 'Petronas. Malaysia is a major LNG exporter.',
      },
      {
        item: 'Tin',
        where: [P('Kinta Valley, Perak', 4.6, 101.1)],
        note: 'Once the world’s top tin producer, which is why Kuala Lumpur grew as a mining town.',
      },
      {
        item: 'Bauxite',
        where: [P('Kuantan, Pahang', 3.8, 103.3)],
        note: 'Mined in a short boom from 2015, then curbed over pollution.',
      },
    ],
    exports: [
      { item: 'Electrical & electronic products', note: 'Semiconductors and chip testing in Penang' },
      { item: 'Refined petroleum & LNG' },
      { item: 'Palm oil' },
      { item: 'Rubber gloves', note: 'The world’s top glove maker' },
    ],
    imports: [{ item: 'Electronic components' }, { item: 'Machinery' }, { item: 'Refined petroleum' }, { item: 'Food' }],
    sellsTo: ['SGP', 'CHN', 'USA', 'JPN', 'IND'],
    buysFrom: ['CHN', 'SGP', 'USA', 'TWN', 'JPN'],
    indiaLink: [
      'The largest Indian-origin community in South-East Asia, mostly Tamil, brought as rubber-estate labour.',
      'India is one of the biggest buyers of Malaysian palm oil. CECA trade agreement, 2011.',
      'The Strait of Malacca carries much of India’s eastward trade.',
    ],
    examHooks: [
      'Why the east coast floods in the NE monsoon but the west coast does not (Sumatra’s shelter).',
      'Hill stations on the equator: altitude as a control of climate.',
      'Rubber: an Amazonian tree that became an Asian crop (colonial plantation geography).',
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    iso3: 'THA',
    name: 'Thailand',
    group: 'ASEAN',
    capital: P('Bangkok', 13.75, 100.5),
    glance: {
      oneLine: 'The rice bowl of the Chao Phraya plain, the only South-East Asian state never colonised, and now a car-and-electronics workshop.',
      government: 'Constitutional monarchy',
      currency: 'Baht (THB)',
      languages: 'Thai',
      joined: 'Founding member, 1967',
    },
    land: {
      relief: [
        'Northern mountains continue the Himalayan folds',
        'The Khorat Plateau (Isan) is a dry sandstone saucer in the north-east',
        'The Central Plain is the Chao Phraya delta',
        'The Isthmus of Kra is the narrowest neck of the Malay peninsula',
      ],
      rivers: ['Chao Phraya (Ping, Wang, Yom, Nan)', 'Mekong on the Laos border'],
      climate: ['Tropical savanna (Köppen Aw): a rainy SW monsoon from May to Oct, a dry cool season, then a hot season', 'The south is wetter and close to equatorial'],
      hazards: ['River floods (the 2011 Chao Phraya floods)', 'Tsunami, 2004 (Phuket, Khao Lak)', 'Drought in Isan'],
    },
    grows: [
      {
        item: 'Rice',
        where: [P('Central Plain', 14.8, 100.3), P('Tung Kula Ronghai (jasmine rice)', 15.6, 103.8)],
        why: 'Monsoon-flooded delta. Fragrant Hom Mali rice comes from the sandy, drought-prone Isan plain.',
        standing: 'One of the top two or three rice exporters',
      },
      {
        item: 'Natural rubber',
        where: [P('Surat Thani', 9.1, 99.3), P('Songkhla', 7.0, 100.6)],
        why: 'The wet, nearly equatorial south.',
        standing: 'Largest producer and exporter',
      },
      {
        item: 'Sugarcane',
        where: [P('Khon Kaen', 16.4, 102.8), P('Kanchanaburi', 14.0, 99.5)],
        why: 'Rain-fed on the plateau and the western plains.',
        standing: 'One of the largest sugar exporters (with Brazil and India)',
      },
      {
        item: 'Cassava',
        where: [P('Nakhon Ratchasima', 14.97, 102.1)],
        why: 'Survives poor, sandy soil and erratic rain, so it suits Isan.',
        standing: 'Largest exporter of cassava products',
      },
      {
        item: 'Durian & tropical fruit',
        where: [P('Chanthaburi', 12.6, 102.1)],
        why: 'The humid east coast; China is the big buyer.',
      },
      {
        item: 'Shrimp & tuna canning',
        where: [P('Gulf of Thailand coast', 12.5, 100.0)],
        why: 'A shallow gulf and coastal ponds.',
      },
    ],
    resources: [
      {
        item: 'Natural gas',
        where: [P('Gulf of Thailand (Erawan)', 9.1, 101.3)],
        note: 'Feeds the Eastern Seaboard. Thailand also imports Myanmar gas by pipeline.',
      },
      {
        item: 'Tin',
        where: [P('Phuket', 7.9, 98.4)],
        note: 'Part of the historic tin belt.',
      },
      {
        item: 'Gemstones (trading)',
        where: [P('Chanthaburi', 12.6, 102.1)],
        note: 'A global market for rubies and sapphires.',
      },
    ],
    exports: [
      { item: 'Computers & parts', note: 'Hard-disk drives' },
      { item: 'Cars & parts', note: '"Detroit of Asia" on the Eastern Seaboard' },
      { item: 'Rubber, rice, sugar, cassava' },
      { item: 'Gems & jewellery' },
      { item: 'Processed food', note: 'Canned tuna, shrimp' },
    ],
    imports: [{ item: 'Crude oil' }, { item: 'Machinery & electronics' }, { item: 'Chemicals' }, { item: 'Iron & steel' }],
    sellsTo: ['USA', 'CHN', 'JPN', 'VNM', 'AUS'],
    buysFrom: ['CHN', 'JPN', 'USA', 'MYS', 'ARE'],
    indiaLink: [
      'Member with India of BIMSTEC and Mekong-Ganga Cooperation.',
      'The India–Myanmar–Thailand Trilateral Highway (Moreh–Mae Sot).',
      'Shared Buddhist and Ramayana heritage: the Ramakien epic.',
      'A maritime neighbour across the Andaman Sea.',
    ],
    examHooks: [
      'The Kra Canal idea: a short cut that would bypass the Strait of Malacca.',
      'Savanna (Aw) vs equatorial (Af): Bangkok vs the deep south.',
      'Why Thailand stayed independent: a buffer between British Burma and French Indochina.',
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    iso3: 'VNM',
    name: 'Vietnam',
    group: 'ASEAN',
    capital: P('Hanoi', 21.03, 105.85),
    glance: {
      oneLine: 'Two rice deltas joined by a thin mountain spine: "two baskets of rice on a carrying pole". Now a factory floor for phones.',
      government: 'One-party socialist republic',
      currency: 'Dong (VND)',
      languages: 'Vietnamese',
      joined: '1995',
    },
    land: {
      relief: [
        'The Annamite Range (Truong Son) runs along the Laos border',
        'Central Highlands: red basalt plateaus',
        'Karst towers at Ha Long Bay and Phong Nha',
      ],
      rivers: ['Red River delta (Hanoi) in the north', 'Mekong delta, the "Nine Dragons", in the south'],
      climate: [
        'The north has a cool winter (subtropical); the south is tropical savanna',
        'The central coast takes its heavy rain in autumn, from typhoons and the NE monsoon',
      ],
      hazards: ['Typhoons from the South China Sea', 'Salt water pushing into the Mekong delta as seas rise and upstream dams hold water back'],
    },
    grows: [
      {
        item: 'Rice',
        where: [P('Mekong delta', 10.0, 105.8), P('Red River delta', 20.9, 106.2)],
        why: 'Silt renewed by floods each year, three crops a year in the Mekong, and dense canal networks.',
        standing: 'One of the top three rice exporters',
      },
      {
        item: 'Coffee (robusta)',
        where: [P('Dak Lak, Central Highlands', 12.7, 108.1)],
        why: 'Deep red basalt soil at 400–800 m. Robusta tolerates heat better than arabica.',
        standing: 'Second-largest coffee producer; the largest of robusta',
      },
      {
        item: 'Black pepper',
        where: [P('Gia Lai', 13.9, 108.0), P('Dak Nong', 12.0, 107.7)],
        why: 'The same basalt highlands as coffee, often intercropped with it.',
        standing: 'Largest exporter',
      },
      {
        item: 'Cashew',
        where: [P('Binh Phuoc', 11.75, 106.7)],
        why: 'A dry-season crop. Vietnam also imports raw nuts from Africa and Cambodia to process.',
        standing: 'Largest exporter of cashew kernels',
      },
      {
        item: 'Tea',
        where: [P('Thai Nguyen', 21.6, 105.8)],
        why: 'The cooler northern hills.',
      },
      {
        item: 'Pangasius catfish & shrimp',
        where: [P('An Giang–Dong Thap', 10.5, 105.4)],
        why: 'Fresh water of the Mekong; delta aquaculture.',
      },
    ],
    resources: [
      {
        item: 'Crude oil',
        where: [P('Bach Ho (White Tiger) field', 10.1, 108.0)],
        note: 'Offshore in the Cuu Long basin.',
      },
      {
        item: 'Anthracite coal',
        where: [P('Quang Ninh', 21.0, 107.3)],
        note: 'Next to Ha Long Bay.',
      },
      {
        item: 'Bauxite & rare earths',
        where: [P('Lam Dong (bauxite)', 11.9, 107.9), P('Lai Chau (rare earths)', 22.4, 103.4)],
        note: 'Among the largest rare-earth reserves in the world, but mining is still small.',
      },
    ],
    exports: [
      { item: 'Phones & electronics', note: 'Samsung’s plants in Bac Ninh and Thai Nguyen' },
      { item: 'Textiles, garments, footwear' },
      { item: 'Coffee, rice, cashew, pepper' },
      { item: 'Seafood' },
      { item: 'Wood furniture' },
    ],
    imports: [{ item: 'Electronic components', note: 'Assembled, then re-exported' }, { item: 'Machinery' }, { item: 'Fabric & yarn' }, { item: 'Plastics & steel' }],
    sellsTo: ['USA', 'CHN', 'KOR', 'JPN'],
    buysFrom: ['CHN', 'KOR', 'JPN', 'TWN', 'USA'],
    indiaLink: [
      'Comprehensive Strategic Partnership (2016).',
      'ONGC Videsh holds oil and gas blocks offshore Vietnam in the South China Sea.',
      'India backs freedom of navigation and UNCLOS in the South China Sea.',
      'Member with India of Mekong-Ganga Cooperation.',
    ],
    examHooks: [
      'Paracel and Spratly islands: disputes with China.',
      'Why the central coast’s rain peaks in autumn, against the usual monsoon pattern.',
      'Karst landforms: Ha Long Bay as a drowned karst.',
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    iso3: 'PHL',
    name: 'Philippines',
    group: 'ASEAN',
    capital: P('Manila', 14.6, 120.98),
    glance: {
      oneLine: 'More than 7,600 islands on the typhoon highway, built by volcanoes, and sending chips, coconuts, bananas and nurses to the world.',
      government: 'Presidential republic',
      currency: 'Peso (PHP)',
      languages: 'Filipino and English',
      joined: 'Founding member, 1967',
    },
    land: {
      relief: ['Three island groups: Luzon, the Visayas and Mindanao', 'Volcanoes: Mayon, Taal and Pinatubo', 'The Philippine Trench offshore to the east'],
      rivers: ['Cagayan (Luzon), the longest', 'Laguna de Bay'],
      climate: ['Tropical. The SW monsoon (habagat) and NE monsoon (amihan) take turns', 'The country most often struck by typhoons'],
      hazards: ['Typhoons (Haiyan/Yolanda, 2013)', 'Pinatubo, 1991: its sulphur aerosols cooled the whole planet for a year', 'Earthquakes and lahars'],
    },
    grows: [
      {
        item: 'Rice',
        where: [P('Central Luzon', 15.5, 120.9), P('Banaue terraces', 16.92, 121.06)],
        why: 'Irrigated lowland plain. The Ifugao terraces are UNESCO-listed.',
        standing: 'Among the largest rice importers despite growing a lot',
      },
      {
        item: 'Coconut',
        where: [P('Quezon', 13.9, 122.0), P('Davao', 7.1, 125.6)],
        why: 'Coastal sandy soils and humid heat.',
        standing: 'A leading exporter of coconut oil',
      },
      {
        item: 'Bananas & pineapples',
        where: [P('Davao', 7.1, 125.6), P('Bukidnon', 8.0, 125.0)],
        why: 'Mindanao lies south of the main typhoon track, so plantation trees are safer there.',
        standing: 'A leading banana exporter',
      },
      {
        item: 'Sugarcane',
        where: [P('Negros Occidental', 10.4, 123.0)],
        why: 'A distinct dry season helps the cane ripen.',
      },
      {
        item: 'Abacá (Manila hemp)',
        where: [P('Catanduanes–Bicol', 13.7, 124.2)],
        why: 'A banana relative grown for strong, salt-resistant fibre.',
        standing: 'Supplies most of the world’s abacá',
      },
    ],
    resources: [
      { item: 'Nickel', where: [P('Surigao', 9.8, 125.5), P('Palawan', 9.5, 118.4)], note: 'A major supplier of nickel ore to China.' },
      { item: 'Copper & gold', where: [P('Benguet', 16.4, 120.6)], note: 'Porphyry deposits along the volcanic arc.' },
      { item: 'Geothermal energy', where: [P('Tiwi, Albay', 13.46, 123.68)], note: 'One of the world’s largest geothermal power producers.' },
      { item: 'Natural gas', where: [P('Malampaya field', 11.6, 119.3)], note: 'Offshore Palawan.' },
    ],
    exports: [
      { item: 'Semiconductors & electronics', note: 'The largest goods export' },
      { item: 'Coconut oil, bananas, pineapples' },
      { item: 'Nickel ore, copper' },
      { item: 'Business-process outsourcing', note: 'A services export, alongside remittances from workers abroad' },
    ],
    imports: [{ item: 'Electronic components' }, { item: 'Crude & refined oil' }, { item: 'Rice & wheat' }, { item: 'Vehicles' }],
    sellsTo: ['USA', 'JPN', 'CHN', 'HKG', 'SGP'],
    buysFrom: ['CHN', 'IDN', 'JPN', 'KOR', 'USA'],
    indiaLink: [
      'The first export customer for India’s BrahMos missile (deal 2022).',
      'India backs the 2016 South China Sea arbitral award won by the Philippines.',
      'Indian generic medicines are widely sold there.',
    ],
    examHooks: [
      'Why the Philippines takes more typhoons than any other country: the warm West Pacific pool.',
      'Pinatubo 1991 as evidence that volcanoes cool the climate.',
      'Geothermal energy on plate boundaries.',
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    iso3: 'SGP',
    name: 'Singapore',
    group: 'ASEAN',
    capital: P('Singapore', 1.29, 103.85),
    glance: {
      oneLine: 'A city-state with almost no land, water or resources, rich because of where it sits: the southern gate of the Strait of Malacca.',
      government: 'Parliamentary republic',
      currency: 'Singapore dollar (SGD)',
      languages: 'English, Malay, Mandarin, Tamil',
      joined: 'Founding member, 1967',
    },
    land: {
      relief: ['A low granite island, enlarged by about a quarter through land reclamation', 'Jurong Island: reclaimed land for the petrochemical complex'],
      rivers: ['Singapore River; reservoirs created by damming estuaries (Marina Barrage)'],
      climate: ['Equatorial: rain in every month', 'Urban heat island'],
      hazards: ['Haze from Indonesian fires', 'Sea-level rise on a low coast'],
    },
    grows: [
      {
        item: 'Almost nothing',
        where: [P('Lim Chu Kang farms', 1.43, 103.71)],
        why: 'Too little land. It imports most of its food and is betting on vertical farms (the "30 by 30" goal).',
      },
    ],
    resources: [
      {
        item: 'Water (imported and recycled)',
        where: [P('Johor River (Malaysia)', 1.75, 103.9), P('Marina Barrage', 1.28, 103.87)],
        note: 'The "four national taps": imported Johor water (the 1962 agreement runs to 2061), local catchment, NEWater recycling and desalination.',
      },
    ],
    exports: [
      { item: 'Refined petroleum', note: 'Refining on Jurong Island' },
      { item: 'Integrated circuits & electronics' },
      { item: 'Pharmaceuticals & chemicals' },
      { item: 'Re-exports', note: 'Plus finance and shipping services' },
    ],
    imports: [{ item: 'Crude oil' }, { item: 'Electronic components' }, { item: 'Machinery' }, { item: 'Food & water' }],
    sellsTo: ['CHN', 'HKG', 'MYS', 'USA', 'IDN'],
    buysFrom: ['CHN', 'MYS', 'TWN', 'USA', 'KOR'],
    indiaLink: [
      'One of the largest sources of foreign direct investment into India.',
      'CECA trade agreement, 2005; India’s UPI linked with Singapore’s PayNow, 2023.',
      'A large Tamil community; Tamil is an official language.',
    ],
    examHooks: [
      'Geographical location as a resource: entrepôt trade at a chokepoint.',
      'Water security for a city-state with no rivers to speak of.',
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    iso3: 'BRN',
    name: 'Brunei',
    group: 'ASEAN',
    capital: P('Bandar Seri Begawan', 4.94, 114.95),
    glance: {
      oneLine: 'A small sultanate on Borneo, split in two by Malaysia, living on oil and gas.',
      government: 'Absolute monarchy (Sultan)',
      currency: 'Brunei dollar (pegged to the Singapore dollar)',
      languages: 'Malay',
      joined: '1984',
    },
    land: {
      relief: ['Coastal swamps and hills; the Temburong district is cut off by Malaysia’s Limbang'],
      rivers: ['Brunei River and Belait River'],
      climate: ['Equatorial'],
      hazards: ['Flash floods'],
    },
    grows: [
      {
        item: 'Little farming; mostly rainforest',
        where: [P('Ulu Temburong National Park', 4.4, 115.2)],
        why: 'Oil wealth meant forest was never cleared for plantations. Most rice is imported.',
      },
    ],
    resources: [
      {
        item: 'Oil & gas',
        where: [P('Lumut LNG', 4.67, 114.43), P('Seria oil field', 4.6, 114.33)],
        note: 'Oil and gas are almost all of its exports. A new refinery at Pulau Muara Besar adds fuels and petrochemicals.',
      },
    ],
    exports: [{ item: 'Crude oil & LNG' }, { item: 'Refined fuels & chemicals' }],
    imports: [{ item: 'Machinery & vehicles' }, { item: 'Food' }, { item: 'Manufactured goods' }],
    sellsTo: ['AUS', 'SGP', 'CHN', 'JPN', 'IND'],
    buysFrom: ['MYS', 'SGP', 'CHN'],
    indiaLink: [
      'ISRO runs a satellite telemetry and tracking station in Brunei.',
      'India buys Brunei crude.',
    ],
    examHooks: ['A rentier economy: a state funded by its resources, with almost no tax.', 'Borneo is shared by three countries.'],
  },

  /* ------------------------------------------------------------------ */
  {
    iso3: 'KHM',
    name: 'Cambodia',
    group: 'ASEAN',
    capital: P('Phnom Penh', 11.56, 104.92),
    glance: {
      oneLine: 'A basin around a lake that breathes with the Mekong: the Tonle Sap. Heartland of the Khmer empire of Angkor.',
      government: 'Constitutional monarchy',
      currency: 'Riel (KHR); the US dollar is widely used',
      languages: 'Khmer',
      joined: '1999',
    },
    land: {
      relief: ['A central lowland basin', 'Cardamom and Elephant Mountains in the south-west', 'Dangrek escarpment on the Thai border'],
      rivers: ['Mekong', 'Tonle Sap: the river reverses each monsoon and swells the lake several times over'],
      climate: ['Tropical savanna: wet SW monsoon, dry NE monsoon'],
      hazards: ['Mekong floods and droughts', 'Upstream dams changing the flood pulse'],
    },
    grows: [
      {
        item: 'Rice',
        where: [P('Battambang', 13.1, 103.2), P('Prey Veng', 11.5, 105.3)],
        why: 'The Tonle Sap flood pulse lays down silt each year.',
        standing: 'A growing fragrant-rice exporter',
      },
      {
        item: 'Cassava',
        where: [P('Kampong Cham', 12.0, 105.5)],
        why: 'Upland red soils; sold to Vietnam and Thailand.',
      },
      {
        item: 'Rubber',
        where: [P('Kampong Cham', 12.0, 105.5)],
        why: 'Red basalt soils, as in Vietnam’s highlands.',
      },
      {
        item: 'Kampot pepper',
        where: [P('Kampot', 10.6, 104.2)],
        why: 'Coastal hills; one of the first ASEAN products with a GI.',
      },
      {
        item: 'Freshwater fish',
        where: [P('Tonle Sap lake', 12.9, 104.1)],
        why: 'One of the world’s most productive inland fisheries, made by the flood pulse.',
      },
    ],
    resources: [
      { item: 'Gold (small)', where: [P('Mondulkiri', 12.45, 107.2)], note: 'Mining is minor; offshore oil has not delivered as hoped.' },
    ],
    exports: [{ item: 'Garments & footwear', note: 'The largest sector' }, { item: 'Travel goods & bicycles' }, { item: 'Rice, cassava, rubber, raw cashew' }],
    imports: [{ item: 'Fabric & yarn' }, { item: 'Fuel' }, { item: 'Vehicles & machinery' }],
    sellsTo: ['USA', 'VNM', 'CHN', 'JPN'],
    buysFrom: ['CHN', 'THA', 'VNM'],
    indiaLink: [
      'India’s ASI helped restore Angkor Wat and Ta Prohm.',
      'Angkor Wat was built as a Hindu temple to Vishnu by Suryavarman II, then became Buddhist.',
      'Mekong-Ganga Cooperation and quick-impact projects.',
    ],
    examHooks: [
      'Tonle Sap: a river that reverses direction each year.',
      'The flood pulse as a natural irrigation system that fed Angkor.',
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    iso3: 'LAO',
    name: 'Laos',
    group: 'ASEAN',
    capital: P('Vientiane', 17.97, 102.63),
    glance: {
      oneLine: 'The only landlocked ASEAN country. It sells its rivers as electricity: the "battery of South-East Asia".',
      government: 'One-party socialist republic',
      currency: 'Kip (LAK)',
      languages: 'Lao',
      joined: '1997',
    },
    land: {
      relief: ['Mountains and plateaus cover most of the country', 'Plain of Jars (Xieng Khouang)', 'Bolaven Plateau in the south'],
      rivers: ['Mekong, which forms much of the Thai border', 'Khone Falls, which block Mekong shipping'],
      climate: ['Tropical monsoon; cooler in the mountains'],
      hazards: ['Floods; a dam collapse in 2018 (Xe-Pian Xe-Namnoy)', 'Unexploded ordnance from the 1960s–70s'],
    },
    grows: [
      { item: 'Rice (glutinous)', where: [P('Vientiane plain', 18.1, 102.6), P('Savannakhet', 16.55, 104.75)], why: 'Mekong floodplain lowlands; sticky rice is the staple.' },
      { item: 'Coffee', where: [P('Bolaven Plateau', 15.2, 106.3)], why: 'A basalt plateau at 1,000–1,300 m; introduced by the French.' },
      { item: 'Bananas & cassava', where: [P('Bokeo', 20.3, 100.4)], why: 'Grown under Chinese contract farming in the north.' },
      { item: 'Rubber', where: [P('Luang Namtha', 21.0, 101.4)], why: 'Northern hills, planted for the Chinese market.' },
    ],
    resources: [
      { item: 'Hydropower', where: [P('Nam Theun 2', 17.99, 104.95), P('Xayaburi dam', 19.25, 101.8)], note: 'Most of it is exported to Thailand.' },
      { item: 'Gold & copper', where: [P('Sepon', 16.95, 106.15), P('Phu Kham', 18.9, 102.9)], note: '' },
      { item: 'Potash', where: [P('Khammouane', 17.4, 104.8)], note: 'A growing export to China.' },
    ],
    exports: [{ item: 'Electricity' }, { item: 'Gold & copper' }, { item: 'Potash' }, { item: 'Bananas, rubber, coffee, cassava' }],
    imports: [{ item: 'Fuel' }, { item: 'Vehicles & machinery' }, { item: 'Consumer goods' }],
    sellsTo: ['THA', 'CHN', 'VNM'],
    buysFrom: ['THA', 'CHN', 'VNM'],
    indiaLink: [
      'India’s ASI restores the Vat Phou temple complex (Champasak), a UNESCO site.',
      'Mekong-Ganga Cooperation.',
    ],
    examHooks: [
      'The Laos–China railway (Vientiane–Kunming, 2021) and the debt questions it raises.',
      'Mekong dams and downstream disputes (the Mekong River Commission).',
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    iso3: 'MMR',
    name: 'Myanmar',
    group: 'ASEAN',
    capital: P('Naypyidaw', 19.76, 96.08),
    glance: {
      oneLine: 'India’s land bridge to South-East Asia: the Irrawaddy valley between the Arakan Yoma and the Shan Plateau.',
      government: 'Under military rule since the 2021 coup',
      currency: 'Kyat (MMK)',
      languages: 'Burmese',
      joined: '1997',
    },
    land: {
      relief: ['Arakan Yoma, a fold range continuing the Patkai–Naga hills', 'Shan Plateau in the east', 'Central Dry Zone'],
      rivers: ['Irrawaddy (and its Chindwin tributary)', 'Sittaung', 'Salween'],
      climate: ['Tropical monsoon. Rakhine and Tanintharyi coasts are very wet', 'Central Dry Zone in the rain shadow of the Arakan Yoma'],
      hazards: ['Cyclones (Nargis, 2008)', 'Earthquakes on the Sagaing Fault (2025)'],
    },
    grows: [
      { item: 'Rice', where: [P('Irrawaddy delta', 16.6, 95.2)], why: 'Delta alluvium and heavy SW monsoon rain.', standing: 'Was the largest exporter in the 1930s' },
      {
        item: 'Pulses',
        where: [P('Magway', 20.15, 94.9), P('Sagaing', 22.0, 95.9)],
        why: 'The drier Central Dry Zone; grown largely for India (tur, urad).',
        standing: 'A key supplier of India’s pulse imports',
      },
      { item: 'Sesame & groundnut', where: [P('Mandalay region', 21.5, 95.9)], why: 'Dry-zone oilseeds.' },
      { item: 'Rubber', where: [P('Mon State', 16.3, 97.7)], why: 'The wet south-east coast.' },
      { item: 'Teak', where: [P('Bago Yoma', 18.5, 96.0)], why: 'Monsoon deciduous forest.' },
    ],
    resources: [
      { item: 'Natural gas', where: [P('Yadana field', 13.4, 97.7), P('Shwe field (Rakhine)', 19.5, 93.0)], note: 'Piped to Thailand and to China (Kyaukphyu–Kunming).' },
      { item: 'Jade', where: [P('Hpakant', 25.6, 96.3)], note: 'Most of the world’s jadeite.' },
      { item: 'Rubies', where: [P('Mogok', 22.9, 96.5)], note: '' },
      { item: 'Rare earths', where: [P('Kachin border', 25.7, 98.3)], note: 'Mostly shipped to China.' },
    ],
    exports: [{ item: 'Natural gas' }, { item: 'Garments' }, { item: 'Rice & pulses' }, { item: 'Jade, gems, rare earths' }],
    imports: [{ item: 'Fuel' }, { item: 'Machinery' }, { item: 'Fabric' }, { item: 'Medicines' }],
    sellsTo: ['CHN', 'THA', 'JPN', 'IND'],
    buysFrom: ['CHN', 'SGP', 'THA', 'MYS', 'IND'],
    indiaLink: [
      'A 1,643 km land border with four north-eastern states.',
      'The Kaladan multi-modal project: Kolkata → Sittwe port → Paletwa → Mizoram.',
      'India–Myanmar–Thailand Trilateral Highway via Moreh–Tamu.',
      'Coco Islands, very close to the Andamans; Rohingya refugee flows.',
    ],
    examHooks: [
      'The Central Dry Zone as a rain shadow of the Arakan Yoma.',
      'The Golden Triangle (Myanmar–Laos–Thailand).',
      'Myanmar gas pipelines and China’s route around the Malacca dilemma.',
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    iso3: 'TLS',
    name: 'Timor-Leste',
    group: 'ASEAN',
    capital: P('Dili', -8.56, 125.57),
    glance: {
      oneLine: 'Asia’s youngest state (2002) and ASEAN’s newest member (Oct 2025): half an island, living on oil savings and coffee.',
      government: 'Semi-presidential republic',
      currency: 'US dollar',
      languages: 'Tetum and Portuguese',
      joined: '2025 (11th member)',
    },
    land: {
      relief: ['A mountainous spine (Mount Ramelau)', 'Shares the island of Timor with Indonesia'],
      rivers: ['Short, seasonal rivers'],
      climate: ['Tropical savanna with a long dry season: drier than Indonesia’s western islands'],
      hazards: ['Drought in El Niño years', 'Landslides'],
    },
    grows: [{ item: 'Coffee (arabica)', where: [P('Ermera', -8.75, 125.4)], why: 'Shaded highland coffee; the main non-oil export.' }],
    resources: [
      {
        item: 'Oil & gas',
        where: [P('Bayu-Undan (Timor Sea)', -10.5, 126.6), P('Greater Sunrise', -9.6, 128.0)],
        note: 'The revenue goes into a sovereign Petroleum Fund. Bayu-Undan is running down.',
      },
    ],
    exports: [{ item: 'Oil & gas' }, { item: 'Coffee' }],
    imports: [{ item: 'Food (rice)' }, { item: 'Fuel' }, { item: 'Vehicles & machinery' }],
    sellsTo: [],
    buysFrom: ['IDN', 'CHN', 'SGP'],
    indiaLink: ['India announced a resident embassy in Dili (2023).', 'Development partnership projects.'],
    examHooks: [
      'The 2018 Timor Sea treaty with Australia: the first UNCLOS conciliation case.',
      'The newest member of ASEAN (2025).',
    ],
  },
];

export const COUNTRY_ATLAS_BY_ISO: Readonly<Record<string, CountryAtlas>> = Object.fromEntries(
  COUNTRY_ATLAS.map((c) => [c.iso3, c])
);

export const ATLAS_DRAFT_NOTE =
  'Draft: our own rankings of crops, minerals and goods are still to be checked against FAOSTAT, IBM and DGCI&S.';
