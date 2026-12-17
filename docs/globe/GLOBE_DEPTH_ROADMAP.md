# Tark Globe — Depth Roadmap

*18 Dec 2026. Builds on the competitor study "Tark Globe: from atlas to reasoning engine" (17 Dec) and on what is in the repo now.*

## Where this is going

**One sentence:** any place on Earth, tapped, becomes a lesson that runs through land, history, government and money, with every claim sourced, and the student reasons through it instead of watching it.

The competitor study found the gap: history tools draw borders without evidence, data tools show numbers without causes, story tools tell causes the viewer cannot touch, and globes are beautiful without an argument. Tark's typed causal graph can do all four.

**How we add depth without drowning the user:** the study's sharpest warning is that more panels make the globe harder to learn from. So the rule for everything below is:

> **New depth goes inside one of three containers: a Lesson, the Place Reader (the "core sample"), or the student's own Map of what they know. No new top-level panels.**

That is how the globe gets much deeper while staying as simple to use as it is today.

---

## 1. Where we stand against the study's seven ideas

| Idea from the study | Status | What is missing |
|---|---|---|
| 1. Predict, then reveal | 🟡 Lessons have shade-months, drop-pin and allocate prompts | `draw-line` prompt; prompts outside lessons (inside lenses); predictions not yet logged to the arena autopsy |
| 2. Break the Earth | 🟡 Works inside the two lessons | Works only on lesson nodes, not on the main globe's 70 physical edges |
| 3. Time ladder | 🟡 Five stops, sea-level slider, per-place timeline (Cliopatria) | Deep-time plate positions (GPlates); modern series (1950–2025 data) |
| 4. Evidence-shaded history | 🟡 Ashoka, Radcliffe, Farakka layers | Only 3 eras. No Mughal, Chola, Delhi Sultanate, colonial-presidency layers |
| 5. Core sample | 🟡 Land, climate, soil, biome, timeline in the Place Reader; India strata data for a few places | Governance stratum (Schedules V/VI, Art. 371, tribunals) and economy stratum per district |
| 6. Exam gravity + fog of the unlearned | ⬜ | Blocked on PYQ-to-place tags (PYQ Bank, TASK_086) |
| 7. Lessons as data, tutor-authored | 🟡 The scene schema exists, 2 lessons use it | A lesson *library*, more lesson types, an authoring mode |

---

## 2. Lessons: twelve families, not two

Farakka and Kaveri are one family: **shared water**. The schema they use (scenes, typed dated edges, prompts, break-it) fits many more. Each family below is a reusable *template*: the same scene shape, the same kind of prediction, a different place. Build one flagship per family, then the follow-ons are mostly content.

| # | Family | The question it trains | Flagship lesson (India first) | Follow-ons | Signature interaction |
|---|---|---|---|---|---|
| 1 | **Shared water** ✅ | Who owns a river that crosses a border? | Farakka ✅ · Kaveri ✅ | Indus Waters Treaty (in abeyance since 2025), Teesta, Mahadayi, Brahmaputra dams | Allocate the flow |
| 2 | **Air & the season** | Why is it worst here, now? | **Delhi's November air** (inversion + stubble + the 2009 groundwater law + CAQM) | Kolkata winter smog, Southeast Asian haze | Shade the worst months; switch off a source |
| 3 | **Chokepoints & sea lanes** | What happens to the world when one strait closes? | **Hormuz** (India's crude, remittances, Chabahar) | Malacca dilemma, Red Sea 2023–24, Suez 2021, Panama drought | Break the strait; reroute the ship |
| 4 | **Empires & their reach** | How do we know where a kingdom ruled? | **Ashoka's edicts** (find-spots → shaded reach) | Chola sea power, Mughal frontier passes, Vijayanagara | Drop pins where you expect edicts |
| 5 | **Lines on the map** | Why is the border *here*? | **Radcliffe 1947** | McMahon Line, the 2015 enclave exchange, Sir Creek, Kalapani | Draw the line, compare to the award |
| 6 | **Hazards & resilience** | Why does it strike here, and why do fewer die now? | **Odisha cyclones** (1999 → Phailin 2013 evacuation) | Nepal 2015 quake, Kerala 2018 floods, Joshimath, Wayanad 2024 | Predict the track; place the shelters |
| 7 | **Where industry sits** | Why is the steel belt where it is? | **Chota Nagpur → Jamshedpur** (coal, iron, water, rail) | Gujarat petrochemicals, Bengaluru IT, Gulf remittances → Kerala | Pick the factory site, then reveal the logic |
| 8 | **Food & the farm** | What decides what is grown where? | **Punjab's rice trap** (Green Revolution → MSP → groundwater) | Millets in the Deccan, tea in Assam, El Niño and food prices | Remove the MSP, watch the crop map shift |
| 9 | **People on the move** | Why do people leave, and where do they go? | **1947 Partition migration** | Bihar → Punjab seasonal labour, Gulf diaspora, Rohingya | Draw the flows |
| 10 | **Changing climate** | What melts, rises or shifts, and who pays? | **Sundarbans & sea-level rise** | Himalayan glaciers, Maldives, heatwaves of the plains | Raise the sea, see what drowns |
| 11 | **The federal map** | Why does India have these states? | **States Reorganisation 1956 → 2000 → 2014** | Schedule V/VI areas, Art. 371, delimitation | Redraw the states by language |
| 12 | **Power at sea & ports** | Who builds the ports around India, and why? | **Indian Ocean ports** (Hambantota, Gwadar, Chabahar, Sabang) | INSTC, IMEC, Quad, Andaman command | Place the next port |

**Every lesson keeps the study's four rules:** why before where · predict before reveal · every claim with evidence and dates · one place, four subjects. And every fact passes the evidence gate before it ships. Nothing in the table above is written into the product until it is sourced.

**Lesson length options**, so it suits both a 3-minute hook and a 40-minute class:
- **Spark** (3 scenes, ~3 min): hook, one prediction, one reveal. Daily-sized.
- **Lesson** (6–8 scenes, ~12 min): the full four-subject walk, Farakka-style.
- **Masterclass** (lesson + Mains answer + 3-day recall check).

---

## 3. Depth for each feature we already ship

Each should answer a full question on its own, not just show a layer.

| Feature | Today | To be a complete answer on its own |
|---|---|---|
| **Place Reader** | Climate (plain words), soil, biome, timeline, concepts | **Climate chart** (monthly rain and temperature, sourced) · **who governs here** (state, Schedule area, tribunal basins) · **how it earns** (main crops, industries, ports) · **asked in exams** (PYQs touching this place) · **lessons that pass through here** |
| **Timeline** | Rulers by period (Cliopatria) | Events on the slider (battles, treaties, famines) as dated pins · "what was happening elsewhere in this year" |
| **Soils** | Topsoil class + profile | **What grows on it and why** (black soil → cotton) · how it formed (parent rock, climate) · NCERT soil-class names alongside WRB |
| **Biomes** | 16 classes, ecoregions | Signature animals and plants · protected areas and tiger reserves · threats |
| **Rivers** | 1,107 named, trace to sea | Basin area, dams, interlinking projects, tribunals; tap a river → its lesson if one exists |
| **Political map + groupings** | 16 groupings, India-stake notes | Members over time (a grouping's year slider: BRICS 2009 → 2024 expansion) · summit hosts · India's trade with the bloc (sourced figures) |
| **Country atlas** | India + 11 ASEAN, draft | **Verified figures via the World Bank API** (CC BY 4.0) with year · neighbours and South Asia first, then G20 |
| **Mountains & peaks** | 544 landforms, 634 peaks (new) | Tap a range → how it formed (plate story) and what it does to climate (rain shadow) |
| **Concepts** | Sourced explainers | Every concept reachable from the map spot that shows it, both ways |

---

## 4. What keeps them coming back (the hook)

The hook should be curiosity and visible progress, not streak pressure.

1. **Your map of what you know (the fog).** Places and concepts you have mastered come into colour; unlearned ones stay misty; mastery fades on a forgetting curve until you recall it again. The globe becomes a personal record of learning.
2. **Mystery place.** A daily puzzle: you get a climate chart, a soil, a biome, a ruler from 1600 and a crop, and you drop a pin to guess where. Everything it uses is already on the globe. It trains exactly the cross-subject inference UPSC tests.
3. **Rabbit holes, deliberately.** Every node offers "this connects to…" with the next lesson or place, so one question leads to the next.
4. **On this day, on the map.** A dated event from the timeline data, flown to.
5. **In the news, on the map.** Today's Daily Brief places as pins, each opening its lesson or core sample (study item B2).
6. **Exam gravity.** What UPSC has asked about this place (once PYQ tags exist).

---

## 5. Phenomena: volta do mar and 86 more

The full researched list is in [PHENOMENA_CATALOGUE.md](PHENOMENA_CATALOGUE.md): 87 named phenomena in six groups (ocean circulation, oscillations, atmosphere, hazards, space, recent climate terms). Each row has where, when, why India cares, a PYQ year where one was found, a source and a drawable dataset.

**Building one animation per phenomenon would take years.** Instead, build **eight depiction tools** once. Each phenomenon is then a *card* plus a **Show me** button that sets the globe to the right tool, place, month and phase. That button is a one-scene Spark, using the lesson scene schema we already have.

| Tool | What the student sees and does | Phenomena it carries |
|---|---|---|
| **1. Living flow** | Particles streaming on real monthly wind and current fields (ERA5, CC BY), not hand-drawn arrows. The month slider reverses the monsoon and the Somali Current in front of you. | Gyres, Gulf Stream, Agulhas, Indonesian Throughflow, Antarctic Circumpolar Current, monsoon current reversal, Somali jet, trade winds, westerlies, Western Disturbances' path |
| **2. Sail it yourself** | A ship in the flow. You set a heading from Lisbon for the Cape; the winds push you off course until you discover the wide loop west and back: the **volta do mar**. The same game with a dhow teaches the monsoon trade from Arabia and Gujarat to Malabar. | Volta do mar, monsoon sailing, trade-wind routes, the westerlies' "roaring forties" |
| **3. Phase dial** | One circular dial that turns an oscillation through its phases. The sea-surface temperature pattern shifts and India's rain responds. The MJO dial walks a rain pulse eastward across the Indian Ocean. | ENSO, El Niño Modoki, La Niña (incl. the 2020–23 triple dip), IOD, MJO, PDO, NAO/AO, SAM, QBO |
| **4. Air curtain** | A flat vertical slice that pulls up from the globe, from the ground to the stratosphere. Watch the jets jump north of the Himalaya before the monsoon breaks, or the polar vortex split. | Subtropical, polar-front and tropical easterly jets, Hadley cell, Tibetan High, Mascarene High, polar vortex, sudden stratospheric warming, temperature inversion |
| **5. Event replay** | A dated event replayed on the time ladder with its sources: the flood wave running down the Teesta, the ground sinking at Joshimath, the aurora oval spreading to unusual latitudes in May 2024. | South Lhonak GLOF 2023, Joshimath 2022–23, landslides, cyclones with rapid intensification and the Fujiwhara effect, the May 2024 geomagnetic storm, the 4th global coral bleaching |
| **6. Heat and pulse** | The surface glows with anomaly: hot seas, hot cities, airless water. Day and night toggle for heat islands. | Marine heatwaves, coral bleaching, urban heat islands, wet-bulb limits, dead zones, heat and cold waves (IMD criteria), loo |
| **7. Tipping board** | Gauges for systems that could cross a threshold, each showing its confidence and its competing views (the AMOC weakening debate shown as contested, like stubble's share in the Delhi lesson). | AMOC, permafrost, ice sheets, 1.5 °C exceedance, carbon sinks, Arctic amplification |
| **8. Orbit sandbox** | Sliders for Earth's tilt, orbit shape and wobble; the ice sheets and the Ice Age sea-level slider respond. | Milankovitch cycles, Chandler wobble, solar cycle 25 |

**Each phenomenon card holds:** what it is in one line · where and when · why India cares · how it links to a lesson (El Niño → monsoon → Delhi's farm calendar; Western Disturbances → winter wheat) · PYQ years once verified · sources · **Show me**.

**Order** (PYQ weight first, then reuse):
1. **Phase dial for ENSO and the IOD.** An ENSO switch already exists; most-asked topic.
2. **Air curtain for the jet streams** (Prelims 2020; earlier action item B5) and the **inversion** (already taught in the Delhi lesson).
3. **Living flow + Sail it yourself** with the volta do mar (earlier action item B4). Living flow is also the base for tools 2 and 5.
4. **Event replay** for the South Lhonak GLOF and the May 2024 storm (topical, strong visuals).
5. **Heat and pulse**, **Tipping board**, **Orbit sandbox**.

**Data licences found:** ERA5 is CC BY (attribution required). NASA-mission data are CC0 unless marked. Copernicus Marine is free with a required attribution line. The RAPID AMOC array says "all rights reserved", and the Australian Bureau of Meteorology's IOD and SAM indices are Commonwealth copyright, so we do not bundle those two. OISST states no licence, so cite it and check before use.

---

## 6. Guardrails

- **Evidence gate**: `validate:globe-manifests` fails any history, polity or economy edge with no evidence or no dates. Lesson facts are researched and cited first, written second.
- **Licences**: use only data that is safe for a paid product (ETOPO, GPlates CC BY, OpenHistoricalMap CC0, World Bank CC BY, Natural Earth). Avoid ACLED, CShapes, SHRUG in paid tiers; ask V-Dem and TCPD first.
- **3D only for space and scale**; hydrographs, cross-sections and timelines stay flat.
- **Measure it**: the study's crossover test (globe lesson vs text lesson, 7-day causal and transfer items) before scaling past the first four families.

---

## 7. Action items

Impact and effort: 1 (low) – 3 (high). 🔒 = needs your decision.

### Now (this week)
| # | Item | Impact | Effort |
|---|---|---|---|
| N1 | ✅ **Lesson library**: lessons grouped by family, with length and subjects shown | 3 | 1 |
| N2 | ✅ **Third lesson, new family: Delhi's November air** (8 scenes, 21 sources, contested stubble share, monthly AQI reveal) | 3 | 2 |
| N3 | **`draw-line` prediction** (needed by Lines on the map, People on the move, Hazards) | 2 | 2 |
| N4 | ✅ **Place Reader → "Lessons that pass through here"**, so places lead into lessons | 2 | 1 |
| N5 | **Phenomenon cards + Show me** for the catalogue's top PYQ items (ENSO, IOD, jets, WDs, upwelling, coral bleaching, blue carbon, cloudbursts, heat islands, solar storms), after checking PYQ years against official papers | 3 | 2 |
| N6 ✅ | **Phase dial** (ENSO, IOD): built 18 Dec 2026, 14 sources; MJO not yet | 3 | 2 |

### Next (2–4 weeks)
| # | Item | Impact | Effort |
|---|---|---|---|
| X1 | Flagships for **Chokepoints (Hormuz)** and **Empires (Ashoka)**, reusing the Break-it and drop-pin prompts | 3 | 2 |
| X2 | **Mystery place** daily puzzle | 3 | 2 |
| X3 | **Climate chart** in the Place Reader (source and licence check: WorldClim / CRU / NASA POWER) | 2 | 2 |
| X4 | **Break the Earth on the main globe** (remove the Himalaya, close Hormuz) using the existing 70 edges plus strength tags | 3 | 2 |
| X5 | **Verified country figures** from the World Bank API, replacing the draft dossier numbers | 2 | 2 |
| X6 | **Spark** (3-scene) versions of each flagship for the daily hook | 2 | 1 |

### Later
| # | Item | Impact | Effort |
|---|---|---|---|
| L1 | **Fog of the unlearned** + recall schedule, tied to the arena autopsy | 3 | 3 |
| L2 | **Exam gravity** heat-map 🔒 PYQ-to-place tagging (TASK_086) | 3 | 3 |
| L3 | **Tutor authoring + presenter mode** (fly the globe, record scenes) | 3 | 3 |
| X7 | **Living flow** (ERA5 particles) → **Sail it yourself** ✅ built 18 Dec 2026 on NCEP/NCAR monthly winds (public domain), 4 voyages: Elmina→Lisbon, Lisbon→Cape, Malindi→Calicut, Calicut→Malindi; Living flow particles not yet | 3 | 3 |
| X8 | **Air curtain** for jets, Tibetan High, inversion | 2 | 2 |
| L4 | **Event replay**, **Heat and pulse**, **Tipping board**, **Orbit sandbox** | 2 | 3 |
| L5 | Deep-time plates (GPlates) on the time ladder | 2 | 3 |
| L6 | Remaining families 5–12 flagships, one per fortnight, each behind the evidence gate | 3 | 3 |

### Decisions only you can make 🔒
1. **Lesson order after Air:** Chokepoints (topical, economics-heavy) or Empires (history gap is the biggest)? My pick: Empires, because history is the weakest subject today.
2. **PYQ tagging approach** for exam gravity: hand-tagged or AI-tagged with review.
3. **The learning test**: run the study's crossover test with volunteer aspirants after three lessons, before scaling.
