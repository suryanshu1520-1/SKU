import type { PredictionAnswerEntry } from '../../../types/earthSystems';

export type { PredictionAnswerEntry };

/**
 * Prediction answer keys for Lessons (Families 3–12), Sparks, and Lens Prompts.
 * Keys here are spread into PREDICTION_ANSWERS in reasoningEngine.ts.
 * Must NOT collide with existing keys in reasoningEngine.ts (ans_farakka_*, ans_cauvery_*, ans_air_*).
 */
export const LESSON_PREDICTION_ANSWERS: Record<string, PredictionAnswerEntry> = {
  // === Family 3: Chokepoints — Hormuz ===
  ans_hormuz_break_strait: {
    nodeId: 'node_hormuz_strait',
    truthSummary:
      'Closing the Strait of Hormuz (~39 km wide) immediately halts ~20% of global petroleum liquids and ~20% of global LNG trade (Qatar), hitting India’s Gulf crude imports and GCC remittance corridors.',
    misconceptionConceptId: 'cp_hormuz',
    gapExplanation:
      'Chabahar lies outside Hormuz on the Gulf of Oman, and pipelines (East–West / Habshan–Fujairah) bypass only a fraction of Gulf exports. Only closing the Strait of Hormuz itself triggers the dual crude + LNG supply shock.',
  },
  ans_hormuz_chabahar_pin: {
    pin: [25.29, 60.64],
    matchNote: 'Your pin lands near Chabahar (Iran) on the Gulf of Oman, outside the Strait of Hormuz.',
    truthSummary:
      'Shahid Beheshti terminal at Chabahar (25.29°N, 60.64°E) sits on the Makran coast of the Gulf of Oman — outside the Strait of Hormuz and ~72 km west of Gwadar.',
    misconceptionConceptId: 'cp_hormuz',
    gapExplanation:
      'Look east of the Strait of Hormuz along Iran’s Makran coast facing the Arabian Sea / Gulf of Oman, not inside the Persian Gulf.',
  },

  // === Family 4: Empires — Ashoka's Edicts ===
  ans_ashoka_kalinga_pin: {
    pin: [20.19, 85.84],
    matchNote: 'Your pin is near Dhauli / Kalinga (coastal Odisha), where Separate Rock Edicts record the 261 BCE war.',
    truthSummary:
      'Dhauli (20.19°N, 85.84°E) and Jaugada in coastal Odisha (ancient Kalinga) carry Ashoka’s Separate Edicts after the 261 BCE conquest described in Major Rock Edict XIII.',
    misconceptionConceptId: 'river-floodplain',
    gapExplanation:
      'Kalinga lay on the Mahanadi–coastal Odisha plain connecting Magadha to the Peninsular east coast, not in the upper Ganga plain or deep south.',
  },
  ans_ashoka_trade_corridor: {
    nodeId: 'node_ashoka_uttarapatha_dakshinapatha',
    truthSummary:
      'Removing the Uttarapatha–Dakshinapatha overland & riverine corridors fractures how Pataliputra connected to Gandhara (Shahbazgarhi), Saurashtra (Girnar), and Deccan gold-bearing Suvarnagiri (Maski).',
    misconceptionConceptId: 'monsoon',
    gapExplanation:
      'Mauryan authority followed trunk trade routes and nuclear resource zones rather than filling continuous surveyed borders; severing the trunk corridors isolates the distant edict clusters.',
  },

  // === Family 5: Lines on the Map — Radcliffe 1947 ===
  ans_radcliffe_punjab_line: {
    line: [
      [32.27, 75.40],
      [31.72, 74.58],
      [31.59, 74.58],
      [31.01, 74.56],
      [30.38, 73.95],
      [29.98, 73.85],
    ],
    lineToleranceDeg: 1.2,
    matchNote: 'Your traced boundary closely follows the 1947 Radcliffe Line from Pathankot/Gurdaspur between Amritsar and Lahore down to Ferozepur–Fazilka.',
    truthSummary:
      'The Punjab Radcliffe Award (17 Aug 1947) ran from Gurdaspur/Pathankot south-west between Lahore (Pakistan) and Amritsar (India), along the Sutlej past Ferozepur headworks to the Bahawalpur border.',
    misconceptionConceptId: 'river-floodplain',
    gapExplanation:
      'Note that Radcliffe awarded three eastern tehsils of Gurdaspur to India (creating India’s land corridor to J&K) and split Lahore from Amritsar across the Bari Doab.',
  },
  ans_radcliffe_headworks: {
    nodeId: 'node_radcliffe_canal_headworks',
    truthSummary:
      'Partition placed upper Indus tributary headworks (Madhopur on Ravi, Ferozepur on Sutlej) inside India while feeding vast canal colonies in Pakistani West Punjab — forcing the 1948–1960 dispute resolved by the Indus Waters Treaty.',
    misconceptionConceptId: 'river-floodplain',
    gapExplanation:
      'The boundary itself was fixed in August 1947, but what broke the integrated irrigation economy was separating upstream river headworks in East Punjab from downstream canal commands in West Punjab.',
  },

  // === Family 6: Hazards & Resilience — Odisha Cyclones ===
  ans_odisha_cyclone_track: {
    line: [
      [12.5, 92.5],
      [15.2, 89.2],
      [17.6, 86.8],
      [19.3, 85.0],
      [20.3, 86.6],
    ],
    lineToleranceDeg: 3.0,
    matchNote: 'Your track captures the classic north-westward Bay of Bengal steering path into the Odisha coast.',
    truthSummary:
      'Post-monsoon Bay of Bengal cyclones (Oct–Nov, like 1999 Super Cyclone at Paradip and 2013 Phailin at Gopalpur) form over warm (>27 °C) central/Andaman waters and steer north-west toward the concave Odisha–Andhra coast.',
    misconceptionConceptId: 'tropical-cyclone',
    gapExplanation:
      'Tropical cyclones require Coriolis force (>5°N) and warm Bay of Bengal waters (>27 °C), steering north-westward across the central Bay into Odisha rather than moving west-to-east from the Arabian Sea.',
  },
  ans_odisha_paradip_pin: {
    pin: [20.27, 86.67],
    matchNote: 'Your pin lands near Paradip / Jagatsinghpur on the Mahanadi delta coast, epicentre of the October 1999 landfall.',
    truthSummary:
      'The 29 October 1999 Odisha Super Cyclone (~260 km/h winds, 5–7 m surge) made landfall near Paradip (20.27°N, 86.67°E) across the low-lying Mahanadi–Devi delta.',
    misconceptionConceptId: 'haz_nio_cyclones',
    gapExplanation:
      'Look along Odisha’s central Mahanadi delta coastline (Paradip/Ersama, ~20.3°N, 86.7°E), where low elevation amplified the 1999 storm surge.',
  },

  // === Family 7: Where Industry Sits — Jamshedpur Steel ===
  ans_jamshedpur_site_pin: {
    pin: [22.80, 86.20],
    matchNote: 'Your pin sits right in the Sakchi / Jamshedpur triangle at the Subarnarekha–Kharkai confluence.',
    truthSummary:
      'Jamshedpur (22.80°N, 86.20°E) sits at the weight-losing raw-material triangle: Noamundi/Gorumahisani iron ore to the south, Jharia coking coal to the north, Subarnarekha–Kharkai river water on-site, and rail to Kolkata port.',
    misconceptionConceptId: 'continentality',
    gapExplanation:
      'Integrated blast-furnace steel is weight-losing (needing ~1.6 t iron ore + ~0.8 t coking coal + limestone + water per tonne of steel), pulling it to the Jharkhand–Odisha mineral triangle rather than coastal metro markets alone.',
  },
  ans_jamshedpur_coking_coal: {
    nodeId: 'node_jamshedpur_jharia_coal',
    truthSummary:
      'Prime Gondwana coking coal from Jharia/Bokaro in the Damodar basin is the critical metallurgical input; without it, Indian blast furnaces must import seaborne coking coal from Australia via Paradip/Haldia.',
    misconceptionConceptId: 'plate-IN',
    gapExplanation:
      'While iron ore is abundant across Singhbhum–Keonjhar, domestic metallurgical coking coal is heavily concentrated in the Damodar valley (Jharia), making it the tightest domestic bottleneck.',
  },

  // === Family 8: Food & the Farm — Punjab's Rice Trap ===
  ans_punjab_remove_msp: {
    nodeId: 'node_punjab_msp_procurement',
    truthSummary:
      'Removing open-ended MSP procurement + free power removes the guaranteed price floor that keeps ~3 million hectares of semi-arid Punjab under water-intensive paddy instead of maize, cotton, or pulses.',
    misconceptionConceptId: 'crop-rice',
    gapExplanation:
      'Canal networks and fertile alluvium predate the rice trap; what locks farmers into monsoon paddy despite falling water tables is zero-risk assured FCI procurement at MSP paired with unmetered tubewell power.',
  },
  ans_punjab_paddy_months: {
    months: [6, 7, 8, 9, 10],
    matchNote: 'Exact match: Punjab’s Kharif paddy season runs from June transplanting through October harvest.',
    truthSummary:
      'Paddy is a Kharif crop in Punjab: transplanted in June (regulated by the 2009 Subsoil Water Act), grown through July–September monsoon/tubewell irrigation, and harvested in October–early November.',
    misconceptionConceptId: 'crop-wheat',
    gapExplanation:
      'Remember Punjab’s double-crop cycle: June–October is Kharif paddy, while November–April is Rabi wheat.',
  },

  // === Family 9: People on the Move — 1947 Partition Migration ===
  ans_partition_punjab_flow: {
    line: [
      [31.42, 73.08],
      [31.55, 74.34],
      [31.63, 74.87],
      [31.33, 75.58],
      [30.90, 75.85],
      [28.61, 77.21],
    ],
    lineToleranceDeg: 1.5,
    matchNote: 'Your line tracks the primary Punjab Partition migration axis connecting Lyallpur–Lahore–Amritsar–Jalandhar–Delhi.',
    truthSummary:
      'The 1947 Punjab population exchange concentrated along the Grand Trunk Road and North Western Railway corridor linking central West Punjab (Lyallpur, Lahore) through Amritsar and Jalandhar toward Delhi.',
    misconceptionConceptId: 'river-floodplain',
    gapExplanation:
      'Mass 1947 movement in Punjab followed the pre-existing rail and Grand Trunk Road trunk axis between the Chenab/Ravi canal colonies and East Punjab/Delhi, rather than crossing the high Himalaya or Thar desert.',
  },
  ans_partition_lahore_amritsar_pin: {
    pin: [31.60, 74.60],
    matchNote: 'Your pin marks the Lahore–Amritsar twin-city crossing (Wagah–Attari), the densest corridor of the August–November 1947 exodus.',
    truthSummary:
      'The ~50 km corridor between Lahore (31.55°N, 74.34°E) and Amritsar (31.63°N, 74.87°E) saw the largest concentration of rail, foot-kafila, and road refugee crossings in August–November 1947.',
    misconceptionConceptId: 'river-floodplain',
    gapExplanation:
      'Look along the central Bari Doab between Lahore and Amritsar (~31.6°N, 74.6°E), where the pre-1947 main rail line crossed the new Radcliffe border.',
  },

  // === Family 10: Changing Climate — Sundarbans & Sea-Level Rise ===
  ans_sundarbans_sediment_budget: {
    indiaShareRange: [55, 75],
    truthSummary:
      'In a sinking delta, 55–75% of long-term resilience must come from natural fluvial sediment accretion + mangrove root trapping rather than static concrete embankments alone, which starve islands of silt and fail under storm surges.',
    misconceptionConceptId: 'tides-deltas',
    gapExplanation:
      'Concrete polders without upland sediment and mangrove buffer accelerate channel scour and submergence; sustainable delta defence relies predominantly on sediment delivery and living mangrove accretion.',
  },
  ans_sundarbans_mangrove_shield: {
    nodeId: 'node_sundarbans_mangrove_belt',
    truthSummary:
      'Clearing the mangrove fringe strips away wave-energy attenuation and root-bound peat accretion, exposing outer islands (Sagar, Ghoramara) and Kolkata’s southern approaches directly to Bay of Bengal storm surges.',
    misconceptionConceptId: 'biome-14',
    gapExplanation:
      'While global sea-level rise sets the baseline, the mangrove belt is the immediate local bio-shield that traps silt and breaks cyclone surge energy.',
  },

  // === Family 11: The Federal Map — States Reorganisation ===
  ans_federal_andhra_1953_pin: {
    pin: [15.83, 78.04],
    matchNote: 'Your pin sits in coastal/Rayalaseema Andhra (Kurnool capital of Andhra State, 1 Oct 1953).',
    truthSummary:
      'Andhra State (capital Kurnool, 15.83°N, 78.04°E) was carved out of Madras State on 1 October 1953 following Potti Sriramulu’s fast, precipitating the States Reorganisation Commission (1953–1955).',
    misconceptionConceptId: 'orographic-rain',
    gapExplanation:
      'Look in Telugu-speaking Andhra (Rayalaseema / Coastal Andhra, Kurnool ~15.8°N, 78.0°E), which split from Tamil-majority Madras Presidency in 1953 before merging with Telangana in 1956.',
  },
  ans_federal_art3_parliament: {
    nodeId: 'node_federal_article3_parliament',
    truthSummary:
      'Under Articles 3 and 4, Parliament can redraw state boundaries or create new states by simple majority without a Constitutional Amendment under Art. 368 — State Legislature views are sought but are non-binding.',
    misconceptionConceptId: 'bloc-saarc',
    gapExplanation:
      'Unlike rigid federations (e.g., US) where state consent is mandatory, India’s Constitution vests boundary-redrawing power in Union Parliament under Art. 3 & 4 ("an indestructible Union of destructible states").',
  },

  // === Family 12: Ports & Power at Sea — Indian Ocean Ports ===
  ans_ports_sabang_pin: {
    pin: [5.89, 95.32],
    matchNote: 'Your pin is at Sabang (Weh Island, Aceh), ~90 nautical miles from Great Nicobar at the Malacca entrance.',
    truthSummary:
      'Sabang (5.89°N, 95.32°E) on Sumatra’s northern tip sits directly opposite India’s Great Nicobar Island, commanding the northern gateway into the Strait of Malacca.',
    misconceptionConceptId: 'cp_malacca',
    gapExplanation:
      'Look at the north-western tip of Sumatra (Aceh, ~5.9°N, 95.3°E) immediately south-east of Great Nicobar, guarding the western mouth of Malacca.',
  },
  ans_ports_malacca_choke: {
    nodeId: 'node_ports_malacca_bottleneck',
    truthSummary:
      'Disrupting the Strait of Malacca (~2.8 km narrowest channel at Phillips Channel) forces East Asian energy and trade to detour ~1,000+ km south via Sunda or Lombok–Makassar straits, driving port investments in Gwadar, Kyaukpyu, and Sabang.',
    misconceptionConceptId: 'cp_malacca',
    gapExplanation:
      'Hambantota and Colombo are transshipment hubs along the main lane, whereas the Strait of Malacca itself is the chokepoint driving alternative overland/maritime bypass corridors.',
  },

  // === Lens Prompts (lensPrompts.ts) ===
  ans_lens_land_himalaya: {
    pin: [28.0, 86.9],
    matchNote: 'Your pin is on the Central/Eastern Himalaya collision front (Nepal–Tibet suture zone).',
    truthSummary:
      'The Indian Plate (~50 mm/yr northward) collides with Eurasia along the 2,400 km Himalayan arc, creating crust ~70 km thick under Tibet and active thrust faults (MHT) across the front.',
    misconceptionConceptId: 'convergent',
    gapExplanation:
      'Drop your pin along the high Himalayan collision belt (~28°N, 87°E) where the Indian Plate underthrusts Eurasia.',
  },
  ans_lens_rain_ghats: {
    pin: [14.5, 74.8],
    matchNote: 'Your pin sits on the windward Western Ghats scarp capturing intense June–September orographic rain.',
    truthSummary:
      'Moist Arabian Sea SW monsoon winds hit the steep ~900–1,500 m Western Ghats wall, dropping >2,500–4,000 mm on the Konkan–Malabar windward side while leaving the leeward Deccan plateau semi-arid.',
    misconceptionConceptId: 'orographic-rain',
    gapExplanation:
      'Target the coastal windward escarpment along western Karnataka/Maharashtra (~14.5°N, 74.8°E), not the dry leeward interior.',
  },
  ans_lens_rain_tamil_nadu: {
    months: [10, 11, 12],
    matchNote: 'Exact match: Tamil Nadu’s Coromandel coast receives its peak rainfall in October–December during the NE monsoon.',
    truthSummary:
      'Situated in the SW monsoon rain shadow of the Western Ghats, Tamil Nadu receives ~48% of its annual rainfall during October–December when NE retreating winds pick up Bay of Bengal moisture.',
    misconceptionConceptId: 'exception-tamil-nadu-winter-rain',
    gapExplanation:
      'Unlike most of India (June–September peak), coastal Tamil Nadu peaks in October–December under the North-East monsoon.',
  },
  ans_lens_ocean_somali: {
    months: [6, 7, 8, 9],
    matchNote: 'Exact match: the Somali Current flows northeastward with intense cold upwelling during June–September.',
    truthSummary:
      'Driven by the cross-equatorial Findlater (Somali) Jet during the SW monsoon (June–September), the Somali Current reverses northeastward and triggers cold coastal upwelling off Somalia and Oman.',
    misconceptionConceptId: 'ocean-gyre',
    gapExplanation:
      'The Somali Current reverses seasonally: northeastward with strong upwelling in June–September (SW monsoon) and southwestward in December–February (NE monsoon).',
  },
  ans_lens_rivers_ganga: {
    pin: [24.8, 87.9],
    matchNote: 'Your pin lands near the Ganga–Hooghly–Padma bifurcation apex at Farakka.',
    truthSummary:
      'Just downstream of Rajmahal Hills near Farakka (24.8°N, 87.9°E), the Ganga splits into the Bhagirathi–Hooghly distributary (West Bengal) and the main Padma stem (Bangladesh).',
    misconceptionConceptId: 'river-floodplain',
    gapExplanation:
      'Look at the apex of the Bengal delta around Farakka/Murshidabad (~24.8°N, 87.9°E) where the Hooghly branches south off the Ganga.',
  },
  ans_lens_biomes_mangrove: {
    pin: [21.9, 89.0],
    matchNote: 'Your pin is in the Sundarbans mangrove biome across the Ganga–Brahmaputra–Meghna tidal delta.',
    truthSummary:
      'Biome 14 (Mangroves) thrives in low-energy, brackish tidal deltas such as the Sundarbans (~21.9°N, 89.0°E), where halophytic roots trap silt and buffer cyclone storm surges.',
    misconceptionConceptId: 'biome-14',
    gapExplanation:
      'Place your pin along the tidal Bengal delta coast (~21.9°N, 89.0°E), home to the world’s largest mangrove forest.',
  },
  ans_lens_history_khyber: {
    pin: [34.09, 71.14],
    matchNote: 'Your pin marks the Khyber Pass across the Spin Ghar / Hindu Kush saddle linking Kabul to Peshawar.',
    truthSummary:
      'The Khyber Pass (34.09°N, 71.14°E, ~1,070 m) pierces the arid Spin Ghar range between the Kabul river basin and the Peshawar–Indus plain, serving as the primary historical gateway into northern India.',
    misconceptionConceptId: 'convergent',
    gapExplanation:
      'Look along the Pakistan–Afghanistan frontier west of Peshawar (~34.1°N, 71.1°E), where the Khyber corridor cuts through the Hindu Kush foothills.',
  },
};
