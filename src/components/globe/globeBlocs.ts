/**
 * Groupings for the political map's "Colour by: Groupings" lens. Membership as of Dec 2026;
 * see docs/globe/GLOBE_ACTION_ITEMS.md §4 for what to re-check and against which source.
 */
export interface Bloc {
  key: string;
  label: string;
  full: string;
  members: string[]; // ISO3
  founded: string;
  seat: string;
  india: string;
}

export const BLOCS: Bloc[] = [
  {
    key: 'asean',
    label: 'ASEAN',
    full: 'Association of Southeast Asian Nations',
    members: ['BRN', 'KHM', 'IDN', 'LAO', 'MYS', 'MMR', 'PHL', 'SGP', 'THA', 'VNM', 'TLS'],
    founded: '1967, Bangkok Declaration (five founders: Indonesia, Malaysia, Philippines, Singapore, Thailand)',
    seat: 'Secretariat in Jakarta',
    india:
      'Not a member: a Comprehensive Strategic Partner (2022). The ASEAN-India goods FTA dates from 2010 and is the core of the Act East Policy. Timor-Leste joined as the 11th member in Oct 2025.',
  },
  {
    key: 'saarc',
    label: 'SAARC',
    full: 'South Asian Association for Regional Cooperation',
    members: ['AFG', 'BGD', 'BTN', 'IND', 'MDV', 'NPL', 'PAK', 'LKA'],
    founded: '1985, Dhaka',
    seat: 'Secretariat in Kathmandu',
    india: 'Founding member. Summits have stalled since 2016 (the Islamabad summit was called off), so India has leaned on BIMSTEC instead.',
  },
  {
    key: 'bimstec',
    label: 'BIMSTEC',
    full: 'Bay of Bengal Initiative for Multi-Sectoral Technical and Economic Cooperation',
    members: ['BGD', 'BTN', 'IND', 'MMR', 'NPL', 'LKA', 'THA'],
    founded: '1997, Bangkok Declaration',
    seat: 'Secretariat in Dhaka',
    india: 'Founding member: the bridge between Neighbourhood First and Act East, linking South and Southeast Asia around the Bay of Bengal.',
  },
  {
    key: 'quad',
    label: 'Quad',
    full: 'Quadrilateral Security Dialogue',
    members: ['AUS', 'IND', 'JPN', 'USA'],
    founded: '2007, revived 2017; leaders’ summits from 2021',
    seat: 'No secretariat',
    india: 'Member: a partnership for a free and open Indo-Pacific, covering maritime awareness, vaccines, critical technology and disaster relief.',
  },
  {
    key: 'sco',
    label: 'SCO',
    full: 'Shanghai Cooperation Organisation',
    members: ['CHN', 'IND', 'IRN', 'KAZ', 'KGZ', 'PAK', 'RUS', 'TJK', 'UZB', 'BLR'],
    founded: '2001, Shanghai',
    seat: 'Secretariat in Beijing; anti-terror structure (RATS) in Tashkent',
    india: 'Full member since 2017 (with Pakistan). Iran joined in 2023 and Belarus in 2024.',
  },
  {
    key: 'brics',
    label: 'BRICS',
    full: 'Brazil, Russia, India, China, South Africa and new members',
    members: ['BRA', 'RUS', 'IND', 'CHN', 'ZAF', 'EGY', 'ETH', 'IRN', 'ARE', 'IDN'],
    founded: '2009 as BRIC; South Africa 2010; expanded 2024 and 2025 (Indonesia)',
    seat: 'New Development Bank in Shanghai',
    india: 'Founding member. Saudi Arabia was invited in 2024 but its status is unresolved, so it is not shaded.',
  },
  {
    key: 'g20',
    label: 'G20',
    full: 'Group of Twenty',
    members: ['ARG', 'AUS', 'BRA', 'CAN', 'CHN', 'FRA', 'DEU', 'IND', 'IDN', 'ITA', 'JPN', 'KOR', 'MEX', 'RUS', 'SAU', 'ZAF', 'TUR', 'GBR', 'USA'],
    founded: '1999 (finance ministers); leaders’ summits from 2008',
    seat: 'Rotating presidency, no secretariat',
    india: 'Member. India held the 2023 presidency (New Delhi summit), where the African Union became a permanent member. The EU and AU are members too but are not countries, so they are not shaded.',
  },
  {
    key: 'iora',
    label: 'IORA',
    full: 'Indian Ocean Rim Association',
    members: ['AUS', 'BGD', 'COM', 'FRA', 'IND', 'IDN', 'IRN', 'KEN', 'MDG', 'MYS', 'MDV', 'MUS', 'MOZ', 'OMN', 'SYC', 'SGP', 'SOM', 'ZAF', 'LKA', 'TZA', 'THA', 'ARE', 'YEM'],
    founded: '1997',
    seat: 'Secretariat in Mauritius',
    india: 'Founding member, central to SAGAR (Security and Growth for All in the Region). France is a member through Réunion.',
  },
  {
    key: 'mgc',
    label: 'Mekong-Ganga',
    full: 'Mekong-Ganga Cooperation',
    members: ['IND', 'KHM', 'LAO', 'MMR', 'THA', 'VNM'],
    founded: '2000, Vientiane',
    seat: 'No secretariat',
    india: 'Member: tourism, culture, education and transport links between India and the Mekong countries, named after the two great rivers.',
  },
  {
    key: 'rcep',
    label: 'RCEP',
    full: 'Regional Comprehensive Economic Partnership',
    members: ['BRN', 'KHM', 'IDN', 'LAO', 'MYS', 'MMR', 'PHL', 'SGP', 'THA', 'VNM', 'AUS', 'CHN', 'JPN', 'KOR', 'NZL'],
    founded: 'Signed 2020, in force 2022',
    seat: 'No secretariat',
    india: 'Not a member: India walked out of the talks in Nov 2019, citing the risk of cheap Chinese imports flooding in and its dairy and farm sectors.',
  },
  {
    key: 'eu',
    label: 'EU',
    full: 'European Union (27 Member States)',
    members: ['AUT', 'BEL', 'BGR', 'HRV', 'CYP', 'CZE', 'DNK', 'EST', 'FIN', 'FRA', 'DEU', 'GRC', 'HUN', 'IRL', 'ITA', 'LVA', 'LTU', 'LUX', 'MLT', 'NLD', 'POL', 'PRT', 'ROU', 'SVK', 'SVN', 'ESP', 'SWE'],
    founded: 'Maastricht 1993 (EEC 1957)',
    seat: 'Brussels, Belgium',
    india: 'India and the EU concluded their landmark Free Trade Agreement on 27 Jan 2026 alongside a Security & Defence Partnership; EU CBAM definitive phase began 1 Jan 2026.',
  },
  {
    key: 'au',
    label: 'AU',
    full: 'African Union (55 Member States)',
    members: ['AGO', 'BDI', 'BEN', 'BFA', 'BWA', 'CAF', 'CIV', 'CMR', 'COD', 'COG', 'COM', 'CPV', 'DJI', 'DZA', 'EGY', 'ERI', 'ETH', 'GAB', 'GHA', 'GIN', 'GMB', 'GNB', 'GNQ', 'KEN', 'LBR', 'LBY', 'LSO', 'MAR', 'MDG', 'MLI', 'MOZ', 'MRT', 'MUS', 'MWI', 'NAM', 'NER', 'NGA', 'RWA', 'SDN', 'SDS', 'SEN', 'SLE', 'SOM', 'STP', 'SWZ', 'SYC', 'TCD', 'TGO', 'TUN', 'TZA', 'UGA', 'ZAF', 'ZMB', 'ZWE', 'ESH'],
    founded: 'Durban 2002 (OAU 1963)',
    seat: 'Addis Ababa, Ethiopia',
    india: 'India championed the AU’s permanent admission to the G20 during the 2023 New Delhi Presidency and partners across AfCFTA, ITEC, and AIKEYME maritime drills.',
  },
  {
    key: 'commonwealth',
    label: 'Commonwealth',
    full: 'Commonwealth of Nations (56 Member States)',
    members: ['ATG', 'AUS', 'BHS', 'BGD', 'BRB', 'BLZ', 'BWA', 'BRN', 'CMR', 'CAN', 'CYP', 'DMA', 'SWZ', 'FJI', 'GAB', 'GMB', 'GHA', 'GRD', 'GUY', 'IND', 'JAM', 'KEN', 'KIR', 'LSO', 'MWI', 'MYS', 'MDV', 'MLT', 'MUS', 'MOZ', 'NAM', 'NRU', 'NZL', 'NGA', 'PAK', 'PNG', 'RWA', 'KNA', 'LCA', 'VCT', 'WSM', 'SYC', 'SLE', 'SGP', 'SLB', 'ZAF', 'LKA', 'TZA', 'TGO', 'TON', 'TTO', 'TUV', 'UGA', 'GBR', 'VUT', 'ZMB'],
    founded: '1949 London Declaration',
    seat: 'London, United Kingdom',
    india: 'India is a founding modern member under the 1949 London Declaration (allowing republics inside the association); excludes non-colonial misconceptions as Gabon, Togo, Mozambique and Rwanda are members.',
  },
  {
    key: 'opec-plus',
    label: 'OPEC+',
    full: 'OPEC & OPEC+ (Post-1 May 2026 UAE Exit)',
    members: ['DZA', 'COG', 'GNQ', 'GAB', 'IRN', 'IRQ', 'KWT', 'LBY', 'NGA', 'SAU', 'VEN', 'RUS', 'KAZ', 'AZE', 'BHR', 'BRN', 'MYS', 'MEX', 'OMN', 'SDS', 'SDN'],
    founded: '1960 OPEC / 2016 DoC',
    seat: 'Vienna, Austria',
    india: 'Not a member: as a major crude importer, India’s inflation and import bill track OPEC+ supply quotas closely. UAE formally exited OPEC/OPEC+ effective 1 May 2026.',
  },
  {
    key: 'gcc',
    label: 'GCC',
    full: 'Gulf Cooperation Council',
    members: ['BHR', 'KWT', 'OMN', 'QAT', 'SAU', 'ARE'],
    founded: '1981 (Abu Dhabi)',
    seat: 'Riyadh, Saudi Arabia',
    india: 'India’s largest regional trade-bloc partner and host to ~9.9M Indian diaspora workers; UAE CEPA (2022), Oman CEPA (2026), and India–GCC FTA negotiations (launched Feb 2026). Iran and Yemen are not members.',
  },
  {
    key: 'ipef',
    label: 'IPEF',
    full: 'Indo-Pacific Economic Framework for Prosperity',
    members: ['AUS', 'BRN', 'FJI', 'IND', 'IDN', 'JPN', 'MYS', 'NZL', 'PHL', 'SGP', 'KOR', 'THA', 'USA', 'VNM'],
    founded: '2022 (Tokyo)',
    seat: 'No secretariat',
    india: 'A founding member in Pillars II (Supply Chains — Vice-Chair), III (Clean Economy), and IV (Fair Economy); opted out of Pillar I (Trade) as IPEF is not a traditional tariff FTA.',
  },
  {
    key: 'i2u2',
    label: 'I2U2',
    full: 'India–Israel–UAE–USA (“West Asian Quad”)',
    members: ['IND', 'ISR', 'ARE', 'USA'],
    founded: '2021',
    seat: 'No secretariat',
    india: 'Pairs Gulf capital, US/Israeli agro-tech, and Indian industrial scale on food corridors and Gujarat hybrid renewable projects, enabled diplomatically by the 2020 Abraham Accords.',
  },
];

/** Island/territory members absent from the map's simplified country polygons: named in the note instead of shaded. */
export const UNSHADED_MEMBERS: Record<string, string> = {
  MDV: 'Maldives',
  SYC: 'Seychelles',
  KNA: 'St Kitts and Nevis',
  NRU: 'Nauru',
  TUV: 'Tuvalu',
  ESH: 'Sahrawi Arab Democratic Republic',
};

export const BLOC_BY_KEY: Record<string, Bloc> = Object.fromEntries(BLOCS.map((b) => [b.key, b]));
