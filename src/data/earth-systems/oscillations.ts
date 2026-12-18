/**
 * The phase dial: ENSO in the Pacific and the Indian Ocean Dipole, and what each pair does to
 * India's summer monsoon. Every line cites a source in sources.ts (all opened 18 Dec 2026).
 * Where no source states an effect, the text says so rather than guessing.
 */

export type EnsoKey = 'la_nina' | 'neutral' | 'el_nino';
export type IodPhase = 'negative' | 'neutral' | 'positive';

/** Dial order: cool phase on the left, warm on the right. */
export const ENSO_ORDER: readonly EnsoKey[] = ['la_nina', 'neutral', 'el_nino'];
export const IOD_ORDER: readonly IodPhase[] = ['negative', 'neutral', 'positive'];

export interface OscRegion {
  id: 'nino34' | 'iod_west' | 'iod_east';
  name: string;
  latMin: number;
  latMax: number;
  lonMin: number;
  lonMax: number;
}

/** The boxes each index is measured over (NOAA NWS 2026; BoM; IMD FAQ). */
export const OSC_REGIONS: readonly OscRegion[] = [
  { id: 'nino34', name: 'Niño 3.4', latMin: -5, latMax: 5, lonMin: -170, lonMax: -120 },
  { id: 'iod_west', name: 'IOD west pole', latMin: -10, latMax: 10, lonMin: 50, lonMax: 70 },
  { id: 'iod_east', name: 'IOD east pole', latMin: -10, latMax: 0, lonMin: 90, lonMax: 110 },
];

/** Which way a region's sea surface swings in a phase; null when it sits near normal. */
export function regionTone(id: OscRegion['id'], enso: EnsoKey, iod: IodPhase): 'warm' | 'cool' | null {
  if (id === 'nino34') return enso === 'el_nino' ? 'warm' : enso === 'la_nina' ? 'cool' : null;
  if (iod === 'neutral') return null;
  const westWarm = iod === 'positive';
  if (id === 'iod_west') return westWarm ? 'warm' : 'cool';
  return westWarm ? 'cool' : 'warm';
}

export interface PhaseInfo {
  label: string;
  mechanism: string;
  world: string[];
  sources: string[];
}

export const ENSO_INFO: Record<EnsoKey, PhaseInfo> = {
  neutral: {
    label: 'Neutral',
    mechanism:
      'Trade winds blow west along the equator and pile warm water off Asia: the sea stands about 0.5 m higher and about 8 °C warmer at Indonesia than at Ecuador. Cold water wells up off South America, and the rain falls over the western warm pool.',
    world: [],
    sources: ['src_noaa_pmel_elnino', 'src_nws_roni_2026'],
  },
  el_nino: {
    label: 'El Niño',
    mechanism:
      'The trade winds weaken, the warm water and its rain drift east, and upwelling off South America weakens. The rising branch of the Walker circulation moves east, so sinking, dry air increases over Indonesia. NOAA calls it El Niño when Niño 3.4 runs 0.5 °C or more above the tropical average.',
    world: [
      'Floods in Peru and Ecuador, drought in Indonesia and Australia, and failing fisheries off South America.',
      'It briefly lifts global temperature: WMO says 2016 was the warmest year on record because of El Niño plus climate change.',
      'How strong is 2026’s El Niño? WMO calls it the strongest since records began in 1950; Australia’s Bureau of Meteorology says its monthly index has not yet passed 1982–83.',
    ],
    sources: ['src_noaa_pmel_elnino', 'src_climategov_monsoon_2014', 'src_wmo_pr_mar2023', 'src_wmo_pr_dec2026', 'src_bom_climate_dec2026'],
  },
  la_nina: {
    label: 'La Niña',
    mechanism:
      'The trade winds blow harder than usual, pushing more warm water towards Asia, and more cold water wells up off the Americas. NOAA calls it La Niña when Niño 3.4 runs 0.5 °C or more below the tropical average.',
    world: [
      'The first “triple-dip” La Niña of this century ran from September 2020 to early 2023: drought in the Horn of Africa and parts of South America, extra rain in South-East Asia and Australasia.',
    ],
    sources: ['src_noaa_nos_ninonina', 'src_nws_roni_2026', 'src_wmo_pr_mar2023'],
  },
};

export const IOD_INFO: Record<IodPhase, PhaseInfo> = {
  neutral: {
    label: 'Neutral',
    mechanism:
      'Air rises north-west of Australia and sinks over the western Indian Ocean, with westerly winds along the equator. The Dipole Mode Index is the west box’s sea temperature anomaly minus the east box’s.',
    world: [],
    sources: ['src_bom_iod', 'src_imd_enso_faq'],
  },
  positive: {
    label: 'Positive',
    mechanism:
      'The equatorial westerlies weaken, warm water shifts towards Africa and cool water wells up off Java and Sumatra: the west box is warm, the east box cool. Events usually start in May–June and peak between August and November.',
    world: ['Floods in eastern Africa; drought and bushfires in Indonesia and Australia. The extreme 2019 event was a major player in Australia’s 2019–20 bushfires, though not enough on its own.'],
    sources: ['src_bom_iod', 'src_climategov_iod_2020', 'src_imd_enso_faq'],
  },
  negative: {
    label: 'Negative',
    mechanism:
      'The equatorial westerlies strengthen and warm water gathers near Indonesia and Australia: the east box is warm, the west box cool.',
    world: ['Indonesia and Australia tend to be wetter, eastern Africa drier.'],
    sources: ['src_bom_iod', 'src_climategov_iod_2020'],
  },
};

export interface MonsoonCell {
  text: string;
  /** A sourced example year, if any. */
  years?: string;
  sources: string[];
}

const MONSOON: Record<`${EnsoKey}|${IodPhase}`, MonsoonCell> = {
  'el_nino|positive': {
    text: 'A positive IOD can partly, sometimes substantially, offset El Niño’s drying. El Niño itself can trigger a positive IOD.',
    years: '1997: a strong El Niño with a positive IOD, and a normal monsoon (+0.2% from normal).',
    sources: ['src_imd_enso_faq', 'src_climategov_iod_2020'],
  },
  'el_nino|neutral': {
    text: 'El Niño generally weakens the monsoon and raises the odds of below-normal rain, with more dry spells and heatwaves. But it is not a rule: several El Niño years had normal or better rain.',
    years:
      '2026: El Niño with the IOD neutral all season, 87% of the long-period average, “deficient”. Drought years during El Niño: 2002 (−20.9%), 2009 (−18.3%), 2015 (−12.7%).',
    sources: ['src_imd_enso_faq', 'src_imd_monsoon_2026', 'src_climategov_monsoon_2014'],
  },
  'el_nino|negative': {
    text: 'A negative IOD alongside El Niño makes below-normal rain more likely still.',
    sources: ['src_imd_enso_faq'],
  },
  'neutral|positive': {
    text: 'A positive IOD tends to favour above-normal monsoon rain.',
    years: '2019: the most extreme positive IOD in about 40 years with the Pacific neutral; the monsoon was 110% of the long-period average. The two happened together; no source here says one caused the other.',
    sources: ['src_imd_enso_faq', 'src_climategov_iod_2020', 'src_imd_monsoon_2019'],
  },
  'neutral|neutral': {
    text: 'Neither ocean is pushing. IMD lists other drivers that also shape the monsoon: the MJO, Eurasian snow cover and the Atlantic.',
    sources: ['src_imd_enso_faq'],
  },
  'neutral|negative': {
    text: 'A negative IOD may contribute to below-normal monsoon rain.',
    sources: ['src_imd_enso_faq'],
  },
  'la_nina|positive': {
    text: 'No source we checked states the combined effect. The pairing is unusual: La Niña tends to trigger a negative IOD.',
    sources: ['src_climategov_iod_2020'],
  },
  'la_nina|neutral': {
    text: 'La Niña generally strengthens the monsoon and makes above-normal rain more likely, though events differ.',
    years: '1950–2012: in 16 La Niña years, rain was above or around average nearly every time.',
    sources: ['src_imd_enso_faq', 'src_climategov_monsoon_2014'],
  },
  'la_nina|negative': {
    text: 'No source we checked states the combined effect. La Niña alone makes above-normal rain more likely, and it tends to trigger a negative IOD.',
    sources: ['src_imd_enso_faq', 'src_climategov_iod_2020'],
  },
};

export function indiaMonsoonFor(enso: EnsoKey, iod: IodPhase): MonsoonCell {
  return MONSOON[`${enso}|${iod}`];
}

/** The official state when this was last checked. Update with each NOAA/BoM release. */
export const OSCILLATION_NOW: { enso: EnsoKey; iod: IodPhase; asOf: string; summary: string; sources: string[] } = {
  enso: 'el_nino',
  iod: 'positive',
  asOf: 'Dec 2026',
  summary: 'a strong El Niño (NOAA, 10 Dec) and a weak positive IOD fading to neutral (BoM, 8 Dec).',
  sources: ['src_cpc_enso_dec2026', 'src_bom_climate_dec2026'],
};

/* ============================================================================
 * Additive N6 Extension: MJO Phases 1–8, El Niño Modoki, SAM (AAO), and QBO
 * ============================================================================ */

export interface MjoPhaseInfo {
  phase: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  label: string;
  longitudeBand: string;
  convectionFocus: string;
  indianMonsoonImpact: string;
  sources: string[];
}

/**
 * Wheeler & Hendon (2004) / NOAA CPC RMM 8-phase MJO progression around the global tropics
 * (30–60 day eastward-moving convective envelope).
 */
export const MJO_PHASES: readonly MjoPhaseInfo[] = [
  {
    phase: 1,
    label: 'Phase 1 · Western Hemisphere & Africa',
    longitudeBand: '20°W–45°E',
    convectionFocus: 'Enhanced convection over tropical Africa and the far western Indian Ocean; suppressed over Maritime Continent.',
    indianMonsoonImpact: 'Signals onset of a new eastward convective pulse approaching the western Indian Ocean; favours break-to-active transition in ~10–15 days.',
    sources: ['src_ph_noaa_mjo', 'src_imd_enso_faq'],
  },
  {
    phase: 2,
    label: 'Phase 2 · Western Indian Ocean',
    longitudeBand: '45°E–75°E',
    convectionFocus: 'Strong rising air and deep convection over the equatorial western Indian Ocean and Arabian Sea approaches.',
    indianMonsoonImpact: 'Drives cross-equatorial moisture surge and strengthens active monsoon rainfall over Peninsular and central India (BSISO northward propagation).',
    sources: ['src_ph_noaa_mjo', 'src_ph_bsiso_2023', 'src_imd_enso_faq'],
  },
  {
    phase: 3,
    label: 'Phase 3 · Eastern Indian Ocean',
    longitudeBand: '75°E–105°E',
    convectionFocus: 'Peak Indian Ocean convection centred over Bay of Bengal, Sri Lanka, and Sumatra.',
    indianMonsoonImpact: 'Peak active monsoon phase over India; boosts Bay of Bengal low-pressure systems and cyclogenesis in pre-/post-monsoon windows.',
    sources: ['src_ph_noaa_mjo', 'src_ph_bsiso_2023', 'src_imd_enso_faq'],
  },
  {
    phase: 4,
    label: 'Phase 4 · Maritime Continent (West)',
    longitudeBand: '105°E–130°E',
    convectionFocus: 'Convection shifts eastward onto Sumatra, Java, Malaysia, and the South China Sea.',
    indianMonsoonImpact: 'Transition toward monsoon break over central India as subsidence begins building behind the pulse in the Arabian Sea.',
    sources: ['src_ph_noaa_mjo', 'src_ph_bsiso_2023'],
  },
  {
    phase: 5,
    label: 'Phase 5 · Maritime Continent (East)',
    longitudeBand: '130°E–155°E',
    convectionFocus: 'Convection over Borneo, New Guinea, and northern Australia; suppressed Indian Ocean.',
    indianMonsoonImpact: 'Suppressed convection across the Indian Ocean favours weak or break monsoon conditions over central and northwestern India.',
    sources: ['src_ph_noaa_mjo', 'src_imd_enso_faq'],
  },
  {
    phase: 6,
    label: 'Phase 6 · Western Pacific',
    longitudeBand: '155°E–180°E',
    convectionFocus: 'Active tropical convection over the West Pacific warm pool; strong Indian Ocean subsidence.',
    indianMonsoonImpact: 'Tends to suppress Indian summer monsoon rainfall and favour monsoon break spells while enhancing West Pacific typhoon genesis.',
    sources: ['src_ph_noaa_mjo', 'src_imd_enso_faq'],
  },
  {
    phase: 7,
    label: 'Phase 7 · Central Pacific',
    longitudeBand: '180°E–140°W',
    convectionFocus: 'Convection reaches the International Date Line / central Pacific; dry phase lingers over South Asia.',
    indianMonsoonImpact: 'Extended suppressed phase over India; westerly wind bursts in the Pacific can interact with developing El Niño anomalies.',
    sources: ['src_ph_noaa_mjo', 'src_ph_noaa_cpc_ensofaq'],
  },
  {
    phase: 8,
    label: 'Phase 8 · Eastern Pacific & Atlantic',
    longitudeBand: '140°W–20°W',
    convectionFocus: 'Weakened convective envelope crosses the Americas and Atlantic toward Africa.',
    indianMonsoonImpact: 'Suppressed phase clears over the Indian Ocean ahead of renewed Phase 1–2 regeneration.',
    sources: ['src_ph_noaa_mjo'],
  },
];

export type ModokiPhase = 'neutral' | 'el_nino_modoki' | 'la_nina_modoki';

export const MODOKI_INFO: Record<ModokiPhase, PhaseInfo & { boxes?: string }> = {
  neutral: {
    label: 'Modoki Neutral',
    mechanism: 'No isolated central-Pacific SST dipole relative to eastern and western tropical Pacific flanks.',
    world: [],
    sources: ['src_ph_jamstec_modoki'],
  },
  el_nino_modoki: {
    label: 'El Niño Modoki (Central-Pacific Warm)',
    mechanism:
      'A warm SST anomaly concentrated in the central equatorial Pacific (Box A: 165°E–140°W, 10°S–10°N) flanked by cooler SST anomalies in both the eastern (Box B: 110°W–70°W) and western (Box C: 125°E–145°E) Pacific, forming a two-cell Walker circulation anomaly.',
    world: [
      'Shifts tropical convection into the central Pacific rather than Peru, altering subtropical jet teleconnections.',
      'JAMSTEC studies (Ratnam et al. 2010, 2011) show Modoki teleconnections suppress Indian monsoon rainfall via a distinct central-Pacific subsidence corridor.',
    ],
    boxes: 'EMI = A (165°E–140°W, 10°S–10°N) − 0.5·B (110°W–70°W, 15°S–5°N) − 0.5·C (125°E–145°E, 10°S–20°N)',
    sources: ['src_ph_jamstec_modoki', 'src_imd_enso_faq'],
  },
  la_nina_modoki: {
    label: 'La Niña Modoki (Central-Pacific Cool)',
    mechanism:
      'A cool SST anomaly centred in the central equatorial Pacific flanked by warmer anomalies in the far eastern and western tropical Pacific.',
    world: ['Tends to reinforce ascending motion over the Maritime Continent and eastern Indian Ocean, favouring wetter conditions across parts of South and Southeast Asia.'],
    sources: ['src_ph_jamstec_modoki'],
  },
};

export type SamPhase = 'negative' | 'neutral' | 'positive';

export const SAM_INFO: Record<SamPhase, PhaseInfo> = {
  negative: {
    label: 'SAM Negative (AAO−)',
    mechanism:
      'The Southern Hemisphere mid-to-high-latitude westerly belt and storm track expand northward toward the equator, weakening pressure gradients over Antarctica.',
    world: [
      'Brings wetter winter fronts to southern Australia and shifts Roaring Forties storm tracks equatorward across the Southern Ocean.',
    ],
    sources: ['src_ph_noaa_cpc_aao'],
  },
  neutral: {
    label: 'SAM Neutral',
    mechanism: 'Southern Ocean westerly wind belt sits near its climatological latitude band around 50°S–60°S.',
    world: [],
    sources: ['src_ph_noaa_cpc_aao'],
  },
  positive: {
    label: 'SAM Positive (AAO+)',
    mechanism:
      'The belt of strong Southern Hemisphere westerlies contracts poleward toward Antarctica, strengthening circumpolar winds around 60°S.',
    world: [
      'Positive SAM anomalies have trended upward in recent decades (Dec–May), linked to drier cool-season conditions in southern Australia and altered Agulhas/Southern Ocean ventilation.',
    ],
    sources: ['src_ph_noaa_cpc_aao', 'src_ph_agulhas_os_2025'],
  },
};

export type QboPhase = 'westerly' | 'easterly';

export const QBO_INFO: Record<QboPhase, PhaseInfo> = {
  westerly: {
    label: 'QBO Westerly (QBO-W)',
    mechanism:
      'Downward-propagating equatorial stratospheric zonal winds (5°S–5°N, 100–10 hPa) blow from west to east in an ~28-month cycle measured at Singapore (station 48698).',
    world: [
      'Tends to support a stronger, less disturbed Northern Hemisphere winter polar vortex (Holton–Tan relationship) and modulates tropical tropopause stability.',
    ],
    sources: ['src_ph_nasa_gsfc_qbo', 'src_ph_nws_polar_vortex'],
  },
  easterly: {
    label: 'QBO Easterly (QBO-E)',
    mechanism:
      'Downward-propagating equatorial lower-stratospheric winds blow from east to west, alternating roughly every 14 months within the ~28-month QBO cycle.',
    world: [
      'Favours a weaker, more easily disturbed NH polar vortex (higher odds of Sudden Stratospheric Warming) and can modulate MJO amplitude in boreal winter.',
    ],
    sources: ['src_ph_nasa_gsfc_qbo', 'src_ph_metoffice_ssw', 'src_ph_noaa_mjo'],
  },
};

export interface ExtendedOscillationEntry {
  id: string;
  name: string;
  region: string;
  timescale: string;
  india_relevance: string;
  source_ids: string[];
  dataset_licence_note: string;
}

export const EXTENDED_OSCILLATIONS: readonly ExtendedOscillationEntry[] = [
  {
    id: 'osc_enso',
    name: 'El Niño–Southern Oscillation (ENSO)',
    region: 'Equatorial Pacific (Niño-3.4: 5°N–5°S, 170°W–120°W)',
    timescale: '2–7 years (typically 9–12 month El Niño; 1–3 year La Niña)',
    india_relevance: 'Primary interannual driver of Indian SW monsoon droughts/floods and temperature extremes (IMD FAQ).',
    source_ids: ['src_imd_enso_faq', 'src_ph_noaa_cpc_ensofaq', 'src_nws_roni_2026'],
    dataset_licence_note: 'NOAA CPC ONI / RONI — U.S. Government Public Domain',
  },
  {
    id: 'osc_iod',
    name: 'Indian Ocean Dipole (IOD)',
    region: 'Tropical Indian Ocean (West 50–70°E, 10°S–10°N vs East 90–110°E, 10°S–0°)',
    timescale: 'Seasonal (May–Jun onset, Aug–Oct peak)',
    india_relevance: 'Positive IOD favours Indian summer monsoon and can partially offset El Niño drying (e.g. 1997, 2019).',
    source_ids: ['src_imd_enso_faq', 'src_ph_jamstec_iod', 'src_climategov_iod_2020'],
    dataset_licence_note: 'NOAA PSL DMI / ERSST v5 (Public Domain). BoM IOD series excluded from commercial bundle.',
  },
  {
    id: 'osc_mjo',
    name: 'Madden–Julian Oscillation (MJO)',
    region: 'Global Tropics (Phases 1–8 eastward loop; strongest over Indian Ocean & Maritime Continent)',
    timescale: 'Intraseasonal (30–60 days)',
    india_relevance: 'Phases 2–3 enhance Indian Ocean convection and trigger active monsoon spells and Bay cyclones; Phases 5–7 favour monsoon breaks.',
    source_ids: ['src_ph_noaa_mjo', 'src_ph_bsiso_2023', 'src_imd_enso_faq'],
    dataset_licence_note: 'NOAA CPC MJO / OLR — U.S. Government Public Domain',
  },
  {
    id: 'osc_modoki',
    name: 'El Niño Modoki (Central-Pacific ENSO)',
    region: 'Central Equatorial Pacific (165°E–140°W) flanked by cooler East/West poles',
    timescale: 'Interannual (multi-year events)',
    india_relevance: 'Central-Pacific warming induces distinct subsidence teleconnections suppressing Indian summer monsoon rainfall (JAMSTEC).',
    source_ids: ['src_ph_jamstec_modoki', 'src_imd_enso_faq'],
    dataset_licence_note: 'Computed from NOAA ERSST v5 (U.S. Government Public Domain)',
  },
  {
    id: 'osc_sam',
    name: 'Southern Annular Mode (SAM / AAO)',
    region: 'Southern Hemisphere mid-to-high latitude westerly belt (~50°S–60°S)',
    timescale: '10–14 day events; seasonal-to-decadal trends',
    india_relevance: 'Shapes Southern Ocean westerlies, Antarctic sea-ice export, and Agulhas leakage.',
    source_ids: ['src_ph_noaa_cpc_aao', 'src_ph_agulhas_os_2025'],
    dataset_licence_note: 'NOAA CPC AAO index — U.S. Government Public Domain (BoM SAM excluded)',
  },
  {
    id: 'osc_qbo',
    name: 'Quasi-Biennial Oscillation (QBO)',
    region: 'Equatorial Lower Stratosphere (5°S–5°N, 100–10 hPa)',
    timescale: '~28 months',
    india_relevance: 'Modulates tropical tropopause convection, MJO amplitude, and extratropical polar vortex/Western Disturbance pathways.',
    source_ids: ['src_ph_nasa_gsfc_qbo', 'src_ph_nws_polar_vortex'],
    dataset_licence_note: 'NASA GSFC QBO / MERRA-2 — CC0 / U.S. Government Public Domain',
  },
];

