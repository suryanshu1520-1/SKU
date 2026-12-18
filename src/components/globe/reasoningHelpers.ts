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
    caption: 'Amber lines are the coastlines of that age, reconstructed by GPlates (Müller et al. 2022). The land colours underneath are today’s.',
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
    caption: 'The measured record since 1950: global temperature, El Niño and La Niña years, and CO₂.',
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
  { year: 1025, label: '1025 · Chola' },
  { year: 1325, label: '1325 · Delhi Sultanate' },
  { year: 1605, label: '1605 · Mughal' },
  { year: 1858, label: '1858 · Crown & Presidencies' },
  { year: 1947, label: '1947 · Radcliffe' },
  { year: 1996, label: '1996 · Farakka' },
];
