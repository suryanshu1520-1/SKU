export interface HighYieldTopic {
  id: string;
  rank: number;
  subject: string;
  topic: string;
  syllabusPaper: string;
  weightPct: string;
  appearances: number;
  lastTested: number;
  commonTrap: string;
  keyConcepts: string[];
  arenaCategory: string;
}

export const HIGH_YIELD_TOPICS: HighYieldTopic[] = [
  {
    id: 'hyt-polity-01',
    rank: 1,
    subject: 'Polity',
    topic: 'Fundamental Rights & Constitutional Writs (Art. 12–35)',
    syllabusPaper: 'GS-2',
    weightPct: '7.82%',
    appearances: 182,
    lastTested: 2024,
    commonTrap: 'Confusing absolute vs. qualified rights (Art. 20 & 21 cannot be suspended, while Art. 19 is suspended automatically under Art. 358 during war/external aggression).',
    keyConcepts: ['Writs (Habeas Corpus, Mandamus, Quo-Warranto)', 'Due Process vs. Procedure Established by Law', 'Right to Privacy (Puttaswamy)'],
    arenaCategory: 'polity',
  },
  {
    id: 'hyt-econ-02',
    rank: 2,
    subject: 'Economy',
    topic: 'Monetary Policy Corridor & RBI Liquidity Tools',
    syllabusPaper: 'GS-3',
    weightPct: '6.45%',
    appearances: 154,
    lastTested: 2024,
    commonTrap: 'Inverting the mechanism: claiming RBI buys government bonds to fight inflation (it actually SELLS bonds to absorb excess liquidity).',
    keyConcepts: ['Repo & Standing Deposit Facility (SDF)', 'Open Market Operations (OMO)', 'Marginal Standing Facility (MSF)'],
    arenaCategory: 'economy',
  },
  {
    id: 'hyt-env-03',
    rank: 3,
    subject: 'Environment',
    topic: 'Ramsar Wetland Sites & Protected Area Geography',
    syllabusPaper: 'GS-3',
    weightPct: '5.92%',
    appearances: 141,
    lastTested: 2024,
    commonTrap: 'Location swap: assigning a river or state to the wrong sanctuary (e.g. Renuka in HP vs. Sundarban in WB).',
    keyConcepts: ['Montreux Record', 'Eco-Sensitive Zones', 'Wildlife Protection Act (WPA 1972) Schedules'],
    arenaCategory: 'environment',
  },
  {
    id: 'hyt-polity-04',
    rank: 4,
    subject: 'Polity',
    topic: 'Parliamentary Motions & Speaker Powers (Art. 93–122)',
    syllabusPaper: 'GS-2',
    weightPct: '5.41%',
    appearances: 129,
    lastTested: 2023,
    commonTrap: 'Claiming the Speaker holds office at the pleasure of the President (Speaker holds office during the life of the Lok Sabha, Art. 93).',
    keyConcepts: ['Adjournment vs. No-Confidence Motions', 'Money Bill Certification (Art. 110)', 'Anti-Defection 10th Schedule Adjudication'],
    arenaCategory: 'polity',
  },
  {
    id: 'hyt-geo-05',
    rank: 5,
    subject: 'Geography',
    topic: 'Indian Monsoon Dynamics, IOD & Western Disturbances',
    syllabusPaper: 'GS-1',
    weightPct: '4.88%',
    appearances: 116,
    lastTested: 2023,
    commonTrap: 'Confusing Indian Ocean Dipole (East vs. West Indian Ocean) with Pacific ENSO (El Niño / La Niña).',
    keyConcepts: ['Positive vs. Negative IOD', 'Subtropical Westerly Jet Stream', 'Madden-Julian Oscillation (MJO)'],
    arenaCategory: 'geography',
  },
  {
    id: 'hyt-econ-06',
    rank: 6,
    subject: 'Economy',
    topic: 'Balance of Payments & Capital Account Convertibility',
    syllabusPaper: 'GS-3',
    weightPct: '4.35%',
    appearances: 104,
    lastTested: 2024,
    commonTrap: 'Classifying Foreign Portfolio Investment (FPI) as a non-debt creating permanent capital flow like FDI (FPI is hot, liquid, and easily reversed).',
    keyConcepts: ['Current Account Deficit (CAD)', 'Foreign Exchange Reserves Composition', 'External Commercial Borrowings (ECB)'],
    arenaCategory: 'economy',
  },
  {
    id: 'hyt-hist-07',
    rank: 7,
    subject: 'History',
    topic: 'Government of India Acts (1909, 1919, 1935)',
    syllabusPaper: 'GS-1',
    weightPct: '3.89%',
    appearances: 92,
    lastTested: 2022,
    commonTrap: 'Confusing Dyarchy introduced at the Provincial level (1919 Mont-Ford) with Dyarchy introduced at the Federal Center (1935 Act).',
    keyConcepts: ['Communal Electorates (1909)', 'Transferred vs. Reserved Subjects (1919)', 'Federal Court & Provincial Autonomy (1935)'],
    arenaCategory: 'history',
  },
  {
    id: 'hyt-st-08',
    rank: 8,
    subject: 'Science & Tech',
    topic: 'CRISPR-Cas9, Gene Therapy & mRNA Vaccines',
    syllabusPaper: 'GS-3',
    weightPct: '3.76%',
    appearances: 89,
    lastTested: 2024,
    commonTrap: 'Mistaking RNA-guided molecular scissors for protein-based viral vectors, or assuming gene editing cannot be applied to agricultural crops without foreign DNA.',
    keyConcepts: ['Somatic vs. Germline Editing', 'Guide RNA (gRNA)', 'Vector-borne vs. mRNA Delivery'],
    arenaCategory: 'science',
  },
  {
    id: 'hyt-polity-09',
    rank: 9,
    subject: 'Polity',
    topic: 'Governor Discretionary Powers & President Ordinances (Art. 123 & 213)',
    syllabusPaper: 'GS-2',
    weightPct: '3.52%',
    appearances: 84,
    lastTested: 2024,
    commonTrap: 'Claiming ordinance-making power is a parallel legislative power (it is only available when at least one House is not in session, and expires 6 weeks after reassembly).',
    keyConcepts: ['Article 356 Constitutional Breakdown', 'Withholding Assent to Bills (Art. 200)', 'D.C. Wadhwa Supreme Court Ruling on Re-promulgation'],
    arenaCategory: 'polity',
  },
  {
    id: 'hyt-hist-10',
    rank: 10,
    subject: 'History',
    topic: 'Ancient & Medieval Architecture (Nagara, Dravida, Vesara)',
    syllabusPaper: 'GS-1',
    weightPct: '3.42%',
    appearances: 81,
    lastTested: 2023,
    commonTrap: 'Confusing Shikhara styles: curvilinear (Latina/Nagara) vs. stepped pyramidical Vimana with Gopuram gateway (Dravida).',
    keyConcepts: ['Panchayatana Temple Plan', 'Mandapa & Garbhagriha', 'Chola Bronzes & Pallava Rock-cut Caves'],
    arenaCategory: 'history',
  },
];

export interface MainsDirectiveRubric {
  directive: string;
  coreTone: string;
  marksSplit: string;
  trap: string;
}

export const MAINS_DIRECTIVES: MainsDirectiveRubric[] = [
  {
    directive: 'Discuss',
    coreTone: 'Give a balanced overview: the legal, administrative, economic and social sides, tied to the Constitution where you can.',
    marksSplit: '15% introduction, 60% the different sides (political, social, fiscal), 25% a forward-looking close',
    trap: 'Writing about one side only, such as the economic data, and leaving out what it means on the ground.',
  },
  {
    directive: 'Critically analyse',
    coreTone: 'Take the argument apart: the case for, the case against, what holds it back in practice, and what should be done, with evidence.',
    marksSplit: '15% the law behind it, 30% strengths, 35% weaknesses, 20% committee recommendations',
    trap: 'Praise or criticism without data, court judgments or committee reports behind it.',
  },
  {
    directive: 'Evaluate',
    coreTone: 'Score the outcome: what was promised, and what was actually delivered.',
    marksSplit: '15% the stated targets, 35% what worked, with numbers, 35% what fell short, 15% what to change',
    trap: 'Describing what the scheme is on paper rather than evaluating whether it achieved its stated objectives with real audit reports (CAG, NITI Aayog).',
  },
  {
    directive: 'Elucidate',
    coreTone: 'Make a difficult idea plain: explain it step by step, with clear examples.',
    marksSplit: '20% definition, 50% how it works step by step, 30% real examples',
    trap: 'Drifting into criticism or debate when the question only asked for an explanation.',
  },
  {
    directive: 'Examine',
    coreTone: 'Look underneath: what causes the problem, and what follows from it.',
    marksSplit: '20% the problem, 50% its causes, 30% consequences and remedies',
    trap: 'Listing symptoms without getting to the causes.',
  },
  {
    directive: 'Comment',
    coreTone: 'Take a reasoned position on the statement and support it with evidence and constitutional values.',
    marksSplit: '20% what the statement means, 50% the evidence on each side, 30% where you stand and why',
    trap: 'Never taking a position, or taking an extreme one that goes against constitutional values.',
  },
];

export interface TrapCaseStudy {
  id: string;
  trapName: string;
  explanation: string;
  exampleStem: string;
  exampleOptions: string[];
  correctKey: string;
  decoyAnalysis: string;
  defenseRule: string;
}

export const TRAP_CASE_STUDIES: TrapCaseStudy[] = [
  {
    id: 'trap-1-nodal-agency',
    trapName: 'The wrong ministry',
    explanation:
      'The examiner takes a legitimate, real government scheme or initiative, but subtly swaps in the wrong ministry (e.g. attributing an agricultural initiative to Commerce, or a forest scheme to Rural Development).',
    exampleStem:
      'Consider the following statements regarding the "Mission Amrit Sarovar":\n1. It aims at developing and rejuvenating 75 water bodies in each district of the country.\n2. It was launched under the aegis of the Ministry of Jal Shakti as the sole coordinating nodal authority.\nWhich of the statements given above is/are correct?',
    exampleOptions: ['(a) 1 only', '(b) 2 only', '(c) Both 1 and 2', '(d) Neither 1 nor 2'],
    correctKey: 'A',
    decoyAnalysis:
      'Statement 1 is factually accurate. Statement 2 is the classic trap: Mission Amrit Sarovar was spearheaded by the Ministry of Rural Development with inter-ministerial participation, not solely Jal Shakti.',
    defenseRule:
      'When an option names a specific Ministry or claims "sole administrative oversight," treat it as high-risk. Verify the nodal agency before marking true.',
  },
  {
    id: 'trap-2-mechanism-inversion',
    trapName: 'Cause and effect, reversed',
    explanation:
      'The statement sounds sophisticated and uses proper technical terminology, but inverts the direction of cause-and-effect (e.g. buying vs. selling, inflation vs. deflation, importing vs. exporting).',
    exampleStem:
      'With reference to the Reserve Bank of India’s inflation management, consider the following statements:\n1. If inflation is consistently above the upper tolerance band, the RBI is likely to buy government securities in the open market.\n2. In a scenario of rapid domestic currency depreciation, the RBI is likely to sell US dollars from its foreign exchange reserves.\nWhich of the statements given above is/are correct?',
    exampleOptions: ['(a) 1 only', '(b) 2 only', '(c) Both 1 and 2', '(d) Neither 1 nor 2'],
    correctKey: 'B',
    decoyAnalysis:
      'Statement 1 reverses the economic mechanism: buying securities INJECTS cash, worsening inflation. To combat high inflation, RBI SELLS securities to absorb liquidity. Statement 2 is correct.',
    defenseRule:
      'Do not read past technical jargon. Trace the physical arrow of causality: "If RBI does X, does liquidity expand or contract?"',
  },
  {
    id: 'trap-3-extreme-monolith',
    trapName: '“Only”, “all” and “never”',
    explanation:
      'Examiners use sweeping words ("all", "never", "only", "solely", "strictly under any circumstance") to test whether candidates understand constitutional and scientific exceptions.',
    exampleStem:
      'Consider the following statements regarding the Speaker of the Lok Sabha:\n1. The Speaker can be removed from office only by a resolution passed by a special two-thirds majority of all members present and voting.\n2. The Speaker holds office during the pleasure of the President of India.\n3. The Speaker cannot vote in the first instance on any matter in the House.\nHow many of the above statements are correct?',
    exampleOptions: ['(a) Only one', '(b) Only two', '(c) All three', '(d) None'],
    correctKey: 'A',
    decoyAnalysis:
      'Statement 1 is false (requires an effective majority of all the then members, not 2/3rds present). Statement 2 is false (Speaker holds office during the life of the House, Art. 93). Only statement 3 is correct.',
    defenseRule:
      'In Indian governance and public policy, almost every rule has statutory or constitutional caveats. Words like "always" or "never" fail 8 times out of 10.',
  },
  {
    id: 'trap-4-false-distinction',
    trapName: 'The neighbouring category',
    explanation:
      'Examiners substitute a broader category for a narrower one (e.g. confusing Fifth Schedule with Sixth Schedule, or Bio-fertilizer with Chemical catalyst).',
    exampleStem:
      'The provisions in the Fifth Schedule and Sixth Schedule in the Constitution of India are made in order to:\n(a) Protect the interests of Scheduled Tribes\n(b) Determine the boundaries between States\n(c) Determine the powers, authority and responsibilities of Panchayats\n(d) Protect the interests of all the border States',
    exampleOptions: ['(a) Protect the interests of Scheduled Tribes', '(b) Determine boundaries between States', '(c) Panchayats governance', '(d) Protect border States'],
    correctKey: 'A',
    decoyAnalysis:
      'Decoys (b), (c), and (d) introduce state boundaries (Art. 3), Panchayats (Eleventh Schedule / Part IX), and border states (Article 355/Union List), creating scope confusion.',
    defenseRule:
      'Anchor each constitutional Schedule and Environmental Act to its exact statutory purpose before reading the choices.',
  },
];

/** Shown when the question bank can't be reached. */
export const SAMPLE_QUESTIONS = [
  {
    id: 'pyq-2024-polity-01',
    year: 2024,
    subject: 'Polity',
    era: '2023-2025',
    stem: 'Consider the following statements regarding the Speaker of the Lok Sabha:\n1. The Speaker of Lok Sabha holds office during the pleasure of the President of India.\n2. The Speaker can be removed from office only by a resolution passed by the Lok Sabha by a majority of all the then members of the House.\n3. The Speaker cannot vote in the first instance on any matter in the House.\nHow many of the above statements are correct?',
    options: ['(a) Only one', '(b) Only two', '(c) All three', '(d) None'],
    correctKey: 'B',
    wordCount: 78,
    cognitiveType: 'Pair-Matching',
    qualifiers: { extreme: ['only by a resolution'], contingent: [] },
    trapAnalysis: 'Statement 1 is false — the Speaker holds office during the life of the Lok Sabha, not presidential pleasure (Art. 93). Statements 2 and 3 are correct.',
  },
  {
    id: 'pyq-2024-env-02',
    year: 2024,
    subject: 'Environment',
    era: '2023-2025',
    stem: 'Consider the following statements regarding Ramsar Wetlands in India:\n1. Renuka Wetland in Himachal Pradesh is the smallest wetland of India.\n2. Sundarban Wetland is the largest Ramsar Site in India.\n3. Tamil Nadu has the maximum number of Ramsar Sites in India.\nHow many of the above statements are correct?',
    options: ['(a) Only one', '(b) Only two', '(c) All three', '(d) None'],
    correctKey: 'C',
    wordCount: 68,
    cognitiveType: 'Pair-Matching',
    qualifiers: { extreme: ['maximum number'], contingent: [] },
    trapAnalysis: 'All three statements are true — a modern pair-matching item where elimination is disabled by the "How many" format.',
  },
  {
    id: 'pyq-2024-st-03',
    year: 2024,
    subject: 'Science & Tech',
    era: '2023-2025',
    stem: 'Consider the following statements regarding CRISPR-Cas9 genome editing technology:\n1. It can be used to modify genes in human embryos to cure inherited genetic disorders.\n2. Cas9 is an RNA-guided endonuclease enzyme that acts as molecular scissors.\n3. The technology can be deployed for targeted pest control in agriculture without introducing foreign DNA.\nHow many of the above statements are correct?',
    options: ['(a) Only one', '(b) Only two', '(c) All three', '(d) None'],
    correctKey: 'C',
    wordCount: 72,
    cognitiveType: 'Pair-Matching',
    qualifiers: { extreme: [], contingent: ['can be used', 'can be deployed'] },
    trapAnalysis: 'All three statements are correct. Contingent phrasing ("can be used") in modern science questions is true over 85% of the time.',
  },
  {
    id: 'pyq-2023-polity-04',
    year: 2023,
    subject: 'Polity',
    era: '2023-2025',
    stem: 'In India, which one of the following Constitutional Amendment Acts introduced Article 21A making right to free and compulsory education a Fundamental Right for children between 6 and 14 years?',
    options: ['(a) 86th Amendment Act, 2002', '(b) 91st Amendment Act, 2003', '(c) 92nd Amendment Act, 2003', '(d) 97th Amendment Act, 2011'],
    correctKey: 'A',
    wordCount: 38,
    cognitiveType: 'Direct Recall',
    qualifiers: { extreme: [], contingent: [] },
    trapAnalysis: 'Direct factual recall: 86th Amendment (2002) added Art. 21A, Art. 45 revision, and Fundamental Duty 51A(k). Decoys are 91st (cabinet ceiling) and 97th (cooperatives).',
  },
  {
    id: 'pyq-2023-econ-05',
    year: 2023,
    subject: 'Economy',
    era: '2023-2025',
    stem: 'Consider the following statements regarding Central Bank Digital Currency (CBDC) in India:\n1. It is a sovereign currency issued by the Reserve Bank of India in alignment with RBI’s monetary policy.\n2. It appears as a liability on the central bank’s balance sheet.\n3. It is insured against commercial bank failure under the DICGC framework.\nHow many of the above statements are correct?',
    options: ['(a) Only one', '(b) Only two', '(c) All three', '(d) None'],
    correctKey: 'B',
    wordCount: 66,
    cognitiveType: 'Pair-Matching',
    qualifiers: { extreme: [], contingent: [] },
    trapAnalysis: 'Statements 1 and 2 are true. Statement 3 is false — CBDC is sovereign central bank liability, not a commercial bank deposit needing DICGC deposit insurance.',
  },
  {
    id: 'pyq-2022-econ-06',
    year: 2022,
    subject: 'Economy',
    era: '2011-2022',
    stem: 'With reference to the Indian economy, consider the following statements:\n1. If inflation is too high, Reserve Bank of India (RBI) is likely to buy government securities.\n2. If the rupee is rapidly depreciating, RBI is likely to sell dollars in the market.\n3. If interest rates in the USA or European Union were to fall, that is likely to induce RBI to buy dollars.\nWhich of the statements given above are correct?',
    options: ['(a) 1 and 2 only', '(b) 2 and 3 only', '(c) 1 and 3 only', '(d) 1, 2 and 3'],
    correctKey: 'B',
    wordCount: 88,
    cognitiveType: 'Multi-Statement',
    qualifiers: { extreme: ['too high'], contingent: ['is likely to'] },
    trapAnalysis: 'Statement 1 reverses the economic mechanism — to combat high inflation, RBI SELLS securities to absorb liquidity. Statements 2 and 3 are correct.',
  },
  {
    id: 'pyq-2021-polity-08',
    year: 2021,
    subject: 'Polity',
    era: '2011-2022',
    stem: 'Under the Indian Constitution, concentration of wealth violates which of the following provisions?',
    options: ['(a) The Right to Equality (Articles 14–18)', '(b) The Directive Principles of State Policy (Article 39(c))', '(c) The Right to Freedom (Article 19)', '(d) The Concept of Fundamental Duties (Article 51A)'],
    correctKey: 'B',
    wordCount: 36,
    cognitiveType: 'Direct Recall',
    qualifiers: { extreme: [], contingent: [] },
    trapAnalysis: 'Article 39(c) explicitly directs the State to ensure that the operation of the economic system does not result in the concentration of wealth.',
  },
  {
    id: 'pyq-2020-hist-09',
    year: 2020,
    subject: 'History',
    era: '2011-2022',
    stem: 'With reference to the cultural history of India, which one of the following pairs is correctly matched?\n1. Parivrajaka — Renunciant and wanderer\n2. Shramana — Priest with a high status in the Brahmanical hierarchy\n3. Upasaka — Lay follower of Buddhism\nSelect the correct answer using the code given below:',
    options: ['(a) 1 and 2 only', '(b) 1 and 3 only', '(c) 2 and 3 only', '(d) 1, 2 and 3'],
    correctKey: 'B',
    wordCount: 64,
    cognitiveType: 'Multi-Statement',
    qualifiers: { extreme: ['high status'], contingent: [] },
    trapAnalysis: 'Shramana refers to non-Vedic ascetic movements (Jainism, Buddhism), the polar opposite of Brahmanical orthodoxy — pair 2 is the intentional trap.',
  },
  {
    id: 'pyq-2018-geo-10',
    year: 2018,
    subject: 'Geography',
    era: '2011-2022',
    stem: 'With reference to the Indian Ocean Dipole (IOD), consider the following statements:\n1. IOD phenomenon is characterized by a difference in sea surface temperature between tropical Western Indian Ocean and tropical Eastern Pacific Ocean.\n2. An IOD phenomenon can influence an El Niño’s impact on the Indian monsoon.\nWhich of the statements given above is/are correct?',
    options: ['(a) 1 only', '(b) 2 only', '(c) Both 1 and 2', '(d) Neither 1 nor 2'],
    correctKey: 'B',
    wordCount: 65,
    cognitiveType: 'Multi-Statement',
    qualifiers: { extreme: [], contingent: ['can influence'] },
    trapAnalysis: 'Statement 1 swaps in the Eastern Pacific (ENSO) for the Eastern Indian Ocean — a classic geographical basin confusion trap.',
  },
  {
    id: 'pyq-2023-csat-13',
    year: 2023,
    subject: 'CSAT',
    era: '2023-2025',
    stem: 'Passage: "The rapid expansion of artificial intelligence in administrative decision-making introduces significant accountability risks. Without algorithmic explainability, citizen recourse against automated bureaucratic denials becomes mathematically impossible."\nWhich one of the following is the most crucial assumption made by the author?',
    options: [
      '(a) Automated systems are inherently discriminatory against citizens',
      '(b) Algorithmic explainability is an essential prerequisite for administrative accountability',
      '(c) Artificial intelligence should be completely prohibited in government services',
      '(d) Citizens lack the technical capability to challenge government policies',
    ],
    correctKey: 'B',
    wordCount: 78,
    cognitiveType: 'Assumption',
    qualifiers: { extreme: ['inherently discriminatory', 'completely prohibited', 'lack the technical capability'], contingent: [] },
    trapAnalysis: 'Options (a), (c), and (d) introduce extreme or unstated claims. (b) is the necessary logical bridge that the argument directly requires.',
  },
];
