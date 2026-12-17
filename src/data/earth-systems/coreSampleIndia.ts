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
        year_range: 'c. 268 BCE – 2026 CE',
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
        year_range: 'c. 150 CE – 2018 CE',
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
        year_range: 'c. 1228 CE – 1987 CE',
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
