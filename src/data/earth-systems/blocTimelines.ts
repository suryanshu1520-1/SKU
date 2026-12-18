import { BLOC_BY_KEY } from '../../components/globe/globeBlocs';

export interface BlocMemberEvent {
  iso3: string;
  joined_year: number;
  left_year?: number;
  note?: string;
}

export interface BlocSummitHost {
  year: number;
  city: string;
  country_iso3: string;
  note?: string;
}

export interface BlocIndiaTradeFigure {
  fiscal_year: string;
  exports_usd_bn?: number;
  imports_usd_bn?: number;
  total_usd_bn?: number;
  qualitative_note: string;
  source_id: string;
}

export interface BlocTimeline {
  key: string;
  founded_year: number;
  member_events: BlocMemberEvent[];
  summit_hosts: BlocSummitHost[];
  india_trade_figures: BlocIndiaTradeFigure;
}

/**
 * Membership timelines, summit hosts, and India trade figures for all 17 groupings
 * in globeBlocs.ts (BLOC_BY_KEY).
 */
export const BLOC_TIMELINES: Record<string, BlocTimeline> = {
  asean: {
    key: 'asean',
    founded_year: 1967,
    member_events: [
      { iso3: 'IDN', joined_year: 1967, note: 'Bangkok Declaration founder' },
      { iso3: 'MYS', joined_year: 1967, note: 'Bangkok Declaration founder' },
      { iso3: 'PHL', joined_year: 1967, note: 'Bangkok Declaration founder' },
      { iso3: 'SGP', joined_year: 1967, note: 'Bangkok Declaration founder' },
      { iso3: 'THA', joined_year: 1967, note: 'Bangkok Declaration founder' },
      { iso3: 'BRN', joined_year: 1984 },
      { iso3: 'VNM', joined_year: 1995 },
      { iso3: 'LAO', joined_year: 1997 },
      { iso3: 'MMR', joined_year: 1997 },
      { iso3: 'KHM', joined_year: 1999 },
      { iso3: 'TLS', joined_year: 2025, note: 'Admitted as 11th member in Oct 2025' },
    ],
    summit_hosts: [
      { year: 1976, city: 'Bali', country_iso3: 'IDN', note: 'First ASEAN Summit & Treaty of Amity and Cooperation' },
      { year: 2023, city: 'Labuan Bajo / Jakarta', country_iso3: 'IDN' },
      { year: 2024, city: 'Vientiane', country_iso3: 'LAO' },
      { year: 2025, city: 'Kuala Lumpur', country_iso3: 'MYS', note: 'Timor-Leste full accession' },
    ],
    india_trade_figures: {
      fiscal_year: 'FY 2023–24',
      exports_usd_bn: 41.21,
      imports_usd_bn: 79.67,
      total_usd_bn: 120.88,
      qualitative_note: 'India’s 4th-largest trading partner bloc; India runs a persistent deficit under the 2010 AIFTA goods pact (under AITIGA review).',
      source_id: 'src_dgcis_commerce_trade',
    },
  },
  saarc: {
    key: 'saarc',
    founded_year: 1985,
    member_events: [
      { iso3: 'BGD', joined_year: 1985, note: 'Founding member (Dhaka Charter)' },
      { iso3: 'BTN', joined_year: 1985, note: 'Founding member' },
      { iso3: 'IND', joined_year: 1985, note: 'Founding member' },
      { iso3: 'MDV', joined_year: 1985, note: 'Founding member' },
      { iso3: 'NPL', joined_year: 1985, note: 'Founding member' },
      { iso3: 'PAK', joined_year: 1985, note: 'Founding member' },
      { iso3: 'LKA', joined_year: 1985, note: 'Founding member' },
      { iso3: 'AFG', joined_year: 2007, note: 'Joined at 14th Summit (New Delhi)' },
    ],
    summit_hosts: [
      { year: 1985, city: 'Dhaka', country_iso3: 'BGD', note: '1st SAARC Summit' },
      { year: 2007, city: 'New Delhi', country_iso3: 'IND', note: 'Afghanistan admitted' },
      { year: 2014, city: 'Kathmandu', country_iso3: 'NPL', note: '18th Summit (most recent held; 2016 Islamabad cancelled)' },
    ],
    india_trade_figures: {
      fiscal_year: 'FY 2023–24',
      exports_usd_bn: 25.1,
      imports_usd_bn: 4.8,
      total_usd_bn: 29.9,
      qualitative_note: 'Intra-SAARC trade remains ~5% of the region’s total trade; Bangladesh and Nepal lead India’s neighbourhood exports.',
      source_id: 'src_dgcis_commerce_trade',
    },
  },
  bimstec: {
    key: 'bimstec',
    founded_year: 1997,
    member_events: [
      { iso3: 'BGD', joined_year: 1997, note: 'BIST-EC Bangkok founder' },
      { iso3: 'IND', joined_year: 1997, note: 'BIST-EC Bangkok founder' },
      { iso3: 'LKA', joined_year: 1997, note: 'BIST-EC Bangkok founder' },
      { iso3: 'THA', joined_year: 1997, note: 'BIST-EC Bangkok founder' },
      { iso3: 'MMR', joined_year: 1997, note: 'Joined Dec 1997 (renamed BIMST-EC)' },
      { iso3: 'BTN', joined_year: 2004 },
      { iso3: 'NPL', joined_year: 2004 },
    ],
    summit_hosts: [
      { year: 2004, city: 'Bangkok', country_iso3: 'THA', note: '1st BIMSTEC Summit; Nepal & Bhutan admitted' },
      { year: 2018, city: 'Kathmandu', country_iso3: 'NPL', note: '4th Summit' },
      { year: 2022, city: 'Colombo', country_iso3: 'LKA', note: '5th Summit; BIMSTEC Charter signed' },
      { year: 2025, city: 'Bangkok', country_iso3: 'THA', note: '6th Summit (Maritime Transport Cooperation Agreement)' },
    ],
    india_trade_figures: {
      fiscal_year: 'FY 2023–24',
      exports_usd_bn: 23.4,
      imports_usd_bn: 18.2,
      total_usd_bn: 41.6,
      qualitative_note: 'Key Bay of Bengal corridor integrating India’s Act East and Neighbourhood First with Thailand, Myanmar, and Bangladesh.',
      source_id: 'src_dgcis_commerce_trade',
    },
  },
  quad: {
    key: 'quad',
    founded_year: 2007,
    member_events: [
      { iso3: 'AUS', joined_year: 2007, note: 'Initiated 2007; paused 2008; revived Nov 2017' },
      { iso3: 'IND', joined_year: 2007 },
      { iso3: 'JPN', joined_year: 2007 },
      { iso3: 'USA', joined_year: 2007 },
    ],
    summit_hosts: [
      { year: 2021, city: 'Washington, D.C.', country_iso3: 'USA', note: 'First in-person Leaders’ Summit' },
      { year: 2022, city: 'Tokyo', country_iso3: 'JPN', note: 'Launched IPMDA maritime domain awareness' },
      { year: 2023, city: 'Hiroshima', country_iso3: 'JPN', note: 'G7 sideline Quad Leaders’ meeting' },
      { year: 2024, city: 'Wilmington', country_iso3: 'USA' },
    ],
    india_trade_figures: {
      fiscal_year: 'FY 2023–24',
      exports_usd_bn: 85.3,
      imports_usd_bn: 75.5,
      total_usd_bn: 160.8,
      qualitative_note: 'Anchored by USA (India’s largest goods export market), Japan ODA/FDI, and Australia ECTA (2022) critical minerals & coal.',
      source_id: 'src_dgcis_commerce_trade',
    },
  },
  sco: {
    key: 'sco',
    founded_year: 2001,
    member_events: [
      { iso3: 'CHN', joined_year: 2001, note: 'Shanghai founder' },
      { iso3: 'KAZ', joined_year: 2001, note: 'Shanghai founder' },
      { iso3: 'KGZ', joined_year: 2001, note: 'Shanghai founder' },
      { iso3: 'RUS', joined_year: 2001, note: 'Shanghai founder' },
      { iso3: 'TJK', joined_year: 2001, note: 'Shanghai founder' },
      { iso3: 'UZB', joined_year: 2001, note: 'Shanghai founder' },
      { iso3: 'IND', joined_year: 2017, note: 'Astana Summit full accession' },
      { iso3: 'PAK', joined_year: 2017, note: 'Astana Summit full accession' },
      { iso3: 'IRN', joined_year: 2023, note: 'New Delhi virtual summit accession' },
      { iso3: 'BLR', joined_year: 2024, note: 'Astana Summit accession' },
    ],
    summit_hosts: [
      { year: 2017, city: 'Astana', country_iso3: 'KAZ', note: 'India & Pakistan admitted' },
      { year: 2022, city: 'Samarkand', country_iso3: 'UZB' },
      { year: 2023, city: 'New Delhi (Virtual)', country_iso3: 'IND', note: 'Iran admitted under Indian Presidency' },
      { year: 2024, city: 'Astana', country_iso3: 'KAZ', note: 'Belarus admitted' },
    ],
    india_trade_figures: {
      fiscal_year: 'FY 2023–24',
      exports_usd_bn: 23.1,
      imports_usd_bn: 165.4,
      total_usd_bn: 188.5,
      qualitative_note: 'Dominated by heavy deficits with China (~$85 bn) and discounted Russian crude imports (~$61 bn); Central Asia remains modest.',
      source_id: 'src_dgcis_commerce_trade',
    },
  },
  brics: {
    key: 'brics',
    founded_year: 2009,
    member_events: [
      { iso3: 'BRA', joined_year: 2009, note: 'BRIC Yekaterinburg founder' },
      { iso3: 'RUS', joined_year: 2009, note: 'BRIC Yekaterinburg founder' },
      { iso3: 'IND', joined_year: 2009, note: 'BRIC Yekaterinburg founder' },
      { iso3: 'CHN', joined_year: 2009, note: 'BRIC Yekaterinburg founder' },
      { iso3: 'ZAF', joined_year: 2010, note: 'Joined Dec 2010 (first summit Sanya 2011)' },
      { iso3: 'EGY', joined_year: 2024, note: 'BRICS+ expansion Jan 2024' },
      { iso3: 'ETH', joined_year: 2024, note: 'BRICS+ expansion Jan 2024' },
      { iso3: 'IRN', joined_year: 2024, note: 'BRICS+ expansion Jan 2024' },
      { iso3: 'ARE', joined_year: 2024, note: 'BRICS+ expansion Jan 2024' },
      { iso3: 'IDN', joined_year: 2025, note: 'Admitted full member Jan 2025' },
    ],
    summit_hosts: [
      { year: 2009, city: 'Yekaterinburg', country_iso3: 'RUS', note: '1st BRIC Summit' },
      { year: 2012, city: 'New Delhi', country_iso3: 'IND', note: '4th Summit; NDB idea proposed' },
      { year: 2016, city: 'Benaulim (Goa)', country_iso3: 'IND', note: '8th Summit' },
      { year: 2023, city: 'Johannesburg', country_iso3: 'ZAF', note: '15th Summit; BRICS+ expansion invited' },
      { year: 2024, city: 'Kazan', country_iso3: 'RUS', note: '16th Summit (first expanded summit)' },
    ],
    india_trade_figures: {
      fiscal_year: 'FY 2023–24',
      exports_usd_bn: 72.5,
      imports_usd_bn: 231.0,
      total_usd_bn: 303.5,
      qualitative_note: 'Includes major partners China, Russia, UAE, and Indonesia; New Development Bank (Shanghai) funds Indian rail and metro loans.',
      source_id: 'src_dgcis_commerce_trade',
    },
  },
  g20: {
    key: 'g20',
    founded_year: 1999,
    member_events: [
      'ARG', 'AUS', 'BRA', 'CAN', 'CHN', 'FRA', 'DEU', 'IND', 'IDN', 'ITA',
      'JPN', 'KOR', 'MEX', 'RUS', 'SAU', 'ZAF', 'TUR', 'GBR', 'USA',
    ].map((iso3) => ({ iso3, joined_year: 1999, note: 'Founding sovereign G20 member (1999; AU joined 2023)' })),
    summit_hosts: [
      { year: 2008, city: 'Washington, D.C.', country_iso3: 'USA', note: '1st G20 Leaders’ Summit' },
      { year: 2022, city: 'Bali', country_iso3: 'IDN' },
      { year: 2023, city: 'New Delhi', country_iso3: 'IND', note: 'African Union admitted permanent member; IMEC MoU' },
      { year: 2024, city: 'Rio de Janeiro', country_iso3: 'BRA' },
      { year: 2025, city: 'Johannesburg', country_iso3: 'ZAF' },
    ],
    india_trade_figures: {
      fiscal_year: 'FY 2023–24',
      exports_usd_bn: 268.0,
      imports_usd_bn: 412.0,
      total_usd_bn: 680.0,
      qualitative_note: 'Accounts for over 60% of India’s total external merchandise trade across the US, China, EU, Saudi Arabia, Russia, and Japan.',
      source_id: 'src_dgcis_commerce_trade',
    },
  },
  iora: {
    key: 'iora',
    founded_year: 1997,
    member_events: [
      { iso3: 'AUS', joined_year: 1997 },
      { iso3: 'IND', joined_year: 1997 },
      { iso3: 'IDN', joined_year: 1997 },
      { iso3: 'KEN', joined_year: 1997 },
      { iso3: 'MYS', joined_year: 1997 },
      { iso3: 'MUS', joined_year: 1997 },
      { iso3: 'OMN', joined_year: 1997 },
      { iso3: 'SGP', joined_year: 1997 },
      { iso3: 'ZAF', joined_year: 1997 },
      { iso3: 'LKA', joined_year: 1997 },
      { iso3: 'TZA', joined_year: 1997 },
      { iso3: 'YEM', joined_year: 1997 },
      { iso3: 'BGD', joined_year: 1999 },
      { iso3: 'IRN', joined_year: 1999 },
      { iso3: 'THA', joined_year: 1999 },
      { iso3: 'ARE', joined_year: 1999 },
      { iso3: 'SYC', joined_year: 2011 },
      { iso3: 'COM', joined_year: 2012 },
      { iso3: 'MDG', joined_year: 1997 },
      { iso3: 'MOZ', joined_year: 1997 },
      { iso3: 'SOM', joined_year: 2014 },
      { iso3: 'MDV', joined_year: 2019 },
      { iso3: 'FRA', joined_year: 2020, note: 'Admitted via Réunion Indian Ocean territory' },
    ],
    summit_hosts: [
      { year: 1997, city: 'Port Louis', country_iso3: 'MUS', note: 'IOR-ARC Charter adopted' },
      { year: 2017, city: 'Jakarta', country_iso3: 'IDN', note: '1st IORA Leaders’ Summit' },
      { year: 2023, city: 'Colombo', country_iso3: 'LKA', note: 'Council of Ministers (Sri Lanka Chair 2023–25)' },
    ],
    india_trade_figures: {
      fiscal_year: 'FY 2023–24',
      exports_usd_bn: 118.0,
      imports_usd_bn: 168.0,
      total_usd_bn: 286.0,
      qualitative_note: 'Spans UAE, Singapore, Indonesia, Australia, and East Africa; supports blue economy and SAGAR maritime domain security.',
      source_id: 'src_mea_bloc_summits',
    },
  },
  mgc: {
    key: 'mgc',
    founded_year: 2000,
    member_events: [
      { iso3: 'IND', joined_year: 2000 },
      { iso3: 'KHM', joined_year: 2000 },
      { iso3: 'LAO', joined_year: 2000 },
      { iso3: 'MMR', joined_year: 2000 },
      { iso3: 'THA', joined_year: 2000 },
      { iso3: 'VNM', joined_year: 2000 },
    ],
    summit_hosts: [
      { year: 2000, city: 'Vientiane', country_iso3: 'LAO', note: 'Vientiane Declaration launching MGC' },
      { year: 2012, city: 'New Delhi', country_iso3: 'IND', note: '6th MGC Ministerial Meeting' },
      { year: 2023, city: 'Bangkok', country_iso3: 'THA', note: '12th MGC Ministerial Meeting' },
    ],
    india_trade_figures: {
      fiscal_year: 'FY 2023–24',
      exports_usd_bn: 11.4,
      imports_usd_bn: 21.6,
      total_usd_bn: 33.0,
      qualitative_note: 'Sub-regional Act East cultural & Quick Impact Projects (QIP) corridor led by Vietnam and Thailand trade.',
      source_id: 'src_dgcis_commerce_trade',
    },
  },
  rcep: {
    key: 'rcep',
    founded_year: 2020,
    member_events: [
      'BRN', 'KHM', 'IDN', 'LAO', 'MYS', 'MMR', 'PHL', 'SGP', 'THA', 'VNM',
      'AUS', 'CHN', 'JPN', 'KOR', 'NZL',
    ].map((iso3) => ({ iso3, joined_year: 2020, note: 'Signed Nov 2020 (in force Jan 2022); India withdrew Nov 2019' })),
    summit_hosts: [
      { year: 2019, city: 'Bangkok', country_iso3: 'THA', note: '3rd RCEP Summit; India opted out' },
      { year: 2020, city: 'Hanoi (Virtual)', country_iso3: 'VNM', note: '15 members signed RCEP Agreement' },
    ],
    india_trade_figures: {
      fiscal_year: 'FY 2023–24',
      exports_usd_bn: 83.2,
      imports_usd_bn: 229.6,
      total_usd_bn: 312.8,
      qualitative_note: 'India opted out in Nov 2019 citing ~$146 bn trade deficit across RCEP members (especially China) and dairy/agri sensitivity.',
      source_id: 'src_dgcis_commerce_trade',
    },
  },
  eu: {
    key: 'eu',
    founded_year: 1993,
    member_events: [
      { iso3: 'BEL', joined_year: 1957 },
      { iso3: 'FRA', joined_year: 1957 },
      { iso3: 'DEU', joined_year: 1957 },
      { iso3: 'ITA', joined_year: 1957 },
      { iso3: 'LUX', joined_year: 1957 },
      { iso3: 'NLD', joined_year: 1957 },
      { iso3: 'DNK', joined_year: 1973 },
      { iso3: 'IRL', joined_year: 1973 },
      { iso3: 'GBR', joined_year: 1973, left_year: 2020, note: 'Brexit effective 31 Jan 2020' },
      { iso3: 'GRC', joined_year: 1981 },
      { iso3: 'PRT', joined_year: 1986 },
      { iso3: 'ESP', joined_year: 1986 },
      { iso3: 'AUT', joined_year: 1995 },
      { iso3: 'FIN', joined_year: 1995 },
      { iso3: 'SWE', joined_year: 1995 },
      { iso3: 'CYP', joined_year: 2004 },
      { iso3: 'CZE', joined_year: 2004 },
      { iso3: 'EST', joined_year: 2004 },
      { iso3: 'HUN', joined_year: 2004 },
      { iso3: 'LVA', joined_year: 2004 },
      { iso3: 'LTU', joined_year: 2004 },
      { iso3: 'MLT', joined_year: 2004 },
      { iso3: 'POL', joined_year: 2004 },
      { iso3: 'SVK', joined_year: 2004 },
      { iso3: 'SVN', joined_year: 2004 },
      { iso3: 'BGR', joined_year: 2007 },
      { iso3: 'ROU', joined_year: 2007 },
      { iso3: 'HRV', joined_year: 2013 },
    ],
    summit_hosts: [
      { year: 1993, city: 'Brussels', country_iso3: 'BEL', note: 'Maastricht Treaty entered into force' },
      { year: 2021, city: 'Porto', country_iso3: 'PRT', note: 'India–EU Leaders’ Meeting & Connectivity Partnership' },
      { year: 2026, city: 'New Delhi / Brussels', country_iso3: 'IND', note: 'India–EU Free Trade Agreement concluded 27 Jan 2026' },
    ],
    india_trade_figures: {
      fiscal_year: 'FY 2023–24',
      exports_usd_bn: 75.9,
      imports_usd_bn: 59.4,
      total_usd_bn: 135.3,
      qualitative_note: 'EU is India’s largest regional merchandise export bloc with an Indian surplus; Jan 2026 FTA interfaces with EU CBAM.',
      source_id: 'src_dgcis_commerce_trade',
    },
  },
  au: {
    key: 'au',
    founded_year: 2002,
    member_events: [
      ...(BLOC_BY_KEY.au?.members ?? [])
        .filter((m) => m !== 'SSD' && m !== 'SDS' && m !== 'MAR')
        .map((iso3) => ({ iso3, joined_year: 2002 })),
      { iso3: 'SDS', joined_year: 2011, note: 'South Sudan joined upon independence 2011' },
      { iso3: 'MAR', joined_year: 2017, note: 'Morocco rejoined AU in Jan 2017' },
    ],
    summit_hosts: [
      { year: 2002, city: 'Durban', country_iso3: 'ZAF', note: 'Inaugural AU Summit replacing OAU' },
      { year: 2024, city: 'Addis Ababa', country_iso3: 'ETH', note: 'First summit following AU permanent G20 admission' },
    ],
    india_trade_figures: {
      fiscal_year: 'FY 2023–24',
      exports_usd_bn: 43.2,
      imports_usd_bn: 39.8,
      total_usd_bn: 83.0,
      qualitative_note: 'India is among Africa’s top trade and LOC infrastructure partners (critical minerals, pharma, refined fuels, crude/LNG).',
      source_id: 'src_dgcis_commerce_trade',
    },
  },
  commonwealth: {
    key: 'commonwealth',
    founded_year: 1949,
    member_events: [
      ...(BLOC_BY_KEY.commonwealth?.members ?? [])
        .filter((m) => !['MOZ', 'RWA', 'GAB', 'TGO'].includes(m))
        .map((iso3) => ({ iso3, joined_year: 1949 })),
      { iso3: 'MOZ', joined_year: 1995, note: 'Joined without British colonial tie' },
      { iso3: 'RWA', joined_year: 2009, note: 'Joined without British colonial tie' },
      { iso3: 'GAB', joined_year: 2022, note: 'Joined Kigali CHOGM 2022' },
      { iso3: 'TGO', joined_year: 2022, note: 'Joined Kigali CHOGM 2022' },
    ],
    summit_hosts: [
      { year: 1983, city: 'New Delhi', country_iso3: 'IND', note: 'New Delhi CHOGM' },
      { year: 2022, city: 'Kigali', country_iso3: 'RWA', note: 'Gabon & Togo admitted' },
      { year: 2024, city: 'Apia', country_iso3: 'WSM', note: 'First CHOGM in a Pacific Small Island State' },
    ],
    india_trade_figures: {
      fiscal_year: 'FY 2023–24',
      exports_usd_bn: 82.4,
      imports_usd_bn: 78.6,
      total_usd_bn: 161.0,
      qualitative_note: 'Anchored by UK, Singapore, Australia, Malaysia, Canada, South Africa, and Bangladesh.',
      source_id: 'src_dgcis_commerce_trade',
    },
  },
  'opec-plus': {
    key: 'opec-plus',
    founded_year: 2016,
    member_events: [
      { iso3: 'IRN', joined_year: 1960, note: 'OPEC founder' },
      { iso3: 'IRQ', joined_year: 1960, note: 'OPEC founder' },
      { iso3: 'KWT', joined_year: 1960, note: 'OPEC founder' },
      { iso3: 'SAU', joined_year: 1960, note: 'OPEC founder' },
      { iso3: 'VEN', joined_year: 1960, note: 'OPEC founder' },
      { iso3: 'ARE', joined_year: 1967, left_year: 2026, note: 'UAE exited OPEC/OPEC+ effective 1 May 2026' },
      { iso3: 'LBY', joined_year: 1962, note: 'OPEC member since 1962' },
      { iso3: 'DZA', joined_year: 1969 },
      { iso3: 'NGA', joined_year: 1971 },
      { iso3: 'GAB', joined_year: 1975 },
      { iso3: 'GNQ', joined_year: 2017 },
      { iso3: 'COG', joined_year: 2018 },
      { iso3: 'RUS', joined_year: 2016, note: 'Declaration of Cooperation co-chair' },
      { iso3: 'KAZ', joined_year: 2016 },
      { iso3: 'AZE', joined_year: 2016 },
      { iso3: 'BHR', joined_year: 2016 },
      { iso3: 'BRN', joined_year: 2016 },
      { iso3: 'MYS', joined_year: 2016 },
      { iso3: 'MEX', joined_year: 2016 },
      { iso3: 'OMN', joined_year: 2016 },
      { iso3: 'SDS', joined_year: 2016 },
      { iso3: 'SDN', joined_year: 2016 },
    ],
    summit_hosts: [
      { year: 2016, city: 'Vienna', country_iso3: 'AUT', note: 'Declaration of Cooperation (OPEC+) signed' },
      { year: 2024, city: 'Vienna / Riyadh', country_iso3: 'AUT', note: 'Extended voluntary output cuts' },
    ],
    india_trade_figures: {
      fiscal_year: 'FY 2023–24',
      exports_usd_bn: 34.5,
      imports_usd_bn: 162.0,
      total_usd_bn: 196.5,
      qualitative_note: 'India imports ~87–88% of its crude oil, overwhelmingly from OPEC+ suppliers led by Russia, Iraq, Saudi Arabia, and Kuwait.',
      source_id: 'src_ppac_india_crude_2025',
    },
  },
  gcc: {
    key: 'gcc',
    founded_year: 1981,
    member_events: [
      { iso3: 'BHR', joined_year: 1981 },
      { iso3: 'KWT', joined_year: 1981 },
      { iso3: 'OMN', joined_year: 1981 },
      { iso3: 'QAT', joined_year: 1981 },
      { iso3: 'SAU', joined_year: 1981 },
      { iso3: 'ARE', joined_year: 1981 },
    ],
    summit_hosts: [
      { year: 1981, city: 'Abu Dhabi', country_iso3: 'ARE', note: 'GCC Charter signed' },
      { year: 2023, city: 'Doha', country_iso3: 'QAT', note: '44th GCC Supreme Council' },
      { year: 2024, city: 'Kuwait City', country_iso3: 'KWT', note: '45th GCC Supreme Council' },
    ],
    india_trade_figures: {
      fiscal_year: 'FY 2023–24',
      exports_usd_bn: 56.3,
      imports_usd_bn: 105.5,
      total_usd_bn: 161.8,
      qualitative_note: 'India’s largest regional trade-bloc partner; UAE CEPA (2022) & Oman CEPA (2026) boost exports alongside ~8.9M Indian diaspora.',
      source_id: 'src_dgcis_commerce_trade',
    },
  },
  ipef: {
    key: 'ipef',
    founded_year: 2022,
    member_events: [
      'AUS', 'BRN', 'FJI', 'IND', 'IDN', 'JPN', 'MYS', 'NZL', 'PHL', 'SGP',
      'KOR', 'THA', 'USA', 'VNM',
    ].map((iso3) => ({ iso3, joined_year: 2022, note: 'Founding partner (Tokyo May 2022); India joined Pillars II–IV' })),
    summit_hosts: [
      { year: 2022, city: 'Tokyo', country_iso3: 'JPN', note: 'IPEF launched' },
      { year: 2023, city: 'San Francisco', country_iso3: 'USA', note: 'Supply Chain Agreement signed (Pillar II)' },
      { year: 2024, city: 'Singapore', country_iso3: 'SGP', note: 'Clean & Fair Economy Agreements signed' },
    ],
    india_trade_figures: {
      fiscal_year: 'FY 2023–24',
      exports_usd_bn: 129.0,
      imports_usd_bn: 171.0,
      total_usd_bn: 300.0,
      qualitative_note: 'India participates in Supply Chains (Vice-Chair), Clean Economy, and Fair Economy pillars while staying out of Pillar I (Trade).',
      source_id: 'src_mea_bloc_summits',
    },
  },
  i2u2: {
    key: 'i2u2',
    founded_year: 2021,
    member_events: [
      { iso3: 'IND', joined_year: 2021 },
      { iso3: 'ISR', joined_year: 2021 },
      { iso3: 'ARE', joined_year: 2021 },
      { iso3: 'USA', joined_year: 2021 },
    ],
    summit_hosts: [
      { year: 2022, city: 'Virtual (hosted by USA/India/UAE/Israel)', country_iso3: 'IND', note: '1st I2U2 Leaders’ Summit; announced $2B food parks & Gujarat 300 MW hybrid RE' },
      { year: 2023, city: 'New Delhi (Sherpa/UNGA side)', country_iso3: 'USA', note: 'I2U2 Private Enterprise Partnership launched' },
    ],
    india_trade_figures: {
      fiscal_year: 'FY 2023–24',
      exports_usd_bn: 117.6,
      imports_usd_bn: 92.2,
      total_usd_bn: 209.8,
      qualitative_note: 'Combines India’s top merchandise partners (USA & UAE) with Israeli agro-water technology.',
      source_id: 'src_dgcis_commerce_trade',
    },
  },
};

/**
 * Returns the ISO3 member list for `blocKey` active in `year`.
 */
export function membersInYear(blocKey: string, year: number): string[] {
  const tl = BLOC_TIMELINES[blocKey];
  if (!tl) return [];
  return tl.member_events
    .filter((ev) => ev.joined_year <= year && (ev.left_year === undefined || year < ev.left_year))
    .map((ev) => ev.iso3);
}
