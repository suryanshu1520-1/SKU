# Earth-Systems Globe: deep research brief

**What this is.** A research prompt you can hand, whole, to a deep-research agent (Claude Research, Gemini Deep Research, Perplexity, or a human researcher). It collects everything needed to turn the globe from a map with explanations into a place where a UPSC aspirant can tap any spot on Earth and understand:

- why it looks the way it does;
- what it grows, mines and trades;
- who governs it, who it quarrels with;
- what the exam has asked about it.

**How to use it.**
1. Run §2 as one job, or split it by §3 workstream, one job each.
2. Ask for output in the §4 schemas, so results drop straight into `src/data/earth-systems/` and `public/assets/globe/`.
3. Check every returned file with the §5 rules before it is merged.

**What the globe already has (do not re-research).**

| Data | File | Notes |
|---|---|---|
| Countries, Indian states, cities, seas, lakes, landforms | `public/assets/globe/atlas.json` | Natural Earth 10m |
| Every named river | `public/assets/globe/rivers.json` | 1,107 named rivers, each with source, mouth, tributaries and length (NE 10m centrelines) |
| 14 biomes and 847 ecoregions | `biomes.png` and `biomes.json` | RESOLVE Ecoregions 2017 |
| Tectonic plates | `plates.json` | PB2002 |
| Plate boundaries, volcanoes, currents, wind belts | `globe_geodata.json` | |
| Country dossiers for India and the ASEAN 10 | `src/data/earth-systems/country-atlas.ts` | What each grows, mines, sells and buys |
| Glossary of ~35 earth-system concepts, 14 biome explainers and 18 plate notes | `src/components/globe/globeConcepts.ts`, `globeBiomes.ts` | |

---

## 1. The idea in one paragraph

A place is the sum of the systems acting on it. Its latitude sets how much sun it gets, which sets its pressure belt and prevailing wind. Distance from the sea, a cold current offshore, or a mountain in the wind's way then bends that. The result is a climate, and a climate made visible is a biome. The biome decides what grows, what grows decides how people live and what they trade, and trade and terrain decide where borders, ports, chokepoints and quarrels are.

The globe should let a student walk that chain in either direction, from "why is Atacama dry?" to "why does Chile export copper and grapes?" and back. Each link must be a clickable explainer, like a wiki, with the relevant layer lighting up on the globe.

---

## 2. The prompt (paste this)

> You are building the knowledge base for an interactive 3D globe used by students preparing for India's UPSC Civil Services Examination (Prelims GS-I, Mains GS-I/II/III, Geography optional). The globe can already show plates, winds, currents, rivers, biomes, borders and cities, and lets a student tap any point to read about it. Your job is to supply **the explanations and facts that connect those layers**, at the depth of NCERT Classes 6–12 plus standard references (G.C. Leong, Majid Husain, Savindra Singh, Goh Cheng Leong), corrected against current primary data.
>
> **Rules.**
> 1. Every fact has a source with a URL or a book, edition and page. Prefer primary sources (FAO, USGS, IMD, GSI, MoSPI, MEA, DGCI&S, UN Comtrade, World Bank, NASA, NOAA) over secondary ones.
> 2. Every number has a year and a unit. Where sources disagree, give both and say which the NCERT or exam uses.
> 3. Do not round "about" into precision. Do not invent figures to fill a table. Leave a cell empty and say why.
> 4. Write explanations for a bright 21-year-old who has not studied geography since Class 10: short sentences, one idea each, cause before effect, no jargon without a one-line definition.
> 5. For each item, add an **exam hook**: the PYQ year(s) and paper where it was asked (UPSC Prelims 1995–2026, Mains 2013–2026), or "not yet asked" plus the likely angle.
> 6. Return machine-readable output in the schemas given in §4. Prose goes in the `body` fields, nowhere else.
>
> **Deliver the workstreams in §3, in order of priority A → F.**

---

## 3. Workstreams

### A. The causal engine: why each place has its climate (priority 1)

The globe's place reader already applies rules of thumb from latitude, altitude, distance to sea, cold currents and the monsoon box (`src/components/globe/globeClimate.ts`). Replace the thumb rules with researched ones.

1. **Köppen–Geiger classes.**
   - For each class (Af, Am, Aw, BWh, BWk, BSh, BSk, Cs, Cw, Cf, Dw, Df, ET, EF and their sub-letters), give:
     - the defining thresholds;
     - the 3–5 systems that produce it, each named from our concept ids (`itcz`, `hadley-cell`, `subtropical-high`, `trade-winds`, `westerlies`, `polar-front`, `jet-stream`, `coriolis`, `monsoon`, `orographic-rain`, `rain-shadow`, `continentality`, `altitude`, `cold-current`, `warm-current`, `el-nino`, `temperate-cyclones`, `tropical-cyclone`);
     - 5 type-locations with lat/lon.
   - Source the raster: Beck et al. 2023 Köppen–Geiger 1 km maps (open licence). Give the download URL and licence.
2. **Regional exceptions** that rules of thumb get wrong, each with the system that explains it. The globe should handle each one correctly:
   - the Atacama (cold Humboldt current, Andean rain shadow and the subtropical high);
   - the Namib;
   - Patagonia's dry east;
   - the Thar;
   - Ladakh;
   - Tamil Nadu's winter rain;
   - the Horn of Africa's two rainy seasons;
   - the Mediterranean's winter rain;
   - Cherrapunji/Mawsynram;
   - the Sahel;
   - the Gobi;
   - western Europe's mildness (North Atlantic Drift);
   - Vladivostok vs Lisbon at the same latitude.
3. **Monthly behaviour.** For the ITCZ, the subtropical jet and the westerly jet, give their mean latitude by month over 0°, 80° E and 120° E longitude. Source: ERA5 climatology or a textbook figure. This drives the month slider.
4. **Ocean–atmosphere modes** beyond ENSO: the IOD, MJO, NAO, PDO and AMO. For each, give the mechanism in 4 sentences, its signature on Indian rainfall, and the years of strong positive and negative phases since 1980.

### B. Biomes and what grows (priority 1)

1. **Biomes.** For each of the 14 RESOLVE biomes, give:
   - the climate envelope (temperature and rain ranges);
   - soil order (USDA) and its why;
   - natural vegetation, with three keystone species;
   - the human uses;
   - its share of global land, and the threats;
   - **the Indian examples**, by state and named protected area.
2. **Agro-climatic suitability.** Do this for the crops UPSC asks about: rice, wheat, maize, millets (jowar, bajra, ragi), pulses, sugarcane, cotton, jute, tea, coffee, rubber, oil palm, coconut, spices (pepper, cardamom, saffron), grapes, olives, almonds, apples, dates, cocoa, cassava and soybean. For each crop, give:
   - the temperature, rain and soil needs;
   - frost tolerance;
   - whether it is a kharif, rabi or zaid crop in India;
   - the top 5 producers (FAOSTAT, latest year);
   - India's rank and top 3 states (Ministry of Agriculture *Agricultural Statistics at a Glance*, latest);
   - **the systems that make each top region suitable**, e.g. "California almonds: Mediterranean climate under the subtropical high, Sierra snowmelt irrigation, cold California Current keeping summers dry".
   The user specifically asked for maize, almonds and grapes as worked examples.
3. **The 15 agro-climatic zones of India** (Planning Commission): boundaries as polygons where available (ICAR-CRIDA), and the cropping system of each zone.

### C. Earth's machinery: plates, hazards, landforms (priority 2)

1. **Plates.** For each of the 52 PB2002 plates and microplates, give:
   - the name and type (major/minor/micro);
   - its motion relative to a fixed point, in mm/yr (MORVEL or GSRM), with direction;
   - each boundary with its neighbours, with type and rate;
   - the landforms the boundaries made;
   - the famous earthquakes and volcanoes on it (USGS);
   - an exam hook.
   The user asked for "click on the Nazca, Pacific, Cocos, Philippine plates and get a wiki", so these four are first.
2. **The Ring of Fire, segment by segment.** Cover the Aleutians, Kamchatka–Kurils, the Japan Trench, Izu–Bonin–Marianas, the Philippines, Indonesia (Sunda), Tonga–Kermadec, New Zealand, the Andes (Chile, Peru), Central America, the Cascades and Alaska. For each segment, give:
   - the plates involved;
   - the trench and its depth;
   - the volcanic arc;
   - its biggest quake and its biggest eruption;
   - the tsunami history;
   - why it matters to the exam.
3. **Hazard layers to add.**
   - Seismic zones of India (BIS IS 1893, zones II–V) as polygons.
   - Cyclone tracks over the North Indian Ocean since 1990 (IMD best-track).
   - Landslide-prone areas (GSI).
   - Flood-prone areas (NDMA).
   - Drought-prone districts (IMD/ICAR).
   - Global volcanoes with their last eruption (Smithsonian GVP).
4. **Landforms.** For the 60 landforms UPSC names most, give:
   - type;
   - how it formed (process chain, in plate or weathering terms);
   - lat/lon;
   - one image source with a licence.
   Examples: fold mountains, block mountains, rift valleys, karst, fjords, deltas, estuaries, coral reefs and atolls, loess, sand dunes, the Deccan Traps, the Western Ghats escarpment, the Shillong Plateau, the Rann of Kutch.

### D. Water (priority 2)

1. **Rivers.**
   - The globe already labels 1,107 rivers. For the **150 rivers named in PYQs and NCERT**, give:
     - the source, as the named glacier, lake or hill, with lat/lon;
     - the mouth;
     - the countries and states crossed;
     - length (with its source);
     - basin area;
     - mean discharge;
     - major tributaries (left and right bank);
     - dams and projects;
     - the treaties.
   - Indian rivers first: the Indus system (Indus Waters Treaty), Ganga, Brahmaputra, Mahanadi, Godavari, Krishna, Kaveri, Narmada, Tapi, Sabarmati, Mahi, Luni, Damodar, Barak.
   - Note that our Natural Earth data lacks the **Damodar, Sabarmati, Luni and Barak**. Give their centrelines as GeoJSON from an open source (HydroRIVERS, licence check), or say if none exists.
2. **Lakes, glaciers and aquifers.**
   - Lakes: tectonic, glacial, oxbow, crater and lagoon types, with Indian examples.
   - Himalayan glaciers: Siachen, Gangotri, Zemu.
   - The major transboundary aquifers.
   - India's groundwater stress by district (CGWB).
3. **Ocean.**
   - Currents with temperature and speed.
   - Upwelling zones and fisheries.
   - Coral reef distribution (UNEP-WCMC).
   - Mangroves (Global Mangrove Watch).
   - EEZs (Marine Regions, licence).
   - Undersea cables and their landing stations (TeleGeography, licence check).

### E. Economy and resources (priority 3)

For India and the ASEAN 10 first, then the G20 and India's neighbours, give a **country dossier** in the `CountryDossier` schema already used in `country-atlas.ts`:

- **Grows**: the top crops with their share of world output. Source: FAOSTAT.
- **Mines**: the top minerals with world rank and the main deposit locations as lat/lon. Sources: USGS Minerals Yearbook and the Indian Bureau of Mines for India.
  - India-specific: the mineral belts (the Chota Nagpur iron–coal belt, Bellary–Hospet, the Aravalli zinc–lead belt, the Singhbhum copper belt, KG-basin gas, Mumbai High).
- **Makes**: industrial clusters (steel, textiles, IT, auto, pharma, semiconductors), as named places with lat/lon.
- **Energy**:
  - the generation mix;
  - the biggest plants (hydro, nuclear, solar parks, wind) with lat/lon;
  - pipelines, including TAPI, IPI and the India–Bangladesh Friendship Pipeline.
- **Trade**:
  - the top 5 exports and imports by value, with HS chapter;
  - the top 5 partners each way. Sources: UN Comtrade or WITS, plus DGCI&S for India;
  - **India's bilateral trade with each country**, and the trade agreements (FTA, CEPA, AIFTA, RCEP status).
- **Connectivity**:
  - ports with throughput;
  - corridors: INSTC, IMEC, the Kaladan project, the India–Myanmar–Thailand Trilateral Highway, BBIN, CPEC as context, and BRI projects with India's position;
  - **chokepoints**: Malacca, Hormuz, Bab-el-Mandeb, Suez, Panama, the Bosporus, Lombok/Sunda, the Six and Nine Degree channels.
- **People**: population, density, urbanisation, HDI, the main languages and religions.
  - Source: UN WPP 2024 and UNDP HDR, latest edition.

### F. Politics and international relations (priority 3)

1. **Borders.**
   - India's land borders, with length and the states touching each neighbour (MHA).
   - The disputed areas, shown as India officially maps them, with the other claimant's position written as a claim, not a fact: Aksai Chin, Arunachal Pradesh, PoK/Gilgit-Baltistan, Sir Creek, Kalapani–Lipulekh–Limpiyadhura, and the settled India–Bangladesh enclaves (the 2015 Land Boundary Agreement).
   - The maritime boundaries.
2. **Blocs.** The globe has a groupings lens covering 10 blocs: ASEAN, SAARC, BIMSTEC, QUAD, BRICS, SCO, G20, the EU, the AU and IORA. Add the Commonwealth, OPEC+, the GCC, Mekong–Ganga Cooperation, the IPEF, I2U2, the CHT and the MGC.
   - For each, give:
     - the founding year and members, with their join years;
     - the secretariat's lat/lon;
     - what it does;
     - India's role;
     - the latest summit and its outcome;
     - an exam hook.
3. **India's partnerships by country.**
   - The strategic partnership level and year.
   - Defence ties: exercises, by name and year.
   - Diaspora size (MEA).
   - Development projects, with lat/lon: Chabahar, Kaladan, Salma Dam, the Afghan Parliament building, Jaffna housing, Mauritius Agaléga, Colombo port's West Container Terminal.
   - Open disputes.
4. **Places in the news.** Each month, the 20 places UPSC current affairs centred on: what happened, where (lat/lon), the static-syllabus link, and the likely question. This feeds a "this month on the globe" lens. Set it up as a repeatable monthly job.

---

## 4. Output schemas

Match these, so results load without hand-editing.

```ts
// Concepts (merge into globeConcepts.ts SYSTEMS or a JSON sidecar)
interface ConceptRecord {
  id: string;                 // kebab-case, unique; reuse existing ids where they exist
  title: string;
  kind: 'system' | 'plate' | 'biome' | 'boundary' | 'hazard' | 'landform' | 'crop' | 'bloc' | 'place';
  body: string;               // 2–4 short sentences, cause before effect
  points?: string[];          // 2–5 one-line facts
  related: string[];          // other concept ids, both directions
  layers?: ('relief_bathymetry' | 'tectonics' | 'wind_belts' | 'ocean_currents' | 'orographic' | 'rivers_basins' | 'historical_chokepoints')[];
  flyTo?: [number, number, number]; // lat, lon, camera distance 1.6–3.5
  examHook?: { asked: { year: number; paper: 'Prelims' | 'GS1' | 'GS2' | 'GS3' | 'Optional' }[]; angle: string };
  sources: { title: string; url?: string; page?: string; year: number }[];
}

// Crops, minerals, plants, projects: anything that is a point on the map
interface PlacedFact {
  id: string;
  name: string;
  kind: 'crop-region' | 'mineral-deposit' | 'industry' | 'power-plant' | 'port' | 'project' | 'landform' | 'hazard-event' | 'news';
  lat: number; lon: number;
  iso3: string;
  state?: string;             // for India
  value?: { amount: number; unit: string; year: number };
  why?: string[];             // concept ids that explain it
  sources: { title: string; url?: string; page?: string; year: number }[];
}

// Polygons and lines: GeoJSON FeatureCollection, EPSG:4326, with properties { id, name, kind, source, licence }.
```

Country dossiers use the existing `CountryDossier` type in `src/data/earth-systems/country-atlas.ts`; return them as JSON with the same keys.

---

## 5. How results are checked before they go in

1. **Sources resolve.** Every URL opens, and the cited page carries the number.
   - Spot-check 1 in 10 by hand; check all of them for trade and production figures.
2. **No unmarked sample data.** Anything estimated is labelled "estimate" in the UI.
3. **Geometry is right.**
   - Every lat/lon falls in the country or state it claims (the build scripts in `scripts/globe/` can test this against `atlas.json`).
   - Rivers flow downhill from source to mouth.
4. **Map policy.** India's borders follow the Survey of India; disputed areas are labelled as claims. (Mandatory for an Indian exam product.)
5. **Licences.** Natural Earth, RESOLVE, PB2002, FAOSTAT and World Bank data are open. TeleGeography, some EEZ sets and some HydroSHEDS layers carry conditions, so record each licence next to the file in `docs/globe/DATA_SOURCES.md`.
6. **Size budget.** Any new public asset over 1.5 MB is loaded lazily, only when its lens or panel opens.

---

## 6. Interactivity: what the research should make possible

Ranked by learning value per build effort. ✅ means already built.

1. ✅ **Tap any point and see why.** Climate factors, biome, ecoregion, plate, nearest boundary and river, each linked to an explainer. Research A and B make this correct, not just plausible.
2. ✅ **A glossary with back-links** (the concept panel), and **universal search** (Ctrl+K or "/") across places, rivers, seas, plates, biomes, concepts and country atlases.
3. **Cause chains as walks.** "Why does Chile export grapes?" steps the camera through: the Humboldt current, the subtropical high, the Mediterranean climate, irrigation from the Andes snowmelt, the port at Valparaíso, and the FTA partner. Each step lights its layer. Research B.2 supplies the chains.
4. **Compare two places.** Pick two points; the globe shows their factors side by side (Lisbon vs Vladivostok, Mumbai vs Chennai rainfall). Research A.2 supplies the classic pairs.
5. **Monthly animation.** Drag the month slider and the ITCZ, jets, monsoon winds, cyclone season and crop calendar move together. Research A.3 and B.2.
6. **Exam mode.** "Show me every place asked in Prelims 2015–2025", as pins that open the PYQ. Every item's exam hook feeds this.
7. **Map quiz.** "Tap the source of the Godavari", "Which plate is under Jakarta?", with the answer checked by geometry. The data already supports rivers and plates.
8. **This month on the globe.** Research F.4, monthly.
9. **3D explainers.** Hadley cells, the Japan subduction wedge and the Indian monsoon. Blender contract TASK_087 is dispatched to Antigravity.

---

## 7. Known gaps this brief should close

- Rivers missing from NE 10m: Damodar, Sabarmati, Luni and Barak.
- The plate-boundary type from `globe_geodata.json` is sometimes "transform" where the textbook says "subduction" (for example, the Sagami Trough off Tokyo). Ask for PB2002 boundary-step classes (SUB, OCB, CCB, OTF, CTF, OSR, CRB) per segment.
- The climate reader's height uses a 1° elevation grid, so coastal cities can read as "shallow sea". It needs a finer DEM sample or a land mask.
- Biome edges are 0.18° pixels, which looks blocky when zoomed in. Either a 4096-wide raster (about 400 KB) or vector biomes at zoom.
