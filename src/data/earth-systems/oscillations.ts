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
