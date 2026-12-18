import type { FollowOnTopicSpec } from '../../../types/earthSystems';

/**
 * Complete 40 Follow-on Topics across all 12 Lesson Families
 * (matching docs/globe/GLOBE_DEPTH_ROADMAP.md §2 1-to-1).
 * Every source_id resolves in SOURCES (sources.ts / sourcesLessons.ts).
 */
export const FOLLOW_ON_TOPICS: readonly FollowOnTopicSpec[] = [
  // === 1. shared_water (4) ===
  {
    id: 'fo_indus_waters_treaty',
    family: 'shared_water',
    title: 'Indus Waters Treaty (in abeyance since 2025)',
    coords: [32.73, 74.86],
    signature_interaction: 'Allocate Eastern vs Western river tributaries and break upstream run-of-the-river projects',
    key_dates: '1948 stoppage · 19 Sep 1960 Treaty · April 2025 Indian abeyance',
    summary:
      'World Bank–brokered 1960 treaty allocating Sutlej, Beas, and Ravi to India and Indus, Jhelum, and Chenab to Pakistan with limited Indian run-of-the-river hydro rights; placed in abeyance by India in April 2025.',
    source_ids: ['src_iwt_1960_text', 'src_radcliffe_punjab_1947', 'src_constitution_india_water'],
  },
  {
    id: 'fo_teesta_basin',
    family: 'shared_water',
    title: 'Teesta River Sharing (Sikkim–Bengal–Bangladesh)',
    coords: [26.72, 88.43],
    signature_interaction: 'Shade winter lean-season flow deficit vs monsoon GLOF flood surge',
    key_dates: '1983 ad-hoc split · 2011 draft accord · Oct 2023 South Lhonak GLOF',
    summary:
      'Glacial-fed Brahmaputra tributary vital for northern West Bengal (Gajoldoba) and northwestern Bangladesh (Dalia) winter boro rice, stalled by federal State–Centre consensus under Art. 253 politics.',
    source_ids: ['src_cwc_teesta_mahadayi', 'src_constitution_india_water', 'src_icimod_hkh_glaciers_2023'],
  },
  {
    id: 'fo_mahadayi_tribunal',
    family: 'shared_water',
    title: 'Mahadayi (Mandovi) Inter-State Tribunal',
    coords: [15.55, 74.18],
    signature_interaction: 'Compare Western Ghats Kalasa–Banduri inter-basin diversion vs Goa estuarine salinity',
    key_dates: '2010 Tribunal · 14 Aug 2018 Final Award · 2020 Gazette notification',
    summary:
      'Art. 262 ISWDA dispute pitting Karnataka’s Hubballi–Dharwad drinking-water diversion from Kalasa–Banduri nallas against Goa’s Mandovi mangrove ecology and salinity.',
    source_ids: ['src_cwc_teesta_mahadayi', 'src_iswda_1956', 'src_constitution_india_water'],
  },
  {
    id: 'fo_brahmaputra_dams',
    family: 'shared_water',
    title: 'Brahmaputra (Yarlung Tsangpo–Siang) Dams',
    coords: [29.42, 95.33],
    signature_interaction: 'Break the Namcha Barwa Great Bend vs downstream monsoon catchment runoff',
    key_dates: '2006 India–China Expert Level Mechanism · 2020–25 Medog / Upper Siang projects',
    summary:
      'Although China’s Medog project sits at the 2,200 m Namcha Barwa gorge, ~65–70% of annual Brahmaputra flow forms south of the Himalaya inside Arunachal and Assam, shifting risk to dry-season sediment and sudden releases.',
    source_ids: ['src_mowr_brahmaputra_siang', 'src_cwc_2024_assessment'],
  },

  // === 2. air_and_season (2) ===
  {
    id: 'fo_kolkata_winter_smog',
    family: 'air_and_season',
    title: 'Kolkata Winter Smog',
    coords: [22.57, 88.36],
    signature_interaction: 'Shade Dec–Jan inversion months along the lower Indo-Gangetic outflow',
    key_dates: 'Dec–Jan annual coastal inversion · 2019 NCAP city action plan',
    summary:
      'Polluted air drifting southeast down the Gangetic trough collides with Bay of Bengal sea-breeze convergence and night-time inversions, spiking Kolkata PM2.5 in December–January without nearby crop burning.',
    source_ids: ['src_wbpcb_kolkata_smog', 'src_ojha_2020_scirep', 'src_pib_ncap_2024'],
  },
  {
    id: 'fo_southeast_asian_haze',
    family: 'air_and_season',
    title: 'Southeast Asian Transboundary Haze',
    coords: [1.35, 103.82],
    signature_interaction: 'Toggle positive IOD / El Niño phase to trigger Sumatra–Kalimantan peatland smoke plumes',
    key_dates: '1997–98 & 2015 severe El Niño haze · 2002 ASEAN Haze Agreement (2015 full ratification)',
    summary:
      'El Niño and positive IOD droughts dry drained Indonesian peatlands, allowing plantation fires to blanket Singapore and Malaysia under seasonal monsoon winds.',
    source_ids: ['src_asean_haze_agreement', 'src_climategov_iod_2020'],
  },

  // === 3. chokepoints (4) ===
  {
    id: 'fo_malacca_dilemma',
    family: 'chokepoints',
    title: 'Malacca Dilemma',
    coords: [1.43, 102.89],
    signature_interaction: 'Close the 2.8 km Phillips Channel and trace detours via Sunda and Lombok straits',
    key_dates: '2003 "Malacca Dilemma" coinage · 2001 Andaman & Nicobar Command',
    summary:
      'Carries ~25–30% of global seaborne trade and ~80% of China’s oil imports through a 2.8 km channel, motivating CPEC, Myanmar pipelines, and Kra/Lombok alternatives.',
    source_ids: ['src_eia_hormuz_2024', 'src_mea_quad_anc_2024', 'src_cpec_gwadar_official'],
  },
  {
    id: 'fo_red_sea_2023_24',
    family: 'chokepoints',
    title: 'Red Sea & Bab el-Mandeb Crisis (2023–24)',
    coords: [12.58, 43.33],
    signature_interaction: 'Break Bab el-Mandeb and reroute container ships around the Cape of Good Hope',
    key_dates: 'Nov 2023–2024 Houthi maritime attacks · +10–14 day Cape detour',
    summary:
      'Disrupted ~29 km Bab el-Mandeb gateway forced Europe–Asia container vessels around Africa, raising freight insurance and delaying Indian engineering/basmati exports.',
    source_ids: ['src_unctad_maritime_2024', 'src_eia_hormuz_2024'],
  },
  {
    id: 'fo_suez_2021',
    family: 'chokepoints',
    title: 'Suez Canal Blockage (2021)',
    coords: [30.02, 32.58],
    signature_interaction: 'Block the 193-km single-lane southern Suez cut for 6 days',
    key_dates: '1869 opening · 23–29 March 2021 Ever Given grounding',
    summary:
      'Six-day grounding stalled 400+ ships carrying ~12% of world trade, demonstrating how single-vessel incidents cascade through global just-in-time supply chains.',
    source_ids: ['src_sca_suez_2021', 'src_eia_hormuz_2024'],
  },
  {
    id: 'fo_panama_drought',
    family: 'chokepoints',
    title: 'Panama Canal El Niño Drought (2023–24)',
    coords: [9.08, -79.68],
    signature_interaction: 'Switch ENSO dial to El Niño and watch Gatun Lake freshwater lockage limits drop',
    key_dates: '1914 opening · 2023–24 Gatun Lake drought cutting daily transits from ~36 to ~22',
    summary:
      'Unlike sea-level Suez, Panama’s locks consume ~200 million litres of freshwater from Gatun Lake per ship—turning El Niño rainfall deficits into a maritime chokepoint.',
    source_ids: ['src_unctad_maritime_2024', 'src_eia_hormuz_2024', 'src_wmo_pr_dec2026'],
  },

  // === 4. empires (3) ===
  {
    id: 'fo_chola_sea_power',
    family: 'empires',
    title: 'Chola Sea Power & Srivijaya Expedition',
    coords: [10.78, 79.13],
    signature_interaction: 'Trace Nagapattinam–Kedah monsoon sailings backed by Thanjavur inscriptions',
    key_dates: '985–1014 CE Rajaraja I · 1025 CE Rajendra I Srivijaya/Kadaram expedition',
    summary:
      'Thanjavur temple epigraphy and Kaveri delta agrarian wealth financed Rajendra Chola I’s 1025 CE naval raid across the Bay of Bengal to secure Malacca–Song China trade.',
    source_ids: ['src_sastri_chola_1955', 'src_cwdt_sc_2018'],
  },
  {
    id: 'fo_mughal_frontier_passes',
    family: 'empires',
    title: 'Mughal Frontier Passes & Subah Network',
    coords: [34.09, 71.14],
    signature_interaction: 'Drop pins on Khyber, Bolan, and Surat linking Central Asian horses to Agra/Delhi',
    key_dates: '1526 Panipat · 1595 Ain-i-Akbari subahs · 1605–1707 empire zenith',
    summary:
      'Mughal power rested on holding the Kabul–Khyber–Lahore–Agra military corridor (warhorse supply) and the Surat–Sonargaon silver-textile trade spine.',
    source_ids: ['src_habib_mughal_atlas_1982'],
  },
  {
    id: 'fo_vijayanagara_doab',
    family: 'empires',
    title: 'Vijayanagara & the Raichur Doab',
    coords: [15.34, 76.46],
    signature_interaction: 'Locate Hampi on the Tungabhadra granite gorge and trace Bhatkal horse imports',
    key_dates: '1336 founding · 1509–1529 Krishnadevaraya · 1565 Talikota',
    summary:
      'Anchored in defensive granite outcrops along the Tungabhadra with anicut-fed tank irrigation, Vijayanagara contested the fertile Krishna–Tungabhadra Raichur Doab and Konkan cavalry ports.',
    source_ids: ['src_stein_vijayanagara_1989'],
  },

  // === 5. lines_on_map (4) ===
  {
    id: 'fo_mcmahon_line',
    family: 'lines_on_map',
    title: 'McMahon Line (1914)',
    coords: [27.58, 91.87],
    signature_interaction: 'Draw the 890-km Himalayan watershed crest line from Bhutan to Isu Razi Pass',
    key_dates: '24–25 March 1914 Simla Exchange · 1962 conflict',
    summary:
      'Drawn along the high Himalayan crest watershed across Arunachal Pradesh at the 1914 Simla Conference; India treats it as the settled international boundary, disputed by Beijing.',
    source_ids: ['src_simla_1914_mcmahon'],
  },
  {
    id: 'fo_2015_enclave_exchange',
    family: 'lines_on_map',
    title: '2015 India–Bangladesh Enclave Exchange (LBA)',
    coords: [26.32, 89.05],
    signature_interaction: 'Compare Cooch Behar–Rangpur chitmahal fragments before and after 31 July 2015',
    key_dates: '1974 Indira–Mujib LBA · 2011 Protocol · 100th Constitutional Amendment (2015)',
    summary:
      'Resolved 162 colonial-era feudal enclaves (111 Indian enclaves to Bangladesh, 51 Bangladeshi enclaves to India) via the Constitution (100th Amendment) Act, 2015.',
    source_ids: ['src_mea_lba_2015'],
  },
  {
    id: 'fo_sir_creek',
    family: 'lines_on_map',
    title: 'Sir Creek Tidal Boundary Dispute',
    coords: [23.85, 68.2],
    signature_interaction: 'Compare thalweg (mid-channel) vs eastern-bank claims across shifting tidal mudflats',
    key_dates: '1914 Bombay Govt Resolution · 1968 Kutch Tribunal Award · UNCLOS EEZ stakes',
    summary:
      'Disputed 96-km tidal estuary between Gujarat and Sindh: shifting channels affect not just marshland but the maritime Exclusive Economic Zone baseline in the Arabian Sea.',
    source_ids: ['src_mea_sir_creek'],
  },
  {
    id: 'fo_kalapani_boundary',
    family: 'lines_on_map',
    title: 'Kalapani / Mahakali Tri-Junction',
    coords: [30.22, 80.9],
    signature_interaction: 'Drop pins on competing headstream interpretations of the 1816 Treaty of Sugauli',
    key_dates: '4 March 1816 Treaty of Sugauli (Art. 5) · 2020 cartographic dispute',
    summary:
      'Treaty of Sugauli fixed the Kali (Mahakali) river as Nepal’s western border, leaving India and Nepal contesting which glacial headstream (Kalapani springs vs Limpiyadhura) marks the true origin.',
    source_ids: ['src_sugauli_1816_kalapani'],
  },

  // === 6. hazards (4) ===
  {
    id: 'fo_nepal_2015_quake',
    family: 'hazards',
    title: 'Nepal Gorkha Earthquake (2015)',
    coords: [28.23, 84.73],
    signature_interaction: 'Pin the M7.8 Main Himalayan Thrust rupture and Kathmandu lacustrine basin resonance',
    key_dates: '25 April 2015 (M7.8) · 12 May 2015 aftershock (M7.3)',
    summary:
      'Shallow thrust slip along the locked Main Himalayan Thrust (~45 mm/yr India–Eurasia convergence) shook ancient lake sediments beneath Kathmandu, killing ~9,000.',
    source_ids: ['src_usgs_nepal_2015', 'src_pb2002_morvel'],
  },
  {
    id: 'fo_kerala_2018_floods',
    family: 'hazards',
    title: 'Kerala Floods (August 2018)',
    coords: [10.1, 76.5],
    signature_interaction: 'Shade Aug 2018 rainfall anomaly (+164%) across short, steep Western Ghats rivers',
    key_dates: '1–19 August 2018 (+164% excess monsoon rain)',
    summary:
      'Extreme SW monsoon orographic cloudbursts over steep Periyar, Pamba, and Chalakudy catchments coincided with full reservoirs across 35+ dams, inundating low-lying Kuttanad.',
    source_ids: ['src_cwc_kerala_2018', 'src_ncert_physical_ch12'],
  },
  {
    id: 'fo_joshimath_subsidence',
    family: 'hazards',
    title: 'Joshimath Land Subsidence (2022–23)',
    coords: [30.56, 79.56],
    signature_interaction: 'Inspect ancient moraine/landslide debris slope above the Main Central Thrust',
    key_dates: '1976 Mishra Committee · Jan 2023 ISRO NRSC rapid subsidence alert',
    summary:
      'Built on unconsolidated glacial/landslide debris near the Main Central Thrust, unlined drainage seepage and slope loading triggered rapid ground cracking in Chamoli.',
    source_ids: ['src_ndma_joshimath_2023'],
  },
  {
    id: 'fo_wayanad_2024_landslide',
    family: 'hazards',
    title: 'Wayanad Debris-Flow Landslides (2024)',
    coords: [11.49, 76.16],
    signature_interaction: 'Trigger >570 mm 48-hour monsoon burst over saturated Western Ghats laterite slope',
    key_dates: '30 July 2024 Mundakkai–Chooralmala debris flow',
    summary:
      'Extreme 48-hour SW monsoon rainfall saturated deep weathered lateritic soil on steep Western Ghats escarpments, unleashing a long-runout debris flow down the Chaliyar headwaters.',
    source_ids: ['src_gsi_wayanad_2024'],
  },

  // === 7. industry (3) ===
  {
    id: 'fo_gujarat_petrochemicals',
    family: 'industry',
    title: 'Gujarat Coastal Refining & Petrochemical Belt',
    coords: [22.47, 70.06],
    signature_interaction: 'Pin Jamnagar–Vadinar–Dahej deep-draft terminals receiving Hormuz crude',
    key_dates: '1999 Jamnagar refinery commissioning · 2009 Dahej PCPIR',
    summary:
      'Unlike inland coal-based steel, coastal refineries at Jamnagar and Dahej sit on deep-draft Gulf of Kutch/Khambhat moorings receiving West Asian crude and LNG at minimal transport cost.',
    source_ids: ['src_gujarat_petrochem_gidb', 'src_ppac_india_crude_2025'],
  },
  {
    id: 'fo_bengaluru_it',
    family: 'industry',
    title: 'Bengaluru Footloose IT & R&D Cluster',
    coords: [12.97, 77.59],
    signature_interaction: 'Contrast zero raw-material haulage against IISc/HAL talent and 1991 STPI earth stations',
    key_dates: '1909 IISc · 1976 Electronics City · 1991 STPI Bengaluru satellite uplink',
    summary:
      'High-value software is transport-cost-neutral: mild plateau climate, public-sector aerospace/electronics talent (HAL, BEL, IISc), and 1991 STPI telecom links built an agglomeration cluster.',
    source_ids: ['src_meity_bengaluru_it'],
  },
  {
    id: 'fo_gulf_remittances_kerala',
    family: 'industry',
    title: 'Gulf Remittances → Kerala Economy',
    coords: [10.85, 76.27],
    signature_interaction: 'Trace Kochi/Kozhikode labour links to GCC oil-boom construction and services',
    key_dates: '1973 oil shock labour boom · 2024 ~8.9M GCC Indian diaspora',
    summary:
      'Post-1973 Gulf petrodollar construction absorbed skilled/semi-skilled Kerala labour, transforming Malabar and Travancore housing, education, and banking—though shifting recently toward UP and Bihar.',
    source_ids: ['src_rbi_remittances_2024', 'src_mea_nri_gulf_2024'],
  },

  // === 8. food_and_farm (3) ===
  {
    id: 'fo_millets_deccan',
    family: 'food_and_farm',
    title: 'Millets (Jowar, Bajra, Ragi) in the Deccan',
    coords: [17.68, 75.9],
    signature_interaction: 'Overlay Western Ghats rain shadow (400–700 mm) on C4 millet resilience',
    key_dates: '2018 National Year of Millets · 2023 UN International Year of Millets',
    summary:
      'Behind the Western Ghats rain shadow, Solapur–Vijayapura–Marathwada soils receive 400–700 mm erratic rain suited to deep-rooted C4 jowar and bajra rather than paddy or sugarcane.',
    source_ids: ['src_icar_millets_deccan', 'src_ncert_physical_ch12'],
  },
  {
    id: 'fo_tea_assam',
    family: 'food_and_farm',
    title: 'Tea in the Assam Valley',
    coords: [27.47, 94.91],
    signature_interaction: 'Match acidic Brahmaputra terraces + 200+ cm rain with colonial plantation geography',
    key_dates: '1823 Robert Bruce wild Assam tea · 1838 Wastelands Rules · >50% of Indian tea',
    summary:
      'Upper Assam’s gently sloping acidic (pH 4.5–5.5) terraces drain heavy 200–300 cm monsoon downpours without waterlogging, turning colonial land grants into India’s largest tea belt.',
    source_ids: ['src_tea_board_assam'],
  },
  {
    id: 'fo_elnino_food_prices',
    family: 'food_and_farm',
    title: 'El Niño & Global Food Prices (2023–24)',
    coords: [13.75, 100.5],
    signature_interaction: 'Turn Phase Dial to El Niño and track Asian rice export bans & global price spikes',
    key_dates: 'July 2023 India non-basmati rice export ban · 2023–24 El Niño',
    summary:
      'Strong 2023–24 El Niño dryness across South and Southeast Asia tightened rice and sugar output, prompting export restrictions in India that lifted FAO global rice prices ~20%.',
    source_ids: ['src_fao_elnino_food_2024', 'src_imd_monsoon_2023'],
  },

  // === 9. people_moving (3) ===
  {
    id: 'fo_bihar_punjab_labour',
    family: 'people_moving',
    title: 'Bihar → Punjab Seasonal Farm & Industrial Labour',
    coords: [25.6, 85.13],
    signature_interaction: 'Trace Gangetic rail corridors linking eastern labour surplus to Green Revolution belts',
    key_dates: '1970s post-Green Revolution flows · 2016–17 Economic Survey ~9M annual migrants',
    summary:
      'Low agrarian wage density in flood-prone north Bihar/eastern UP feeds seasonal transplanting and harvest migration into Punjab, Haryana, Delhi NCR, and industrial Gujarat/Maharashtra.',
    source_ids: ['src_economic_survey_migration_2017', 'src_regsus_2026'],
  },
  {
    id: 'fo_gulf_diaspora',
    family: 'people_moving',
    title: 'India–GCC Labour & Diaspora Corridor',
    coords: [25.2, 55.27],
    signature_interaction: 'Compare 1970s Kerala origin vs 2020s UP/Bihar/Rajasthan Gulf blue-collar shift',
    key_dates: '1973 oil boom · 1990 Gulf War airlift · 2024 ~8.9M GCC Indians',
    summary:
      'Roughly 8.9 million Indians reside in the six GCC states (led by ~3.56M in UAE and ~2.46M in Saudi Arabia), creating deep bilateral consular, aviation, and remittance interdependence.',
    source_ids: ['src_mea_nri_gulf_2024', 'src_rbi_remittances_2024'],
  },
  {
    id: 'fo_rohingya_displacement',
    family: 'people_moving',
    title: 'Rohingya Displacement Across the Naf River',
    coords: [21.18, 92.18],
    signature_interaction: 'Inspect Rakhine–Cox’s Bazar terrain bottleneck and Bhasan Char delta island exposure',
    key_dates: '1982 Myanmar Citizenship Law · Aug 2017 exodus · 2024 >970,000 refugees',
    summary:
      'Over 970,000 Rohingya displaced from northern Rakhine across the Naf River live in hillside/delta camps around Cox’s Bazar and Bhasan Char, exposed to monsoon landslides and cyclones.',
    source_ids: ['src_unhcr_rohingya_2024'],
  },

  // === 10. changing_climate (3) ===
  {
    id: 'fo_himalayan_glaciers',
    family: 'changing_climate',
    title: 'Hindu Kush Himalaya Glacier Melt & GLOFs',
    coords: [27.91, 88.19],
    signature_interaction: 'Replay the October 2023 South Lhonak GLOF cascade down the Teesta valley',
    key_dates: '2010–19 65% faster mass loss · 4 Oct 2023 South Lhonak GLOF',
    summary:
      'ICIMOD HI-WISE (2023) documents accelerating HKH glacier retreat and >200 dangerous moraine-dammed glacial lakes—exemplified by Sikkim’s South Lhonak GLOF destroying Chungthang dam.',
    source_ids: ['src_icimod_hkh_glaciers_2023', 'src_cwc_teesta_mahadayi'],
  },
  {
    id: 'fo_maldives_atolls',
    family: 'changing_climate',
    title: 'Maldives Coral Atolls & Sea-Level Rise',
    coords: [4.17, 73.51],
    signature_interaction: 'Raise sea level +1 m to test low coral atoll overwash and freshwater lens loss',
    key_dates: '1987 tidal flooding · 2004 tsunami · AR6 small-island vulnerability',
    summary:
      'With ~1.5 m mean elevation across 1,192 coral islands, the Maldives faces saltwater intrusion into thin freshwater lenses and reef-bleaching erosion, driving raised-island reclamation like Hulhumale.',
    source_ids: ['src_maldives_ipcc_atoll', 'src_ipcc_ar6_slr_srocc'],
  },
  {
    id: 'fo_heatwaves_plains',
    family: 'changing_climate',
    title: 'Heatwaves & Wet-Bulb Stress of the Plains',
    coords: [26.91, 75.78],
    signature_interaction: 'Shade March–June pre-monsoon heat anomalies across Thar–Indo-Gangetic plains',
    key_dates: 'March–April 2022 heatwave · May 2024 >47–49 °C North India',
    summary:
      'Dry pre-monsoon anticyclones drive >45 °C spikes in Rajasthan/Delhi (hitting wheat grain-filling in March), while irrigated Indo-Gangetic humidity pushes dangerous wet-bulb stress.',
    source_ids: ['src_imd_heatwaves_plains_2024', 'src_ipcc_ar6_slr_srocc'],
  },

  // === 11. federal_map (3) ===
  {
    id: 'fo_schedule_5_6_areas',
    family: 'federal_map',
    title: 'Fifth & Sixth Schedule Autonomous Areas',
    coords: [25.57, 91.89],
    signature_interaction: 'Compare Fifth Schedule TAC/PESA (Central belt) vs Sixth Schedule ADCs (AMTM Northeast)',
    key_dates: '1950 Constitutional adoption · 1996 PESA Act · 2003 Bodoland Territorial Council',
    summary:
      'Fifth Schedule covers 10 peninsular states with Governor/TAC oversight and PESA; Sixth Schedule grants legislative, judicial, and tax powers to Autonomous District Councils in Assam, Meghalaya, Tripura, and Mizoram.',
    source_ids: ['src_constitution_art3_art371', 'src_states_reorg_1956'],
  },
  {
    id: 'fo_article_371_provisions',
    family: 'federal_map',
    title: 'Article 371 (371A–371J) Asymmetric Federalism',
    coords: [25.67, 94.11],
    signature_interaction: 'Pin states from Maharashtra/Gujarat (371) to Nagaland (371A), Sikkim (371F) & Karnataka (371J)',
    key_dates: '1956 7th Amendment (371) · 1962 Nagaland (371A) · 2012 Kalyana-Karnataka (371J)',
    summary:
      'Tailors Indian federalism to regional history and terrain—protecting customary law and land ownership in Nagaland/Mizoram while mandating development boards for Vidarbha, Marathwada, and Kalyana-Karnataka.',
    source_ids: ['src_constitution_art3_art371', 'src_states_reorg_1956'],
  },
  {
    id: 'fo_delimitation_freeze',
    family: 'federal_map',
    title: 'Lok Sabha Delimitation & 1971 Census Freeze',
    coords: [28.61, 77.21],
    signature_interaction: 'Compare northern vs southern fertility transition against 1971-frozen seat shares',
    key_dates: '1976 42nd Amendment · 2001 84th Amendment freeze until post-2026 census',
    summary:
      'The 42nd and 84th Amendments froze state-wise Lok Sabha seat totals on 1971 Census counts so southern states stabilizing population early would not lose parliamentary representation.',
    source_ids: ['src_eci_delimitation_1976_2002', 'src_constitution_art3_art371'],
  },

  // === 12. ports_and_power (4) ===
  {
    id: 'fo_instc_corridor',
    family: 'ports_and_power',
    title: 'INSTC (International North–South Transport Corridor)',
    coords: [27.18, 56.28],
    signature_interaction: 'Trace Mumbai → Bandar Abbas/Chabahar → Caspian Sea → Astrakhan → St Petersburg',
    key_dates: '2000 St Petersburg Agreement · 2002 entry into force · 2024 Chabahar 10-yr pact',
    summary:
      '7,200-km ship–rail–road corridor linking western India through Iran and the Caspian basin to Russia and Eurasia, cutting transit distance/time versus the Suez–Rotterdam maritime loop.',
    source_ids: ['src_mea_instc_imec_2023', 'src_mea_chabahar_2024'],
  },
  {
    id: 'fo_imec_corridor',
    family: 'ports_and_power',
    title: 'IMEC (India–Middle East–Europe Corridor)',
    coords: [24.45, 54.37],
    signature_interaction: 'Trace Mundra/JNPA → Fujairah → Saudi–Jordan rail → Haifa → Piraeus',
    key_dates: '9 Sep 2023 New Delhi G20 MoU',
    summary:
      'Ship-to-rail corridor announced at the 2023 New Delhi G20 linking Indian west-coast ports via UAE, Saudi Arabia, Jordan, and Israel to Europe, alongside clean-hydrogen and subsea cable links.',
    source_ids: ['src_mea_instc_imec_2023'],
  },
  {
    id: 'fo_quad_ipmda',
    family: 'ports_and_power',
    title: 'Quad & Indo-Pacific Maritime Domain Awareness',
    coords: [13.0, 80.3],
    signature_interaction: 'Overlay satellite RF-tracking across dark-shipping routes around Indian Ocean chokepoints',
    key_dates: '2007/2017 Quad · 2022 Tokyo IPMDA launch · 2024 Wilmington expansion to Indian Ocean',
    summary:
      'Quad (India, US, Japan, Australia) pools commercial satellite data via IFC-IOR Gurugram to help Indian Ocean and Pacific states detect dark vessels, IUU fishing, and grey-zone pressure.',
    source_ids: ['src_mea_quad_anc_2024'],
  },
  {
    id: 'fo_andaman_command',
    family: 'ports_and_power',
    title: 'Andaman & Nicobar Command (Six & Ten Degree Channels)',
    coords: [11.67, 92.74],
    signature_interaction: 'Inspect Great Nicobar & Port Blair positioning across Malacca’s western approaches',
    key_dates: 'Oct 2001 ANC established · 2022–24 Great Nicobar transshipment & airfield upgrades',
    summary:
      'India’s only integrated tri-service command stretches >700 km north–south parallel to Myanmar and Sumatra, directly overlooking the Six Degree Channel into the Strait of Malacca.',
    source_ids: ['src_mea_quad_anc_2024', 'src_mea_indonesia_sabang_2018'],
  },
];
