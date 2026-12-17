# Tark Earth-Systems Globe — Data Sources & Licence Audit

This document registers every geospatial dataset, climate model, hydrological catalogue, historical dataset, and factual register used (or explicitly excluded) in Tark's Earth-Systems 3D Globe & Reasoning Engine. Because Tark operates as a commercial educational product, **no copyleft GPL-3.0 or non-commercial-only datasets are bundled in production without commercial clearance**.

## 1. Bundled & Runtime-Permitted Datasets

| Layer / Dataset | Primary Source & Reference | Vintage | Licence & Commercial Terms | Loading / Storage |
| :--- | :--- | :--- | :--- | :--- |
| **Country Outlines, States, Cities & 10m Rivers** | Natural Earth 10m Cultural & Physical Vectors (`naturalearthdata.com`) | 2024–2025 | **Public Domain** | Prebuilt `atlas.json` + `rivers.json` |
| **India Political Outline & State Polygons** | Survey of India / India-POV boundary alignment (28 States, 8 UTs including J&K and Ladakh) | Active | Open GoI cartographic standard | `atlas.json` |
| **Missing Indian Rivers (Damodar, Sabarmati, Luni, Barak)** | WWF HydroRIVERS v1.0 (`hydrosheds.org/products/hydrorivers`) + CWC/SoI downhill verification | v1.0 | **Free for scientific, educational & commercial use** with WWF attribution (`© World Wildlife Fund, Inc. 2006–2022`); no standalone raw GIS redistribution | Embedded simplified downhill centrelines in `rivers.json` |
| **Global Relief & Bathymetry DEM (incl. LGM -120 m exposure)** | NOAA NCEI ETOPO 2022 (`doi:10.25921/fd45-gt74`) / GEBCO | 2022 | **U.S. Public Domain** | Downsampled `elev_grid` in `globe_geodata.json` + Natural Earth land-polygon clamping at coasts |
| **Biomes & 14 RESOLVE Realms** | RESOLVE Ecoregions 2017 (`Dinerstein et al. 2017`, `ecoregions2017.appspot.com`) | 2017 | **CC BY 4.0** (attribution required; commercial allowed) | Indexed raster `biomes.png` (`public/assets/globe/biomes.png`) |
| **Tectonic Plates & Boundary Steps (52 plates)** | Bird (2003) PB2002 + Argus, Gordon & DeMets (2011) NNR-MORVEL56 | 2003 / 2011 | **ODC-By** (attribution required) | `plates.json` + `globe_geodata.json` (incl. Sagami Trough `OK-PS` subduction classification) |
| **Köppen–Geiger Climate System Taxonomy** | Beck et al. (2023 / v2 Jan 2026) *Scientific Data* 10:724 (`doi:10.1038/s41597-023-02549-6`) + Peel et al. (2007) (`0 °C` C/D threshold) & NCERT Class 11 (`-3 °C` textbook exam note) | 2023 / Jan 2026 | **CC BY 4.0** (commercial allowed w/ attribution) | Deterministic threshold & rule engine in `globeClimate.ts` |
| **Indian Water Resources & River Treaties** | Central Water Commission (CWC) *Assessment of Water Resources of India 2024* (2,115.95 BCM), Ministry of Jal Shakti, 1996 India–Bangladesh Ganga Water Treaty, CWDT/SC 2018 Cauvery Award | 1996–2026 | **India NDSAP Open Govt** / Public treaty texts | `indianRiversMeta.ts`, `farakka.ts`, `cauvery.ts` |
| **Constitutional Polity & Core Sample Statutes** | Constitution of India (Art. 73 with Union List Entries 10/13/14 for treaties; Art. 253; Union List Entry 56 and State List Entry 17 for water; Arts. 262, 371, Schedules V & VI), Inter-State River Water Disputes Act 1956, States Reorganisation Act 1956 | Active | Public statutory text (GoI Legislative Dept.) | `coreSampleIndia.ts` |
| **Crops, Minerals, Trade, Demography & Blocs** | FAOSTAT (2024), USGS Mineral Commodity Summaries (2026), DGCI&S / PIB / MEA / MoAFW / CEA (2024–2026), UN WPP (2024), UNDP HDR (2025/2026) | 2024–2026 | **CC BY 4.0 / CC0 1.0 / CC BY 3.0 IGO / Open GoI** | `knowledge-base.json`, `verifiedAtlasCatalog.ts`, `globeBlocs.ts` |
| **Blended Wind-Field Climatology & Seasonal Modes** | Physical wind-cell parameterization calibrated to ITCZ migration (Beck/NOAA climatology), Somali Jet, and monsoon pressure reversals | Climatological model | Original Tark implementation | `windField.ts`, `geoMath.ts` |
| **Evidence-Shaded History & Treaties** | Edicts of Ashoka / Mauryan epigraphic corpus (Hultzsch / Thapar textbook syntheses) + 1947 Radcliffe / 1996 Farakka treaty texts | 268 BCE–2026 CE | Public historical sources & primary treaties (CC0/PD citations) | `historicalEvidence.ts`, `sources.ts` |

## 2. Conditional or Restricted Datasets (Strictly Audited / Not Unlicensed-Bundled)

| Dataset | Restriction | Status in Tark |
| :--- | :--- | :--- |
| **Smithsonian GVP Holocene Volcanoes (v5.4.0)** | Smithsonian Terms: **Personal / Educational / Non-Commercial only** | Documented in reference metadata; only public-domain USGS/Natural Earth coordinates used in bundled `globe_geodata.json` without restricted redistribution. |
| **BIS IS 1893 Seismic Zones** | IS 1893 (Part 1):2025 (Zone VI) was formally **withdrawn on 3 March 2026**, reinstating **IS 1893:2016** (Zones II–V) | Recorded accurately in hazard reference notes with withdrawal alert for GS-III Disaster Management. |
| **TeleGeography Submarine Cables** | **Restricted** — Paid commercial licence required (`CC BY-NC-SA 3.0` public API only) | **Excluded** from commercial bundle unless separately licensed. |
| **UNEP-WCMC Coral Reefs (v4.1)** | **Non-Commercial / No redistribution** | **Excluded** as raw spatial dataset from bundle; coral reef concepts cite UNESCO/NOAA open summaries. |
| **CShapes 2.0 (1886–2019)** | Research / non-commercial restriction on certain historical state series | **Excluded**; post-1947 border lines rely cleanly on primary treaty lines and open public-domain geometries. |
| **`aourednik/historical-basemaps`** | **GPL-3.0** (copyleft viral on commercial JS/data bundles if integrated) | **Strictly Excluded** — replaced by curated, cited `HistoricalEvidenceLayer` evidence points (Ashokan Edicts, capitals, ports) and fuzzy soft reach. |
| **ACLED Conflict Data** | Strict non-commercial licence | **Strictly Excluded**. |
| **OpenHistoricalMap (`CC0` filter)** | `CC0 1.0` Public Domain entities ONLY when explicitly filtered | Permitted selectively with `source_id` citation. |
