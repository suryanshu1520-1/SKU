import type { CoreSampleStrata } from '../../types/earthSystems';

/**
 * 4-Strata Core Sample Profiles (Tark Reasoning Engine §4 / Breakdown #5):
 * For key regions across India, clicking/tapping opens the vertical slice connecting:
 *   1. Land & Climate
 *   2. History & Evidence
 *   3. Polity & Constitutional Architecture (Art. 73, Art. 253, Entry 56, Entry 17, Art. 262, Sch V/VI, Art. 371)
 *   4. Economy & Trade Infrastructure
 */
export const INDIA_CORE_SAMPLES: CoreSampleStrata[] = [
  {
    id: 'cs_farakka_bengal',
    title: 'Farakka & Lower Ganga Delta',
    lat: 24.8,
    lon: 87.93,
    iso3: 'IND',
    governance_tags: {
      state_or_ut: 'West Bengal / Bihar border (Murshidabad–Malda)',
      schedule_area: 'None',
      river_tribunal: '1996 Ganga Water Treaty Joint Committee & 1972 Joint Rivers Commission (Art. 73 / Art. 253)',
      local_body_regime: 'West Bengal three-tier Panchayati Raj & Farakka Barrage Project Union statutory authority',
    },
    economy_tags: {
      major_crops: ['Aman & Boro Paddy', 'Jute', 'Mango (Malda)', 'Winter Pulses'],
      minerals_or_industry: ['NTPC Farakka STPS (2,100 MW)', 'Silk weaving (Murshidabad)', 'Inland river barge terminals'],
      nearest_port_or_corridor: 'National Waterway 1 (Prayagraj–Haldia) & Kolkata–Haldia Port Complex',
      source_ids: ['src_inland_waterways_nw1', 'src_ntpc_farakka_stps', 'src_farakka_treaty_1996'],
    },
    strata: {
      land_climate: {
        summary: 'Monsoon-dominated alluvial delta apex at the Bhagirathi–Padma bifurcation (Köppen Cwa / Aw border).',
        koppen_code: 'Cwa',
        koppen_note: 'Beck (2023) 0 °C rule / NCERT -3 °C note inapplicable above freezing lowlands; SW monsoon dumps >80% rain in Jun–Sep.',
        points: [
          'CWC 2024: the Ganga basin averages 581.75 BCM of water a year, most of it arriving in the monsoon.',
          'Over centuries the Ganga’s main flow shifted east into the Padma, leaving the Bhagirathi–Hooghly arm to decay.',
        ],
      },
      history_evidence: {
        summary: 'From Mauryan delta port Tamralipti through the August 1947 Radcliffe Partition bisecting Murshidabad and Khulna.',
        year_range: 'c. 268 BCE – 2026',
        evidence_refs: ['ev_pataliputra', 'ev_tamralipti', 'ev_murshidabad'],
        points: [
          '1947 Radcliffe Line split the undivided delta, leaving Farakka upstream in India and main Padma flow downstream in East Pakistan/Bangladesh.',
          '1975 Farakka Barrage commissioned; 5-year agreement of 5 Nov 1977; 1996 30-year treaty, which lapsed on 12 Dec 2026.',
        ],
      },
      polity_governance: {
        summary: 'Treaty-making is Union executive power (Art. 73 with Union List Entries 10 and 14); Art. 253 lets Parliament implement a treaty even on State List subjects such as water (Entry 17).',
        constitutional_provisions: ['Article 73 (Union executive power)', 'Union List Entries 10 and 14 (foreign affairs, treaties)', 'Article 253 (legislation to implement treaties)', 'State List Entry 17 (water)'],
        points: [
          'Article 253 lets Parliament enact laws to implement international agreements even on State List subjects, yet political consensus with West Bengal remains indispensable.',
          'The treaty’s Joint Committee records flows at Farakka and Hardinge Bridge (Art. IV); disputes it cannot settle go to the Joint Rivers Commission, set up in 1972 (Art. VII).',
        ],
        source_ids: ['src_farakka_treaty_1996', 'src_constitution_india_water', 'src_radcliffe_1947'],
      },
      economy_livelihood: {
        summary: 'Twin-bank dependence: Kolkata–Haldia Port & NW-1 navigation vs. southwest Bangladesh agriculture & Sundarbans salinity shield.',
        key_assets: ['Kolkata–Haldia Dock Complex', 'National Waterway 1 (1,620 km)', 'NTPC Farakka STPS (2,100 MW)', 'Gorai–Madhumati Fresh Recharge'],
        points: [
          '40,000-cusec Feeder Canal maintains Hooghly navigation draft and thermal cooling intakes.',
          'Reduced Padma dry-season head risks silt closure at the Gorai mouth, pushing salinity north toward Khulna and Bagerhat.',
        ],
        source_ids: ['src_inland_waterways_nw1', 'src_ntpc_farakka_stps', 'src_gorai_bangladesh_salinity'],
      },
    },
  },
  {
    id: 'cs_cauvery_south',
    title: 'Kaveri Basin (Kodagu to Thanjavur)',
    lat: 11.4,
    lon: 77.7,
    iso3: 'IND',
    governance_tags: {
      state_or_ut: 'Karnataka / Tamil Nadu / Kerala / Puducherry',
      schedule_area: 'None',
      river_tribunal: 'Cauvery Water Disputes Tribunal (2007) & Cauvery Water Management Authority (CWMA, 2018) under Art. 262 / ISWDA 1956',
      local_body_regime: 'Gram Panchayats & Urban Local Bodies (Bengaluru BBMP / Thanjavur Municipal Corporation)',
    },
    economy_tags: {
      major_crops: ['Kuruvai & Samba Delta Paddy', 'Sugarcane (Mandya)', 'Coffee & Pepper (Kodagu)'],
      minerals_or_industry: ['Bengaluru IT & Aerospace cluster', 'Tiruppur–Coimbatore textiles', 'Mettur hydro & agro-processing'],
      nearest_port_or_corridor: 'Chennai / Ennore / Karaikal Ports & Bengaluru–Chennai Industrial Corridor',
      source_ids: ['src_cwdt_sc_2018', 'src_cwc_2024_assessment', 'src_sagarmala_major_ports'],
    },
    strata: {
      land_climate: {
        summary: 'Asymmetric Peninsular watershed bridging Western Ghats SW Monsoon catch (Am) and Coromandel NE Monsoon delta (As).',
        koppen_code: 'As / Am',
        koppen_note: 'Classic UPSC contrast: Kodagu fills Jun–Sep (Am), whereas interior Mysuru sits in rain shadow (BSh/Aw) and coastal Tamil Nadu peaks Oct–Dec (As).',
        points: [
          'CWC 2024 basin availability: 26.53 BCM shared across Karnataka, Tamil Nadu, Kerala, and Puducherry.',
          'Steep granite escarpment yields hydroelectric drop at Shivasamudram before entering fertile delta alluvium.',
        ],
      },
      history_evidence: {
        summary: 'The Kallanai (Grand Anicut), traditionally dated to the Chola king Karikala, settled delta rice agriculture centuries before 1892/1924 Mysore–Madras agreements & 1956 Reorganisation.',
        year_range: 'c. 150 CE – 2018',
        evidence_refs: [],
        points: [
          'States Reorganisation Act 1956 merged Coorg (Kodagu) into Mysore/Karnataka, placing headwaters and main delta under rival state governments.',
          'Whether the 1924 Madras–Mysore agreement lapsed in 1974 was itself part of the dispute: Karnataka argued it had, Tamil Nadu that it had not.',
        ],
      },
      polity_governance: {
        summary: 'Article 262 Inter-State Water Disputes Tribunal framework + 2018 Supreme Court modification creating CWMA.',
        constitutional_provisions: ['Article 262 (Inter-State Water Adjudication)', 'Inter-State River Water Disputes Act 1956', 'Union List Entry 56', 'States Reorganisation Act 1956'],
        points: [
          'Supreme Court (16 Feb 2018) modified the 2007 award: Karnataka must deliver 177.25 TMC at Biligundlu; its share rose by 14.75 TMC (4.75 for Bengaluru drinking water, 10 from counting Tamil Nadu delta groundwater).',
          'Article 262 allows Parliament to exclude Supreme Court original jurisdiction once a Water Tribunal is notified under ISWDA 1956.',
        ],
        source_ids: ['src_cwdt_sc_2018', 'src_iswda_1956', 'src_constitution_india_water', 'src_states_reorg_1956'],
      },
      economy_livelihood: {
        summary: 'High-density urban/tech cluster (Bengaluru) & Mandya sugarcane competing directly with Thanjavur–Nagapattinam delta paddy.',
        key_assets: ['KRS & Kabini Reservoirs', 'Mettur Stanley Reservoir', 'Thanjavur Rice Granary', 'Bengaluru Urban Supply'],
        points: [
          'Single failed June–August SW monsoon cuts upstream releases, hitting summer Kuruvai sowing immediately.',
        ],
        source_ids: ['src_cwdt_sc_2018', 'src_cwc_2024_assessment'],
      },
    },
  },
  {
    id: 'cs_northeast_assam',
    title: 'Brahmaputra Valley & Shillong Shelf',
    lat: 26.15,
    lon: 91.75,
    iso3: 'IND',
    governance_tags: {
      state_or_ut: 'Assam & Meghalaya (Northeast Frontier)',
      schedule_area: 'Sixth Schedule',
      article_371: 'Articles 371A (Nagaland), 371B (Assam), 371C (Manipur), 371F (Sikkim), 371G (Mizoram), 371H (Arunachal Pradesh)',
      river_tribunal: 'Brahmaputra Board Act, 1980 & Transboundary Upper Siang / Yarlung Tsangpo hydrological coordination',
      local_body_regime: 'Sixth Schedule Autonomous District Councils (Bodoland, Karbi Anglong, Dima Hasao, Khasi–Jaintia–Garo)',
    },
    economy_tags: {
      major_crops: ['Assam Tea', 'Sali & Boro Rice', 'Jute', 'Arecanut & Ginger'],
      minerals_or_industry: ['Digboi–Numaligarh–Bongaigaon Petroleum', 'Morigaon Semiconductor OSAT', 'Subansiri Lower Hydro', 'Meghalaya Limestone'],
      nearest_port_or_corridor: 'National Waterway 2 (Sadiya–Dhubri) & Haldia/Chittagong Act East Corridor',
      source_ids: ['src_cwc_2024_assessment', 'src_states_reorg_1956', 'src_constitution_schedules_371'],
    },
    strata: {
      land_climate: {
        summary: 'Cenozoic foreland valley squeezed between rising Eastern Himalaya and uplifted Shillong Precambrian horst (Cwa / Cwb).',
        koppen_code: 'Cwa',
        koppen_note: 'Highest mean runoff basin in India (592.32 BCM, CWC 2024); Mawsynram–Cherrapunji sits on southern Shillong funnel escarpment.',
        points: [
          'Braided channels build Majuli island and generate severe seasonal silt-choked bank erosion.',
          'BIS IS 1893 places Northeast India squarely in Seismic Zone V (highest seismic factor Z = 0.36).',
        ],
      },
      history_evidence: {
        summary: 'Ahom riverine polity resisted Mughal advance along forested monsoon terrain before 1826 Yandabo integration & 1972 NE reorganisation.',
        year_range: 'c. 1228–1987',
        evidence_refs: [],
        points: [
          'Assam Accord (1985), Inner Line Permit (Bengal Eastern Frontier Regulation 1873) & state carvings reshaped NE administrative map.',
        ],
      },
      polity_governance: {
        summary: 'Special asymmetrical federalism: Sixth Schedule Autonomous District Councils & Article 371 special state provisions.',
        constitutional_provisions: ['Sixth Schedule (AMTM: Assam, Meghalaya, Tripura, Mizoram)', 'Articles 371A–371H Special Protections', 'Fifth Schedule Tribal Areas elsewhere in India', 'Art. 253 Border Agreements'],
        points: [
          'Sixth Schedule Autonomous Councils protect customary tribal land & resource governance in AMTM hills alongside Fifth Schedule protections elsewhere.',
          'Articles 371A (Nagaland), 371G (Mizoram), and 371B/C/F/H tailor Centre–State authority to Himalayan/hill frontiers.',
        ],
        source_ids: ['src_states_reorg_1956', 'src_constitution_india_water'],
      },
      economy_livelihood: {
        summary: 'Brahmaputra foothill tea estates, Digboi/Numaligarh oilfields, NW-2 river logistics, and Kaladan/Act East eastern gateway.',
        key_assets: ['Assam Tea Belt', 'National Waterway 2 (Sadiya–Dhubri)', 'Morigaon Semiconductor OSAT', 'Subansiri Lower Hydro'],
        points: [
          'Sloping well-drained acidic piedmont foothills sustain >50% of India’s total tea leaf output.',
        ],
        source_ids: ['src_cwc_2024_assessment', 'src_states_reorg_1956'],
      },
    },
  },
  {
    id: 'cs_delhi_ncr_doab',
    title: 'Delhi-NCR & Upper Ganga–Yamuna Doab',
    lat: 28.61,
    lon: 77.21,
    iso3: 'IND',
    governance_tags: {
      state_or_ut: 'NCT of Delhi / Haryana / Western Uttar Pradesh / Punjab',
      schedule_area: 'None',
      river_tribunal: 'Upper Yamuna River Board (1994 MoU) & Bhakra Beas Management Board (BBMB)',
      local_body_regime: 'Article 239AA Special NCT Legislature + CAQM Act 2021 Statutory Airshed Authority',
    },
    economy_tags: {
      major_crops: ['Kharif Paddy (MSP procured)', 'Rabi Wheat', 'Sugarcane (Western UP Doab)', 'Mustard'],
      minerals_or_industry: ['NCR Services, Auto & Electronics Manufacturing', 'Panipat Refinery', 'Custom Hiring Centres (CRM)'],
      nearest_port_or_corridor: 'Western Dedicated Freight Corridor (Dadri–JNPA) & Eastern Dedicated Freight Corridor',
      source_ids: ['src_prs_caqm_2021', 'src_pib_msp_2026', 'src_punjab_subsoil_act_2009'],
    },
    strata: {
      land_climate: {
        summary: 'Semi-arid alluvial foreland corridor wedged between the Aravalli Ridge and Himalayan foothills (Köppen BSh / Cwa border).',
        koppen_code: 'BSh / Cwa',
        koppen_note: 'Hot summer Loo winds followed by Jul–Sep monsoon and post-monsoon Oct–Nov shallow boundary-layer inversions (~1,200 m).',
        points: [
          'From October to mid-November, Delhi’s afternoon mixing layer shrinks from ~1,900 m to ~1,200 m while ventilation drops ~4-fold.',
          'NW–SE Himalayan foothills channel post-monsoon Punjab–Haryana air masses across the Upper Doab.',
        ],
      },
      history_evidence: {
        summary: 'Imperial corridor from Indraprastha and Tughlaqabad (1325) through Mughal Agra–Delhi to the 1911–1947 capital.',
        year_range: 'c. 1206 CE – Present',
        evidence_refs: ['ev_delhi_tughlaqabad', 'ev_agra_akbarabad'],
        points: [
          'Delhi–Yamuna–Aravalli bottleneck anchored the Delhi Sultanate (Barani, Ibn Battuta) and Mughal Agra–Delhi core.',
          '1960s Green Revolution tubewells and assured procurement locked Punjab–Haryana into a high-water rice–wheat rotation.',
        ],
      },
      polity_governance: {
        summary: 'Article 239AA asymmetric NCT federalism overlaid by the cross-state CAQM Act 2021 and 2009 Subsoil Water Acts.',
        constitutional_provisions: [
          'Article 239AA (Special status of NCT of Delhi — land, police, public order reserved to Union)',
          'CAQM Act, 2021 (superseding directions across Delhi, Haryana, Punjab, Rajasthan, UP)',
          'Punjab & Haryana Preservation of Subsoil Water Acts, 2009',
          'Article 21 (Supreme Court right to clean air)',
        ],
        points: [
          'Punjab and Haryana delayed paddy transplanting via 2009 Subsoil Water Acts to conserve groundwater, compressing the Oct–Nov harvest-to-wheat window.',
          'CAQM (2021) exercises binding regional jurisdiction over GRAP stages across five NCR-airshed jurisdictions.',
        ],
        source_ids: ['src_prs_caqm_2021', 'src_punjab_subsoil_act_2009', 'src_constitution_schedules_371'],
      },
      economy_livelihood: {
        summary: 'MSP-backed Green Revolution grain belt adjoining India’s largest urban service, logistics, and manufacturing cluster.',
        key_assets: ['Western & Eastern DFC Junction (Dadri)', 'Indira Gandhi International Cargo Hub', 'MSP Paddy–Wheat Procurement Grid', 'Panipat–Mathura Refineries'],
        points: [
          'Common paddy MSP (₹2,441/quintal in 2026–27) sustains rice dominance despite falling Doab water tables.',
          'Air pollution caused an estimated 1.36% of GDP output loss nationally in 2019, highest per capita in Delhi and Haryana.',
        ],
        source_ids: ['src_pib_msp_2026', 'src_liu_2022_jgr', 'src_lancet_ph_2021'],
      },
    },
  },
  {
    id: 'cs_chota_nagpur_singhbhum',
    title: 'Chota Nagpur Plateau & Singhbhum Mineral Belt',
    lat: 22.8,
    lon: 86.2,
    iso3: 'IND',
    governance_tags: {
      state_or_ut: 'Jharkhand (with adjacent Odisha & West Bengal mineral fringes)',
      schedule_area: 'Fifth Schedule',
      river_tribunal: 'Damodar Valley Corporation Act, 1948 & Subarnarekha Inter-State Multi-Purpose Project',
      local_body_regime: 'PESA Act 1996 (Provisions of the Panchayats Extension to Scheduled Areas) & Tribes Advisory Council',
    },
    economy_tags: {
      major_crops: ['Rainfed Kharif Paddy', 'Maize', 'Pulses', 'Lac & Tasar Silk'],
      minerals_or_industry: ['Singhbhum Iron Ore (Noamundi/Gua)', 'Jharia–Bokaro Coking Coal', 'Tata Steel Jamshedpur & Bokaro Steel', 'Jaduguda Uranium & Copper'],
      nearest_port_or_corridor: 'Haldia / Paradip Ports via South Eastern Railway & Eastern DFC Sonnagar–Dankuni',
      source_ids: ['src_gsi_mineral_belts', 'src_ibm_minerals_yearbook', 'src_ncert_india_people_economy'],
    },
    strata: {
      land_climate: {
        summary: 'Archean Precambrian Singhbhum craton & faulted Gondwana coal grabens under humid subtropical monsoon (Aw / Cwa).',
        koppen_code: 'Aw / Cwa',
        koppen_note: '1,200–1,450 mm monsoon rainfall drains radially via Damodar, Subarnarekha, and Koel–Brahmani valleys.',
        points: [
          'Gondwana Permo-Carboniferous fault troughs (Damodar valley) sit adjacent to Archean banded-hematite iron formations in West Singhbhum.',
          'Subarnarekha and Kharkai rivers converge at Sakchi (Jamshedpur), supplying perennial industrial process water.',
        ],
      },
      history_evidence: {
        summary: 'From Magadha–Kalinga iron-and-elephant forest frontiers to 1907–1911 TISCO Jamshedpur and 1948 DVC.',
        year_range: 'c. 300 BCE – 2000',
        evidence_refs: ['ev_pataliputra', 'ev_dhauli'],
        points: [
          'Ancient Magadha drew iron ores and timber from the Chota Nagpur–Singhbhum uplands southeast of Pataliputra.',
          '1907 Tata Iron & Steel site at Sakchi minimized transport cost by sitting between Jharia coking coal and Noamundi iron ore; Jharkhand carved out in 2000.',
        ],
      },
      polity_governance: {
        summary: 'Fifth Schedule Tribal Areas, PESA Act 1996 Gram Sabha safeguards, and Chota Nagpur Tenancy (CNT) Act 1908.',
        constitutional_provisions: [
          'Fifth Schedule (Scheduled Areas & Tribes Advisory Council in Jharkhand)',
          'PESA Act, 1996 (mandatory Gram Sabha consultation on land acquisition & minor minerals)',
          'Damodar Valley Corporation Act, 1948 (India’s first TVA-model multi-state river authority)',
          'States Reorganisation / Bihar Reorganisation Act, 2000',
        ],
        points: [
          'Fifth Schedule empowers the Governor to modify or restrict laws harming tribal land rights alongside CNT Act 1908 protections.',
          'MMDR Act 2015 District Mineral Foundation (DMF) trusts channel mining royalties back to affected Scheduled Area districts.',
        ],
        source_ids: ['src_constitution_schedules_371', 'src_states_reorg_1956'],
      },
      economy_livelihood: {
        summary: 'India’s "Ruhr" heavy metallurgical heartland uniting coking coal, hematite iron, flux limestone, and rail corridors.',
        key_assets: ['Jamshedpur & Bokaro Integrated Steel Plants', 'Jharia–Raniganj Coking Coal', 'Noamundi–Kiriburu Iron Mines', 'Subarnarekha–Damodar Rail Spine'],
        points: [
          'Co-location of bulky weight-losing iron ore (Singhbhum) and metallurgical coking coal (Jharia/Bokaro) within ~150 km anchors steel competitiveness.',
        ],
        source_ids: ['src_gsi_mineral_belts', 'src_ibm_minerals_yearbook', 'src_ncert_india_people_economy'],
      },
    },
  },
  {
    id: 'cs_odisha_mahanadi_delta',
    title: 'Odisha Coast & Mahanadi Delta',
    lat: 20.3,
    lon: 86.0,
    iso3: 'IND',
    governance_tags: {
      state_or_ut: 'Odisha (Coastal Mahanadi Delta & Eastern Ghats Interior)',
      schedule_area: 'Fifth Schedule',
      river_tribunal: 'Mahanadi Water Disputes Tribunal (2018) under Art. 262 / ISWDA 1956',
      local_body_regime: 'PESA Scheduled Areas in interior hills + OSDMA/Panchayat coastal cyclone evacuation chain',
    },
    economy_tags: {
      major_crops: ['Kharif & Dalua Delta Paddy', 'Groundnut', 'Pulses', 'Coastal Brackish Aquaculture'],
      minerals_or_industry: ['Paradip Port & Refinery', 'Talcher–Ib Valley Thermal Coal', 'Sukinda Chromite & Koraput Bauxite', 'Kalinganagar–Rourkela Steel'],
      nearest_port_or_corridor: 'Paradip & Dhamra Deepwater Ports / East Coast Dedicated Freight Corridor',
      source_ids: ['src_ibm_minerals_yearbook', 'src_sagarmala_major_ports', 'src_osdma_cyclone_resilience'],
    },
    strata: {
      land_climate: {
        summary: 'Prograding Bay of Bengal cuspate-arcuate delta flanked by Chilika Lagoon and discontinuous Eastern Ghats (Aw).',
        koppen_code: 'Aw',
        koppen_note: 'Direct Bay of Bengal cyclone landfall corridor (Oct–Nov & May) plus Jun–Sep SW monsoon peak discharge.',
        points: [
          'Flat coastal delta gradient and shallow Bay bathymetry amplify tropical cyclone storm surges across Puri, Kendrapara, and Jagatsinghpur.',
          'Hirakud Dam (1957) regulates upstream Mahanadi monsoon peaks entering the Cuttack delta apex.',
        ],
      },
      history_evidence: {
        summary: 'From Ashoka’s 261 BCE Kalinga Edicts at Dhauli to the 1999 Super Cyclone and 2013 Phailin transformation.',
        year_range: 'c. 261 BCE – Present',
        evidence_refs: ['ev_dhauli'],
        points: [
          'Dhauli Separate Rock Edicts mark Mauryan coastal incorporation of fertile Kalinga plains and Bay maritime ports.',
          'After ~10,000 deaths in the 1999 Super Cyclone, Odisha built OSDMA, >800 cyclone shelters, and community sirens—cutting Cyclone Phailin (2013) fatalities sharply via ~1 million evacuations.',
        ],
      },
      polity_governance: {
        summary: 'Dual coastal disaster governance (OSDMA / NDMA 2005) and upstream–downstream Mahanadi Tribunal (2018) with Fifth Schedule uplands.',
        constitutional_provisions: [
          'Article 262 & ISWDA 1956 (Mahanadi Water Disputes Tribunal constituted 2018 between Odisha & Chhattisgarh)',
          'Fifth Schedule & PESA 1996 (covering interior tribal districts: Koraput, Rayagada, Mayurbhanj, Sundargarh)',
          'Disaster Management Act, 2005 & OSDMA (1999 pioneer state authority)',
        ],
        points: [
          'Chhattisgarh upstream industrial barrages and Odisha delta ecology/Hirakud inflows sit before the Mahanadi Tribunal.',
          'Samatha judgment (1997) & Forest Rights Act (2006) govern bauxite mining clearances in Scheduled Fifth Schedule hills.',
        ],
        source_ids: ['src_mahanadi_tribunal_2018', 'src_osdma_cyclone_resilience', 'src_constitution_schedules_371'],
      },
      economy_livelihood: {
        summary: 'Mineral-export powerhouse linking Koraput bauxite, Sukinda chromite, and Talcher coal to Paradip–Dhamra bulk ports.',
        key_assets: ['Paradip Major Port (bulk coal/iron/POL)', 'Chilika Ramsar Brackish Lagoon', 'Bhitarkanika Mangrove Cyclone Shield', 'Rourkela & Kalinganagar Steel'],
        points: [
          'Bhitarkanika mangroves attenuate storm-surge wave energy along Kendrapara coast.',
        ],
        source_ids: ['src_ibm_minerals_yearbook', 'src_sagarmala_major_ports', 'src_imd_cyclone_atlas'],
      },
    },
  },
  {
    id: 'cs_deccan_vidarbha_mumbai',
    title: 'Konkan–Western Ghats–Deccan & Vidarbha Transect',
    lat: 19.9,
    lon: 75.8,
    iso3: 'IND',
    governance_tags: {
      state_or_ut: 'Maharashtra (Konkan littoral, Desh rain shadow, Marathwada & Vidarbha)',
      schedule_area: 'Fifth Schedule',
      article_371: 'Article 371(2) — Separate Development Boards for Vidarbha, Marathwada, and Rest of Maharashtra',
      river_tribunal: 'Godavari Water Disputes Tribunal (1979) & Krishna Water Disputes Tribunal (1973 / 2010)',
      local_body_regime: 'Maharashtra Zilla Parishads, Mumbai BMC, and Fifth Schedule PESA districts in Gadchiroli–Nandurbar–Palghar',
    },
    economy_tags: {
      major_crops: ['Cotton (Black Regur Soil)', 'Sugarcane (Western Maharashtra irrigated)', 'Soybean & Tur/Pulses', 'Alphonso Mango (Konkan)'],
      minerals_or_industry: ['Mumbai–Pune Financial, IT & Auto Corridor', 'JNPA Container Port', 'Chandrapur–Nagpur Coal & Thermal Belt'],
      nearest_port_or_corridor: 'JNPA (Nhava Sheva) / Mumbai Port & Samruddhi Mahamarg / Western DFC',
      source_ids: ['src_sagarmala_major_ports', 'src_gsi_mineral_belts', 'src_ncert_india_people_economy'],
    },
    strata: {
      land_climate: {
        summary: 'Sharpest peninsular climatic gradient: Cretaceous Deccan Trap basalts crossing from humid Konkan (Am) into rain-shadow Vidarbha–Marathwada (BSh / Aw).',
        koppen_code: 'Am / BSh / Aw',
        koppen_note: 'Western Ghats scarp drops >3,000 mm in Konkan before desiccating into 550–750 mm rain-shadow plateaus.',
        points: [
          'Weathering of Cretaceous Deccan flood basalts generated moisture-retentive black cotton soils (Vertisols / regur).',
          'Thal Ghat and Bhor Ghat passes link Mumbai’s deep natural harbor to the Deccan hinterland.',
        ],
      },
      history_evidence: {
        summary: 'From Satavahana–Daulatabad Deccan trade routes through 1661–1858 Bombay Presidency and 1956–1960 Maharashtra unification.',
        year_range: 'c. 1st century BCE – 1960',
        evidence_refs: ['ev_daulatabad_devagiri', 'ev_bombay_castle'],
        points: [
          'Daulatabad (Devagiri) sat atop the Godavari–Tapi upland crossroads connecting Konkan ports to Delhi.',
          'Bombay Presidency (1858 Crown transfer) and the 1853 Bombay–Thane railway integrated cotton-growing Berar/Vidarbha with global textile exports.',
        ],
      },
      polity_governance: {
        summary: 'Article 371(2) asymmetric regional boards addressing intra-state Marathwada–Vidarbha deficits alongside Krishna–Godavari tribunals.',
        constitutional_provisions: [
          'Article 371(2) (Governor’s special responsibility for equitable allocation across Vidarbha and Marathwada)',
          'Article 262 (Krishna & Godavari Water Disputes Tribunals)',
          'Bombay Reorganisation Act, 1960',
          'Fifth Schedule (tribal pockets in Gadchiroli, Melghat, Palghar)',
        ],
        points: [
          'Article 371(2) constitutionally embeds balanced regional expenditure between Konkan–Pune industrial hubs and rain-shadow Vidarbha–Marathwada.',
        ],
        source_ids: ['src_constitution_schedules_371', 'src_mahanadi_tribunal_2018', 'src_goi_act_1858'],
      },
      economy_livelihood: {
        summary: 'Stark urban-financial concentration at Mumbai–JNPA paired with black-soil cotton/soybean dryland farming inland.',
        key_assets: ['JNPA Nhava Sheva (India’s premier container gateway)', 'Mumbai Financial & Maritime Hub', 'Pune–Chakan Auto/IT Cluster', 'Wardha–Nagpur Logistics & Coal'],
        points: [
          'Rain-shadow variability exposes unirrigated Marathwada–Vidarbha cotton smallholders to monsoon breaks, contrasting with canal-irrigated Western Maharashtra cane.',
        ],
        source_ids: ['src_sagarmala_major_ports', 'src_gsi_mineral_belts', 'src_ncert_india_people_economy'],
      },
    },
  },
  {
    id: 'cs_kutch_thar_arid',
    title: 'Kutch & Thar Arid Frontier',
    lat: 24.5,
    lon: 71.0,
    iso3: 'IND',
    governance_tags: {
      state_or_ut: 'Gujarat (Kutch–Saurashtra) & Western Rajasthan (Marwar–Thar)',
      schedule_area: 'None',
      river_tribunal: 'Narmada Water Disputes Tribunal (1979) — Kutch & Saurashtra Gujarat Canal Share',
      local_body_regime: 'Border Area Development Programme (BADP) & Panchayati Raj institutions (1959 Nagaur origin)',
    },
    economy_tags: {
      major_crops: ['Cumin & Isabgol (Unjha–Barmer)', 'Cotton & Groundnut', 'Pearl Millet (Bajra)', 'Date Palm (Kutch)'],
      minerals_or_industry: ['Marine Salt (~75%+ India output)', 'Kutch Lignite & Barmer Crude Oil', 'Khavda Hybrid Solar–Wind Park', 'Kandla–Mundra Port Logistics'],
      nearest_port_or_corridor: 'Deendayal Port (Kandla) & Mundra Port / Western Dedicated Freight Corridor',
      source_ids: ['src_sagarmala_major_ports', 'src_ibm_minerals_yearbook', 'src_narmada_tribunal_1979'],
    },
    strata: {
      land_climate: {
        summary: 'Subtropical arid desert & saline tidal Rann mudflats under Hadley subsidence and Aravalli rain-parallel monsoon alignment (BWh / BSh).',
        koppen_code: 'BWh',
        koppen_note: '<250–400 mm/yr rainfall; SW monsoon winds blow parallel to the SW–NE Aravalli strike without forced orographic lift.',
        points: [
          'Luni ephemeral river drains the western Aravalli slopes into the saline Great Rann of Kutch tidal mudflats.',
          'Kutch sits in Seismic Zone V (2001 Bhuj Mw 7.7 intraplate thrust earthquake; 1819 Allah Bund scarp).',
        ],
      },
      history_evidence: {
        summary: 'Harappan maritime Dholavira and medieval Khambhat–Mandvi trade through 1947 western boundary demarcation.',
        year_range: 'c. 2600 BCE – Present',
        evidence_refs: ['ev_girnar', 'ev_khambhat_port', 'ev_surat_port'],
        points: [
          'Dholavira in the Rann of Kutch pioneered stone-lined stormwater harvesting reservoirs 4,500 years ago.',
          'Kutch and Cambay/Surat mariners piloted monsoon dhows to East Africa and Muscat before Kandla replaced Karachi after 1947.',
        ],
      },
      polity_governance: {
        summary: '1979 Narmada Tribunal canal engineering, Seismic Zone V building codes, and maritime Sir Creek boundary sensitivity.',
        constitutional_provisions: [
          'Article 262 & Narmada Water Disputes Tribunal Award (1979) delivering Sardar Sarovar water to Kutch Branch Canal',
          'Indira Gandhi Canal (Harike Beas–Sutlej transfer) irrigating Thar districts (Ganganagar–Bikaner–Jaisalmer)',
          '73rd Constitutional Amendment / Balwantrai Mehta Panchayati Raj roots (inaugurated at Nagaur, Rajasthan, 1959)',
        ],
        points: [
          'Inter-basin transfers from Narmada and Sutlej–Beas transformed arid pastoral peripheries into irrigated cotton–oilseed zones.',
        ],
        source_ids: ['src_narmada_tribunal_1979', 'src_constitution_india_water', 'src_gsi_mineral_belts'],
      },
      economy_livelihood: {
        summary: 'Deep-draft western port gateway (Kandla–Mundra), marine salt pans, Barmer hydrocarbons, and utility-scale solar–wind parks.',
        key_assets: ['Deendayal Port (Kandla) & Mundra Port', 'Khavda Renewable Energy Park (30 GW target)', 'Barmer Mangala Oilfield & Pachpadra Refinery', 'Rann Marine Salt Works'],
        points: [
          'Deendayal (Kandla) was developed after 1947 to replace Karachi as Northwest India’s primary bulk import/export port.',
        ],
        source_ids: ['src_sagarmala_major_ports', 'src_ibm_minerals_yearbook', 'src_gsi_mineral_belts'],
      },
    },
  },
  {
    id: 'cs_kashmir_ladakh_himalaya',
    title: 'Kashmir Valley & Ladakh Trans-Himalaya',
    lat: 34.1,
    lon: 76.0,
    iso3: 'IND',
    governance_tags: {
      state_or_ut: 'UT of Jammu & Kashmir and UT of Ladakh',
      schedule_area: 'None',
      river_tribunal: 'Indus Waters Treaty (1960; placed in abeyance by India in April 2025)',
      local_body_regime: 'LAHDC Act, 1997 (Leh & Kargil Autonomous Hill Development Councils) & J&K Reorganisation Act, 2019',
    },
    economy_tags: {
      major_crops: ['Pampore Saffron (Karewa soils)', 'Kashmir Apples & Walnuts', 'Basmati & Valley Paddy', 'Ladakh Apricots & Barley'],
      minerals_or_industry: ['Run-of-River Hydro (Kishenganga, Ratle, Baglihar, Dul Hasti)', 'Pashmina & Handloom', 'Zoji La / Atal Tunnel All-Weather Logistics'],
      nearest_port_or_corridor: 'NH-44 Banihal–Srinagar–Zoji La–Leh Strategic Corridor & Udhampur–Srinagar–Baramulla Rail Link',
      source_ids: ['src_iwt_1960_and_2025', 'src_lahdc_act_1997', 'src_ncert_india_physical'],
    },
    strata: {
      land_climate: {
        summary: 'Intermontane Pir Panjal Karewa basin (Cfb / Dfb) contrasting sharply with rain-shadowed high-altitude cold desert Ladakh (BWk).',
        koppen_code: 'Dfb / BWk',
        koppen_note: 'Pir Panjal blocks most summer SW monsoon moisture; winter Western Disturbances supply essential snowpack for Upper Indus tributaries.',
        points: [
          'Karewas are Pleistocene fluvio-lacustrine clay-silt terraces along the Jhelum, uniquely suited to saffron cultivation.',
          'Zoji La (3,528 m) separates humid alpine Kashmir from arid rain-shadowed Dras–Kargil–Leh.',
        ],
      },
      history_evidence: {
        summary: 'From Kushan–Gandhara Silk Road mountain corridors (Shahbazgarhi, Kashmir Smast) to 1947 accession and 1960 Indus Treaty.',
        year_range: 'c. 268 BCE – 2025',
        evidence_refs: ['ev_shahbazgarhi', 'ev_kabul_khyber_subah'],
        points: [
          'Karakoram–Pamir passes connected Kashmir and Ladakh to Central Asian Silk Road oases at Kashgar and Yarkand.',
          '1960 Indus Waters Treaty allocated Western Rivers (Indus, Jhelum, Chenab) predominantly to Pakistan while permitting Indian run-of-river hydro and non-consumptive use.',
        ],
      },
      polity_governance: {
        summary: 'UT reorganisation (2019), elected Ladakh Hill Councils (LAHDC 1997), and 2025 Indus Waters Treaty abeyance.',
        constitutional_provisions: [
          'Jammu & Kashmir Reorganisation Act, 2019 (creating UT of J&K with legislature and UT of Ladakh without legislature)',
          'LAHDC Act, 1997 (statutory Autonomous Hill Development Councils for Leh and Kargil)',
          'Indus Waters Treaty (1960; placed in abeyance by India in April 2025)',
        ],
        points: [
          'April 2025 abeyance of the Indus Waters Treaty alters constraints on storage and sediment flushing across Chenab and Jhelum hydro projects.',
        ],
        source_ids: ['src_iwt_1960_and_2025', 'src_lahdc_act_1997'],
      },
      economy_livelihood: {
        summary: 'High-value temperate horticulture, Karewa saffron, Changthang pashmina, and strategic Himalayan run-of-river hydropower.',
        key_assets: ['Karewa Saffron Belts (Pampore)', 'Baglihar–Salal–Kishenganga Hydro Cascade', 'Zoji La & Z-Morh All-Weather Tunnels', 'Puga Geothermal Potential'],
        points: [
          'All-weather tunnel connectivity (Z-Morh, Zoji La, USBRL rail) cuts winter snow isolation across high mountain passes.',
        ],
        source_ids: ['src_iwt_1960_and_2025', 'src_ncert_india_physical', 'src_cwc_2024_assessment'],
      },
    },
  },
  {
    id: 'cs_sundarbans_bengal_estuary',
    title: 'Sundarbans Mangrove Estuary & Hooghly Mouth',
    lat: 21.95,
    lon: 88.85,
    iso3: 'IND',
    governance_tags: {
      state_or_ut: 'West Bengal (South & North 24 Parganas)',
      schedule_area: 'None',
      river_tribunal: '1996 Ganga Water Treaty (Farakka–Padma salinity linkage) & CRZ Notification 2019',
      local_body_regime: 'Sundarban Development Board + CRZ-I Ecologically Sensitive Area & Biosphere Reserve Governance',
    },
    economy_tags: {
      major_crops: ['Salt-tolerant Aman Paddy', 'Betel Leaf', 'Brackish Shrimp & Mud-crab Aquaculture', 'Wild Apiary Honey'],
      minerals_or_industry: ['Haldia Dock & Petrochemical Complex', 'Sagar Deep-Sea Port Proposal', 'Ecotourism & Mangrove Blue Carbon'],
      nearest_port_or_corridor: 'Haldia Dock Complex / Kolkata Port & NW-1–Indo-Bangladesh Protocol Waterway',
      source_ids: ['src_crz_notification_2019', 'src_unesco_sundarbans_bengal', 'src_sagarmala_major_ports'],
    },
    strata: {
      land_climate: {
        summary: 'Subsiding tide-dominated Holocene mangrove delta at the seaward edge of the Ganga–Brahmaputra–Meghna basin (Aw).',
        koppen_code: 'Aw',
        koppen_note: 'Daily 3–5 m macro-tidal range interacts with Bay of Bengal cyclone surges (Aila 2009, Amphan 2020) and relative sea-level rise.',
        points: [
          'Sundarbans tidal creeks rely on upstream upland freshwater (Hooghly via Farakka Feeder Canal; Gorai via Padma) to balance dry-season marine salinity.',
          'Halophytic Sundari (Heritiera fomes) and Rhizophora mangroves sequester high intertidal blue carbon while binding deltaic silt.',
        ],
      },
      history_evidence: {
        summary: 'From ancient port Tamralipti through 1770–1858 colonial embankment reclamation and 1947 Radcliffe estuarine division.',
        year_range: 'c. 268 BCE – Present',
        evidence_refs: ['ev_tamralipti', 'ev_fort_william_calcutta', 'ev_khulna'],
        points: [
          'British colonial revenue reclamation cleared northern Sundarbans islands behind 3,500 km of earthen embankments (bunds).',
          '1947 Radcliffe Line divided the continuous mangrove forest ~40% in India (West Bengal) and ~60% in East Pakistan / Bangladesh.',
        ],
      },
      polity_governance: {
        summary: 'Coastal Regulation Zone (CRZ-I) protection, UNESCO Biosphere / Tiger Reserve law, and transboundary Indo-Bangladesh ecological diplomacy.',
        constitutional_provisions: [
          'Environment (Protection) Act, 1986 & CRZ Notification, 2019 (strict CRZ-I mangrove protection)',
          'Wildlife (Protection) Act, 1972 (Sundarbans Tiger Reserve & National Park)',
          'Article 73 / 253 Indo-Bangladesh Protocol on Inland Water Transit & Trade (PIWTT)',
        ],
        points: [
          'Embankment maintenance requires balancing tidal sediment accretion against premature poldering that accelerates relative land subsidence.',
        ],
        source_ids: ['src_crz_notification_2019', 'src_unesco_sundarbans_bengal', 'src_radcliffe_1947'],
      },
      economy_livelihood: {
        summary: 'Fragile embankment-protected paddy–fishery livelihoods coupled with Haldia–Sagar maritime logistics and blue-carbon conservation.',
        key_assets: ['Haldia Dock Complex', 'Sundarbans UNESCO Biosphere Reserve', 'Indo-Bangladesh PIWTT Coastal Creek Route', 'Sagar Island Gateway'],
        points: [
          'Mangrove buffer zones absorb cyclone wind and wave surge energy protecting Kolkata’s southern hinterland.',
        ],
        source_ids: ['src_unesco_sundarbans_bengal', 'src_sagarmala_major_ports', 'src_gorai_bangladesh_salinity'],
      },
    },
  },
];

export function findNearestCoreSample(lat: number, lon: number, iso3: string | null): CoreSampleStrata | null {
  if (iso3 !== 'IND') return null;
  let best: CoreSampleStrata | null = null;
  let bestDist = Infinity;
  for (const cs of INDIA_CORE_SAMPLES) {
    const d = Math.hypot(lat - cs.lat, lon - cs.lon);
    if (d < bestDist) {
      bestDist = d;
      best = cs;
    }
  }
  // Only a nearby slice is honest context; a click in Kashmir must not get the Farakka sample
  return best && bestDist <= 4 ? best : null;
}
