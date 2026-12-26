import './react.js';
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
const DPDP_ACT = {
    label: 'Text of the Act',
    url: 'https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf',
};
const DPDP_BILL = {
    label: 'PRS bill page',
    url: 'https://prsindia.org/billtrack/digital-personal-data-protection-bill-2023',
};
const RTI_ACT = {
    label: 'RTI Act, as passed in 2005',
    url: 'https://www.heavyindustries.gov.in/sites/default/files/2023-10/rti_act_2005.pdf',
};
const DPDP_REPLY = {
    label: 'Lok Sabha reply, 12 Aug 2026',
    url: 'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3960_GyWSTk.pdf',
};
const DPDP_CONSENT = {
    label: 'PIB, 14 Nov 2026',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2336151',
};
const NGHM_CABINET = {
    label: 'PIB on the Cabinet decision',
    url: 'https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=1888547',
};
const NGHM_REPLY = {
    label: 'Lok Sabha reply, 5 Aug 2026',
    url: 'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU2849_PMEfUA.pdf',
};
const NGHM_PORTAL = {
    label: 'PIB, 17 Jun 2026',
    url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2274212',
};
const NGHM_DEC_REPLY = {
    label: 'PSU Watch on the Rajya Sabha reply, Dec 2026',
    url: 'https://psuwatch.com/newsupdates/12-green-hydrogen-projects-of-6000-tpa-commissioned-since-april-2025-shripad-naik',
};
const NGHM_EXPLAINER = {
    label: 'PIB explainer, 28 Oct 2026',
    url: 'https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2329321',
};
const ISM_2021 = {
    label: 'PIB on the 2021 decision',
    url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=1781723',
};
const ISM_2026 = {
    label: 'PMO on the 2026 decision',
    url: 'https://www.pmindia.gov.in/en/news_updates/cabinet-approves-semicon-2-0-government-delivers-on-its-commitment-for-a-long-term-policy-support-to-semiconductors-in-india/',
};
const ISM_SEPT = {
    label: 'PIB, 17 Sept 2026',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2311220',
};
const WR_EXPLAINER = {
    label: 'PIB explainer, 12 Dec 2026',
    url: 'https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2348833&reg=48&lang=2',
};
const WR_BACKGROUNDER = {
    label: 'PIB, 16 Dec 2026',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2350310&reg=48&lang=2',
};
const WR_2023_ACT = {
    label: 'Text of the 2023 Act',
    url: 'https://egazette.gov.in/WriteReadData/2023/249053.pdf',
};
const WR_2023_BILL = {
    label: 'PRS summary of the 2023 Bill',
    url: 'https://prsindia.org/billtrack/prs-products/prs-bill-summary-4251',
};
const WR_DELIMITATION = {
    label: 'PRS on the Delimitation (Second) Bill, 2026',
    url: 'https://prsindia.org/billtrack/the-delimitation-second-bill-2026',
};
const WR_IN_FORCE = {
    label: 'The Week, 12 Dec 2026',
    url: 'https://www.theweek.in/news/india/2026/12/12/constitution-132nd-amendment-bill-assent-president-murmu.html',
};
const WR_AMENDMENT = {
    label: 'PRS on the 132nd Amendment Bill',
    url: 'https://prsindia.org/billtrack/the-constitution-132nd-amendment-bill-2026?hl=en-IN',
};
const LAB_FORCE = {
    label: 'PIB, Nov 2025',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2192463&reg=48&lang=2',
};
const LAB_IR = {
    label: 'PRS on the Industrial Relations Code',
    url: 'https://prsindia.org/billtrack/the-industrial-relations-code-2020',
};
const LAB_RULES = {
    label: 'EY note on the central rules, May 2026',
    url: 'https://www.ey.com/content/dam/ey-unified-site/ey-com/en-in/technical/alerts-hub/documents/2026/05/final-rules-published-by-central-government-under-new-labour-codes.pdf',
};
const PMGSY_DEC = {
    label: 'PIB, 24 Dec 2026',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2354501',
};
const PMGSY_III = {
    label: 'PIB, 10 Jul 2019',
    url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=1578183',
};
const PMGSY_IV = {
    label: 'PIB, 11 Sept 2024',
    url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2053894',
};
const PMGSY_EXT = {
    label: 'PIB, 18 Apr 2026',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2253248&reg=3&lang=1',
};
const PMGSY_PHASES = {
    label: 'PIB on the phases',
    url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2158067',
};
const PESA_ACT = {
    label: 'Text of the Act',
    url: 'https://www.indiacode.nic.in/bitstream/123456789/1973/1/a199640.pdf',
};
const PESA_DAY = {
    label: 'PIB, 24 Dec 2026',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2354993',
};
const PESA_2022_REPLY = {
    label: 'PIB on a Rajya Sabha reply, Jul 2022',
    url: 'https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=1845365&reg=48&lang=2',
};
const PESA_MP = {
    label: 'PIB, 17 Nov 2022',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1876869&reg=3&lang=2',
};
const TREDS_RBI = {
    label: 'RBI, 3 Dec 2014',
    url: 'https://www.rbi.org.in/scripts/FS_PressRelease.aspx?prid=32664',
};
const TREDS_2024 = {
    label: 'Copy of the 2024 notification',
    url: 'https://ibclaw.in/all-companies-with-a-turnover-of-more-than-rs-250-crore-and-all-central-public-sector-enterprises-shall-be-required-to-get-themselves-onboarded-on-the-trade-receivables-discounting-system-platforms/',
};
const TREDS_2018 = {
    label: 'Legal 500 on the 2018 and 2024 limits',
    url: 'https://www.legal500.com/intelligence/india/corporate-commercial-law/mandatory-treds-registration-for-companies-above-%E2%82%B9250-crore-turnover',
};
const TREDS_BILL = {
    label: 'PIB, 7 Aug 2026',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2296358&lang=1&reg=48',
};
const TREDS_START = {
    label: 'TaxGuru on the start dates',
    url: 'https://taxguru.in/corporate-law/msme-amendment-act-2026-sections-effective-15-october-15-december.html',
};
const TREDS_DEC = {
    label: 'PIB, 24 Dec 2026',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2354525',
};
const EV_2024 = {
    label: 'PIB, 15 Mar 2024',
    url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2014858',
};
const EV_GUIDE = {
    label: 'PIB, 2 Jun 2025',
    url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2133258',
};
const EV_OPEN = {
    label: 'PIB, 24 Jun 2025',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2139145&reg=48&lang=2',
};
const EV_REPLY = {
    label: 'Lok Sabha reply, 10 Mar 2026',
    url: 'https://heavyindustries.gov.in/sites/default/files/2026-03/lsauq_2783.pdf',
};
const EV_DEC = {
    label: 'PIB, 23 Dec 2026',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2353685',
};
const NAM_2025 = {
    label: 'PIB note, Sept 2025',
    url: 'https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/sep/doc2025910632601.pdf',
};
const NAM_2023 = {
    label: 'PIB, 25 Aug 2023',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1952044',
};
const NAM_APR = {
    label: 'PIB, 23 Apr 2026',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2255017&reg=3&lang=2',
};
const NAM_OCT = {
    label: 'PIB, 27 Oct 2026',
    url: 'https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2329167&reg=1&lang=1',
};
const NAM_LAW = {
    label: 'Text of the 2013 Act',
    url: 'https://lddashboard.legislative.gov.in/sites/default/files/A2013-25.pdf',
};
const AIR_ACT = {
    label: 'Text of the Act, on PRS',
    url: 'https://prsindia.org/files/bills_acts/acts_parliament/2021/The%20Commission%20for%20Air%20Quality%20Management%20in%20National%20Capital%20Region%20and%20Adjoining%20Areas%20Act,%202021.pdf',
};
const AIR_BILL = {
    label: 'PRS bill page',
    url: 'https://prsindia.org/billtrack/the-commission-for-air-quality-management-in-national-capital-region-and-adjoining-areas-bill-2021',
};
const AIR_FINES = {
    label: 'All India Radio news, 7 Nov 2024',
    url: 'https://www.newsonair.gov.in/government-doubles-penalties-for-stubble-burning-under-new-2024-amendment-rules',
};
const AIR_GRAP = {
    label: 'CAQM order, 21 Nov 2025',
    url: 'https://environment.delhi.gov.in/sites/default/files/environment/universal/grap_order_dated_21.11.2025.pdf',
};
const JOBS_SUMMARY = {
    label: 'PRS summary of the Bill',
    url: 'https://prsindia.org/billtrack/prs-products/prs-bill-summary-1765904748',
};
const JOBS_PASSED = {
    label: 'All India Radio news, 19 Dec 2025',
    url: 'https://www.newsonair.gov.in/parliament-passes-viksit-bharat-g-ram-g-bill-2025-rajya-sabha-gives-approval',
};
const JOBS_START = {
    label: 'PIB, 11 May 2026',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2259691&reg=3&lang=2',
};
const JOBS_DROUGHT = {
    label: 'PIB, 24 Dec 2026',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2354713&reg=48&lang=2',
};
export const POLICY_FILES = [
    {
        id: 'dpdp-act',
        name: 'Digital Personal Data Protection Act, 2023',
        about: 'India’s law on how companies and the government may use a person’s digital data. It is being brought into force in three stages between November 2025 and May 2027.',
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
        about: 'A central programme to make India a producer and exporter of hydrogen made with renewable energy. It pays incentives for making hydrogen and for making electrolysers, the machines that produce it.',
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
        about: 'The central programme that shares the cost of chip factories, chip packaging plants and chip design in India. The first phase was approved in 2021 and the second, larger one in July 2026.',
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
    {
        id: 'womens-reservation',
        name: 'Women’s reservation and delimitation',
        about: 'One-third of the seats in the Lok Sabha and State assemblies are to be reserved for women. The 2023 law tied this to a future census. Three laws passed in December 2026 tie it to a new delimitation instead, meaning a fresh drawing of constituencies.',
        inCharge: [
            { role: 'Draws the seats', text: 'A Delimitation Commission, headed by a serving or former Supreme Court judge' },
            { role: 'Other members', text: 'The Chief Election Commissioner, or an Election Commissioner they name, and the State Election Commissioner' },
        ],
        restsOn: 'The Constitution, as amended in 2023 and 2026, and a separate Delimitation Act.',
        steps: [
            { date: '2010-03-09', text: 'Rajya Sabha passes an earlier bill. The Lok Sabha never does.', source: { label: 'PRS on the 2008 bill', url: 'https://prsindia.org/billtrack/womens-reservation-bill-the-constitution-108th-amendment-bill-2008-45' } },
            { date: '2023-09-28', text: 'President’s assent to the 106th Amendment. It adds Articles 330A, 332A and 334A and reserves seats for 15 years.', source: WR_2023_ACT },
            { date: '2026-04-16', text: 'The 2023 Act is brought into force. A first set of bills to change it is introduced the same day, but does not get the special majority it needs.', source: WR_BACKGROUNDER },
            { date: '2026-11-30', text: 'Three new bills introduced in the Lok Sabha: a Constitution amendment, a delimitation bill and one for Union Territories.', source: WR_EXPLAINER },
            { date: '2026-12-03', text: 'Rajya Sabha passes all three, two days after the Lok Sabha. The amendment gets 177 votes to 65.', source: WR_EXPLAINER },
            { date: '2026-12-10', text: 'Half the States, 14 of 28, have ratified the amendment.', source: WR_EXPLAINER },
            { date: '2026-12-12', text: 'President’s assent. The amendment and the Delimitation Act are reported as in force the same day.', source: WR_IN_FORCE },
        ],
        notSeenYet: [
            'The Delimitation Commission being set up, or the name of its head.',
            'Any seat reserved for women. Sitting houses keep their present seats until they are dissolved.',
        ],
        changed: [
            {
                what: 'When the reservation can begin',
                before: 'After a delimitation based on the first census published after the 2023 Act began',
                after: 'After the first delimitation under the 2026 laws, using the latest census already published',
                note: 'The amendment was introduced as the 132nd Amendment Bill and became the 107th Amendment Act. Bills and Acts are numbered separately.',
                sources: [WR_2023_BILL, WR_EXPLAINER],
            },
            {
                what: 'Most seats the Lok Sabha can have',
                before: '550: up to 530 from States and 20 from Union Territories',
                after: '850: up to 815 from States and 35 from Union Territories',
                note: 'At the first delimitation every State’s seats go up by half, for a total of 824. Each State’s share stays on the 1971 census until 2051.',
                sources: [WR_AMENDMENT, WR_DELIMITATION],
            },
        ],
        question: {
            about: 'the 2026 laws on delimitation and women’s reservation',
            statements: [
                'The Constitution amendment needed ratification by at least half of the States.',
                'Each State’s share of Lok Sabha seats will now follow the 2011 census.',
                'The Delimitation Commission is to be headed by the Chief Election Commissioner.',
            ],
            truth: [true, false, false],
            reasons: [
                'It was completed on 10 December 2026, when 14 of 28 States had ratified.',
                'Shares stay on the 1971 census until 2051. The newer census is used only to redraw constituencies.',
                'A serving or former Supreme Court judge heads it. The Chief Election Commissioner, or a nominee, is a member.',
            ],
        },
        checkedOn: '2026-12-26',
    },
    {
        id: 'labour-codes',
        name: 'The four Labour Codes',
        about: 'Four laws that replace 29 older central labour laws on wages, industrial relations, social security and safety at work. Parliament passed them in 2019 and 2020, and they took effect in November 2025.',
        inCharge: [
            { role: 'Ministry', text: 'Labour and Employment' },
            { role: 'Rules made by', text: 'The Centre and the States, each for the workplaces under them' },
        ],
        restsOn: 'Four Acts of Parliament. Labour is in the Concurrent List, so States make rules too.',
        steps: [
            { date: '2019-08-02', text: 'Parliament passes the Code on Wages.', source: { label: 'PRS on the Code on Wages', url: 'https://prsindia.org/billtrack/the-code-on-wages-2019' } },
            { date: '2020-09-23', text: 'Parliament passes the other three: industrial relations, social security, and occupational safety and health.', source: LAB_IR },
            { date: '2020-09-28', text: 'The safety code gets assent. India Code lists it as enforced only from 21 November 2025.', source: { label: 'India Code', url: 'https://www.indiacode.nic.in/handle/123456789/22041?locale=en' } },
            { date: '2025-11-21', text: 'All four Codes take effect. Older rules continue where new ones are not ready.', source: LAB_FORCE },
            { date: '2026-05-08', text: 'Central rules notified under all four Codes.', source: LAB_RULES },
            { date: '2026-07-20', text: 'Lok Sabha is told that most States have finalised or published rules and a few are still working on them.', source: { label: 'Upstox on the reply', url: 'https://upstox.com/news/business-news/latest-updates/where-do-states-stand-on-implementing-the-four-labour-codes-govt-answers/article-197209/' } },
        ],
        notSeenYet: [
            'An official list showing which States have final rules under all four Codes.',
        ],
        changed: [
            {
                what: 'Gratuity for workers on a fixed-term contract',
                before: 'After five years of service',
                after: 'After one year',
                sources: [LAB_FORCE],
            },
            {
                what: 'Size of workplace that needs government permission to close or retrench',
                before: '100 workers or more, in the first version of the bill (2019)',
                after: '300 workers or more, in the Code as passed',
                note: 'The government can raise the limit by notification.',
                sources: [LAB_IR],
            },
        ],
        question: {
            about: 'the four Labour Codes',
            statements: [
                'Gig and platform workers are covered for social security.',
                'All four Codes took effect in 2020.',
                'The Centre sets a national floor wage.',
            ],
            truth: [true, false, true],
            reasons: [
                'The Code on Social Security names them for the first time, and aggregators must contribute.',
                'They took effect together on 21 November 2025.',
                'The Code on Wages provides for it. Minimum wages cannot be set below it.',
            ],
        },
        checkedOn: '2026-12-26',
    },
    {
        id: 'pmgsy',
        name: 'Pradhan Mantri Gram Sadak Yojana',
        about: 'The central rural roads programme. It began in 2000 to connect habitations, the clusters that make up a village, that had no all-weather road. Its fourth phase covers 25,000 more.',
        inCharge: [
            { role: 'Ministry', text: 'Rural Development' },
            { role: 'Costs shared', text: 'Phase III is 60:40 between Centre and State, and 90:10 in the North-East and three Himalayan states and territories' },
        ],
        restsOn: 'Cabinet decisions. There is no separate Act behind it.',
        steps: [
            { date: '2000-12-25', text: 'Programme launched, to give unconnected habitations an all-weather road.', source: PMGSY_DEC },
            { date: '2013', text: 'Phase II begins, to upgrade existing rural roads.', source: PMGSY_PHASES },
            { date: '2016', text: 'A separate part begins for districts affected by Left Wing Extremism.', source: PMGSY_PHASES },
            { date: '2019-07-10', text: 'Phase III approved: 1,25,000 km of main rural routes, ₹80,250 crore.', source: PMGSY_III },
            { date: '2024-09-11', text: 'Phase IV approved: 62,500 km for 25,000 habitations, ₹70,125 crore, up to 2028-29.', source: PMGSY_IV },
            { date: '2026-04-18', text: 'Phase III extended to March 2028, and to March 2029 for bridges in the hills. Outlay raised to ₹83,977 crore.', source: PMGSY_EXT },
            { date: '2026-12-24', text: 'Across all phases, 8,00,995 km built out of 8,58,551 km approved.', source: PMGSY_DEC },
        ],
        notSeenYet: [
            'An official figure for roads completed under Phase IV. The December 2026 release does not give one.',
        ],
        changed: [
            {
                what: 'Last date for Phase III',
                before: 'March 2025',
                after: 'March 2028, or March 2029 for bridges in the hills',
                sources: [PMGSY_III, PMGSY_EXT],
            },
        ],
        question: {
            about: 'the Pradhan Mantri Gram Sadak Yojana',
            statements: [
                'Phase IV uses the 2011 census to decide which habitations qualify.',
                'In the plains, Phase IV covers unconnected habitations of 500 people or more.',
                'Phase III is mainly for habitations that have never had a road.',
            ],
            truth: [true, true, false],
            reasons: [
                'The 2024 Cabinet decision names Census 2011.',
                'The limit is 250 in hill, North-Eastern and special areas, and 100 in districts affected by Left Wing Extremism.',
                'It improves through routes and major rural links to markets, schools and hospitals.',
            ],
        },
        checkedOn: '2026-12-26',
    },
    {
        id: 'pesa',
        name: 'PESA Act, 1996',
        about: 'The Provisions of the Panchayats (Extension to the Scheduled Areas) Act. It extends Part IX of the Constitution, on panchayats, to Fifth Schedule areas, and gives gram sabhas there a say over land, minor forest produce and minor minerals.',
        inCharge: [
            { role: 'Ministry', text: 'Panchayati Raj' },
            { role: 'Rules made by', text: 'Each of the ten States with Fifth Schedule areas' },
        ],
        restsOn: 'An Act of Parliament. States carry it out through their own panchayat laws and rules.',
        steps: [
            { date: '1996-12-24', text: 'The Act becomes law.', source: PESA_ACT },
            { date: '2009', text: 'The Centre sends States draft model rules to work from.', source: PESA_2022_REPLY },
            { date: '2022-07-27', text: 'Six of the ten States have rules. Jharkhand, Odisha, Chhattisgarh and Madhya Pradesh do not.', source: PESA_2022_REPLY },
            { date: '2022-11-15', text: 'Madhya Pradesh notifies its rules, three months after Chhattisgarh.', source: PESA_MP },
            { date: '2026-01-02', text: 'Jharkhand notifies its rules.', source: { label: 'ThePrint, 3 Jan 2026', url: 'https://theprint.in/india/jharkhand-govt-notifies-pesa-rules-empowering-gram-sabhas/2817677/' } },
            { date: '2026-12-22', text: 'Odisha’s Chief Minister says its rules have cleared the Tribes Advisory Council and go to the State Cabinet next.', source: { label: 'NationPress, Dec 2026', url: 'https://www.nationpress.com/national/odisha-to-implement-pesa-rules-soon-cm-majhi' } },
            { date: '2026-12-24', text: 'Thirty years of the Act. Nine of the ten States have notified rules.', source: PESA_DAY },
        ],
        notSeenYet: [
            'Odisha’s final rules.',
        ],
        changed: [
            {
                what: 'States with their own PESA rules',
                before: '6 of 10 (July 2022)',
                after: '9 of 10 (December 2026)',
                sources: [PESA_2022_REPLY, PESA_DAY],
            },
        ],
        question: {
            about: 'the PESA Act, 1996',
            statements: [
                'It applies to Sixth Schedule areas.',
                'Every chairperson’s post in panchayats of these areas is reserved for Scheduled Tribes.',
                'The gram sabha or panchayat must be consulted before land is acquired for development projects.',
            ],
            truth: [false, true, true],
            reasons: [
                'It covers Fifth Schedule areas. The Sixth Schedule has its own autonomous councils.',
                'Section 4 says so, for panchayats at all levels. At least half of all seats are reserved for them too.',
                'Section 4 asks for consultation, which is not the same as consent.',
            ],
        },
        checkedOn: '2026-12-26',
    },
    {
        id: 'treds',
        name: 'TReDS, the invoice platform for small firms',
        about: 'The Trade Receivables Discounting System. A small firm uploads a bill that a large buyer owes it, and banks and finance companies compete to pay it early. If the buyer then defaults, the small firm does not have to pay the money back.',
        inCharge: [
            { role: 'Regulator', text: 'Reserve Bank of India, which authorises each platform' },
            { role: 'Who must join', text: 'Decided by the Ministry of Micro, Small and Medium Enterprises' },
            { role: 'Platforms', text: 'Four: RXIL, M1xchange, Invoicemart and Credx' },
        ],
        restsOn: 'The Payment and Settlement Systems Act, 2007 for the platforms, and the MSMED Act, 2006 for who must use them.',
        steps: [
            { date: '2014-12-03', text: 'RBI issues the guidelines for setting up TReDS.', source: TREDS_RBI },
            { date: '2018-11-02', text: 'Companies with a turnover above ₹500 crore are told to join.', source: TREDS_2018 },
            { date: '2021-07-29', text: 'Parliament changes the factoring law: more finance companies can buy bills, and the platform files the records.', source: { label: 'PRS bill page', url: 'https://prsindia.org/billtrack/the-factoring-regulation-amendment-bill-2020' } },
            { date: '2024-11-07', text: 'Limit lowered to ₹250 crore. All central public sector enterprises must join too, by 31 March 2025.', source: TREDS_2024 },
            { date: '2026-06-30', text: 'Central public sector enterprises are told to settle small firms’ bills through TReDS, not only to join it.', source: { label: 'The Tribune, 10 Jul 2026', url: 'https://www.tribuneindia.com/news/business/treds-settlement-mandate-to-speed-up-msme-payments-improve-access-to-working-capital-ministry-of-msme/' } },
            { date: '2026-08-07', text: 'Parliament passes the MSMED (Amendment) Bill, which puts the same duty into the law.', source: TREDS_BILL },
            { date: '2026-10-15', text: 'That part of the law takes effect, as section 15A.', source: TREDS_START },
        ],
        notSeenYet: [
            'A start date for the new deadlines on payment disputes, sections 8 to 10 of the 2026 amendment. The October notification left them out.',
        ],
        changed: [
            {
                what: 'Turnover above which a company must join',
                before: '₹500 crore (2018)',
                after: '₹250 crore (2024)',
                sources: [TREDS_2018, TREDS_2024],
            },
            {
                what: 'Bills financed in a year',
                before: '₹40,356 crore (2021-22)',
                after: '₹3,47,163 crore (2025-26)',
                note: 'A table in the same reply adds up to about ₹3,43,530 crore for 2025-26.',
                sources: [TREDS_DEC],
            },
        ],
        question: {
            about: 'the Trade Receivables Discounting System (TReDS)',
            statements: [
                'TReDS platforms are authorised by the Reserve Bank of India.',
                'If the buyer defaults, the small firm must return the money it received.',
                'Government departments and public sector companies can take part as buyers.',
            ],
            truth: [true, false, true],
            reasons: [
                'They are payment systems under the Payment and Settlement Systems Act, 2007.',
                'The financing is without recourse to the small firm.',
                'The 2014 guidelines name corporate buyers, government departments and public sector undertakings.',
            ],
        },
        checkedOn: '2026-12-26',
    },
    {
        id: 'electric-cars',
        name: 'Scheme to make electric cars in India (SPMEPCI)',
        about: 'The Scheme to Promote Manufacturing of Electric Passenger Cars in India. A carmaker that promises to build a plant here may first import some costly electric cars at a low duty. No company applied when the window opened in 2025.',
        inCharge: [
            { role: 'Ministry', text: 'Heavy Industries' },
            { role: 'Duty order', text: 'Department of Revenue' },
        ],
        restsOn: 'A government notification of March 2024. There is no separate Act behind it.',
        steps: [
            { date: '2024-03-15', text: 'Scheme notified. At least ₹4,150 crore must be invested in three years.', source: EV_2024 },
            { date: '2025-06-02', text: 'Guidelines issued. Spending on land does not count towards the investment.', source: EV_GUIDE },
            { date: '2025-06-24', text: 'Applications open.', source: EV_OPEN },
            { date: '2025-10-21', text: 'Applications close.', source: EV_DEC },
            { date: '2026-03-10', text: 'Lok Sabha is told that no company applied.', source: EV_REPLY },
            { date: '2026-12-23', text: 'The Ministry repeats the terms and says again that no application came.', source: EV_DEC },
        ],
        notSeenYet: [
            'A second window for applications.',
            'Any company approved, or any car imported at the lower duty under this scheme.',
        ],
        changed: [],
        question: {
            about: 'the Scheme to Promote Manufacturing of Electric Passenger Cars in India',
            statements: [
                'An approved company may import up to 8,000 electric cars a year at 15% customs duty.',
                'Half of the car’s value must be added in India within three years.',
                'Several global carmakers were approved under it in 2025.',
            ],
            truth: [true, false, false],
            reasons: [
                'This runs for five years, for cars worth at least 35,000 US dollars each.',
                'The target is 25% within three years and 50% within five.',
                'The Ministry told Parliament that no applications were received.',
            ],
        },
        checkedOn: '2026-12-26',
    },
    {
        id: 'namaste',
        name: 'NAMASTE scheme for sanitation workers',
        about: 'The National Action for Mechanised Sanitation Ecosystem. It aims to end deaths in sewers and septic tanks by using machines, and gives workers safety gear, health cover and subsidies to buy equipment.',
        inCharge: [
            { role: 'Ministries', text: 'Social Justice and Empowerment, with Housing and Urban Affairs' },
            { role: 'Money for equipment', text: 'National Safai Karamcharis Finance and Development Corporation' },
            { role: 'On the ground', text: 'Urban local bodies' },
        ],
        restsOn: 'A central scheme. The ban on hazardous cleaning comes from an Act of 2013.',
        steps: [
            { date: '2013-12-06', text: 'The law against manual scavenging takes effect. It also bans cleaning a sewer or septic tank by hand without safety gear, from a date each State sets within a year.', source: NAM_LAW },
            { date: '2023-07', text: 'NAMASTE launched.', source: NAM_2025 },
            { date: '2023-08-25', text: 'Outlay stated: ₹349.70 crore over three years, up to 2025-26. It takes in the older scheme for rehabilitating manual scavengers.', source: NAM_2023 },
            { date: '2024-06', text: 'Waste pickers added.', source: NAM_2025 },
            { date: '2026-04-23', text: '89,248 sewer and septic tank workers confirmed on the list.', source: NAM_APR },
            { date: '2026-10-27', text: 'The list reaches 90,194 such workers, and 3,36,492 waste pickers.', source: NAM_OCT },
        ],
        notSeenYet: [
            'An official outlay for the years after 2025-26.',
            'Approval of the plan, reported in August 2026, to extend the scheme to villages.',
        ],
        changed: [],
        question: {
            about: 'the NAMASTE scheme',
            statements: [
                'It covers waste pickers as well as sewer and septic tank workers.',
                'It is run by the Ministry of Jal Shakti.',
                'Hazardous cleaning of sewers was made an offence only when NAMASTE began.',
            ],
            truth: [true, false, false],
            reasons: [
                'Waste pickers were added in June 2024.',
                'It is a joint scheme of Social Justice and Empowerment and Housing and Urban Affairs.',
                'Section 7 of the 2013 Act already banned it, with up to two years in prison for a first offence.',
            ],
        },
        checkedOn: '2026-12-26',
    },
    {
        id: 'caqm',
        name: 'Air quality commission for Delhi and nearby states (CAQM)',
        about: 'The Commission for Air Quality Management in the National Capital Region and Adjoining Areas. It can give binding orders on air pollution in Delhi, Haryana, Punjab, Rajasthan and Uttar Pradesh, and decides when the emergency steps known as GRAP begin.',
        inCharge: [
            { role: 'Ministry', text: 'Environment, Forest and Climate Change' },
            { role: 'Appeals go to', text: 'National Green Tribunal (section 18)' },
        ],
        restsOn: 'An Act of Parliament, so it is a statutory body.',
        steps: [
            { date: '2020-10-28', text: 'First set up by an ordinance, which later lapses.', source: { label: 'PRS on the 2020 ordinance', url: 'https://prsindia.org/billtrack/the-commission-for-air-quality-management-in-national-capital-region-and-adjoining-areas-ordinance-2020' } },
            { date: '2021-04-13', text: 'Set up again by a second ordinance.', source: { label: 'PRS on the 2021 ordinance', url: 'https://prsindia.org/billtrack/the-commission-for-air-quality-management-in-national-capital-region-and-adjoining-areas-ordinance-2021' } },
            { date: '2021-08-05', text: 'Parliament passes the bill. It also closes the pollution authority set up for the region in 1998.', source: AIR_BILL },
            { date: '2021-08-12', text: 'President’s assent. The Act counts as in force from 13 April 2021.', source: AIR_ACT },
            { date: '2024-11-06', text: 'The charge on farmers who burn stubble is doubled, to between ₹5,000 and ₹30,000 by size of land.', source: AIR_FINES },
            { date: '2025-11-21', text: 'GRAP tightened: several steps now start one stage earlier.', source: AIR_GRAP },
        ],
        notSeenYet: [
            'Any amendment to the 2021 Act.',
        ],
        changed: [
            {
                what: 'When State governments may put offices on half strength',
                before: 'Stage IV, air quality index above 450',
                after: 'Stage III, index 401 to 450',
                note: 'Stage I starts at 201 and Stage II at 301.',
                sources: [AIR_GRAP],
            },
        ],
        question: {
            about: 'the Commission for Air Quality Management',
            statements: [
                'It is a statutory body.',
                'Farmers who burn stubble can be jailed under its Act.',
                'Appeals against its orders go to the National Green Tribunal.',
            ],
            truth: [true, false, true],
            reasons: [
                'It works under an Act of 2021. Before that it rested on two ordinances.',
                'Section 14 leaves farmers out of the jail term. Section 15 lets the Commission collect compensation from them.',
                'Section 18 says so.',
            ],
        },
        checkedOn: '2026-12-26',
    },
    {
        id: 'rural-jobs',
        name: 'VB-G RAM G Act, the law that replaced MGNREGA',
        about: 'The Viksit Bharat – Guarantee for Rozgar and Ajeevika Mission (Gramin) Act, 2025. It promises 125 days of paid work a year to rural households whose adults ask for unskilled work.',
        inCharge: [
            { role: 'Ministry', text: 'Rural Development' },
            { role: 'Costs shared', text: '60:40 between Centre and State, and 90:10 in North-Eastern and Himalayan states' },
        ],
        restsOn: 'An Act of Parliament. Each State must also notify its own scheme.',
        steps: [
            { date: '2025-12-16', text: 'Bill introduced in the Lok Sabha.', source: JOBS_SUMMARY },
            { date: '2025-12-18', text: 'Passed by both Houses.', source: JOBS_PASSED },
            { date: '2025-12-21', text: 'President’s assent reported.', source: { label: 'All India Radio news, 21 Dec 2025', url: 'https://www.newsonair.gov.in/president-murmu-assents-to-vb-g-ram-g-bill-2025' } },
            { date: '2026-05-11', text: 'Start date announced. States get six months from the start to notify their schemes.', source: JOBS_START },
            { date: '2026-07-01', text: 'The Act takes effect in all rural areas and MGNREGA is repealed.', source: { label: 'PIB note, May 2026', url: 'https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/may/doc2026511867601.pdf' } },
            { date: '2026-12-24', text: 'Limit raised to 175 days this year in drought-hit areas of Karnataka, Andhra Pradesh, Rajasthan, Telangana and Maharashtra.', source: JOBS_DROUGHT },
        ],
        notSeenYet: [
            'An official count of States that have notified their schemes. The six months end around 1 January 2027.',
        ],
        changed: [
            {
                what: 'Days of work promised in a year',
                before: '100, under MGNREGA',
                after: '125',
                sources: [JOBS_SUMMARY, JOBS_START],
            },
            {
                what: 'Who pays the wages',
                before: 'The Centre, in full',
                after: 'Centre and State, 60:40 in most states',
                note: 'The Centre also fixes an amount for each State every year. A State pays for anything above it.',
                sources: [JOBS_SUMMARY],
            },
        ],
        question: {
            about: 'the VB-G RAM G Act, 2025',
            statements: [
                'It amends MGNREGA but keeps that Act in force.',
                'Works can be paused for up to 60 days a year in the farming season.',
                'Unemployment allowance is paid by the State.',
            ],
            truth: [false, true, true],
            reasons: [
                'MGNREGA was repealed on 1 July 2026, the day this Act took effect.',
                'The pause covers sowing and harvesting, and the State announces it in advance.',
                'This was also the rule under MGNREGA.',
            ],
        },
        checkedOn: '2026-12-26',
    },
];
