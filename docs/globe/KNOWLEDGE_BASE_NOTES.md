# Globe knowledge base: what was imported from the 2026 research, and how

The deep-research report *Earth-Systems Globe Knowledge Base* (December 2026; written from
`docs/globe/GLOBE_DEEP_RESEARCH_PROMPT.md`) came back as a 460 KB markdown file with
drop-in JSON blocks and many tables. This note records what went into the app, what did not,
and why.

## Imported: 42 glossary entries

`src/data/earth-systems/knowledge-base.json`, built by

```
python scripts/globe/build_knowledge_base.py docs/globe/research/kb_concepts_raw.json docs/globe/research/kb_factcheck.json
```

| Group | Entries | Shown as |
|---|---|---|
| Climate exceptions | 13 (Atacama, Namib, Patagonia, Thar, Ladakh, Tamil Nadu winter rain, Horn of Africa, Mediterranean, Mawsynram, Sahel, Gobi, mild Western Europe, Vladivostok vs Lisbon) | glossary entries + "why here?" pins on the Rain, Biomes and Everything lenses |
| Climate modes | 5 (IOD, MJO, NAO, PDO, AMO) | glossary entries |
| Plates | 4 (Pacific, Nazca, Cocos, Philippine Sea) | folded into the existing PB2002 plate pages (exam angle + sources); their kinematics tables were not imported |
| Groupings | 16 + Chittagong Hill Tracts | glossary entries; the ten with member data in `globeBlocs.ts` get "Light up the members" (political map) |
| Crops | 3 worked cause chains (maize, almonds, grapes) | glossary entries + pins |

### Checks applied before import

- **Independent fact check** (`docs/globe/research/kb_factcheck.json`): 16 entries ok, 26 needed fixes, none dropped. All 52 corrections are applied by the build script. Examples: Pinatubo is fed by the Manila Trench, not the Philippine Sea Plate. Northern Burkina Faso is semi-arid (BSh), not desert. The Gulf Stream does not "govern" the NAO. ASEAN's 48th Summit was in Cebu (May 2026).
- **Unverifiable claims removed**: sentences with no confirmed correction are deleted, not kept. Examples: the G20 Miami "Doral Declaration" and precise maize-output shares.
- **Exam-year citations not shipped**: the research tagged entries with "asked in Prelims 20xx / GS1 20xx / Q66". None of these were checked against the papers, so the app shows only the *exam angle* (how a question frames the idea), rewritten without citations where needed. The coaching-site "PYQ archive" sources that backed those citations were dropped as well. `globe-knowledge.test.ts` fails if a paper citation reappears.
- Every entry keeps at least one source, shown at the foot of its glossary panel.

## Not imported (yet)

- **Places in the News (F.4)**: 20 entries dated 1–20 December 2026, three of them *after* the
  report date, so at least those were invented. Not shipped. A news layer needs a dated,
  sourced pipeline, not a one-off research dump.
- **Placed facts** (minerals, overseas projects, crops: about 30 points with production numbers): figures not yet checked.
- **Country dossiers (E.4)** for 3 countries: they overlap `country-atlas.ts`, so they need reconciling rather than appending.
- **River scaffolds (D.1)**: GeoJSON for Damodar, Sabarmati, Luni and Barak. These are hand-drawn polylines and should be checked against HydroRIVERS before replacing Natural Earth lines.
- **Tables**: Ring of Fire segments, 60 landforms, chokepoints, hazard layers, the 52-plate table. These are good candidates for the next pass, each needing the same fact check.
