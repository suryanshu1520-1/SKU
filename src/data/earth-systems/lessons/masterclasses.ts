import type { LessonMasterclassSpec } from '../../../types/earthSystems';

/**
 * 12 Masterclass specs — one per lesson family flagship.
 * Each extends the flagship's Mains prompt with a structured answer scaffold
 * and a deterministic 1 / 3 / 7-day spaced-recall schedule.
 */
export const ALL_MASTERCLASSES: Readonly<Record<string, LessonMasterclassSpec>> = {
  lesson_farakka: {
    lesson_id: 'lesson_farakka',
    family: 'shared_water',
    mains_prompt: {
      question:
        'With the 1996 Ganga Water Treaty lapsing in December 2026, examine how monsoon hydrology, Partition geography, and India’s constitutional federal architecture jointly shape renewal negotiations at Farakka. (150 words)',
      word_limit: 150,
      key_points: [
        'Lean-season squeeze (1 Jan–31 May): flow falls from ~1,07,500 to ~61,000 cusecs, triggering <75,000 sharing bands and <50,000 emergency consultations.',
        '1947 Radcliffe Partition placed Farakka in Murshidabad (India) while the main Padma channel runs into Bangladesh.',
        'Twin-bank stakes: Kolkata–Haldia Port draft, NW-1, and 2,100 MW NTPC Farakka STPS vs Padma–Gorai freshwater salinity barrier in Khulna/Sundarbans.',
        'Constitutional power: Art. 73 + Union List Entries 10 & 14 (treaty-making) and Art. 253 override State List Entry 17.',
      ],
      model_structure: [
        'Intro (20w): Note the Dec 2026 expiry of the 30-year 1996 treaty governing the Jan–May lean season at Farakka.',
        'Hydrology & History (45w): Link monsoon seasonality (61,000 cusecs late-April trough) with 1947 Radcliffe separation of Murshidabad from East Bengal.',
        'Polity & Economy Trade-off (65w): Contrast Art. 73/253 Union treaty authority against West Bengal state stakes (Kolkata draft, NW-1, NTPC) and Bangladesh’s Gorai–Sundarbans salinity shield.',
        'Way Forward (20w): Basin-wide storage, sediment/climate data sharing, and JRC renewal framework.',
      ],
    },
    recall_schedule_days: [1, 3, 7],
    recall_prompts: [
      {
        day: 1,
        question: 'In which months does Farakka flow drop below 75,000 cusecs, and who gets the 35,000-cusec guarantee?',
        key_points: ['March–mid-May', 'Alternate 10-day periods between India and Bangladesh from 11 Mar to 10 May'],
        linked_node_id: 'node_ganga_runoff',
      },
      {
        day: 3,
        question: 'What happens downstream if Farakka Barrage’s 40,000-cusec Feeder Canal diversion stops?',
        key_points: ['Kolkata/Haldia siltation and NW-1 lock/NTPC intake fail', 'Padma–Gorai freshwater flow and Khulna salinity buffer improve'],
        linked_node_id: 'node_farakka_barrage',
      },
      {
        day: 7,
        question: 'Contrast Art. 253 (Farakka) with Art. 262 (Kaveri) in resolving water disputes.',
        key_points: ['Art. 253 implements international treaties over State List Entry 17', 'Art. 262 + ISWDA 1956 adjudicate inter-State rivers'],
        linked_node_id: 'node_farakka_1996_treaty',
      },
    ],
  },

  lesson_delhi_air: {
    lesson_id: 'lesson_delhi_air',
    family: 'air_and_season',
    mains_prompt: {
      question:
        'Delhi’s air is worst every November. Explain how weather, farm economics and law combine to cause this, and assess why the Commission for Air Quality Management has only partly solved it. (150 words)',
      word_limit: 150,
      key_points: [
        'Necessary meteorological lid: shallow afternoon mixing layer (~1,900 m to ~1,200 m), 4x lower ventilation, and Himalayan corridor.',
        'Contested stubble share (~10–58% depending on day/method), carried by light post-monsoon north-westerlies.',
        'Farm lock-in: paddy MSP/procurement + 20–25 day rice-to-wheat window + 2009 Subsoil Water Acts delaying harvest.',
        'CAQM Act 2021 & GRAP override states, yet exempt farmers from criminal penalties and miss evening 4–6 pm fires.',
      ],
      model_structure: [
        'Intro (20w): Contrast November AQI peak (~347) with August (~92) as a coupled physical–policy crisis.',
        'Physical Lid vs Smoke (45w): Distinguish necessary winter inversion/corridor (Dec–Jan stay Very Poor) from contributing stubble smoke.',
        'Farm Economics & 2009 Law (45w): MSP rice–wheat lock-in + 2009 Subsoil Water Act narrowing the harvest-to-wheat window.',
        'CAQM Assessment (40w): Statutory supremacy over 4 states + GRAP vs enforcement gaps, evening fire undercounting, and crop-diversification limits.',
      ],
    },
    recall_schedule_days: [1, 3, 7],
    recall_prompts: [
      {
        day: 1,
        question: 'Why do December and January still average AQI >300 after Punjab stubble fires finish?',
        key_points: ['Shallow mixing depth (~1,200 m), temperature inversion, weak winds', 'Traps local vehicular, industrial, biomass, and construction emissions'],
        linked_node_id: 'node_air_winter_lid',
      },
      {
        day: 3,
        question: 'How did the 2009 Subsoil Water Acts unintentionally worsen November smog?',
        key_points: ['Delayed June paddy transplanting to save groundwater', 'Shifted harvest 1–4 weeks later into weaker November dispersion'],
        linked_node_id: 'node_air_subsoil_acts',
      },
      {
        day: 7,
        question: 'Why can CAQM orders override state pollution boards, yet still fail to eliminate burning?',
        key_points: ['CAQM Act 2021 supremacy across NCR states', 'Farmers excluded from criminal penalties; Happy Seeder tractor/cost barrier; 4–6 pm fires missed by satellites'],
        linked_node_id: 'node_air_caqm',
      },
    ],
  },

  lesson_hormuz: {
    lesson_id: 'lesson_hormuz',
    family: 'chokepoints',
    mains_prompt: {
      question:
        'Why does a disruption in the Strait of Hormuz affect India through both its energy import bill and its current-account remittances, and what strategic role does Chabahar play? (150 words)',
      word_limit: 150,
      key_points: [
        'Musandam–Zagros constriction (39 km) carries ~20% of global oil and LNG.',
        'India imports ~87–88% of crude, heavily reliant on Gulf suppliers + Qatar LNG.',
        '~8.9 million Indians in GCC anchor ~25–33% of >US$120 bn annual remittances.',
        'Chabahar sits outside Hormuz on the Gulf of Oman, linking Kandla/Mumbai to INSTC.',
      ],
      model_structure: [
        'Intro (20w): Define Hormuz’s 39-km chokepoint scale (~20% global oil & LNG).',
        'Dual Macro Channel (65w): Energy shock (87–88% crude import dependence, CAD/inflation) + GCC labour/remittance channel (~8.9M diaspora).',
        'Bypass & Buffers (45w): Limited pipeline bypasses vs India’s SPR and Chabahar (May 2024 10-year pact) outside the strait.',
        'Conclusion (20w): Diversification (Russia/US/West Africa), renewables, and maritime diplomacy.',
      ],
    },
    recall_schedule_days: [1, 3, 7],
    recall_prompts: [
      {
        day: 1,
        question: 'Which two hydrocarbon streams transit Hormuz, and why can pipelines not fully replace it?',
        key_points: ['Crude oil (~20–21 mb/d) and Qatari LNG (~20% global LNG)', 'Saudi/UAE pipelines cover only a fraction of crude and zero LNG'],
        linked_node_id: 'node_hormuz_strait',
      },
      {
        day: 3,
        question: 'What happens to India’s balance of payments if Hormuz closes for 60 days?',
        key_points: ['Crude import bill & freight/insurance spike', 'GCC economic slowdown threatens remittance inflows'],
        linked_node_id: 'node_hormuz_gcc_remittances',
      },
      {
        day: 7,
        question: 'Why does Chabahar’s location on the Makran coast matter strategically relative to Hormuz and Gwadar?',
        key_points: ['Sits outside Hormuz on Gulf of Oman', '72 km west of Gwadar, linking India to Afghanistan/Central Asia via INSTC'],
        linked_node_id: 'node_hormuz_chabahar',
      },
    ],
  },

  lesson_ashoka_edicts: {
    lesson_id: 'lesson_ashoka_edicts',
    family: 'empires',
    mains_prompt: {
      question:
        'How do the find-spots, scripts, and texts of Ashoka’s edicts reveal the spatial structure of the Mauryan state compared with modern territorial borders? (150 words)',
      word_limit: 150,
      key_points: [
        'Metropolitan core (Magadha) + nuclear provincial centres along Uttarapatha & Dakshinapatha.',
        'Script pluralism: Brahmi/Prakrit, Kharoshthi (Gandhara), Greek–Aramaic (Kandahar).',
        'Kalinga 261 BCE (RE XIII, Dhauli/Jaugada) secured coast & triggered Dhamma-mahamattas.',
        'Porous frontiers: autonomous southern Cholas, Pandyas, Satyaputras and Keralaputras (RE II; Cholas and Pandyas again in RE XIII) and forest peoples.',
      ],
      model_structure: [
        'Intro (20w): Contrast hub-and-corridor ancient polities with modern surveyed Westphalian borders.',
        'Spatial & Script Evidence (60w): Plot edict clusters along rivers/passes and multilingual scripts (Kharoshthi, Greek–Aramaic, Brahmi).',
        'Polity & Frontiers (50w): Kalinga turning point (261 BCE), Dhamma-mahamattas, and RE II/XIII naming autonomous southern kingdoms.',
        'Conclusion (20w): Epigraphy maps reach and corridors rather than solid territorial polygons.',
      ],
    },
    recall_schedule_days: [1, 3, 7],
    recall_prompts: [
      {
        day: 1,
        question: 'Name the four scripts/languages found in Ashokan edicts and where each was used.',
        key_points: ['Brahmi (Prakrit across heartland/Deccan)', 'Kharoshthi (Gandhara: Shahbazgarhi/Mansehra)', 'Greek & Aramaic (Kandahar)'],
        linked_node_id: 'node_ashoka_dhamma_mahamattas',
      },
      {
        day: 3,
        question: 'What fails if we sever the Uttarapatha and Dakshinapatha corridors on the Mauryan graph?',
        key_points: ['Pataliputra loses connection to Gandhara, Saurashtra (Girnar), and Deccan goldfields (Maski)'],
        linked_node_id: 'node_ashoka_uttarapatha_dakshinapatha',
      },
      {
        day: 7,
        question: 'How do Major Rock Edicts II and XIII disprove a "border-to-tip" Mauryan map?',
        key_points: ['Explicitly list Cholas, Pandyas, Satyaputras, Keralaputras as independent neighbours'],
        linked_node_id: 'node_ashoka_chola_pandya_frontier',
      },
    ],
  },

  lesson_radcliffe_1947: {
    lesson_id: 'lesson_radcliffe_1947',
    family: 'lines_on_map',
    mains_prompt: {
      question:
        'Examine how the 1947 Radcliffe Awards in Punjab and Bengal subordinated river-basin unity to political cartography, and trace the long-term institutional consequences for India’s water diplomacy. (150 words)',
      word_limit: 150,
      key_points: [
        '17 Aug 1947 awards across flat Indus and Bengal plains using majorities + "other factors".',
        'Punjab: Madhopur & Ferozepur headworks in India vs canal colonies in Pakistan; Gurdaspur–J&K link.',
        'Bengal: Murshidabad in India (Hooghly system) vs Padma/East Bengal in Pakistan.',
        'Led directly to 1960 Indus Waters Treaty and 1996 Ganga Water Treaty (and current 2025–26 stresses).',
      ],
      model_structure: [
        'Intro (20w): State the commission’s mid-1947 terms of reference—contiguous majority areas plus "other factors"—and the award published on 17 Aug 1947.',
        'Punjab & Bengal Splits (60w): Detail Bari Doab/Sutlej headworks severance and Murshidabad–Padma division.',
        'Institutional Treaties (50w): Trace 1948 stoppage → 1960 IWT and 1975 Farakka → 1996 Ganga Treaty.',
        'Conclusion (20w): Highlight 2025 IWT abeyance & 2026 Farakka lapse as unfinished basin diplomacy.',
      ],
    },
    recall_schedule_days: [1, 3, 7],
    recall_prompts: [
      {
        day: 1,
        question: 'Which "other factors" shaped Radcliffe’s decisions in Gurdaspur and Murshidabad?',
        key_points: ['Gurdaspur eastern tehsils: overland connectivity to J&K', 'Murshidabad: keeping Hooghly–Kolkata river system in India'],
        linked_node_id: 'node_radcliffe_gurdaspur_corridor',
      },
      {
        day: 3,
        question: 'Why did placing Madhopur and Ferozepur headworks in India immediately destabilise West Punjab?',
        key_points: ['Downstream Pakistani canal colonies depended on upstream Indian weir gates', 'Triggered April 1948 stoppage'],
        linked_node_id: 'node_radcliffe_canal_headworks',
      },
      {
        day: 7,
        question: 'Contrast how the 1960 IWT and 1996 Ganga Treaty resolved cross-border rivers differently.',
        key_points: ['IWT partitioned whole tributaries (3 Eastern vs 3 Western)', 'Farakka shared 10-day dry-season flow at one barrage'],
        linked_node_id: 'node_radcliffe_indus_treaty',
      },
    ],
  },

  lesson_odisha_cyclones: {
    lesson_id: 'lesson_odisha_cyclones',
    family: 'hazards',
    mains_prompt: {
      question:
        'Why is the Odisha coast disproportionately vulnerable to post-monsoon tropical cyclones, and how did India’s disaster governance transform outcomes between 1999 and Phailin (2013)? (150 words)',
      word_limit: 150,
      key_points: [
        'Bay of Bengal freshwater stratification keeps SST >28 °C; low Oct–Nov shear; shallow Mahanadi shelf surge.',
        '1999 Super Cyclone (~9,887 deaths) exposed warning and shelter deficits.',
        'OSDMA (1999), DM Act 2005 (NDMA/NDRF), IMD Doppler radar & 120-hr track/surge advisories.',
        '800+ cyclone shelters & ~1M evacuations cut Phailin (2013) deaths >99%, though infrastructure losses persist.',
      ],
      model_structure: [
        'Intro (20w): Contrast ~9,887 deaths in 1999 vs ~21–44 in Phailin (2013).',
        'Physical Hazard (45w): Bay SST stratification, NW steering tracks, and shallow delta surge amplification.',
        'Institutional Shift (65w): OSDMA (1999) + DM Act (2005) + IMD early warning + 800 shelters & community drills.',
        'Way Forward (20w): Resilient underground power grids, mangrove buffers, and rapid-intensification readiness.',
      ],
    },
    recall_schedule_days: [1, 3, 7],
    recall_prompts: [
      {
        day: 1,
        question: 'Why does the Bay of Bengal produce stronger October–November cyclones than the Arabian Sea historically?',
        key_points: ['River freshwater stratification keeps surface warm (>28 °C)', 'Shallow east-coast delta shelf amplifies storm surge'],
        linked_node_id: 'node_odisha_warm_bay',
      },
      {
        day: 3,
        question: 'What institutional reforms between 1999 and 2013 turned a 215 km/h cyclone into a low-fatality event?',
        key_points: ['OSDMA (1999), DM Act (2005), Doppler radars, 800+ shelters, community evacuation of ~1M people'],
        linked_node_id: 'node_odisha_osdma_ndma',
      },
      {
        day: 7,
        question: 'Why do cyclones still cause massive economic losses despite near-zero casualty success?',
        key_points: ['Power/telecom lines, standing Kharif paddy, kutcha housing, saline intrusion, rapid intensification'],
        linked_node_id: 'node_odisha_shelters_evac',
      },
    ],
  },

  lesson_jamshedpur_steel: {
    lesson_id: 'lesson_jamshedpur_steel',
    family: 'industry',
    mains_prompt: {
      question:
        'Explain the geographical and geological factors that anchored India’s early integrated steel belt in Chota Nagpur (Jamshedpur), and discuss why modern steel capacity is shifting toward coastal locations. (150 words)',
      word_limit: 150,
      key_points: [
        'Weight-losing smelting: Singhbhum–Odisha hematite (south) + Jharia/Bokaro coking coal (north) + Sundargarh limestone.',
        'Sakchi (1907): Subarnarekha–Kharkai water + Bengal–Nagpur Railway to Kolkata port.',
        'Fifth Schedule & PESA 1996 overlay across tribal mineral districts.',
        'Coastal shift (Vizag, Paradip): domestic coking coal deficit driving Australian imports and export logistics.',
      ],
      model_structure: [
        'Intro (20w): State the weight-losing raw-material logic of integrated steel.',
        'Chota Nagpur Triangle (60w): Iron ore, Jharia coking coal, limestone, Subarnarekha–Kharkai water, and Tatanagar rail.',
        'Governance & Coastal Shift (50w): Fifth Schedule/PESA land dynamics + domestic coking-coal bottleneck pulling new plants to coasts.',
        'Conclusion (20w): Green hydrogen/EAF & logistics integration.',
      ],
    },
    recall_schedule_days: [1, 3, 7],
    recall_prompts: [
      {
        day: 1,
        question: 'Name the four locational pillars that made Sakchi (Jamshedpur) optimal in 1907.',
        key_points: ['Singhbhum/Mayurbhanj iron ore', 'Jharia coking coal', 'Subarnarekha–Kharkai water', 'Bengal–Nagpur Railway to Kolkata'],
        linked_node_id: 'node_jamshedpur_sakchi_water_rail',
      },
      {
        day: 3,
        question: 'Which mineral input is India’s tightest domestic steel bottleneck, and where is it concentrated?',
        key_points: ['Prime metallurgical coking coal in Damodar Valley (Jharia/Bokaro)', 'Forces imports from Australia'],
        linked_node_id: 'node_jamshedpur_jharia_coal',
      },
      {
        day: 7,
        question: 'How do the Fifth Schedule and PESA 1996 shape mining and industrial expansion in Singhbhum?',
        key_points: ['Scheduled Area protections and Gram Sabha consultation on land/minor minerals'],
        linked_node_id: 'node_jamshedpur_fifth_schedule',
      },
    ],
  },

  lesson_punjab_rice_trap: {
    lesson_id: 'lesson_punjab_rice_trap',
    family: 'food_and_farm',
    mains_prompt: {
      question:
        'Analyse how Green Revolution procurement policies, free farm power, and the 2009 Subsoil Water Act created intertwined groundwater and air-pollution crises in northwest India, and suggest viable diversification levers. (150 words)',
      word_limit: 150,
      key_points: [
        'Climate mismatch: about 550 mm rain vs flooded paddy, pushing CGWB extraction to about 156%.',
        'Open-ended FCI MSP procurement + free farm electricity lock out pulses/maize/cotton.',
        '2009 Subsoil Water Act delayed transplanting, saving May evaporation but squeezing Oct–Nov harvest window.',
        'Levers: assured procurement/price deficiency for pulses/maize, metered power DBT, DSR, eastern procurement shift.',
      ],
      model_structure: [
        'Intro (20w): Highlight about 156% groundwater extraction in semi-arid Punjab.',
        'Economic Lock-In (50w): Green Revolution + MSP + free tubewell electricity crowding out less thirsty crops.',
        'Unintended 2009 Spillover (40w): Subsoil Water Act pushing harvest into late Oct → 20–25 day window → Delhi smog.',
        'Way Forward (40w): MSP diversification, power DBT, DSR, and shifting central paddy procurement eastwards.',
      ],
    },
    recall_schedule_days: [1, 3, 7],
    recall_prompts: [
      {
        day: 1,
        question: 'Why does Punjab grow flooded paddy despite receiving only about 550 mm of annual rainfall?',
        key_points: ['Open-ended FCI MSP procurement', 'Free unmetered electricity for ~14–15 lakh tubewells'],
        linked_node_id: 'node_punjab_msp_procurement',
      },
      {
        day: 3,
        question: 'What happens to Punjab’s crop mix if open-ended paddy MSP + free power is replaced with crop-neutral DBT?',
        key_points: ['Farmers shift marginal acres toward maize, cotton, pulses, and oilseeds'],
        linked_node_id: 'node_punjab_diversification',
      },
      {
        day: 7,
        question: 'Connect the 2009 Subsoil Water Act to both water conservation and Delhi’s November AQI.',
        key_points: ['Barred May transplanting (saving evaporation) but delayed harvest into low-dispersion November weather'],
        linked_node_id: 'node_punjab_subsoil_act_2009',
      },
    ],
  },

  lesson_partition_migration: {
    lesson_id: 'lesson_partition_migration',
    family: 'people_moving',
    mains_prompt: {
      question:
        'Compare the spatial and temporal patterns of the 1947 Partition migrations across Punjab and Bengal, and assess how rehabilitation reshaped India’s post-independence urban and agrarian geography. (150 words)',
      word_limit: 150,
      key_points: [
        'Punjab: rapid Aug–Nov 1947 two-way exchange along GT Road & NWR (Lahore–Amritsar–Delhi).',
        'Bengal: multi-decade waves (1947, 1950, 1964, 1971) across braided delta into WB, Tripura, Assam.',
        'Policy: Evacuee property pools, rural land resettlement in East Punjab, new refugee townships.',
        'Impact: Canal-colony farming skills boosted East Punjab; Delhi/Kolkata/Faridabad/Chandigarh urbanised rapidly.',
      ],
      model_structure: [
        'Intro (20w): Frame ~14–15M Partition displacement (~7.29M into India in 1951 Census).',
        'Punjab vs Bengal Contrast (60w): Speed, geography (plain rail/GT corridor vs riverine delta), and 1950–71 timelines.',
        'Rehabilitation & Structural Legacy (50w): Evacuee land pool, agrarian revival in East Punjab, Delhi & planned townships.',
        'Conclusion (20w): Enduring demographic and political imprint on border states.',
      ],
    },
    recall_schedule_days: [1, 3, 7],
    recall_prompts: [
      {
        day: 1,
        question: 'Why did Partition migration unfold in four months in Punjab but over decades in Bengal?',
        key_points: ['Delayed Radcliffe uncertainty + dense GT/rail corridor in Punjab', 'Braided delta terrain + Gandhi/Nehru–Liaquat Pact slowing initial flow in Bengal'],
        linked_node_id: 'node_partition_punjab_exchange',
      },
      {
        day: 3,
        question: 'Which physical infrastructure guided the densest 1947 refugee columns across Punjab?',
        key_points: ['Grand Trunk Road & North Western Railway between Lyallpur–Lahore–Amritsar–Delhi'],
        linked_node_id: 'node_partition_gt_rail_corridor',
      },
      {
        day: 7,
        question: 'How did West Punjab canal-colony refugees reshape East Punjab’s subsequent agrarian history?',
        key_points: ['Brought irrigated multi-cropping expertise onto consolidated evacuee plots, priming the 1960s Green Revolution'],
        linked_node_id: 'node_partition_economic_shift',
      },
    ],
  },

  lesson_sundarbans_slr: {
    lesson_id: 'lesson_sundarbans_slr',
    family: 'changing_climate',
    mains_prompt: {
      question:
        'Why is relative sea-level rise in the Sundarbans significantly faster than the global average, and why do mangrove restoration and sediment management outperform hard concrete seawalls alone? (150 words)',
      word_limit: 150,
      key_points: [
        'Relative SLR = global ocean rise (~3.7 mm/yr, IPCC AR6) + delta compaction + polder sediment starvation.',
        'NCCR records >60% West Bengal coastal erosion (Ghoramara, Sagar), salinising paddy/ponds.',
        'Hard embankments cut off tidal silt deposition, leaving island interiors below high-tide water levels.',
        'Mangroves trap GBM silt, store blue carbon, and buffer cyclone surges under CRZ-IA & India–Bangladesh cooperation.',
      ],
      model_structure: [
        'Intro (20w): Contrast global ocean rise (~3.7 mm/yr) with higher local relative SLR in the Sundarbans.',
        'Delta Mechanics & Polder Trap (60w): Compaction + colonial embankments starving islands of Himalayan river silt.',
        'Bio-Shield & Governance (50w): Mangrove accretion + surge attenuation + CRZ-IA / UNESCO / transboundary sediment planning.',
        'Conclusion (20w): Managed retreat, salt-tolerant livelihoods, and blue-carbon finance.',
      ],
    },
    recall_schedule_days: [1, 3, 7],
    recall_prompts: [
      {
        day: 1,
        question: 'What is the difference between global eustatic sea-level rise and relative sea-level rise in the Sundarbans?',
        key_points: ['Global (~3.7 mm/yr) vs local relative SLR amplified by delta mud compaction and embankment sediment starvation'],
        linked_node_id: 'node_sundarbans_global_slr',
      },
      {
        day: 3,
        question: 'Why did 19th-century island embankments make outer Sundarbans islands more vulnerable over time?',
        key_points: ['Shut out tidal silt deposition so island floors sank relative to rising outside channels'],
        linked_node_id: 'node_sundarbans_colonial_polders',
      },
      {
        day: 7,
        question: 'What breaks locally if the Sundarbans mangrove belt is cleared for aquaculture or ports?',
        key_points: ['Loss of silt-trapping accretion, blue carbon sink, and cyclone storm-surge attenuation'],
        linked_node_id: 'node_sundarbans_mangrove_belt',
      },
    ],
  },

  lesson_states_reorganisation: {
    lesson_id: 'lesson_states_reorganisation',
    family: 'federal_map',
    mains_prompt: {
      question:
        'Trace the evolution of India’s internal state boundaries from the 1956 linguistic reorganisation to the 2000 and 2014 reorganisations, highlighting the constitutional role of Articles 3–4 and asymmetric federalism. (150 words)',
      word_limit: 150,
      key_points: [
        '1953 Andhra & 1956 SRC Act (Fazl Ali): replaced colonial presidencies/princely patchwork with 14 States + 6 UTs.',
        '2000 (Uttarakhand, Jharkhand, Chhattisgarh) & 2014 (Telangana): hill ecology, Fifth Schedule tribal identity, and regional parity.',
        'Articles 3 & 4: Parliamentary simple majority (non-binding state consultation) keeps the Union flexible.',
        'Asymmetric federalism: Schedules V/VI and Articles 371A–J accommodate distinct terrain and tribal institutions.',
      ],
      model_structure: [
        'Intro (20w): Frame India’s federal map evolution from 1950 presidencies to 28 States today.',
        'Three Waves (60w): 1953–56 linguistic (Andhra/SRC), 1960–66 completions (Bombay/Punjab), 2000 & 2014 development/identity.',
        'Constitutional Architecture (50w): Art. 3–4 flexibility + Fifth/Sixth Schedules & Art. 371 asymmetric safeguards.',
        'Conclusion (20w): Post-2026 delimitation and cooperative federalism challenges.',
      ],
    },
    recall_schedule_days: [1, 3, 7],
    recall_prompts: [
      {
        day: 1,
        question: 'Why did the 1955 Fazl Ali SRC modify the rigid "one language, one state" formula?',
        key_points: ['Balanced linguistic/cultural homogeneity with national unity, administrative/financial viability, and planning'],
        linked_node_id: 'node_federal_andhra_src_1956',
      },
      {
        day: 3,
        question: 'How does Article 3 allow Parliament to redraw state maps without Article 368?',
        key_points: ['Art. 4 declares Art. 3 laws ordinary legislation passed by simple majority; state assembly opinion is advisory'],
        linked_node_id: 'node_federal_article3_parliament',
      },
      {
        day: 7,
        question: 'What shifted between the 1956 linguistic wave and the 2000–2014 reorganisations?',
        key_points: ['Mountain ecology (Uttarakhand), tribal Fifth Schedule minerals (Jharkhand/Chhattisgarh), intra-state water/jobs parity (Telangana)'],
        linked_node_id: 'node_federal_2000_2014_reorg',
      },
    ],
  },

  lesson_indian_ocean_ports: {
    lesson_id: 'lesson_indian_ocean_ports',
    family: 'ports_and_power',
    mains_prompt: {
      question:
        'Analyse the strategic and economic logic behind major port developments around the northern Indian Ocean (Gwadar, Chabahar, Hambantota, Vizhinjam, and Sabang), and examine India’s multi-modal corridor response. (150 words)',
      word_limit: 150,
      key_points: [
        'Suez–Malacca lane carries ~40% of seaborne crude and ~80% of China’s oil imports.',
        'Gwadar (CPEC Malacca bypass) and Hambantota (2017 lease, 6 nm off trunk lane) pose dual-use challenges.',
        'India’s response: Vizhinjam/Vadhavan transshipment, Colombo West Terminal, Chabahar (INSTC), and Sabang (Aceh).',
        'Security & corridors: Andaman & Nicobar Command, Quad IPMDA, and IMEC.',
      ],
      model_structure: [
        'Intro (20w): Anchor ports to the Suez–Malacca east–west trunk lane.',
        'Western & Southern Rim (60w): Compare Gwadar vs Chabahar (Makran) and Hambantota vs Colombo West/Vizhinjam.',
        'Eastern Gateway & Corridors (50w): Sabang + Andaman & Nicobar Command at Malacca mouth; INSTC, IMEC, and Quad IPMDA.',
        'Conclusion (20w): Balancing commercial transshipment competitiveness with maritime domain awareness.',
      ],
    },
    recall_schedule_days: [1, 3, 7],
    recall_prompts: [
      {
        day: 1,
        question: 'Why did India invest in Vizhinjam (Kerala) despite already having major ports like Mumbai and Chennai?',
        key_points: ['20 m natural draft + 10 nm from international trunk lane to recapture transshipment lost to Colombo/Singapore'],
        linked_node_id: 'node_ports_india_vizhinjam_chabahar',
      },
      {
        day: 3,
        question: 'What strategic vulnerability drives overland port corridors like CPEC–Gwadar?',
        key_points: ['The Malacca Dilemma (~2.8 km Phillips Channel carries ~80% of China’s seaborne oil imports)'],
        linked_node_id: 'node_ports_malacca_bottleneck',
      },
      {
        day: 7,
        question: 'How do Sabang, Andaman & Nicobar Command, and Quad IPMDA reinforce each other?',
        key_points: ['Monitor Six/Ten Degree Channels and northern Malacca approach with satellite & naval domain awareness'],
        linked_node_id: 'node_ports_anc_quad',
      },
    ],
  },
};
