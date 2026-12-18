import type { HistoricalEvidenceLayer } from '../../types/earthSystems';

/**
 * Evidence-Shaded History Layers (Tark Reasoning Engine §4).
 *
 * Pre-modern realms (such as the Mauryan Empire c. 268 BCE, astronomical year -267)
 * NEVER draw sharp modern nation-state borders or cite GPL historical basemaps.
 * Instead they render primary epigraphic/archaeological evidence sites + soft reach
 * envelopes with explicit confidence grading (`approximate` vs `fixed_by_law`).
 */
export const HISTORICAL_EVIDENCE_LAYERS: HistoricalEvidenceLayer[] = [
  {
    id: 'hist_ev_mauryan_268bce',
    era_label: 'c. 268–232 BCE (Ashokan Mauryan Phase)',
    year: -267,
    title: 'Mauryan Epigraphic Network & Trade Corridors',
    precision: 'approximate',
    confidence_note: 'Approximate sphere inferred from Rock & Pillar Edict find-spots; frontier zones remained porous corridors rather than surveyed state boundaries.',
    boundary_disclaimer: 'Inferred from cited Ashokan inscriptions & capital records — no surveyed pre-modern borders shown.',
    evidence_sites: [
      { id: 'ev_pataliputra', name: 'Pataliputra (Capital)', lat: 25.61, lon: 85.14, site_type: 'capital', inscription_or_clause: 'Imperial administrative seat beside the Ganga–Son confluence.', source_id: 'src_ashoka_edicts_corpus' },
      { id: 'ev_shahbazgarhi', name: 'Shahbazgarhi Rock Edicts', lat: 34.23, lon: 72.16, site_type: 'edict', inscription_or_clause: 'Major Rock Edicts I–XIV inscribed in Kharoshthi along Gandhara route.', source_id: 'src_ashoka_edicts_corpus' },
      { id: 'ev_girnar', name: 'Girnar Rock Edicts', lat: 21.52, lon: 70.48, site_type: 'edict', inscription_or_clause: 'Fourteen Major Rock Edicts on a granite boulder near Junagadh. The same rock carries Rudradaman’s later inscription on the Sudarshana lake.', source_id: 'src_ashoka_edicts_corpus' },
      { id: 'ev_dhauli', name: 'Dhauli Separate Edict (Kalinga)', lat: 20.19, lon: 85.84, site_type: 'edict', inscription_or_clause: 'Kalinga Edicts addressing newly governed coastal plains after 261 BCE war.', source_id: 'src_ashoka_edicts_corpus' },
      { id: 'ev_maski', name: 'Maski Minor Rock Edict', lat: 15.96, lon: 76.66, site_type: 'edict', inscription_or_clause: 'Minor Rock Edict, found in 1915: the first inscription found that names the king as Asoka (Gujarra, Nittur and Udegolam also do).', source_id: 'src_ashoka_edicts_corpus' },
      { id: 'ev_kalsi', name: 'Kalsi Major Rock Edicts (Yamuna)', lat: 30.52, lon: 77.84, site_type: 'edict', inscription_or_clause: 'Major Rock Edicts I–XIV in Brahmi on a boulder near the Yamuna–Tons confluence.', source_id: 'src_ashoka_edicts_corpus' },
      { id: 'ev_tamralipti', name: 'Tamralipti (Ganga Delta Port)', lat: 22.3, lon: 87.92, site_type: 'port', inscription_or_clause: 'Ancient Bay of Bengal port. Its link to Sri Lanka in Mauryan times rests on chronicle tradition (Mahavamsa) and archaeology, not on the edicts.', source_id: 'src_ashoka_edicts_corpus' },
    ],
    soft_reach: [
      { lat: 25.6, lon: 84.5, radius_deg: 5.8 },
      { lat: 23.0, lon: 77.0, radius_deg: 6.5 },
      { lat: 17.5, lon: 76.5, radius_deg: 4.5 },
      { lat: 31.5, lon: 74.0, radius_deg: 4.2 },
    ],
  },
  {
    id: 'hist_ev_partition_1947',
    era_label: '1947 (Radcliffe Boundary Award)',
    year: 1947,
    title: 'Partition & Bengal Delta Hydrological Split',
    precision: 'fixed_by_law',
    confidence_note: 'Fixed by legal boundary award (17 Aug 1947), cutting the united Bengal basin at the Ganga–Padma apex.',
    boundary_disclaimer: 'Exact statutory/treaty demarcation along Murshidabad–Rajshahi.',
    evidence_sites: [
      { id: 'ev_murshidabad', name: 'Murshidabad (India)', lat: 24.805, lon: 87.934, site_type: 'treaty_line', inscription_or_clause: 'Awarded to India; the award refers to keeping the Hooghly river system, on which Kolkata depends, in India.', source_id: 'src_radcliffe_1947' },
      { id: 'ev_khulna', name: 'Khulna / Rajshahi (East Pakistan)', lat: 22.84, lon: 89.54, site_type: 'treaty_line', inscription_or_clause: 'Awarded to East Pakistan, severing lower Padma/Gorai distributary governance.', source_id: 'src_radcliffe_1947' },
    ],
    treaty_polylines: [
      [
        [26.6, 88.4],
        [25.25, 88.85],
        [24.55, 88.35],
        [23.6, 88.85],
        [22.25, 89.08],
      ],
    ],
  },
  {
    id: 'hist_ev_farakka_1996',
    era_label: '1996–2026 (Ganga Water Treaty Regime)',
    year: 1996,
    title: 'Farakka–Hardinge Bridge Bilateral Sharing Corridor',
    precision: 'fixed_by_law',
    confidence_note: 'Fixed by the 30-year 1996 treaty (lapsed 12 Dec 2026), made under Union executive power (Art. 73, Union List Entries 10 and 14).',
    boundary_disclaimer: 'Treaty gauge stations fixed by joint hydrographic protocol.',
    evidence_sites: [
      { id: 'ev_farakka_barrage', name: 'Farakka Gauge Point', lat: 24.805, lon: 87.934, site_type: 'barrage', inscription_or_clause: 'Annexure I/II dry-season Jan–May 10-day sharing node.', source_id: 'src_farakka_treaty_1996' },
      { id: 'ev_hardinge_bridge', name: 'Hardinge Bridge Gauge (Bangladesh)', lat: 24.06, lon: 89.03, site_type: 'treaty_line', inscription_or_clause: 'Downstream point where the treaty’s Joint Committee records Padma flow (Art. IV).', source_id: 'src_farakka_treaty_1996' },
    ],
    treaty_polylines: [
      [
        [24.805, 87.934],
        [24.5, 88.3],
        [24.06, 89.03],
        [23.65, 89.7],
      ],
    ],
  },
  {
    id: 'hist_ev_chola_1025',
    era_label: 'c. 985–1070 CE (Imperial Chola Maritime Phase)',
    year: 1025,
    title: 'Chola Epigraphic Network, Kaveri Irrigation & Bay of Bengal Fleet',
    precision: 'approximate',
    confidence_note:
      'Approximate core & overseas maritime reach inferred from Tamil/Sanskrit temple inscriptions (Thanjavur, Tiruvalangadu, Larger Leiden Plates); oceanic zones reflect attested naval expeditions rather than continuous territorial occupation.',
    boundary_disclaimer:
      'Inferred from Chola stone/copper-plate epigraphy — no sharp medieval borders or GPL basemaps shown.',
    evidence_sites: [
      {
        id: 'ev_thanjavur_brihadisvara',
        name: 'Thanjavur (Brihadisvara Epigraphy)',
        lat: 10.783,
        lon: 79.132,
        site_type: 'capital',
        inscription_or_clause:
          'Rajaraja I royal inscriptions recording Cholanadu revenue assignments, temple endowments, and Ilam (Sri Lanka) tributes.',
        source_id: 'src_chola_epigraphy_sii',
      },
      {
        id: 'ev_gangaikondacholapuram',
        name: 'Gangaikondacholapuram',
        lat: 11.206,
        lon: 79.449,
        site_type: 'capital',
        inscription_or_clause:
          'Rajendra I imperial capital founded after the c. 1022–1023 CE Ganga expedition recorded in the Tiruvalangadu plates.',
        source_id: 'src_chola_epigraphy_sii',
      },
      {
        id: 'ev_nagapattinam_chola',
        name: 'Nagapattinam Port (Leiden Grants)',
        lat: 10.766,
        lon: 79.845,
        site_type: 'port',
        inscription_or_clause:
          'Larger Leiden Plates (c. 1006 CE) recording Chudamani Vihara grant linking Nagapattinam to Sailendra Srivijaya.',
        source_id: 'src_chola_leiden_plates',
      },
      {
        id: 'ev_kallanai_chola',
        name: 'Kallanai / Kaveri Delta Headworks',
        lat: 10.831,
        lon: 78.818,
        site_type: 'barrage',
        inscription_or_clause:
          'Grand Anicut masonry diversion across the Kaveri–Kollidam fork anchoring Chola delta agrarian revenue.',
        source_id: 'src_kallanai_chola_heritage',
      },
      {
        id: 'ev_kedah_srivijaya',
        name: 'Kadaram / Kedah (1025 CE Naval Expedition)',
        lat: 5.73,
        lon: 100.37,
        site_type: 'edict',
        inscription_or_clause:
          'Rajendra I prasasti (Thanjavur, c. 1030 CE) listing maritime raids on Srivijaya, Pannai, and Kadaram across the Malacca corridor.',
        source_id: 'src_chola_epigraphy_sii',
      },
    ],
    soft_reach: [
      { lat: 10.8, lon: 79.2, radius_deg: 2.8 },
      { lat: 8.2, lon: 80.7, radius_deg: 2.0 },
      { lat: 4.5, lon: 100.5, radius_deg: 2.6 },
    ],
  },
  {
    id: 'hist_ev_delhi_sultanate_1325',
    era_label: 'c. 1206–1526 CE (Delhi Sultanate — Tughlaq Peak)',
    year: 1325,
    title: 'Delhi Sultanate Garrison, Iqta & Port Corridor Network',
    precision: 'approximate',
    confidence_note:
      'Approximate reach inferred from Persian chronicles (Ziauddin Barani), Ibn Battuta’s Rihla, and surviving Sultanate forts/mints; provincial iqta authority fluctuated sharply across Deccan and Bengal.',
    boundary_disclaimer:
      'Inferred from Sultanate chronicles, numismatic mint towns, and ASI monuments — no sharp pre-modern borders shown.',
    evidence_sites: [
      {
        id: 'ev_delhi_tughlaqabad',
        name: 'Delhi (Qutb / Tughlaqabad)',
        lat: 28.513,
        lon: 77.26,
        site_type: 'capital',
        inscription_or_clause:
          'Imperial capital on the Yamuna–Aravalli Ridge documented by Barani and Ibn Battuta.',
        source_id: 'src_barani_tarikh_firoz_shahi',
      },
      {
        id: 'ev_daulatabad_devagiri',
        name: 'Daulatabad (Devagiri)',
        lat: 19.942,
        lon: 75.213,
        site_type: 'capital',
        inscription_or_clause:
          'Muhammad bin Tughlaq’s 1327 CE Deccan secondary capital anchoring imperial dak routes south of the Vindhyas.',
        source_id: 'src_asi_sultanate_monuments',
      },
      {
        id: 'ev_lakhnauti_gaur',
        name: 'Lakhnauti / Gaur (Bengal)',
        lat: 24.87,
        lon: 88.14,
        site_type: 'capital',
        inscription_or_clause:
          'Eastern frontier mint and iqta seat near the Ganga–Padma bifurcation before Bengal Sultanate autonomy.',
        source_id: 'src_barani_tarikh_firoz_shahi',
      },
      {
        id: 'ev_multan_frontier',
        name: 'Multan Frontier Garrison',
        lat: 30.197,
        lon: 71.47,
        site_type: 'edict',
        inscription_or_clause:
          'Northwestern frontier garrison guarding the Indus–Khyber approaches against Chagatai Mongol incursions.',
        source_id: 'src_barani_tarikh_firoz_shahi',
      },
      {
        id: 'ev_khambhat_port',
        name: 'Khambhat (Cambay Port)',
        lat: 22.31,
        lon: 72.62,
        site_type: 'port',
        inscription_or_clause:
          'Major Gujarat maritime entrepot observed by Ibn Battuta linking Delhi’s inland agrarian surplus to Arabian Sea horse and textile trade.',
        source_id: 'src_ibn_battuta_rihla',
      },
    ],
    soft_reach: [
      { lat: 28.4, lon: 77.2, radius_deg: 5.0 },
      { lat: 29.8, lon: 72.0, radius_deg: 3.4 },
      { lat: 20.0, lon: 75.5, radius_deg: 3.8 },
      { lat: 24.8, lon: 88.2, radius_deg: 3.2 },
    ],
  },
  {
    id: 'hist_ev_mughal_1605',
    era_label: 'c. 1556–1707 CE (Mughal Empire — Late Akbar / Ain-i-Akbari)',
    year: 1605,
    title: 'Mughal Subah Capitals, Frontier Passes & Maritime Ports',
    precision: 'moderately_precise',
    confidence_note:
      'Moderately precise administrative footprint compiled from Abu’l-Fazl’s Ain-i-Akbari (15 subahs, c. 1595 CE) and Mughal sarkar revenue lists; Himalayan and tribal uplands remained tributary buffer zones.',
    boundary_disclaimer:
      'Inferred from Ain-i-Akbari subah/sarkar records — shaded reach without surveyed modern international borders.',
    evidence_sites: [
      {
        id: 'ev_agra_akbarabad',
        name: 'Agra (Akbarabad)',
        lat: 27.179,
        lon: 78.021,
        site_type: 'capital',
        inscription_or_clause:
          'Primary Yamuna imperial capital and fiscal center of Akbar’s 15-subah revenue system.',
        source_id: 'src_abulfazl_ain_i_akbari',
      },
      {
        id: 'ev_fatehpur_sikri',
        name: 'Fatehpur Sikri',
        lat: 27.094,
        lon: 77.667,
        site_type: 'capital',
        inscription_or_clause:
          'Akbar’s planned sandstone court (1571–1585) along the Agra–Ajmer–Gujarat imperial highway.',
        source_id: 'src_abulfazl_ain_i_akbari',
      },
      {
        id: 'ev_lahore_subah',
        name: 'Lahore (Punjab Subah)',
        lat: 31.588,
        lon: 74.315,
        site_type: 'capital',
        inscription_or_clause:
          'Northwestern imperial residence anchoring Ravi–Indus doab agriculture and Kabul frontier logistics.',
        source_id: 'src_habib_mughal_atlas',
      },
      {
        id: 'ev_kabul_khyber_subah',
        name: 'Kabul Subah & Khyber Gateway',
        lat: 34.52,
        lon: 69.18,
        site_type: 'edict',
        inscription_or_clause:
          'Trans-Indus subah commanding the Khyber Pass, Central Asian horse trade, and Safavid frontier.',
        source_id: 'src_abulfazl_ain_i_akbari',
      },
      {
        id: 'ev_surat_port',
        name: 'Surat Imperial Port',
        lat: 21.17,
        lon: 72.83,
        site_type: 'port',
        inscription_or_clause:
          'Bandar-i-Mubarak port on the Tapi estuary channeling Indian cottons and Red Sea silver bullion into Mughal mints.',
        source_id: 'src_habib_mughal_atlas',
      },
      {
        id: 'ev_dhaka_bengal_subah',
        name: 'Dhaka / Bengal Subah',
        lat: 23.71,
        lon: 90.41,
        site_type: 'port',
        inscription_or_clause:
          'Eastern riverine subah hub exporting Bengal muslin and rice across the Meghna–Padma waterways.',
        source_id: 'src_habib_mughal_atlas',
      },
    ],
    soft_reach: [
      { lat: 27.2, lon: 78.0, radius_deg: 5.5 },
      { lat: 32.0, lon: 72.5, radius_deg: 4.8 },
      { lat: 22.5, lon: 73.5, radius_deg: 4.2 },
      { lat: 24.0, lon: 88.5, radius_deg: 4.2 },
    ],
  },
  {
    id: 'hist_ev_colonial_presidencies_1858',
    era_label: '1858 CE (Crown Transfer & Colonial Presidencies)',
    year: 1858,
    title: 'Statutory Crown Presidencies (Bengal, Madras & Bombay)',
    precision: 'fixed_by_law',
    confidence_note:
      'Fixed by UK statutory enactment (Government of India Act 1858, 21 & 22 Vict. c. 106), transferring East India Company presidency jurisdictions to the British Crown alongside Princely States.',
    boundary_disclaimer:
      'Statutory Presidency headquarters under the 1858 Crown transfer; princely territories remained under indirect paramountcy.',
    evidence_sites: [
      {
        id: 'ev_fort_william_calcutta',
        name: 'Fort William, Calcutta (Bengal Presidency)',
        lat: 22.555,
        lon: 88.342,
        site_type: 'capital',
        inscription_or_clause:
          'Seat of the Governor-General and Viceroy under the Government of India Act 1858 governing the Bengal Presidency.',
        source_id: 'src_goi_act_1858',
      },
      {
        id: 'ev_fort_st_george_madras',
        name: 'Fort St George, Madras (Madras Presidency)',
        lat: 13.08,
        lon: 80.287,
        site_type: 'capital',
        inscription_or_clause:
          'Statutory Presidency seat governing Coromandel, Malabar, and the Kaveri delta irrigation districts.',
        source_id: 'src_imperial_gazetteer_1908',
      },
      {
        id: 'ev_bombay_castle',
        name: 'Bombay Castle (Bombay Presidency)',
        lat: 18.932,
        lon: 72.838,
        site_type: 'capital',
        inscription_or_clause:
          'Statutory Presidency seat governing Konkan, Gujarat, western Deccan, and Sindh after Crown transfer.',
        source_id: 'src_imperial_gazetteer_1908',
      },
    ],
    soft_reach: [
      { lat: 24.5, lon: 84.5, radius_deg: 6.2 },
      { lat: 13.2, lon: 79.0, radius_deg: 4.5 },
      { lat: 20.5, lon: 72.5, radius_deg: 4.8 },
    ],
  },
];

export const HISTORICAL_EVIDENCE_LAYERS_CHRONOLOGICAL: HistoricalEvidenceLayer[] = [
  ...HISTORICAL_EVIDENCE_LAYERS,
].sort((a, b) => a.year - b.year);

export function selectHistoricalEvidenceForYear(year: number): HistoricalEvidenceLayer {
  if (year < 500) return HISTORICAL_EVIDENCE_LAYERS[0];
  if (year < 1150) return HISTORICAL_EVIDENCE_LAYERS[3];
  if (year < 1530) return HISTORICAL_EVIDENCE_LAYERS[4];
  if (year < 1750) return HISTORICAL_EVIDENCE_LAYERS[5];
  if (year < 1920) return HISTORICAL_EVIDENCE_LAYERS[6];
  if (year < 1990) return HISTORICAL_EVIDENCE_LAYERS[1];
  return HISTORICAL_EVIDENCE_LAYERS[2];
}
