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
];

/** Island members too small for the map's country polygons: named in the note instead of shaded. */
export const UNSHADED_MEMBERS: Record<string, string> = { MDV: 'Maldives', SYC: 'Seychelles' };

export const BLOC_BY_KEY: Record<string, Bloc> = Object.fromEntries(BLOCS.map((b) => [b.key, b]));
