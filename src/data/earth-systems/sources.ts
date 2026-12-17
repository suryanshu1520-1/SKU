import type { SourceRecord } from '../../types/earthSystems';

/**
 * Central cited source registry for Tark's Earth-Systems Reasoning Engine.
 * Every non-physical causal edge (history, polity, economy) and evidence site must
 * reference a verified SourceRecord id here.
 */
export const SOURCES: Record<string, SourceRecord> = {
  src_farakka_treaty_1996: {
    id: 'src_farakka_treaty_1996',
    title: 'Treaty between the Government of the Republic of India and the Government of the Peoples’ Republic of Bangladesh on Sharing of the Ganga/Ganges Waters at Farakka (12 Dec 1996)',
    url: 'https://lpr.adb.org/sites/default/files/resource/1610/ganges-water-sharing-treaty-1996.pdf',
    publisher: 'Governments of India and Bangladesh (signed text; copy hosted by ADB Law and Policy Reform)',
    licence: 'Public treaty text',
    retrieved_at: '2026-12-17',
    note: 'Art. II: sharing by 10-day periods, 1 Jan–31 May only; Art. II(iii): below 50,000 cusecs the governments consult on an emergency basis; Art. IV–VII: Joint Committee observes flows at Farakka and Hardinge Bridge, unresolved disputes go to the Joint Rivers Commission; Art. XI: 90% floor; Art. XII: 30 years, renewable by mutual consent. Annexure I bands: 70,000 cusecs or less / 70,000–75,000 / 75,000 or more. Annexure II: indicative schedule from 1949–88 10-day averages.',
  },
  src_farakka_feeder_cwc: {
    id: 'src_farakka_feeder_cwc',
    title: 'Farakka Barrage Project — barrage, 38 km Feeder Canal (40,000 cusecs design) and Bhagirathi–Hooghly flushing purpose',
    url: 'https://fbp.gov.in/',
    publisher: 'Farakka Barrage Project, Ministry of Jal Shakti, Government of India',
    licence: 'India NDSAP Open Govt',
    retrieved_at: 'not fetched (project homepage only)',
  },
  src_cwc_2024_assessment: {
    id: 'src_cwc_2024_assessment',
    title: 'Assessment of Water Resources of India 2024 (1985–2023 Hydrological Series)',
    url: 'https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/feb/doc202625780801.pdf',
    publisher: 'Central Water Commission, Government of India (basin table as tabled in the Lok Sabha, via PIB)',
    licence: 'India NDSAP Open Govt',
    retrieved_at: '2026-12-17',
    note: 'Average annual water availability by basin: India 2,115.95 BCM; Ganga basin 581.75; Brahmaputra 592.32; Narmada 49.95; Tapi 20.98; Cauvery 26.53. These are whole-basin figures, not the flow at any one gauge.',
  },
  src_radcliffe_1947: {
    id: 'src_radcliffe_1947',
    title: 'Report of the Bengal Boundary Commission (Radcliffe Award), published 17 August 1947',
    publisher: 'Gazette of India Extraordinary, 17 August 1947',
    licence: 'Public historical document',
    retrieved_at: 'not fetched (cited from the published award)',
    note: 'Assigned Murshidabad to India (Radcliffe cited the Hooghly river system) and Khulna to East Pakistan, so the Farakka site lies in India while the main Padma channel flows on into Bangladesh.',
  },
  src_constitution_india_water: {
    id: 'src_constitution_india_water',
    title: 'Constitution of India — Art. 73 with Union List Entries 10, 13, 14 (foreign affairs, treaties); Art. 253 (legislation to implement treaties); Art. 262; Union List Entry 56 and State List Entry 17 (water)',
    url: 'https://legislative.gov.in/constitution-of-india/',
    publisher: 'Legislative Department, Ministry of Law and Justice, India',
    licence: 'Public statutory text',
    retrieved_at: 'not fetched (statutory text)',
  },
  src_iswda_1956: {
    id: 'src_iswda_1956',
    title: 'Inter-State River Water Disputes Act, 1956 & River Boards Act, 1956',
    url: 'https://legislative.gov.in/',
    publisher: 'Parliament of India',
    licence: 'Public statutory text',
    retrieved_at: 'not fetched',
  },
  src_cwdt_sc_2018: {
    id: 'src_cwdt_sc_2018',
    title: 'Supreme Court of India Judgment on Cauvery Water Disputes (Civil Appeal No. 2453 of 2007, 16 Feb 2018)',
    url: 'https://www.scconline.com/blog/post/2018/02/16/cauvery-water-dispute-karnataka-gets-additional-14-75-tmc-water-light-availability-groundwater-tamil-nadu/',
    publisher: 'Supreme Court of India (summary via SCC Online)',
    licence: 'Public judicial record',
    retrieved_at: '2026-12-17',
    note: 'Modified the CWDT 2007 award: Karnataka must deliver 177.25 TMC at Biligundlu (down from 192). Karnataka gained 14.75 TMC: 4.75 for Bengaluru drinking water and 10 from counting 20 TMC of Tamil Nadu delta groundwater. Final shares: Karnataka 284.75, Tamil Nadu 404.25, Kerala 30, Puducherry 7 TMC. The Court directed the Centre to frame a scheme; the Centre notified the Cauvery Water Management Scheme (CWMA and CWRC) in June 2018.',
  },
  src_inland_waterways_nw1: {
    id: 'src_inland_waterways_nw1',
    title: 'Inland Waterways Authority of India — National Waterway 1 (Prayagraj–Haldia, 1,620 km & Farakka Navigation Lock)',
    url: 'https://iwai.nic.in/',
    publisher: 'Ministry of Ports, Shipping and Waterways, India',
    licence: 'India NDSAP Open Govt',
    retrieved_at: 'not fetched',
  },
  src_ntpc_farakka_stps: {
    id: 'src_ntpc_farakka_stps',
    title: 'NTPC Farakka Super Thermal Power Station (2,100 MW) Cooling Water Abstraction Profile',
    url: 'https://www.ntpc.co.in/',
    publisher: 'NTPC Ltd. / Ministry of Power, India',
    licence: 'Open corporate public filing',
    retrieved_at: 'not fetched',
  },
  src_gorai_bangladesh_salinity: {
    id: 'src_gorai_bangladesh_salinity',
    title: 'Mirza, M. M. Q. (1998). Diversion of the Ganges water at Farakka and its effects on salinity in Bangladesh. Environmental Management 22(5), 711–722',
    url: 'https://doi.org/10.1007/s002679900141',
    publisher: 'Springer (peer-reviewed journal article)',
    licence: 'Bibliographic citation',
    retrieved_at: '2026-12-17 (reference verified via Crossref)',
  },
  src_ashoka_edicts_corpus: {
    id: 'src_ashoka_edicts_corpus',
    title: 'Inscriptions of Asoka (Hultzsch CII Vol. I / Thapar Asoka and the Decline of the Mauryas) — Rock & Pillar Edict Provenance',
    publisher: 'Hultzsch, Corpus Inscriptionum Indicarum Vol. I (1925); Thapar (Oxford University Press, 1961)',
    licence: 'Public epigraphic record & scholarly secondary synthesis',
    retrieved_at: 'not fetched',
  },
  src_ncert_physical_ch12: {
    id: 'src_ncert_physical_ch12',
    title: 'NCERT Class 11 — India: Physical Environment (Ch. 4 Climate; drainage) and Fundamentals of Physical Geography (Ch. 12 World Climate, Köppen −3 °C threshold)',
    publisher: 'National Council of Educational Research and Training (NCERT)',
    licence: 'Educational reference (non-commercial textbook citation)',
    retrieved_at: 'not fetched',
  },
  src_beck_koppen_2023: {
    id: 'src_beck_koppen_2023',
    title: 'Beck et al. (2023, v2 Jan 2026) — High-resolution (1 km) Köppen-Geiger maps for 1901–2099 (Scientific Data 10:724)',
    url: 'https://doi.org/10.1038/s41597-023-02549-6',
    publisher: 'Nature Scientific Data / GloH2O',
    licence: 'CC BY 4.0',
    retrieved_at: 'not fetched',
  },
  src_boos_kuang_2010: {
    id: 'src_boos_kuang_2010',
    title: 'Boos, W. R. & Kuang, Z. (2010) — Dominant control of the South Asian monsoon by orographic insulation versus plateau heating (Nature 463:218–222)',
    url: 'https://doi.org/10.1038/nature08707',
    publisher: 'Nature',
    licence: 'Academic reference citation',
    retrieved_at: 'not fetched',
  },
  src_hydrorivers_v1: {
    id: 'src_hydrorivers_v1',
    title: 'Lehner & Grill (2013) — HydroRIVERS v1.0 Asia SRTM-routed river network (© World Wildlife Fund, Inc.)',
    url: 'https://www.hydrosheds.org/products/hydrorivers',
    publisher: 'World Wildlife Fund (HydroSHEDS)',
    licence: 'Free educational & commercial use w/ WWF attribution (no standalone redistribution)',
    retrieved_at: 'not fetched',
  },
  src_pb2002_morvel: {
    id: 'src_pb2002_morvel',
    title: 'Bird (2003) PB2002 Plate Boundaries & Argus, Gordon & DeMets (2011) NNR-MORVEL56 Kinematics',
    url: 'https://doi.org/10.1029/2001GC000252',
    publisher: 'Geochemistry, Geophysics, Geosystems (AGU)',
    licence: 'ODC-By',
    retrieved_at: 'not fetched',
  },
  src_etopo_2022: {
    id: 'src_etopo_2022',
    title: 'NOAA NCEI ETOPO 2022 Global Relief Model & Peltier / Lambeck Last Glacial Maximum (-120 m) sea-level baseline',
    url: 'https://doi.org/10.25921/fd45-gt74',
    publisher: 'NOAA National Centers for Environmental Information',
    licence: 'U.S. Public Domain',
    retrieved_at: 'not fetched',
  },
  src_states_reorg_1956: {
    id: 'src_states_reorg_1956',
    title: 'States Reorganisation Act, 1956, Schedules V & VI & Article 371 Special Constitutional Provisions',
    url: 'https://legislative.gov.in/',
    publisher: 'Ministry of Law and Justice, Government of India',
    licence: 'Public statutory text',
    retrieved_at: 'not fetched',
  },
};

export function getSourceRecord(id: string): SourceRecord | undefined {
  return SOURCES[id];
}
