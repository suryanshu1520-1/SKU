/**
 * Policy files: short, sourced histories shown inside a Daily Brief story
 * that belongs to them.
 *
 * Rules for this file:
 * - Every step carries the page it was read on. Official pages first.
 * - Say what happened, not what it means.
 * - "Not seen yet" means we looked and did not find it. It is not a claim that it never happened.
 * - Update `checkedOn` whenever the facts are read again.
 */

export interface PolicySource {
  label: string;
  url: string;
}

export interface PolicyStep {
  /** ISO date. A step known only to the month uses YYYY-MM. */
  date: string;
  text: string;
  source: PolicySource;
}

export interface PolicyChange {
  what: string;
  before: string;
  after: string;
  note?: string;
  /** Two official figures that disagree, rather than an old one and a new one. */
  conflict?: boolean;
  sources: PolicySource[];
}

export interface PolicyQuestion {
  /** Completes “With reference to …”. */
  about: string;
  statements: string[];
  /** True or false for each statement, in order. */
  truth: boolean[];
  /** Why, one line for each statement. */
  reasons: string[];
}

export interface PolicyFile {
  id: string;
  name: string;
  /** What it is, in two sentences. */
  about: string;
  inCharge: Array<{ role: string; text: string }>;
  restsOn: string;
  steps: PolicyStep[];
  notSeenYet: string[];
  changed: PolicyChange[];
  question: PolicyQuestion;
  checkedOn: string;
}

const DPDP_ACT: PolicySource = {
  label: 'Text of the Act',
  url: 'https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf',
};
const DPDP_BILL: PolicySource = {
  label: 'PRS bill page',
  url: 'https://prsindia.org/billtrack/digital-personal-data-protection-bill-2023',
};
const RTI_ACT: PolicySource = {
  label: 'RTI Act, as passed in 2005',
  url: 'https://www.heavyindustries.gov.in/sites/default/files/2023-10/rti_act_2005.pdf',
};
const DPDP_REPLY: PolicySource = {
  label: 'Lok Sabha reply, 12 Aug 2026',
  url: 'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3960_GyWSTk.pdf',
};
const DPDP_CONSENT: PolicySource = {
  label: 'PIB, 14 Nov 2026',
  url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2336151',
};

const NGHM_CABINET: PolicySource = {
  label: 'PIB on the Cabinet decision',
  url: 'https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=1888547',
};
const NGHM_REPLY: PolicySource = {
  label: 'Lok Sabha reply, 5 Aug 2026',
  url: 'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU2849_PMEfUA.pdf',
};
const NGHM_PORTAL: PolicySource = {
  label: 'PIB, 17 Jun 2026',
  url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2274212',
};
const NGHM_DEC_REPLY: PolicySource = {
  label: 'PSU Watch on the Rajya Sabha reply, Dec 2026',
  url: 'https://psuwatch.com/newsupdates/12-green-hydrogen-projects-of-6000-tpa-commissioned-since-april-2025-shripad-naik',
};
const NGHM_EXPLAINER: PolicySource = {
  label: 'PIB explainer, 28 Oct 2026',
  url: 'https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2329321',
};

const ISM_2021: PolicySource = {
  label: 'PIB on the 2021 decision',
  url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=1781723',
};
const ISM_2026: PolicySource = {
  label: 'PMO on the 2026 decision',
  url: 'https://www.pmindia.gov.in/en/news_updates/cabinet-approves-semicon-2-0-government-delivers-on-its-commitment-for-a-long-term-policy-support-to-semiconductors-in-india/',
};
const ISM_SEPT: PolicySource = {
  label: 'PIB, 17 Sept 2026',
  url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2311220',
};

export const POLICY_FILES: PolicyFile[] = [
  {
    id: 'dpdp-act',
    name: 'Digital Personal Data Protection Act, 2023',
    about:
      'India’s law on how companies and the government may use a person’s digital data. It is being brought into force in three stages between November 2025 and May 2027.',
    inCharge: [
      { role: 'Ministry', text: 'Electronics and Information Technology (MeitY)' },
      { role: 'Enforced by', text: 'Data Protection Board of India, set up under section 18 of the Act' },
      { role: 'Appeals go to', text: 'The telecom tribunal, TDSAT, within 60 days (section 29)' },
    ],
    restsOn: 'An Act of Parliament. The Board is a statutory body, not a constitutional one.',
    steps: [
      { date: '2023-08-03', text: 'Bill introduced in the Lok Sabha.', source: DPDP_BILL },
      { date: '2023-08-09', text: 'Passed by the Rajya Sabha, two days after the Lok Sabha.', source: DPDP_BILL },
      { date: '2023-08-11', text: 'President’s assent. The Act is law, but not yet in force.', source: DPDP_ACT },
      { date: '2025-11-13', text: 'Rules notified, with compliance phased over 18 months. Setting up the Board is the first phase. One PIB note gives the date as 14 November.', source: DPDP_REPLY },
      { date: '2026-06-06', text: 'Posts of Chairperson and four Members advertised.', source: DPDP_REPLY },
      { date: '2026-11-13', text: 'Consent managers can register with the Board. They must be Indian companies with a net worth of at least ₹2 crore.', source: DPDP_CONSENT },
    ],
    notSeenYet: [
      'The names of the Board’s Chairperson and Members.',
      'The main rights of individuals and duties of companies in force. These are due on 13 May 2027.',
    ],
    changed: [
      {
        what: 'Personal information under the RTI Act, section 8(1)(j)',
        before: 'Could be refused if it had no link to public activity or invaded privacy, unless the larger public interest justified giving it',
        after: 'Any “information which relates to personal information” can be refused',
        note: 'Changed by section 44(3) of this Act. Section 8(2) of the RTI Act was not changed: an authority may still give information when the public interest outweighs the harm.',
        sources: [DPDP_ACT, RTI_ACT],
      },
    ],
    question: {
      about: 'the Digital Personal Data Protection Act, 2023',
      statements: [
        'The Data Protection Board of India is a constitutional body.',
        'Appeals against the Board’s orders go to the Telecom Disputes Settlement and Appellate Tribunal.',
        'The Act amended the Right to Information Act, 2005.',
      ],
      truth: [false, true, true],
      reasons: [
        'The Board is set up under section 18 of the Act, so it is statutory.',
        'Section 29 sends appeals to the Appellate Tribunal, which the Act defines as TDSAT.',
        'Section 44(3) replaced section 8(1)(j) of the RTI Act.',
      ],
    },
    checkedOn: '2026-12-26',
  },
  {
    id: 'green-hydrogen',
    name: 'National Green Hydrogen Mission',
    about:
      'A central programme to make India a producer and exporter of hydrogen made with renewable energy. It pays incentives for making hydrogen and for making electrolysers, the machines that produce it.',
    inCharge: [
      { role: 'Ministry', text: 'New and Renewable Energy (MNRE)' },
      { role: 'Certification', text: 'Agencies accredited by the Bureau of Energy Efficiency, which is under the Ministry of Power' },
    ],
    restsOn: 'A Cabinet decision. There is no separate Act behind it.',
    steps: [
      { date: '2023-01-04', text: 'Cabinet approves the Mission with ₹19,744 crore, of which ₹17,490 crore is for the SIGHT incentives. Target: at least 5 million tonnes a year by 2030.', source: NGHM_CABINET },
      { date: '2023-06-28', text: 'Guidelines for both parts of SIGHT: electrolyser manufacturing and hydrogen production.', source: { label: 'Mission website', url: 'https://nghm.mnre.gov.in/schemes' } },
      { date: '2023-08', text: '“Green” defined: no more than 2 kg of CO₂ equivalent for each kg of hydrogen, from well to gate.', source: { label: 'All India Radio news', url: 'https://www.newsonair.gov.in/government-notifies-indian-green-hydrogen-standard-under-national-green-hydrogen-mission' } },
      { date: '2025-04', text: 'Green Hydrogen Certification Scheme launched.', source: { label: 'PIB note, Nov 2025', url: 'https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251112690301.pdf' } },
      { date: '2025-10', text: 'Deendayal, V.O. Chidambaranar and Paradip ports recognised as green hydrogen hubs.', source: { label: 'PIB note, Nov 2025', url: 'https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251112690301.pdf' } },
      { date: '2026-06-17', text: 'Certification portal opened. By now 15 companies hold awards to make 3,000 MW of electrolysers a year.', source: NGHM_PORTAL },
      { date: '2026-08-05', text: 'Parliament is told that no SIGHT-supported plant was fully commissioned as of July, and no incentive had been paid.', source: NGHM_REPLY },
    ],
    notSeenYet: [
      'An official report of the first SIGHT incentive being paid.',
      'Output near the 2030 target. About 8,000 tonnes a year had been commissioned by February 2026, against a target of 5 million.',
    ],
    changed: [
      {
        what: 'Production capacity awarded, tonnes a year',
        before: '8,62,000 (PIB, June and October 2026)',
        after: '7,45,600 (Rajya Sabha reply, December 2026, as reported)',
        note: 'We did not find an official explanation, so quote either one with its date and source.',
        conflict: true,
        sources: [NGHM_PORTAL, NGHM_EXPLAINER, NGHM_DEC_REPLY],
      },
    ],
    question: {
      about: 'the National Green Hydrogen Mission',
      statements: [
        'It aims for at least 5 million tonnes of green hydrogen a year by 2030.',
        'SIGHT gives incentives for making electrolysers as well as for producing green hydrogen.',
        'Agencies that certify green hydrogen are accredited by the Bureau of Energy Efficiency.',
      ],
      truth: [true, true, true],
      reasons: [
        'The figure is in the Cabinet decision of 4 January 2023.',
        'Component I covers electrolysers and Component II covers production.',
        'The Bureau is under the Ministry of Power, although the Mission is run by MNRE.',
      ],
    },
    checkedOn: '2026-12-26',
  },
  {
    id: 'semicon',
    name: 'Semicon India and Semicon 2.0',
    about:
      'The central programme that shares the cost of chip factories, chip packaging plants and chip design in India. The first phase was approved in 2021 and the second, larger one in July 2026.',
    inCharge: [
      { role: 'Ministry', text: 'Electronics and Information Technology (MeitY)' },
      { role: 'Run by', text: 'India Semiconductor Mission (ISM), an independent business division within the Digital India Corporation' },
      { role: 'Chip design', text: 'C-DAC carries out this part for ISM' },
    ],
    restsOn: 'Cabinet decisions. ISM is not a statutory body.',
    steps: [
      { date: '2021-12-15', text: 'Cabinet approves the first programme, ₹76,000 crore, and the setting up of ISM.', source: ISM_2021 },
      { date: '2022-09-21', text: 'Terms improved: the Centre pays half the project cost for chip fabs of any node size, and half the capital cost for packaging plants.', source: { label: 'PIB, 21 Sept 2022', url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=1861129' } },
      { date: '2024-02-29', text: 'Three units approved, including the first chip fab: Tata with Taiwan’s PSMC at Dholera, Gujarat.', source: { label: 'PIB, 29 Feb 2024', url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2010132' } },
      { date: '2026-02-28', text: 'Micron’s packaging plant at Sanand, Gujarat, inaugurated and starts commercial production.', source: { label: 'PMO, 28 Feb 2026', url: 'https://www.pmindia.gov.in/en/news_updates/pm-inaugurates-micron-technologys-semiconductor-assembly-test-and-packaging-atmp-facility-in-sanandgujarat/' } },
      { date: '2026-07-15', text: 'Cabinet approves Semicon 2.0, ₹1,27,500 crore. Six pillars: design, machines and materials, more fabs, packaging, research, and talent.', source: ISM_2026 },
      { date: '2026-09-17', text: 'Five of the 12 approved units are in commercial production.', source: ISM_SEPT },
      { date: '2026-11-06', text: 'Applications open for three pillars: machines and materials, fabs, and packaging.', source: { label: 'DD News, 6 Nov 2026', url: 'https://ddnews.gov.in/en/ashwini-vaishnaw-launches-semicon-2-0-portal-announces-12-more-ecms-approvals-worth-rs-7503-crore/' } },
      { date: '2026-12-15', text: 'Guidelines for the design pillar issued.', source: { label: 'ISM guidelines', url: 'https://portal.ism.gov.in/documents/Pillar-1-Design-Guidelines-under-Semicon-2.0.pdf' } },
    ],
    notSeenYet: [
      'Chips from the first fab. It is scheduled for 2028. None of the five units producing today is that fab.',
      'Applications opening for the research and talent pillars.',
    ],
    changed: [
      {
        what: 'Money approved',
        before: '₹76,000 crore (2021)',
        after: '₹1,27,500 crore (2026)',
        note: 'Semicon 2.0 is a new programme, not a top-up of the first.',
        sources: [ISM_2021, ISM_2026],
      },
    ],
    question: {
      about: 'support for the semiconductor industry in India',
      statements: [
        'The India Semiconductor Mission is a statutory body.',
        'Semicon 2.0 has a larger outlay than the programme approved in 2021.',
        'Central support is limited to chip fabs and leaves out assembly and packaging.',
      ],
      truth: [false, true, false],
      reasons: [
        'It is a division within the Digital India Corporation, set up by a Cabinet decision.',
        '₹1,27,500 crore against ₹76,000 crore.',
        'Packaging plants are covered. Most of the approved units are of this kind.',
      ],
    },
    checkedOn: '2026-12-26',
  },
];
