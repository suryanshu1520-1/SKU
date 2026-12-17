import type { TimeStopKey } from '../../types/earthSystems';

export const CHINA_INDIA_MONSOON_NOTE = {
  classicSummary:
    'Classical model: Elevated daytime heating of the Tibetan Plateau (>4,500 m) creates a mid-tropospheric thermal pump strengthening SW monsoon winds.',
  boosKuangSummary:
    'Boos & Kuang (Nature 2010) contested finding: Numerical experiments removing the plateau while keeping the narrow Himalaya–Hindu Kush wall show the wall alone thermally insulates warm moist Indian Ocean air from cold northern dry air.',
};

export interface TimeLadderStopSpec {
  key: TimeStopKey;
  label: string;
  short: string;
  defaultYear?: number;
  defaultSeaLevelM: number;
  caption: string;
}

export const TIME_LADDER_STOPS: TimeLadderStopSpec[] = [
  {
    key: 'deep_time',
    label: 'Deep Time (Tectonics)',
    short: 'Deep Time',
    defaultSeaLevelM: 0,
    caption: '52-plate PB2002 / NNR-MORVEL56 drift, Himalayan collision & Deccan Traps over millions of years.',
  },
  {
    key: 'ice_age',
    label: 'Ice Age (-120 m LGM)',
    short: 'Ice Age',
    defaultYear: -19000,
    defaultSeaLevelM: -120,
    caption: 'Glacial sea-level lowering (-120 m) exposes Sundaland, Palk Strait land bridge, and Beringia.',
  },
  {
    key: 'history',
    label: 'History (268 BCE – 1947)',
    short: 'History',
    defaultYear: -267,
    defaultSeaLevelM: 0,
    caption: 'Evidence-shaded inscriptions (Ashoka 268 BCE) transitioning to statutory boundaries (1947 Radcliffe).',
  },
  {
    key: 'modern',
    label: 'Modern Series (1950–2026)',
    short: 'Modern',
    defaultYear: 1996,
    defaultSeaLevelM: 0,
    caption: 'Post-independence reorganisation, interstate river tribunals (Art. 262), and 1996 Farakka Treaty.',
  },
  {
    key: 'this_month',
    label: 'This Month (Dec 2026)',
    short: 'This Month',
    defaultYear: 2026,
    defaultSeaLevelM: 0,
    caption: 'Seasonal monthly monsoon winds, Farakka 30-year expiry (12 Dec 2026), and live basin pressures.',
  },
];

export const HISTORY_YEAR_STOPS = [
  { year: -267, label: '268 BCE · Ashoka' },
  { year: 1947, label: '1947 · Radcliffe' },
  { year: 1996, label: '1996 · Farakka' },
];
