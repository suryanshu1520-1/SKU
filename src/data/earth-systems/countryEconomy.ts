/**
 * What each country trades and with whom (CEPII BACI) and its World Bank headline numbers, for every country
 * on the map. Built by scripts/globe/build_country_economy.py and loaded the first time a reading asks for it.
 */

export type TradeSide = 'sells' | 'buys';

export interface CountryTrade {
  /** US$ billion, goods only. */
  bn: number;
  /** Partner code and its share of the total, biggest first. */
  with: [string, number][];
  goods: [string, number][];
}

export interface CountryEconomy {
  name: string;
  sells?: CountryTrade;
  buys?: CountryTrade;
  /** World Bank code -> latest value and its year. */
  wb?: Record<string, [number, number]>;
}

export interface CountryEconomyData {
  meta: { trade_year: number; world_trade_bn: number; names: Record<string, string>; licence_class: string; attribution: string };
  countries: Record<string, CountryEconomy>;
}

export const TRADE_SOURCE_ID = 'src_cepii_baci';
export const WORLD_BANK_SOURCE_ID = 'src_worldbank_open_data';

type Unit = 'people' | 'usd' | 'pct' | 'index';

export const COUNTRY_NUMBERS: { code: string; label: string; unit: Unit }[] = [
  { code: 'SP.POP.TOTL', label: 'Population', unit: 'people' },
  { code: 'NY.GDP.PCAP.CD', label: 'GDP per person', unit: 'usd' },
  { code: 'SI.POV.DDAY', label: 'People living on under $3 a day', unit: 'pct' },
  { code: 'SI.POV.GINI', label: 'Inequality (Gini: 0 is equal, 100 is most unequal)', unit: 'index' },
  { code: 'SP.URB.TOTL.IN.ZS', label: 'People in towns and cities', unit: 'pct' },
  { code: 'AG.LND.FRST.ZS', label: 'Land under forest', unit: 'pct' },
  { code: 'EG.FEC.RNEW.ZS', label: 'Energy from renewables', unit: 'pct' },
  { code: 'NE.TRD.GNFS.ZS', label: 'Trade, compared with GDP', unit: 'pct' },
];

export function fmtNumber(v: number, unit: Unit) {
  if (unit === 'usd') return `US$${Math.round(v).toLocaleString()}`;
  if (unit === 'people') return v >= 1e9 ? `${(v / 1e9).toFixed(2)} billion` : v >= 1e6 ? `${(v / 1e6).toFixed(1)} million` : v.toLocaleString();
  return unit === 'pct' ? `${v.toFixed(1)}%` : v.toFixed(1);
}

export const fmtBillions = (bn: number) =>
  bn >= 1000 ? `US$${(bn / 1000).toFixed(2)} trillion` : bn >= 1 ? `US$${bn < 10 ? bn.toFixed(1) : Math.round(bn)} billion` : `US$${Math.round(bn * 1000)} million`;

export const fmtShare = (v: number) => (v < 1 ? 'under 1%' : `${Math.round(v)}%`);

let pending: Promise<CountryEconomyData> | null = null;

export function loadCountryEconomy(): Promise<CountryEconomyData> {
  pending ??= fetch('/assets/globe/countries.json').then((r) => {
    if (!r.ok) throw new Error(`countries.json ${r.status}`);
    return r.json() as Promise<CountryEconomyData>;
  });
  // A failed download can be tried again next time
  pending.catch(() => (pending = null));
  return pending;
}
