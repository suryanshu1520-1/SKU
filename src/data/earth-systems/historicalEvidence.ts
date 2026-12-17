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
    era_label: '1947 CE (Radcliffe Boundary Award)',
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
    era_label: '1996–2026 CE (Ganga Water Treaty Regime)',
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
];

export function selectHistoricalEvidenceForYear(year: number): HistoricalEvidenceLayer {
  if (year < 500) return HISTORICAL_EVIDENCE_LAYERS[0];
  if (year < 1990) return HISTORICAL_EVIDENCE_LAYERS[1];
  return HISTORICAL_EVIDENCE_LAYERS[2];
}
