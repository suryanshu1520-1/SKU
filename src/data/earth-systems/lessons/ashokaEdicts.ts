import type { LessonDefinition } from '../../../types/earthSystems';

export const ASHOKA_EDICTS_LESSON: LessonDefinition = {
  id: 'lesson_ashoka_edicts',
  family: 'empires',
  short_name: 'Ashoka’s edicts',
  minutes: 12,
  title: 'Ashoka’s Edicts: Reading an Empire Without Borders',
  subtitle:
    'Why pre-modern kingdoms should be mapped from epigraphic find-spots, river corridors, and resource zones — never modern nation-state polygons.',
  region: 'Magadha to Gandhara, Saurashtra, Kalinga & Deccan (c. 268–232 BCE)',
  hook_stat:
    'Ashoka’s Rock and Pillar Edicts stretch from Shahbazgarhi (Kharoshthi) and Kandahar (Greek–Aramaic) to Maski (first naming “Asoka” in 1915) — yet never draw a single surveyed border.',
  format: 'lesson',
  authoring: {
    version: 1,
    author_role: 'curriculum',
    evidence_checked_at: '2026-12-18',
    tags: ['ancient-india', 'mauryan', 'epigraphy', 'historical-evidence', 'upsc-gs1'],
  },
  nodes: [
    {
      id: 'node_ashoka_gangetic_alluvium',
      label: 'Magadha Alluvial Core & Iron Belt',
      discipline: 'physical',
      lat: 25.61,
      lon: 85.14,
      feature_ref: 'feat_river_ganga',
      summary:
        'Pataliputra sat at the Ganga–Son confluence, combining fertile rice alluvium with river transport and Chota Nagpur iron ore.',
    },
    {
      id: 'node_ashoka_pataliputra_seat',
      label: 'Pataliputra Metropolitan Administration',
      discipline: 'history',
      lat: 25.6,
      lon: 85.12,
      summary:
        'Imperial centre (c. 268–232 BCE) governing the core directly while administering distant provinces through kumara viceroys at Taxila, Ujjain, Tosali, and Suvarnagiri.',
    },
    {
      id: 'node_ashoka_uttarapatha_dakshinapatha',
      label: 'Uttarapatha & Dakshinapatha Trunk Corridors',
      discipline: 'economy',
      lat: 27.5,
      lon: 77.8,
      summary:
        'Overland and riverine arteries linking Pataliputra northwest through Yamuna–Indus passes (Kalsi, Shahbazgarhi, Kandahar) and south through Malwa to Deccan goldfields (Maski).',
    },
    {
      id: 'node_ashoka_kalinga_war',
      label: 'Kalinga Conquest & Dhauli–Jaugada Edicts (261 BCE)',
      discipline: 'history',
      lat: 20.19,
      lon: 85.84,
      summary:
        'Eighth regnal year conquest (Major Rock Edict XIII) secured coastal Odisha’s ports, elephants, and Dakshinapatha access, triggering Ashoka’s Dhamma turn.',
    },
    {
      id: 'node_ashoka_dhamma_mahamattas',
      label: 'Dhamma Policy & Script Pluralism',
      discipline: 'polity',
      lat: 25.4,
      lon: 83.0,
      summary:
        'Inscribed in local scripts—Brahmi across heartland/Deccan, Kharoshthi in Gandhara, Greek & Aramaic at Kandahar—administered by Dhamma-mahamattas (Rock Edict V).',
    },
    {
      id: 'node_ashoka_chola_pandya_frontier',
      label: 'Autonomous Southern Polities (RE II & XIII)',
      discipline: 'polity',
      lat: 11.2,
      lon: 78.6,
      summary:
        'Major Rock Edict II lists the Cholas, Pandyas, Satyaputras, Keralaputras and Tamraparni as neighbours beyond Mauryan direct rule; Rock Edict XIII names the Cholas, Pandyas and Tamraparni again.',
    },
  ],
  edges: [
    {
      id: 'edge_ashoka_alluvium_pataliputra',
      source: 'node_ashoka_gangetic_alluvium',
      relation: 'sustains_metropolitan_surplus',
      target: 'node_ashoka_pataliputra_seat',
      kind: 'enables',
      from_discipline: 'physical',
      to_discipline: 'history',
      strength: 'necessary',
      valid_from: -321,
      confidence: 'established',
      evidence: [
        { source_id: 'src_thapar_asoka_1997', span: 'Magadha metropolitan core at Ganga–Son confluence', kind: 'secondary' },
      ],
    },
    {
      id: 'edge_ashoka_pataliputra_corridors',
      source: 'node_ashoka_pataliputra_seat',
      relation: 'projects_authority_along_trunk_routes',
      target: 'node_ashoka_uttarapatha_dakshinapatha',
      kind: 'enables',
      from_discipline: 'history',
      to_discipline: 'economy',
      strength: 'necessary',
      valid_from: -267,
      confidence: 'established',
      evidence: [
        { source_id: 'src_ashoka_edicts_corpus', span: 'Pillar & Rock Edicts clustered along Uttarapatha and Dakshinapatha', kind: 'primary' },
        { source_id: 'src_thapar_asoka_1997', span: 'Core vs nuclear provinces connected by trunk corridors', kind: 'secondary' },
      ],
    },
    {
      id: 'edge_ashoka_corridors_kalinga',
      source: 'node_ashoka_uttarapatha_dakshinapatha',
      relation: 'motivates_coastal_integration',
      target: 'node_ashoka_kalinga_war',
      kind: 'enables',
      from_discipline: 'economy',
      to_discipline: 'history',
      strength: 'contributing',
      valid_from: -260,
      confidence: 'established',
      evidence: [
        { source_id: 'src_sircar_ashoka_inscriptions', span: 'Major Rock Edict XIII & Separate Kalinga Edicts at Dhauli/Jaugada', kind: 'primary' },
      ],
    },
    {
      id: 'edge_ashoka_kalinga_dhamma',
      source: 'node_ashoka_kalinga_war',
      relation: 'triggers_dhamma_governance',
      target: 'node_ashoka_dhamma_mahamattas',
      kind: 'causes',
      from_discipline: 'history',
      to_discipline: 'polity',
      strength: 'necessary',
      valid_from: -260,
      confidence: 'established',
      evidence: [
        { source_id: 'src_sircar_ashoka_inscriptions', span: 'RE XIII remorse & RE V appointment of Dhamma-mahamattas', kind: 'primary' },
      ],
    },
    {
      id: 'edge_ashoka_dhamma_frontiers',
      source: 'node_ashoka_dhamma_mahamattas',
      relation: 'recognises_porous_southern_neighbours',
      target: 'node_ashoka_chola_pandya_frontier',
      kind: 'constrains',
      from_discipline: 'polity',
      to_discipline: 'polity',
      strength: 'contributing',
      valid_from: -256,
      confidence: 'established',
      evidence: [
        { source_id: 'src_ashoka_edicts_corpus', span: 'RE II naming Cholas, Pandyas, Satyaputras, Keralaputras; RE XIII naming Cholas, Pandyas, Tamraparni', kind: 'primary' },
      ],
    },
  ],
  scenes: [
    {
      id: 'ashoka_s1_hook',
      title: '1 · No Surveyed Borders',
      narration:
        'Textbooks often colour the Mauryan Empire as a solid block from Afghanistan to Karnataka. Yet Ashoka never drew a border line. What survives are boulders and polished sandstone pillars along rivers, passes, and trade towns.',
      camera: { lat: 24.5, lon: 81.5, distance: 2.5 },
      time: { stop: 'history', year: -267, month: 1, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins', 'historical_chokepoints'],
      highlight: ['feat_river_ganga', 'hist_khyber_pass'],
      sources: [{ source_id: 'src_ashoka_edicts_corpus', kind: 'primary' }],
    },
    {
      id: 'ashoka_s2_predict_kalinga',
      title: '2 · Predict: Where Kalinga Stood',
      narration:
        'In his eighth regnal year (261 BCE), Ashoka conquered coastal Kalinga, carving Separate Edicts at Dhauli and Jaugada. Drop a pin on the coastal plain south of Magadha where those edicts sit.',
      camera: { lat: 21.0, lon: 85.0, distance: 2.1 },
      time: { stop: 'history', year: -260, month: 1, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_ganga'],
      prompt: {
        kind: 'drop-pin',
        instruction: 'Drop a pin near Dhauli / Kalinga on the Mahanadi coastal plain.',
        answer_ref: 'ans_ashoka_kalinga_pin',
        tolerance: 3.0,
      },
      sources: [{ source_id: 'src_sircar_ashoka_inscriptions', kind: 'primary' }],
    },
    {
      id: 'ashoka_s3_languages',
      title: '3 · Scripts Follow Geography',
      narration:
        'Edicts spoke the local language: Prakrit in Brahmi across the Ganga–Deccan plains (Maski, Girnar, Kalsi), Kharoshthi at Shahbazgarhi near the Khyber Pass, and Greek–Aramaic at Kandahar. Epigraphy maps reach better than polygons.',
      camera: { lat: 28.5, lon: 76.0, distance: 2.5 },
      time: { stop: 'history', year: -256, month: 1, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'historical_chokepoints'],
      highlight: ['hist_khyber_pass', 'feat_river_indus'],
      sources: [{ source_id: 'src_sircar_ashoka_inscriptions', kind: 'primary' }],
    },
    {
      id: 'ashoka_s4_break_corridor',
      title: '4 · Break It: Sever the Trunk Routes',
      narration:
        'If Mauryan control ran along corridors rather than empty forest interiors, which link breaks imperial connectivity between Magadha and distant provinces like Gandhara and Suvarnagiri (Maski)?',
      camera: { lat: 25.0, lon: 80.0, distance: 2.4 },
      time: { stop: 'history', year: -256, month: 1, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_river_ganga', 'feat_river_yamuna'],
      active_break_node: 'node_ashoka_uttarapatha_dakshinapatha',
      prompt: {
        kind: 'remove-node',
        instruction: 'Pick the node that disconnects Magadha from its provincial edict clusters.',
        answer_ref: 'ans_ashoka_trade_corridor',
        options: [
          { id: 'node_ashoka_uttarapatha_dakshinapatha', label: 'Uttarapatha & Dakshinapatha Trunk Corridors' },
          { id: 'node_ashoka_chola_pandya_frontier', label: 'Autonomous Southern Polities (RE II & XIII)' },
          { id: 'node_ashoka_kalinga_war', label: 'Kalinga Conquest (261 BCE)' },
        ],
      },
      sources: [{ source_id: 'src_thapar_asoka_1997', kind: 'secondary' }],
    },
    {
      id: 'ashoka_s5_polity',
      title: '5 · Core, Provinces and Porous Frontiers',
      narration:
        'Rock Edict II names the Cholas, Pandyas, Satyaputras and Keralaputras as independent southern neighbours (Rock Edict XIII names the Cholas and Pandyas again), while forest peoples (atavikas) are warned inside the realm. Mauryan rule was a hub-and-spoke network.',
      camera: { lat: 15.5, lon: 77.5, distance: 2.3 },
      time: { stop: 'history', year: -250, month: 1, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins'],
      highlight: ['feat_western_ghats_barrier'],
      sources: [{ source_id: 'src_thapar_asoka_1997', kind: 'secondary' }],
    },
    {
      id: 'ashoka_s6_recall',
      title: '6 · Recall: Why Evidence Shading Matters',
      narration:
        'Contrast pre-modern evidence-shaded maps (Ashoka’s edicts, soft reach around trade towns) with modern statutory lines (Radcliffe 1947). Good history separates what inscriptions prove from what later maps assume.',
      camera: { lat: 24.0, lon: 81.0, distance: 2.5 },
      time: { stop: 'history', year: -267, month: 1, enso: 'neutral', sea_level_m: 0 },
      layers: ['relief_bathymetry', 'rivers_basins', 'historical_chokepoints'],
      highlight: ['feat_river_ganga', 'hist_khyber_pass'],
    },
  ],
  mains_prompt: {
    question:
      'How do the find-spots, scripts, and texts of Ashoka’s edicts reveal the spatial structure of the Mauryan state compared with modern territorial borders? (150 words)',
    word_limit: 150,
    key_points: [
      'Core-and-corridor structure (Thapar): metropolitan Magadha linked via Uttarapatha and Dakshinapatha to provincial seats (Taxila, Ujjain, Tosali, Suvarnagiri).',
      'Script and language adaptation: Brahmi/Prakrit in heartland and Deccan, Kharoshthi in Gandhara (Shahbazgarhi), Greek–Aramaic in Kandahar.',
      'Kalinga (261 BCE, RE XIII & Dhauli/Jaugada) secured coastal ports and southern routes, prompting Dhamma-mahamattas (RE V).',
      'Porous frontiers: RE II acknowledges independent Cholas, Pandyas, Satyaputras and Keralaputras (RE XIII repeats the Cholas and Pandyas), and autonomous forest tracts rather than surveyed linear borders.',
    ],
  },
};
