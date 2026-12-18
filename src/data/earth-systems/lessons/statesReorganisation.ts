import type { LessonDefinition } from '../../../types/earthSystems';

export const STATES_REORGANISATION_LESSON: LessonDefinition = {
  id: 'lesson_states_reorganisation',
  family: 'federal_map',
  short_name: 'Federal map',
  minutes: 12,
  title: 'The Federal Map: 1956 to 2000 to 2014',
  subtitle:
    'How India moved from colonial presidencies and princely states to linguistic states (1956), resource/hill states (2000), and Telangana (2014) under Article 3.',
  region: 'Republic of India (Madras/Andhra, Bombay, Punjab, Chota Nagpur, Himalaya, Telangana)',
  hook_stat:
    'Under Articles 3 and 4 of the Constitution, Parliament can redraw India’s state map by simple majority—turning 560+ princely states and 9 provinces into 14 States in 1956 and 28 States + 8 UTs today.',
  format: 'lesson',
  authoring: {
    version: 1,
    author_role: 'curriculum',
    evidence_checked_at: '2026-12-18',
    tags: ['federalism', 'states-reorganisation', 'article-3', 'schedule-5-6', 'upsc-gs2'],
  },
  nodes: [
    {
      id: 'node_federal_presidencies_princely',
      label: 'Colonial Presidencies & Princely Patchwork (1947–50)',
      discipline: 'history',
      lat: 21.0,
      lon: 78.0,
      summary:
        'British India’s Madras, Bombay, and Bengal Presidencies reflected conquest history, not language or river basins, alongside 560+ princely states, integrated after 1947 and grouped in the 1950 Constitution as Part A, B, C and D states.',
    },
    {
      id: 'node_federal_andhra_src_1956',
      label: 'Andhra State (1953) & SRC Act (1956)',
      discipline: 'history',
      lat: 15.83,
      lon: 78.04,
      summary:
        'Following Potti Sriramulu’s fast, Andhra State split from Madras (1 Oct 1953); Fazl Ali SRC (1955) & 7th Amendment created 14 States and 6 UTs on 1 Nov 1956.',
    },
    {
      id: 'node_federal_article3_parliament',
      label: 'Articles 3 & 4 (Flexible Union Restructuring)',
      discipline: 'polity',
      lat: 28.61,
      lon: 77.21,
      summary:
        'Allows Parliament to form new states or alter boundaries by ordinary law (simple majority, non-binding State Legislature reference), which is why commentators describe India as an indestructible Union of destructible states.',
    },
    {
      id: 'node_federal_2000_2014_reorg',
      label: '2000 Triad & 2014 Telangana (Geography & Identity)',
      discipline: 'economy',
      lat: 23.3,
      lon: 85.3,
      summary:
        'Uttarakhand (mountain ecology), Jharkhand (Chota Nagpur Fifth Schedule minerals), Chhattisgarh (rice/tribal basin), and Telangana (semi-arid Deccan parity, 2014) shifted focus beyond language.',
    },
    {
      id: 'node_federal_asymmetrical_provisions',
      label: 'Fifth/Sixth Schedules & Article 371 Safeguards',
      discipline: 'polity',
      lat: 25.6,
      lon: 91.9,
      summary:
        'Asymmetric federalism tailors governance to terrain and tribal autonomy—Sixth Schedule Autonomous District Councils in Northeast hills Art. 371(2) development boards for Vidarbha and Marathwada, and Art. 371A–J across Nagaland, Assam, Sikkim and Kalyana-Karnataka.',
    },
  ],
  edges: [
    {
      id: 'edge_federal_colonial_src',
      source: 'node_federal_presidencies_princely',
      relation: 'provoked_linguistic_demands_leading_to',
      target: 'node_federal_andhra_src_1956',
      kind: 'causes',
      from_discipline: 'history',
      to_discipline: 'history',
      strength: 'necessary',
      valid_from: 1953,
      confidence: 'established',
      evidence: [
        { source_id: 'src_src_report_1955', span: '1953 Andhra creation and 1955 Fazl Ali Commission report', kind: 'primary' },
      ],
    },
    {
      id: 'edge_federal_art3_src',
      source: 'node_federal_article3_parliament',
      relation: 'enabled_ordinary_legislation_for',
      target: 'node_federal_andhra_src_1956',
      kind: 'enables',
      from_discipline: 'polity',
      to_discipline: 'history',
      strength: 'necessary',
      valid_from: 1950,
      confidence: 'established',
      evidence: [
        { source_id: 'src_constitution_art3_art371', span: 'Articles 3 and 4 parliamentary power', kind: 'primary' },
        { source_id: 'src_states_reorg_1956', span: 'States Reorganisation Act 1956', kind: 'primary' },
      ],
    },
    {
      id: 'edge_federal_art3_2000',
      source: 'node_federal_article3_parliament',
      relation: 'enabled_administrative_and_tribal_carveouts_in',
      target: 'node_federal_2000_2014_reorg',
      kind: 'enables',
      from_discipline: 'polity',
      to_discipline: 'economy',
      strength: 'necessary',
      valid_from: 2000,
      confidence: 'established',
      evidence: [
        { source_id: 'src_reorg_acts_2000_2014', span: '2000 Uttarakhand/Jharkhand/Chhattisgarh & 2014 Telangana Acts', kind: 'primary' },
      ],
    },
    {
      id: 'edge_federal_art3_asymmetry',
      source: 'node_federal_article3_parliament',
      relation: 'paired_statehood_with_constitutional_protections_in',
      target: 'node_federal_asymmetrical_provisions',
      kind: 'governs',
      from_discipline: 'polity',
      to_discipline: 'polity',
      strength: 'contributing',
      valid_from: 1950,
      confidence: 'established',
      evidence: [
        { source_id: 'src_constitution_art3_art371', span: 'Schedules V/VI and Articles 371–371J', kind: 'primary' },
      ],
    },
  ],
  scenes: [
    {
      id: 'federal_s1_hook',
      title: '1 · From Presidencies to Linguistic States',
      narration:
        'In 1950 India inherited British coastal presidencies and integrated princely states—giant multilingual units like Madras, Bombay, and Hyderabad. Within six years, Parliament redrew the entire internal map.',
      camera: { lat: 20.5, lon: 78.5, distance: 2.6 },
      time: { stop: 'history', year: 1950, month: 1, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_western_ghats_barrier'],
      sources: [{ source_id: 'src_src_report_1955', kind: 'primary' }],
    },
    {
      id: 'federal_s2_andhra_pin',
      title: '2 · Predict: The First Linguistic State (1953)',
      narration:
        'After Potti Sriramulu’s fast, India’s first post-independence linguistic state was carved out of Madras State on 1 October 1953 with its temporary capital at Kurnool. Drop a pin in Andhra.',
      camera: { lat: 15.8, lon: 78.5, distance: 2.1 },
      time: { stop: 'history', year: 1953, month: 10, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_eastern_ghats'],
      prompt: {
        kind: 'drop-pin',
        instruction: 'Drop a pin near Kurnool / Andhra State (carved out of Madras State in October 1953).',
        answer_ref: 'ans_federal_andhra_1953_pin',
        tolerance: 3.0,
      },
      sources: [{ source_id: 'src_src_report_1955', kind: 'primary' }],
    },
    {
      id: 'federal_s3_1956_wave',
      title: '3 · The 1956 Map and Later Waves (1960–1966)',
      narration:
        'The 1955 Fazl Ali Commission balanced linguistic homogeneity with administrative and financial viability—creating 14 States & 6 UTs in 1956, followed by Gujarat/Maharashtra (1960) and Punjab/Haryana/Himachal (1966).',
      camera: { lat: 21.5, lon: 76.5, distance: 2.5 },
      time: { stop: 'history', year: 1956, month: 11, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_western_ghats_barrier'],
      sources: [{ source_id: 'src_states_reorg_1956', kind: 'primary' }],
    },
    {
      id: 'federal_s4_break_art3',
      title: '4 · Break It: Which Constitutional Valve Lets the Map Adapt?',
      narration:
        'Unlike federations where boundary changes require state-by-state constitutional ratification, one constitutional provision lets India’s Parliament create new states by simple majority. Identify that node.',
      camera: { lat: 28.6, lon: 77.2, distance: 2.3 },
      time: { stop: 'modern', year: 2014, month: 6, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry'],
      highlight: [],
      active_break_node: 'node_federal_article3_parliament',
      prompt: {
        kind: 'remove-node',
        instruction: 'Pick the constitutional node enabling Parliament to form new states by ordinary legislation.',
        answer_ref: 'ans_federal_art3_parliament',
        options: [
          { id: 'node_federal_article3_parliament', label: 'Articles 3 & 4 (Parliamentary Simple Majority)' },
          { id: 'node_federal_asymmetrical_provisions', label: 'Schedules V/VI & Article 371' },
          { id: 'node_federal_presidencies_princely', label: 'Colonial Presidencies Legacy' },
        ],
      },
      sources: [{ source_id: 'src_constitution_art3_art371', kind: 'primary' }],
    },
    {
      id: 'federal_s5_2000_2014',
      title: '5 · 2000 & 2014: Ecology, Minerals & Regional Parity',
      narration:
        'In 2000, Uttarakhand (hill ecology), Jharkhand (Chota Nagpur Fifth Schedule minerals), and Chhattisgarh (tribal/Mahanadi basin) proved language was no longer the main driver—followed by Telangana in 2014 over Deccan water and jobs.',
      camera: { lat: 22.0, lon: 81.5, distance: 2.5 },
      time: { stop: 'modern', year: 2014, month: 6, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_himalayas_barrier'],
      sources: [{ source_id: 'src_reorg_acts_2000_2014', kind: 'primary' }],
    },
    {
      id: 'federal_s6_recall',
      title: '6 · Recall: Asymmetric Safeguards & Delimitation',
      narration:
        'Internal boundaries always interact with constitutional asymmetry (Fifth/Sixth Schedules, Art. 371A–J) and post-2026 Lok Sabha delimitation debates (84th Amendment freeze on 1971 Census totals).',
      camera: { lat: 24.0, lon: 82.0, distance: 2.6 },
      time: { stop: 'modern', year: 2026, month: 1, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry'],
      highlight: [],
    },
  ],
  mains_prompt: {
    question:
      'Trace the evolution of India’s internal state boundaries from the 1956 linguistic reorganisation to the 2000 and 2014 reorganisations, highlighting the constitutional role of Articles 3–4 and asymmetric federalism. (150 words)',
    word_limit: 150,
    key_points: [
      '1953 Andhra State & 1956 States Reorganisation Act (Fazl Ali SRC): rationalised colonial presidencies and princely units primarily on linguistic and administrative lines.',
      '2000 (Uttarakhand, Jharkhand, Chhattisgarh) and 2014 (Telangana) shifted focus to hill ecology, tribal identity, resource governance, and intra-state regional parity.',
      'Articles 3 & 4 empower Parliament by simple majority (non-binding state views) — preventing rigid secessionist gridlock.',
      'Paired with Fifth/Sixth Schedules and Art. 371A–J to protect tribal land, customary law, and backward-region boards without fracturing the Union.',
    ],
  },
};
