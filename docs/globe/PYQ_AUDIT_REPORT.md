# UPSC PYQ Audit & Earth-Systems Globe Tagging Report (`R5`)

Generated deterministically by `scripts/globe/audit_pyq_globe_tags.py` into `src/data/earth-systems/pyq-globe-mappings.json`.

## 1. Summary Counts

- **Total audited PYQ–Globe mappings:** `147`
- **`official_verified`:** `28` (strictly T1 proofread question text + T1/M2 official UPSC Series-A key)
- **`coaching_compiled_unverified`:** `94` (`PHENOMENA_CATALOGUE.md` + `server-lib/exam/data/gs1ExamPool.ts` — never promoted to verified)
- **`unverified_needs_human_review`:** `25` (2025 T1 papers missing official key + contested coaching citations)
- **Official Series-A key rows audited (`2020–2024`):** `900` (GS-I & CSAT across 10 official key PDFs)
- **Knowledge Base (`knowledge-base.json`) unverified paper citation scan:** `0` violations (must remain `0`)

### Year Distribution

| Year | Mappings |
|---|---|
| 2011 | 10 |
| 2012 | 4 |
| 2013 | 8 |
| 2014 | 7 |
| 2015 | 8 |
| 2016 | 9 |
| 2017 | 8 |
| 2018 | 5 |
| 2019 | 6 |
| 2020 | 3 |
| 2021 | 13 |
| 2022 | 11 |
| 2023 | 3 |
| 2024 | 28 |
| 2025 | 22 |
| 2026 | 2 |

## 2. `upsc.gov.in` Reachability & Archival Gap Summary

| Probe URL | HTTP Status | Detail |
|---|---|---|
| `https://upsc.gov.in/` | `200` | OK |
| `https://upsc.gov.in/sites/default/files/QP-CSP-24-GENERAL-STUDIES-PAPER-I-180624.pdf` | `404` | Not Found |
| `https://upsc.gov.in/sites/default/files/AnsKey-CivilServicesPExam-2024-GeneralStudies-I-210525.pdf` | `404` | Not Found |
| `https://upsc.gov.in/sites/default/files/QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf` | `404` | Not Found |

### Known Archival & Verification Gaps (from `tark_pyq_handoff/HANDOFF.md`)
- **Pre-2020 papers & keys (2000–2019):** No T1-hashed papers/keys captured locally; 2000–2010 official UPSC keys do not exist; 2011 key exists only via secondary RTI disclosure.
- **2020–2023 GS-I question text:** Official Series-A answer keys are verified (`official_keys_seriesA_2020_2024.csv`), but full GS-I question papers for 2020, 2022 (`cse2022_gs1_seriesA_questions.csv` contains raw OCR numeral errors), 2023, and 2021 Q17–100 remain unproofread.
- **2025 GS-I official key gap (`no_official_key_2025`):** `QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf` (`sha256:740c5046`) is T1-downloaded and 100/100 proofread, but UPSC has not published the official 2025 key; coaching Illustrator-rebuilt keys are excluded. All 2025 records are therefore held at `unverified_needs_human_review`.
- **CSAT (GS-II) text gap:** 2020–2024 official CSAT keys are verified, while CSAT question papers are not yet transcribed/proofread.

## 3. Reconciliation Against `docs/globe/KNOWLEDGE_BASE_NOTES.md`

- **H7 Topic-Year Claims Refuted:** `HANDOFF.md` §3.6 verified against full proofread 2024 & 2025 T1 texts that *Ramsar wetlands* did **not** appear in 2024 or 2025, *Money bills* appeared in **2024 Q68** (not 2025), *Writs* appeared in **2024 Q83** (Writ of Prohibition, not 2025), and *CRISPR/stem cells* did **not** appear in 2025.
- **Zero Unverified Prose Policy:** `pyq-globe-mappings.json` stores only canonical IDs, place coordinates, phenomenon/concept/lesson links, verification status, and provenance notes — zero verbatim coaching explanations or unproofread OCR dumps.

## 4. Human-Review Queue (`unverified_needs_human_review`)

| Canonical ID | Year | Paper | Topic Label | Reason / Evidence Note |
|---|---|---|---|---|
| `PH-2026-GS1-ph_fujiwhara_effect` | 2026 | GS1 | Fujiwhara effect (Mains GS1) | Contested/ambiguous coaching citation or post-2024 item lacking official UPSC PDF verification. Catalogue ref: Mains GS1 2026. |
| `PH-2026-GS1-ph_loo` | 2026 | GS1 | Loo (Mains GS1) | Contested/ambiguous coaching citation or post-2024 item lacking official UPSC PDF verification. Catalogue ref: Mains GS1 2026. |
| `CSE-2025-GS1-A-Q16` | 2025 | GS1 | Rajendra Chola I naval expedition against Srivijaya (Malay Peninsula / Malacca) | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q17` | 2025 | GS1 | Ancient India mahajanapada/territorial rivers: Asmaka (Godavari) & regional rivers | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q19` | 2025 | GS1 | Ashokan administration officers: Pradeshika, Rajuka and Yukta | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q21` | 2025 | GS1 | European Union membership in Central/Balkan Europe (Austria, Bulgaria, Croatia) | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q22` | 2025 | GS1 | Andes Mountains traversal across South American countries | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q23` | 2025 | GS1 | Equatorial crossing check: Lake Tanganyika, Tonlé Sap & Patos Lagoon | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q25` | 2025 | GS1 | Continental drift evidence: South America–Africa lithological & glacial matches | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q27` | 2025 | GS1 | January Northern Hemisphere isotherm deflection over oceans vs continents | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q29` | 2025 | GS1 | Greenhouse effect & global surface energy balance without atmosphere | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q33` | 2025 | GS1 | Polar motion / shift in Earth's rotation axis & groundwater redistribution | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q38` | 2025 | GS1 | Per-capita vs aggregate CO2 emissions comparison (India vs global emitters) | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q40` | 2025 | GS1 | Planetary oxygen production: oceans (phytoplankton) vs terrestrial rainforests | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q52` | 2025 | GS1 | Indian States geography & capital origins (Arunachal Pradesh / Itanagar) | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q56` | 2025 | GS1 | Fifth Schedule Scheduled Areas constitutional governance framework | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q62` | 2025 | GS1 | International North-South Transport Corridor (INSTC) multimodal transit | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q64` | 2025 | GS1 | Wet-bulb temperature 35°C human survivability threshold & India heat-stress warning | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q77` | 2025 | GS1 | International Date Line crossing: Anadyr (Siberia) vs Nome (Alaska) | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q79` | 2025 | GS1 | Global critical mineral endowments: Botswana diamond, Chile lithium, Indonesia nickel | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q80` | 2025 | GS1 | Mediterranean & Atlantic European regions: Mallorca, Normandy, Sardinia | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q90` | 2025 | GS1 | European Union Nature Restoration Law (climate & biodiversity governance) | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q92` | 2025 | GS1 | BIMSTEC Bay of Bengal regional grouping membership & charter | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `CSE-2025-GS1-A-Q97` | 2025 | GS1 | BRICS 16th Kazan Summit & Indonesia accession | no_official_key_2025: Text proofread from official UPSC T1 paper QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:740c5046, 100/100 proofread); official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md). |
| `PH-2015-GS1-ph_equatorial_counter_current` | 2015 | GS1 | Equatorial counter-current (Prelims GS1) | Contested/ambiguous coaching citation or post-2024 item lacking official UPSC PDF verification. Catalogue ref: Prelims GS1 2015. |
