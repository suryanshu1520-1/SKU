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

## Reasoning-engine review (17 Dec 2026)

Antigravity shipped the reasoning engine and lessons (Farakka, Kaveri), core samples, evidence-shaded history and
a verified atlas catalogue. Before keeping it, I checked it against primary text. The Ganga treaty was read from its
signed text (ADB copy). CWC 2024 basin figures were read from the PIB annexure. Other claims were checked against
secondary sources.

**Corrected**

- **Farakka chart.** The monthly Jan–Dec "hydrograph" had no source. Its Jan–May values were 8–13k cusecs below the
  treaty's own averages, and it gave India 40,000 cusecs from June to December, when the treaty shares nothing. It is
  now the treaty's Annexure II: fifteen 10-day periods, 1 Jan–31 May (1949–88 averages), including the alternate
  35,000-cusec guarantee. A test checks every row against the Annexure I formula. The chart stays hidden until the
  student commits a prediction, because the chart is the answer.
- **Predict question.** The new question is "which months dip below 75,000 cusecs?" (answer March–May), and it
  follows from the schedule. The old "Jan–May" answer was the treaty season, not a prediction.
- **Treaty power.** The lessons cited Entry 56 as the source of treaty power. Treaty-making is Union executive power
  (Art. 73 with Union List Entries 10 and 14), and Art. 253 lets Parliament implement a treaty. Entry 56 covers
  inter-State rivers. The mains marking point said "Art. 253 grants treaty-making competence"; that is fixed too.
- **JRC vs Joint Committee.** The treaty's Joint Committee records flows at Farakka and Hardinge Bridge (Art. IV). The
  JRC only takes disputes the Joint Committee cannot settle (Art. VII), and renewal is for the two governments (Art. XII).
- **Ganga figure.** "581.75 BCM at Farakka" is the CWC figure for the whole Ganga basin, and is now labelled that way.
- **Gorai.** The node was placed at Khulna; it now sits at the Kushtia offtake.
- **Phantom source.** The "BWDB / JRC salinity" source had no document. It is replaced by Mirza (1998), *Environmental
  Management* 22:711–722, verified via Crossref.
- **Cauvery.** "14.75 TMC for Bengaluru" was wrong: 4.75 TMC was for Bengaluru and 10 TMC came from counting Tamil Nadu
  groundwater. 177.25 TMC is Karnataka's delivery obligation at Biligundlu. The CWMA was notified by the Centre in
  June 2018. Whether the 1924 agreement lapsed in 1974 is shown as disputed, not as fact.
- **Atlas fixes:**
  - Narmada is 49.95 BCM and Tapi 20.98 BCM.
  - Indus is labelled "eastern rivers" and Barak "and others".
  - Lonar crater is about 570 ka, not 50 ka.
  - Landslides: 66.5% is the NW Himalaya alone.
  - The 76% cyclone figure is a share of the legacy 7,516.6 km coastline.
  - Hunga Tonga is about VEI 5.8.
  - Kalsi is a Major Rock Edicts site.
  - Maski was removed from the Kaveri core sample.
  - The "~110 km" Hardinge Bridge distance was removed.
- **Unfetched sources.** Uniform `retrieved_at: 2026-12-01` stamps on sources nobody fetched now read "not fetched".

**Removed or changed in the UI**

- **"Syllabus & Fog" tab removed.** Its "High/Medium incidence" labels came from substring matches on concept ids,
  not from any paper analysis.
- **Scoring.** `evaluatePrediction` used to award 100% for an unknown answer key and 80% for a mismatched prompt. It
  also defaulted the Kaveri pin to the answer's own coordinates. All three now score nothing.
- **Boos & Kuang.** The "switch" never changed the walk, so it is now a plainly labelled note on a real scientific
  disagreement.
- **Time ladder.** It is now a popover on the Time button; it used to be a strip covering the title and lens card.
  The history overlay shows only at the History and Modern stops; it used to show Ashokan edicts on the Ice Age shelf.
- **Core sample.** It is folded behind one line and appears only within about 4° of a sample; it used to show the
  Farakka sample for any click in India. Its lesson button now appears only where a lesson exists.
- **Köppen class.** It is labelled "estimated", because it is a latitude, height and coast rule of thumb, not a
  climate map.
- **Monospace** is gone from the lesson drawer, time ladder and place reader.

**Still unverified:** the late-2026 status of the treaty rests on news reports only, with no MEA text. Rice and wheat
2024–25 tonnages, Chabahar and FMR dates, and the 2026 seismic-code rollback rest on secondary sources.


## Place depth: timeline, soils and linked concepts (17 Dec 2026)

- **Linked concepts.** `conceptLinks.tsx` turns glossary terms into explainer links in the glossary itself, the place reader, causal dossier, rain-shadow cross-section, lens card and lesson narration (first mention per block). New explainers: *Adiabatic cooling and warming*, *Subsidence: sinking air*, *Lapse rate*, *Soil texture*, *Soil profile and horizons*, *World soil groups (WRB)*. Every linked explainer now lists a source (test `globe-place-depth.test.ts`): AMS Glossary (dry adiabatic rate ≈ 9.8 °C/km; subsidence), NCERT Class XI FPG chapters located by searching the 2026–27 reprint PDFs (Ch. 8 normal lapse rate 6.5 °C/1,000 m; Ch. 9 p. 81 leeward adiabatic warming; Ch. 5 five soil-forming factors), and NOAA/USGS pages for trade winds, jet stream, polar front, gyres and the Ring of Fire, which the current NCERT reprint no longer covers. "Subsidence" alone is not linked, since in geology it means land sinking (Darwin's atolls).
- **Soils.** The first SoilGrids pull was misplaced: the WCS crops to its data extent (82.7 °N–56 °S) and stretches it over the requested rows. `build_soil.py` now re-grids from the GeoTIFF tie point and scale, and asserts five textbook sites (Deccan → Vertisols, Ukraine → Chernozems, Congo → Ferralsols, Finland → Podzols, Bengal delta → Fluvisols). The WRB group comes from the 30 probability layers, not the MostProbable class map, which is noise at 0.25° (single 250 m pixels) and uses 0 for both Acrisols and no data. Observed limit: a Siberian check point (68 °N, 120 °E) comes out Cambisols rather than Cryosols, so permafrost regions should be read with care.
- **Timeline.** Cliopatria polygons are one reconstruction; the UI says so. Groupings in parentheses (e.g. "(Delhi Sultanate)") show through their members as "part of"; RELATION rows (suzerainty unions such as "Kingdom of Georgia subject to Timurid Empire") are dropped because their shapes reach far beyond either party. Gaps say "No state is mapped… people lived here all the same." Nearby curated evidence sites from `historicalEvidence.ts` appear on the same timeline with their sources.

- **Biome map classes (17 Dec 2026).** Users read interior Maharashtra as "desert": RESOLVE does put the *Deccan thorn scrub forests* ecoregion in biome 13 (Deserts & Xeric Shrublands), and we labelled and coloured all of biome 13 as desert. `build_biomes.py` now splits two over-broad biomes by RESOLVE's own ecoregion names: class 15 *Dry scrub and thorn forest* (biome 13 ecoregions without "desert" in the name: Deccan and Aravalli thorn scrub, Karoo, matorral, Kalahari xeric savanna, mulga) and class 16 *Monsoon forest* (biome 1 ecoregions named "moist deciduous": Upper/Lower Gangetic plains, East Deccan, Western Ghats moist deciduous belts). Ecoregions named "mangroves" draw as mangroves. Biome 1's short name is now *Tropical moist forest*, not "Rainforest". `python scripts/globe/build_biomes.py --resplit` re-applies the split to an existing raster.

## Globe smoothness (17 Dec 2026)

Measured with headless Chromium on the real GPU (integrated AMD Radeon, 1440×900 at 1.5×), production build. With the map labels hidden the globe held 60 fps in every motion test; the labels were the entire cost. Changes: the label projector runs every frame while the view moves and not at all while it is still; it measures all labels in one batch (reading sizes between writes had forced ~3 s of layout per drag); labels hidden behind the limb leave rendering (`display: none`) so hit-testing and compositing only see the ~100 on screen; labels move with 2D transforms (per-label 3D layers cost more to re-layer each frame than the paint); the label layer is `React.memo` and `contain: strict`; R3F hover raycasting is off while dragging; biome and soil rasters decode off the main thread and are read one pixel at a time instead of copying 32 MB with `getImageData`. Tried and rejected: an adaptive-resolution governor (each pixel-ratio change stalled 1–3 s), and mounting only the labels of the current zoom band (each band change restyled ~1,300 elements in one 500 ms frame).
