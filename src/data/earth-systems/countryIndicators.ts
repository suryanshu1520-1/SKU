import rawWorldBank from './worldbank-indicators.json';

export type CountryComparisonGroup = 'south_asia' | 'asean' | 'g20';

export interface WorldBankIndicatorValue {
  code: string;
  label: string;
  value: number | null;
  year: number | null;
  unit: string;
  attribution: 'World Bank Open Data (CC BY 4.0)';
}

export interface CountryIndicatorRecord {
  iso3: string;
  name: string;
  capital: string;
  region: string;
  income_level: string;
  groups: string[];
  indicators: Record<string, WorldBankIndicatorValue>;
}

export interface WorldBankDatasetMeta {
  attribution: string;
  licence: string;
  licence_class: string;
  source: string;
  source_id: string;
  url: string;
  iso3_count: number;
  indicator_codes: string[];
  groups: {
    india: string[];
    south_asia_neighbours: string[];
    asean: string[];
    g20_sovereign: string[];
  };
}

interface WorldBankRawPayload {
  meta: WorldBankDatasetMeta;
  countries: Record<string, CountryIndicatorRecord>;
}

const DATASET = rawWorldBank as unknown as WorldBankRawPayload;

export const WORLD_BANK_META: WorldBankDatasetMeta = DATASET.meta;

export const COUNTRY_INDICATORS_BY_ISO3: Readonly<Record<string, CountryIndicatorRecord>> =
  DATASET.countries;

export function getCountryIndicators(iso3: string): CountryIndicatorRecord | undefined {
  return COUNTRY_INDICATORS_BY_ISO3[iso3.toUpperCase()];
}

export interface CountryGroupComparison {
  group: CountryComparisonGroup;
  attribution: string;
  source_id: string;
  countries: CountryIndicatorRecord[];
}

/**
 * Returns verified World Bank API (CC BY 4.0) country records for India & South Asia
 * neighbours, ASEAN 11, or sovereign G20 members.
 */
export function getGroupComparison(group: CountryComparisonGroup): CountryGroupComparison {
  let iso3List: string[] = [];
  if (group === 'south_asia') {
    iso3List = [...DATASET.meta.groups.india, ...DATASET.meta.groups.south_asia_neighbours];
  } else if (group === 'asean') {
    iso3List = [...DATASET.meta.groups.asean];
  } else {
    iso3List = [...DATASET.meta.groups.g20_sovereign];
  }

  const seen = new Set<string>();
  const countries: CountryIndicatorRecord[] = [];
  for (const code of iso3List) {
    const norm = code.toUpperCase();
    if (seen.has(norm)) continue;
    seen.add(norm);
    const rec = COUNTRY_INDICATORS_BY_ISO3[norm];
    if (rec) countries.push(rec);
  }

  return {
    group,
    attribution: DATASET.meta.attribution,
    source_id: DATASET.meta.source_id,
    countries,
  };
}
