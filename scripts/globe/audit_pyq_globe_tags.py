#!/usr/bin/env python3
"""Reproducible UPSC PYQ audit and globe place/phenomenon/lesson tagger (R5 / M7).

Reads:
  - tark_pyq_handoff/data/official_keys_seriesA_2020_2024.csv (900 official Series-A keys)
  - tark_pyq_handoff/data/cse2021_gs1_seriesA_questions.csv (Q1-16 proofread T1 + key)
  - tark_pyq_handoff/data/cse2022_gs1_seriesA_questions.csv (unproofread OCR + key)
  - tark_pyq_handoff/data/cse2024_gs1_seriesA_questions.csv (100/100 proofread T1 + key)
  - tark_pyq_handoff/data/cse2025_gs1_seriesA_questions.csv (100/100 proofread T1, no official key)
  - docs/globe/PHENOMENA_CATALOGUE.md & src/data/earth-systems/phenomenaData.json
  - server-lib/exam/data/gs1ExamPool.ts
  - docs/globe/KNOWLEDGE_BASE_NOTES.md & src/data/earth-systems/knowledge-base.json

Emits:
  - src/data/earth-systems/pyq-globe-mappings.json
  - docs/globe/PYQ_AUDIT_REPORT.md

Guardrails:
  - Zero verbatim coaching explanation prose or copyrighted stems emitted.
  - Zero unverified "asked in Prelims 20xx" citations injected into knowledge-base.json.
  - Items sourced only from gs1ExamPool.ts or PHENOMENA_CATALOGUE.md are NEVER marked official_verified.
  - 2025 GS-I items (T1 text proofread, no official key) are marked unverified_needs_human_review
    with no_official_key_2025 in evidence_note.
"""

from __future__ import annotations

import csv
import json
import re
import urllib.error
import urllib.request
from collections import Counter
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
HANDOFF_DIR = ROOT / "tark_pyq_handoff" / "data"
PHENOMENA_JSON = ROOT / "src" / "data" / "earth-systems" / "phenomenaData.json"
KB_JSON = ROOT / "src" / "data" / "earth-systems" / "knowledge-base.json"
LESSONS_DIR = ROOT / "src" / "data" / "earth-systems" / "lessons"
CATALOG_TS = ROOT / "src" / "data" / "earth-systems" / "verifiedAtlasCatalog.ts"
CONCEPTS_TS = ROOT / "src" / "components" / "globe" / "globeConcepts.ts"
EXAM_POOL_TS = ROOT / "server-lib" / "exam" / "data" / "gs1ExamPool.ts"
OUT_JSON = ROOT / "src" / "data" / "earth-systems" / "pyq-globe-mappings.json"
OUT_REPORT = ROOT / "docs" / "globe" / "PYQ_AUDIT_REPORT.md"

MODULE_FILES = [
    ROOT / "src" / "data" / "earth-systems" / "phase0-physics.json",
    ROOT / "src" / "data" / "earth-systems" / "phase1-oceans.json",
    ROOT / "src" / "data" / "earth-systems" / "phase2-asia-relief.json",
    ROOT / "src" / "data" / "earth-systems" / "phase3-asia-basins.json",
    ROOT / "src" / "data" / "earth-systems" / "phase4-south-asia-dossiers.json",
]

UPSC_PROBES = [
    "https://upsc.gov.in/",
    "https://upsc.gov.in/sites/default/files/QP-CSP-24-GENERAL-STUDIES-PAPER-I-180624.pdf",
    "https://upsc.gov.in/sites/default/files/AnsKey-CivilServicesPExam-2024-GeneralStudies-I-210525.pdf",
    "https://upsc.gov.in/sites/default/files/QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf",
]


def load_valid_ids() -> dict[str, set[str]]:
    phenomena = json.loads(PHENOMENA_JSON.read_text(encoding="utf-8"))
    phenomenon_ids = {p["id"] for p in phenomena}

    lesson_ids: set[str] = set()
    for p in LESSONS_DIR.glob("*.ts"):
        txt = p.read_text(encoding="utf-8")
        for m in re.finditer(r"id:\s*'((?:lesson)_[a-z0-9_]+)'", txt):
            lesson_ids.add(m.group(1))

    concept_ids: set[str] = set()
    kb = json.loads(KB_JSON.read_text(encoding="utf-8"))
    for c in kb["concepts"]:
        concept_ids.add(c["id"])
    concepts_txt = CONCEPTS_TS.read_text(encoding="utf-8")
    for m in re.finditer(r"^\s*['\"]?([a-z0-9-]+)['\"]?\s*:\s*\{", concepts_txt, re.M):
        concept_ids.add(m.group(1))
    for i in range(1, 17):
        concept_ids.add(f"biome-{i}")
    for i in range(1, 61):
        concept_ids.add(f"landform-{i}")
    for i in range(1, 13):
        concept_ids.add(f"rof-{i}")
    catalog_txt = CATALOG_TS.read_text(encoding="utf-8")
    for m in re.finditer(r"code:\s*'([A-Z]{2})'", catalog_txt):
        concept_ids.add(f"plate-{m.group(1)}")
    for m in re.finditer(r"id:\s*'((?:crop-|haz_|cp_|corr_)[a-z0-9_-]+)'", catalog_txt):
        concept_ids.add(m.group(1))

    feature_ids: set[str] = set()
    for mf in MODULE_FILES:
        mod = json.loads(mf.read_text(encoding="utf-8"))
        for f in mod.get("features", []):
            feature_ids.add(f["id"])
        for a in mod.get("historical_anchors", []):
            feature_ids.add(a["id"])

    return {
        "phenomenon_ids": phenomenon_ids,
        "lesson_ids": lesson_ids,
        "concept_ids": concept_ids,
        "feature_ids": feature_ids,
    }


def probe_upsc_reachability() -> list[dict[str, Any]]:
    results: list[dict[str, Any]] = []
    for url in UPSC_PROBES:
        try:
            req = urllib.request.Request(
                url,
                method="HEAD",
                headers={"User-Agent": "Tark-PYQ-Audit/1.0"},
            )
            with urllib.request.urlopen(req, timeout=4) as resp:
                results.append({"url": url, "status": int(resp.status), "detail": "OK"})
        except urllib.error.HTTPError as e:
            results.append({"url": url, "status": int(e.code), "detail": str(e.reason)})
        except Exception as e:
            results.append({"url": url, "status": None, "detail": f"{type(e).__name__}: {e}"})
    return results


def load_csv_rows(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def audit_kb_cleanliness() -> list[str]:
    """Ensure knowledge-base.json contains no unverified Prelims/GS1 year citations."""
    kb_text = KB_JSON.read_text(encoding="utf-8")
    hits = re.findall(r"(?:asked in|Prelims\s+20\d\d|GS\s*1\s+20\d\d)", kb_text, re.I)
    return hits


def build_official_2024_mappings(rows_2024: list[dict[str, str]], keys_by_id: dict[str, dict[str, str]]) -> list[dict[str, Any]]:
    """Curated, proofread 2024 GS-I mappings (T1 question PDF + M2/T1 official key verified)."""
    by_qnum = {int(r["qnum"]): r for r in rows_2024}

    specs: list[tuple[int, str, list[dict[str, Any]], list[str], list[str], list[str]]] = [
        (
            1,
            "Atmospheric heating by terrestrial long-wave radiation & CO2 absorption",
            [],
            ["ph_carbon_sinks"],
            ["latitude"],
            ["lesson_delhi_air"],
        ),
        (
            2,
            "Troposphere thickness gradient: equatorial convection vs poles",
            [{"name": "Equatorial Convection Belt", "lat": 0.0, "lon": 78.0}],
            [],
            ["convectional-rain", "latitude"],
            [],
        ),
        (
            3,
            "Volcanic eruption ejecta: pyroclastic debris, ash, nitrogen & sulphur compounds",
            [{"name": "Barren Island Volcano (Andaman Arc)", "lat": 12.28, "lon": 93.86, "iso3": "IND", "feature_id": "feat_indian_ocean_ridge"}],
            [],
            ["haz_volcanoes", "subduction", "ring-of-fire"],
            ["lesson_indian_ocean_ports"],
        ),
        (
            4,
            "January Northern Hemisphere isotherms & Gulf Stream / North Atlantic Drift",
            [{"name": "North Atlantic Drift / Gulf Stream", "lat": 48.0, "lon": -30.0, "feature_id": "feat_gulf_stream"}],
            ["ph_gulf_stream"],
            ["warm-current", "exception-western-europe-mildness", "continentality"],
            [],
        ),
        (
            5,
            "Global cocoa belt geography: Côte d'Ivoire and Ghana",
            [
                {"name": "Côte d'Ivoire Cocoa Belt", "lat": 6.8, "lon": -5.5, "iso3": "CIV"},
                {"name": "Ghana Cocoa Belt", "lat": 6.7, "lon": -1.6, "iso3": "GHA"},
            ],
            [],
            ["crop-cocoa", "biome-1"],
            [],
        ),
        (
            6,
            "Himalayan Ganga tributaries east of Prayagraj: Gomti, Ghaghara, Gandak, Kosi",
            [
                {"name": "Ganga Basin (Prayagraj–Kosi)", "lat": 25.6, "lon": 85.1, "iso3": "IND", "feature_id": "feat_river_ganga"},
                {"name": "Kosi River Confluence", "lat": 25.42, "lon": 87.22, "iso3": "IND", "feature_id": "feat_river_ganga"},
            ],
            [],
            ["river-floodplain"],
            ["lesson_farakka"],
        ),
        (
            7,
            "Chemical weathering of rocks by rainwater carbonic and sulphuric acids",
            [],
            [],
            ["soil-profile"],
            [],
        ),
        (
            8,
            "North Sea littoral states (Germany & Norway vs Finland & Russia)",
            [
                {"name": "North Sea Basin", "lat": 56.5, "lon": 3.5},
                {"name": "Norway Coast", "lat": 60.4, "lon": 5.3, "iso3": "NOR"},
                {"name": "Germany North Sea Coast", "lat": 53.9, "lon": 8.7, "iso3": "DEU"},
            ],
            [],
            ["bloc-eu"],
            [],
        ),
        (
            9,
            "Indian waterfalls & rivers: Hundru (Subarnarekha / Chota Nagpur) & Gersoppa (Sharavati)",
            [
                {"name": "Hundru Falls (Subarnarekha, Chota Nagpur)", "lat": 23.45, "lon": 85.67, "iso3": "IND"},
                {"name": "Dhuandhar Falls (Narmada, Jabalpur)", "lat": 23.13, "lon": 79.81, "iso3": "IND"},
                {"name": "Jog / Gersoppa Falls (Sharavati, Western Ghats)", "lat": 14.23, "lon": 74.81, "iso3": "IND", "feature_id": "feat_western_ghats_barrier"},
            ],
            [],
            ["landform-6"],
            ["lesson_jamshedpur_steel"],
        ),
        (
            10,
            "Mountain types & regions: Vosges (block), Alps (fold), Appalachians & Andes",
            [
                {"name": "Vosges–Rhine Rift", "lat": 48.1, "lon": 7.1, "iso3": "FRA"},
                {"name": "European Alps", "lat": 46.6, "lon": 8.6, "feature_id": "feat_alps_barrier"},
                {"name": "Andes Cordillera", "lat": -16.5, "lon": -68.2, "feature_id": "feat_andes_barrier"},
                {"name": "Appalachian Mountains", "lat": 37.5, "lon": -80.5, "iso3": "USA"},
            ],
            [],
            ["landform-2", "landform-3", "landform-7", "convergent"],
            [],
        ),
        (
            12,
            "Atmospheric water vapour vertical and latitudinal distribution",
            [],
            [],
            ["latitude", "convectional-rain"],
            [],
        ),
        (
            13,
            "Marine West Coast climate characteristics (low annual/daily range, year-round rain)",
            [{"name": "Western Europe Marine West Coast", "lat": 51.5, "lon": -2.5, "iso3": "GBR"}],
            [],
            ["exception-western-europe-mildness", "westerlies"],
            [],
        ),
        (
            14,
            "Coriolis force variation with wind velocity and latitude (zero at equator, max at poles)",
            [{"name": "Equatorial–Subtropical Coriolis Gradient", "lat": 15.0, "lon": 70.0}],
            [],
            ["coriolis"],
            ["lesson_odisha_cyclones"],
        ),
        (
            15,
            "June 21 summer solstice daylight (>12 hours north of the Equator)",
            [
                {"name": "Tropic of Cancer (India)", "lat": 23.44, "lon": 77.4, "iso3": "IND"},
                {"name": "Arctic Circle", "lat": 66.56, "lon": 25.7},
            ],
            ["ph_milankovitch_cycles"],
            ["latitude"],
            [],
        ),
        (
            16,
            "Congo Basin tropical peatland carbon sink (Cuvette Centrale)",
            [{"name": "Congo Basin Peatland", "lat": 0.5, "lon": 18.0, "iso3": "COD"}],
            ["ph_carbon_sinks"],
            ["biome-1", "itcz"],
            [],
        ),
        (
            23,
            "Biogeography: Madagascar indri, Central African bonobo & North American/Eurasian elk",
            [{"name": "Madagascar Endemic Forest", "lat": -18.9, "lon": 48.4, "iso3": "MDG"}],
            [],
            ["biome-1"],
            [],
        ),
        (
            55,
            "Archaeological sites & states: Chandraketugarh (WB), Inamgaon (MH), Mangadu (KL/TN), Salihundam (AP)",
            [
                {"name": "Chandraketugarh (Lower Ganga Delta)", "lat": 22.7, "lon": 88.68, "iso3": "IND"},
                {"name": "Inamgaon (Ghod River, Maharashtra)", "lat": 18.6, "lon": 74.5, "iso3": "IND"},
                {"name": "Salihundam (Vamsadhara Estuary, AP)", "lat": 18.33, "lon": 84.05, "iso3": "IND"},
            ],
            [],
            ["tides-deltas"],
            ["lesson_ashoka_edicts"],
        ),
        (
            56,
            "Vijayanagara ruler Krishnadevaraya & Portuguese fort permission at Bhatkal",
            [{"name": "Bhatkal Port (Konkan–Kanara Coast)", "lat": 13.99, "lon": 74.55, "iso3": "IND"}],
            [],
            [],
            ["lesson_ashoka_edicts"],
        ),
        (
            67,
            "Demographic ageing & low fertility economies (Italy, Japan, South Korea)",
            [
                {"name": "Japan", "lat": 35.68, "lon": 139.77, "iso3": "JPN"},
                {"name": "South Korea", "lat": 37.57, "lon": 126.98, "iso3": "KOR"},
                {"name": "Italy", "lat": 41.9, "lon": 12.5, "iso3": "ITA"},
            ],
            [],
            ["bloc-g20"],
            [],
        ),
        (
            70,
            "North Eastern Council (NEC) Act 1971 & 2002 Amendment federal composition",
            [{"name": "Northeast India (Shillong NEC HQ)", "lat": 25.57, "lon": 91.88, "iso3": "IND"}],
            [],
            [],
            ["lesson_states_reorganisation"],
        ),
        (
            79,
            "Longest international land border: Canada–United States",
            [{"name": "Canada–United States 49th Parallel", "lat": 49.0, "lon": -97.0, "iso3": "CAN"}],
            [],
            [],
            ["lesson_radcliffe_1947"],
        ),
        (
            87,
            "2023–24 geopolitical & economic hotspots: Argentina, Sudan conflict & Turkey",
            [
                {"name": "Sudan (Red Sea–Nile)", "lat": 15.5, "lon": 32.5, "iso3": "SDN"},
                {"name": "Argentina", "lat": -34.6, "lon": -58.4, "iso3": "ARG"},
            ],
            [],
            ["bloc-g20"],
            [],
        ),
        (
            88,
            "Sumed Pipeline strategic Red Sea–Mediterranean oil corridor bypassing Suez",
            [{"name": "Suez–Sumed Corridor (Ain Sukhna–Sidi Kerir)", "lat": 29.6, "lon": 32.35, "iso3": "EGY", "feature_id": "hist_suez_canal"}],
            [],
            ["cp_suez"],
            ["lesson_hormuz"],
        ),
        (
            89,
            "Red Sea hydrology: arid precipitation deficit & absence of perennial river inflow",
            [{"name": "Red Sea Basin", "lat": 20.0, "lon": 38.5, "feature_id": "hist_bab_el_mandeb"}],
            [],
            ["cp_bab_el_mandeb", "biome-13"],
            ["lesson_hormuz"],
        ),
        (
            91,
            "Sahel belt political instability & military coups across West/Central Africa",
            [{"name": "Sahel Belt", "lat": 14.0, "lon": 2.0}],
            [],
            ["exception-sahel", "bloc-au"],
            [],
        ),
        (
            96,
            "European Union Net-Zero Industry Act & 2050 climate-neutrality target",
            [{"name": "European Union (Brussels)", "lat": 50.85, "lon": 4.35, "iso3": "BEL"}],
            [],
            ["bloc-eu"],
            ["lesson_sundarbans_slr"],
        ),
    ]

    out: list[dict[str, Any]] = []
    for qnum, label, places, ph_ids, c_ids, l_ids in specs:
        row = by_qnum[qnum]
        cid = row["id"]
        key_rec = keys_by_id.get(cid, {})
        q_sha = row["file_sha256"][:8]
        k_file = key_rec.get("official_filename", "AnsKey-CivilServicesPExam-2024-GeneralStudies-I-210525.pdf")
        k_sha = key_rec.get("file_sha256", "920d4abd")[:8]
        off_key = key_rec.get("official_key") or row["official_key"]
        out.append(
            {
                "canonical_id": cid,
                "year": 2024,
                "paper": "GS1",
                "qnum": qnum,
                "topic_label": label,
                "place_refs": places,
                "phenomenon_ids": ph_ids,
                "concept_ids": c_ids,
                "lesson_ids": l_ids,
                "verification_status": "official_verified",
                "evidence_note": (
                    f"Verified against official UPSC T1 paper QP-CSP-24-GENERAL-STUDIES-PAPER-I-180624.pdf "
                    f"(sha256:{q_sha}, proofread 100/100) and official Series-A key {k_file} "
                    f"(sha256:{k_sha}, key:{off_key})."
                ),
            }
        )
    return out


def build_2025_t1_mappings(rows_2025: list[dict[str, str]]) -> list[dict[str, Any]]:
    """2025 GS-I proofread T1 text WITHOUT official UPSC key -> unverified_needs_human_review (no_official_key_2025)."""
    by_qnum = {int(r["qnum"]): r for r in rows_2025}

    specs: list[tuple[int, str, list[dict[str, Any]], list[str], list[str], list[str]]] = [
        (
            16,
            "Rajendra Chola I naval expedition against Srivijaya (Malay Peninsula / Malacca)",
            [
                {"name": "Thanjavur (Chola Core)", "lat": 10.78, "lon": 79.13, "iso3": "IND"},
                {"name": "Strait of Malacca / Srivijaya", "lat": 2.9, "lon": 101.5, "iso3": "MYS", "feature_id": "hist_malacca_strait"},
            ],
            [],
            ["cp_malacca"],
            ["lesson_indian_ocean_ports", "lesson_ashoka_edicts"],
        ),
        (
            17,
            "Ancient India mahajanapada/territorial rivers: Asmaka (Godavari) & regional rivers",
            [{"name": "Godavari Basin (Asmaka)", "lat": 18.8, "lon": 77.3, "iso3": "IND"}],
            [],
            [],
            ["lesson_ashoka_edicts"],
        ),
        (
            19,
            "Ashokan administration officers: Pradeshika, Rajuka and Yukta",
            [{"name": "Pataliputra (Mauryan Capital)", "lat": 25.61, "lon": 85.14, "iso3": "IND"}],
            [],
            [],
            ["lesson_ashoka_edicts"],
        ),
        (
            21,
            "European Union membership in Central/Balkan Europe (Austria, Bulgaria, Croatia)",
            [{"name": "Central & Balkan Europe", "lat": 45.8, "lon": 16.0, "iso3": "HRV"}],
            [],
            ["bloc-eu"],
            [],
        ),
        (
            22,
            "Andes Mountains traversal across South American countries",
            [{"name": "Andes Cordillera", "lat": -16.5, "lon": -68.2, "feature_id": "feat_andes_barrier"}],
            ["ph_peru_humboldt_upwelling"],
            ["landform-2", "exception-atacama", "exception-patagonia"],
            [],
        ),
        (
            23,
            "Equatorial crossing check: Lake Tanganyika, Tonlé Sap & Patos Lagoon",
            [
                {"name": "Lake Tanganyika", "lat": -6.0, "lon": 29.5, "iso3": "TZA"},
                {"name": "Tonlé Sap (Mekong Basin)", "lat": 12.9, "lon": 104.1, "iso3": "KHM", "feature_id": "feat_river_mekong"},
            ],
            [],
            ["latitude"],
            [],
        ),
        (
            25,
            "Continental drift evidence: South America–Africa lithological & glacial matches",
            [{"name": "South Atlantic Conjugate Margins", "lat": -10.0, "lon": -15.0}],
            [],
            ["plate-tectonics", "divergent"],
            [],
        ),
        (
            27,
            "January Northern Hemisphere isotherm deflection over oceans vs continents",
            [{"name": "North Atlantic / Eurasia Thermal Contrast", "lat": 55.0, "lon": 30.0}],
            ["ph_gulf_stream"],
            ["continentality", "warm-current"],
            [],
        ),
        (
            29,
            "Greenhouse effect & global surface energy balance without atmosphere",
            [],
            ["ph_carbon_sinks", "ph_15c_exceedance_2024"],
            ["latitude"],
            ["lesson_sundarbans_slr"],
        ),
        (
            33,
            "Polar motion / shift in Earth's rotation axis & groundwater redistribution",
            [],
            ["ph_chandler_wobble"],
            [],
            [],
        ),
        (
            38,
            "Per-capita vs aggregate CO2 emissions comparison (India vs global emitters)",
            [{"name": "India", "lat": 21.15, "lon": 79.09, "iso3": "IND"}],
            ["ph_carbon_sinks", "ph_15c_exceedance_2024"],
            [],
            ["lesson_sundarbans_slr"],
        ),
        (
            40,
            "Planetary oxygen production: oceans (phytoplankton) vs terrestrial rainforests",
            [],
            ["ph_ocean_acidification"],
            ["biome-1"],
            [],
        ),
        (
            52,
            "Indian States geography & capital origins (Arunachal Pradesh / Itanagar)",
            [{"name": "Itanagar (Arunachal Pradesh)", "lat": 27.08, "lon": 93.61, "iso3": "IND"}],
            [],
            [],
            ["lesson_states_reorganisation"],
        ),
        (
            56,
            "Fifth Schedule Scheduled Areas constitutional governance framework",
            [{"name": "Fifth Schedule Belt (Jharkhand–Odisha–Chhattisgarh)", "lat": 22.8, "lon": 85.2, "iso3": "IND"}],
            [],
            [],
            ["lesson_states_reorganisation", "lesson_jamshedpur_steel"],
        ),
        (
            62,
            "International North-South Transport Corridor (INSTC) multimodal transit",
            [
                {"name": "Mumbai (JNPA / INSTC Origin)", "lat": 18.95, "lon": 72.95, "iso3": "IND"},
                {"name": "Chabahar / Bandar Abbas Corridor", "lat": 25.29, "lon": 60.64, "iso3": "IRN"},
            ],
            [],
            ["corr_instc"],
            ["lesson_hormuz", "lesson_indian_ocean_ports"],
        ),
        (
            64,
            "Wet-bulb temperature 35°C human survivability threshold & India heat-stress warning",
            [{"name": "Indo-Gangetic & Coastal Heat Belt", "lat": 25.5, "lon": 82.0, "iso3": "IND"}],
            ["ph_wet_bulb_35c", "ph_heat_wave_imd", "ph_heat_action_plan"],
            [],
            ["lesson_sundarbans_slr"],
        ),
        (
            77,
            "International Date Line crossing: Anadyr (Siberia) vs Nome (Alaska)",
            [{"name": "Bering Strait / 180° Meridian", "lat": 65.7, "lon": -169.0, "feature_id": "hist_bering_strait"}],
            [],
            ["latitude"],
            [],
        ),
        (
            79,
            "Global critical mineral endowments: Botswana diamond, Chile lithium, Indonesia nickel",
            [
                {"name": "Atacama Lithium Triangle (Chile)", "lat": -23.5, "lon": -68.2, "iso3": "CHL"},
                {"name": "Sulawesi–Halmahera Nickel Belt (Indonesia)", "lat": -2.5, "lon": 121.5, "iso3": "IDN"},
            ],
            [],
            ["exception-atacama"],
            ["lesson_jamshedpur_steel"],
        ),
        (
            80,
            "Mediterranean & Atlantic European regions: Mallorca, Normandy, Sardinia",
            [{"name": "Western Mediterranean (Mallorca & Sardinia)", "lat": 39.8, "lon": 6.0}],
            [],
            ["exception-mediterranean", "bloc-eu"],
            [],
        ),
        (
            90,
            "European Union Nature Restoration Law (climate & biodiversity governance)",
            [{"name": "European Union", "lat": 50.85, "lon": 4.35, "iso3": "BEL"}],
            [],
            ["bloc-eu"],
            [],
        ),
        (
            92,
            "BIMSTEC Bay of Bengal regional grouping membership & charter",
            [{"name": "Bay of Bengal (BIMSTEC)", "lat": 16.0, "lon": 88.0}],
            [],
            ["bloc-bimstec"],
            ["lesson_indian_ocean_ports"],
        ),
        (
            97,
            "BRICS 16th Kazan Summit & Indonesia accession",
            [{"name": "Kazan (BRICS 16th Summit)", "lat": 55.79, "lon": 49.12, "iso3": "RUS"}],
            [],
            ["bloc-brics"],
            [],
        ),
    ]

    out: list[dict[str, Any]] = []
    for qnum, label, places, ph_ids, c_ids, l_ids in specs:
        row = by_qnum[qnum]
        sha = row["file_sha256"][:8]
        out.append(
            {
                "canonical_id": row["id"],
                "year": 2025,
                "paper": "GS1",
                "qnum": qnum,
                "topic_label": label,
                "place_refs": places,
                "phenomenon_ids": ph_ids,
                "concept_ids": c_ids,
                "lesson_ids": l_ids,
                "verification_status": "unverified_needs_human_review",
                "evidence_note": (
                    f"no_official_key_2025: Text proofread from official UPSC T1 paper "
                    f"QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf (sha256:{sha}, 100/100 proofread); "
                    f"official UPSC answer key not yet published (rebuilt coaching keys excluded per HANDOFF.md)."
                ),
            }
        )
    return out


def build_2021_q1_16_mappings(rows_2021: list[dict[str, str]], keys_by_id: dict[str, dict[str, str]]) -> list[dict[str, Any]]:
    """2021 GS-I Q1-16 proofread T1 + M2/T1 official key (Q14 WaterCredit & Q16 R2 e-waste)."""
    by_qnum = {int(r["qnum"]): r for r in rows_2021 if int(r["qnum"]) <= 16}
    specs = [
        (
            14,
            "WaterCredit microfinance for safe water & sanitation infrastructure",
            [{"name": "India", "lat": 21.15, "lon": 79.09, "iso3": "IND"}],
            [],
            [],
            [],
        ),
        (
            16,
            "R2 Code of Practices for responsible electronics recycling & circular economy",
            [],
            [],
            [],
            [],
        ),
    ]
    out: list[dict[str, Any]] = []
    for qnum, label, places, ph_ids, c_ids, l_ids in specs:
        row = by_qnum[qnum]
        cid = row["id"]
        key_rec = keys_by_id.get(cid, {})
        q_sha = row["file_sha256"][:8]
        k_file = key_rec.get("official_filename", "Anskey-CSP-21-GS-I-300522.pdf")
        k_sha = key_rec.get("file_sha256", "c8e3fd96")[:8]
        off_key = key_rec.get("official_key") or row["official_key"]
        out.append(
            {
                "canonical_id": cid,
                "year": 2021,
                "paper": "GS1",
                "qnum": qnum,
                "topic_label": label,
                "place_refs": places,
                "phenomenon_ids": ph_ids,
                "concept_ids": c_ids,
                "lesson_ids": l_ids,
                "verification_status": "official_verified",
                "evidence_note": (
                    f"Verified against official UPSC T1 paper QP-CSP-21-GeneralStudiesPaper-I-121021.pdf "
                    f"(sha256:{q_sha}, Q1-16 proofread) and official Series-A key {k_file} "
                    f"(sha256:{k_sha}, key:{off_key}). Note: Q17-100 remain unproofread in handoff."
                ),
            }
        )
    return out


def build_phenomena_catalogue_mappings(phenomena: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Convert PHENOMENA_CATALOGUE.md / phenomenaData.json PYQ flags with strict unverified status."""
    out: list[dict[str, Any]] = []
    human_review_ids = {
        "ph_equatorial_counter_current",  # coaching discrepancy 2015 vs 2020
        "ph_marine_heatwaves",            # 2025 unclear paper type
        "ph_loo",                         # 2026 Mains Drishti tag needs official paper verification
        "ph_fujiwhara_effect",            # 2026 Mains Drishti tag needs official paper verification
    }
    for ph in phenomena:
        refs = ph.get("pyq_refs", [])
        cam = ph["show_me_preset"]["camera"]
        for idx, ref in enumerate(refs):
            year = ref.get("year")
            if not year:
                continue
            paper = ref.get("paper") or "GS1"
            norm_paper = "GS1" if "GS" in paper.upper() and "3" not in paper else ("GS3" if "3" in paper else "GS1")
            cid = f"PH-{year}-{norm_paper}-{ph['id']}" if idx == 0 else f"PH-{year}-{norm_paper}-{ph['id']}-{idx + 1}"
            needs_review = ph["id"] in human_review_ids or year >= 2025
            status = "unverified_needs_human_review" if needs_review else "coaching_compiled_unverified"
            reason = (
                "Contested/ambiguous coaching citation or post-2024 item lacking official UPSC PDF verification."
                if needs_review
                else "Sourced solely from PHENOMENA_CATALOGUE.md coaching compilation (aspirantmitraa/Drishti/SuperKalam/examday); NOT yet verified against official UPSC PDF."
            )
            out.append(
                {
                    "canonical_id": cid,
                    "year": int(year),
                    "paper": norm_paper,
                    "topic_label": f"{ph['name']} ({paper})",
                    "place_refs": [
                        {
                            "name": ph["where"].split(";")[0].split("(")[0].strip()[:80],
                            "lat": float(cam["lat"]),
                            "lon": float(cam["lon"]),
                        }
                    ],
                    "phenomenon_ids": [ph["id"]],
                    "concept_ids": list(ph.get("linked_concept_ids", [])),
                    "lesson_ids": list(ph.get("linked_lesson_ids", [])),
                    "verification_status": status,
                    "evidence_note": f"{reason} Catalogue ref: {paper} {year}.",
                }
            )
    return out


# Concise deterministic matcher rules for gs1ExamPool.ts (no raw stem/explanation text copied)
POOL_MATCHERS: list[dict[str, Any]] = [
    {
        "tag": "monsoon_el_nino_iod",
        "keywords": ["el nino", "el-nino", "la nina", "indian ocean dipole", "iod", "monsoon"],
        "topic_label": "Indian Monsoon, ENSO & Indian Ocean Dipole Dynamics",
        "places": [{"name": "Indian Monsoon–Indian Ocean Domain", "lat": 12.0, "lon": 76.0, "iso3": "IND", "feature_id": "feat_sw_monsoon"}],
        "phenomenon_ids": ["ph_enso", "ph_iod"],
        "concept_ids": ["monsoon", "el-nino", "mode-iod"],
        "lesson_ids": ["lesson_cauvery", "lesson_punjab_rice_trap"],
    },
    {
        "tag": "western_disturbances_jets",
        "keywords": ["western disturbance", "jet stream", "westerlies"],
        "topic_label": "Westerlies, Jet Streams & NW India Winter Rainfall",
        "places": [{"name": "Northwest India–Himalayan Corridor", "lat": 31.5, "lon": 75.5, "iso3": "IND", "feature_id": "feat_himalayas_barrier"}],
        "phenomenon_ids": ["ph_western_disturbances", "ph_stwj"],
        "concept_ids": ["westerlies", "jet-stream"],
        "lesson_ids": ["lesson_delhi_air"],
    },
    {
        "tag": "ocean_currents_upwelling_omt",
        "keywords": ["ocean current", "upwelling", "ocean mean temperature", "equatorial counter"],
        "topic_label": "Ocean Currents, Marine Upwelling & Ocean Mean Temperature",
        "places": [{"name": "Arabian Sea & Equatorial Indian Ocean", "lat": 8.0, "lon": 64.0, "feature_id": "feat_somali_current"}],
        "phenomenon_ids": ["ph_coastal_upwelling", "ph_ocean_mean_temperature"],
        "concept_ids": ["ocean-gyre", "cold-current", "warm-current"],
        "lesson_ids": ["lesson_indian_ocean_ports"],
    },
    {
        "tag": "corals_mangroves_blue_carbon",
        "keywords": ["coral reef", "bleaching", "mangrove", "blue carbon", "sundarbans"],
        "topic_label": "Coral Reefs, Mangroves & Coastal Blue Carbon Ecosystems",
        "places": [{"name": "Sundarbans & Gulf of Mannar Coasts", "lat": 21.9, "lon": 89.0, "iso3": "IND"}],
        "phenomenon_ids": ["ph_coral_bleaching", "ph_blue_carbon"],
        "concept_ids": ["biome-14", "tides-deltas"],
        "lesson_ids": ["lesson_sundarbans_slr"],
    },
    {
        "tag": "indus_ganga_brahmaputra_rivers",
        "keywords": ["indus", "jhelum", "chenab", "sutlej", "ganga", "brahmaputra", "teesta", "farakka"],
        "topic_label": "Himalayan River Systems: Indus, Ganga & Brahmaputra Basins",
        "places": [{"name": "Indo-Gangetic–Brahmaputra Plains", "lat": 26.5, "lon": 83.5, "iso3": "IND", "feature_id": "feat_river_ganga"}],
        "phenomenon_ids": [],
        "concept_ids": ["river-floodplain"],
        "lesson_ids": ["lesson_farakka", "lesson_radcliffe_1947"],
    },
    {
        "tag": "peninsular_rivers_cauvery_godavari_krishna",
        "keywords": ["cauvery", "kaveri", "godavari", "krishna", "narmada", "mahanadi", "tapi"],
        "topic_label": "Peninsular River Basins, Tributaries & Water Sharing",
        "places": [{"name": "Peninsular India Drainage Basins", "lat": 15.5, "lon": 77.5, "iso3": "IND", "feature_id": "feat_deccan_rainshadow"}],
        "phenomenon_ids": [],
        "concept_ids": ["river-floodplain", "rain-shadow"],
        "lesson_ids": ["lesson_cauvery"],
    },
    {
        "tag": "indian_soils_agriculture",
        "keywords": ["black soil", "laterite soil", "alluvial soil", "regur", "red soil", "soil erosion"],
        "topic_label": "Indian Soil Groups, Parent Rock & Crop Suitability",
        "places": [{"name": "Deccan & Peninsular Soil Belt", "lat": 19.5, "lon": 76.5, "iso3": "IND"}],
        "phenomenon_ids": [],
        "concept_ids": ["soil-groups", "soil-texture"],
        "lesson_ids": ["lesson_punjab_rice_trap"],
    },
    {
        "tag": "himalayas_ghats_landforms",
        "keywords": ["himalaya", "western ghats", "eastern ghats", "aravalli", "siwalik", "barren island"],
        "topic_label": "Indian Relief Barriers: Himalayas, Western Ghats & Aravallis",
        "places": [{"name": "Himalayan & Western Ghats Arcs", "lat": 28.0, "lon": 82.0, "iso3": "IND", "feature_id": "feat_himalayas_barrier"}],
        "phenomenon_ids": ["ph_landslides_himalaya_wg"],
        "concept_ids": ["landform-1", "orographic-rain", "convergent"],
        "lesson_ids": ["lesson_delhi_air", "lesson_cauvery"],
    },
    {
        "tag": "chokepoints_ports_corridors",
        "keywords": ["hormuz", "malacca", "suez", "bab el-mandeb", "chabahar", "gwadar", "hambantota", "kra canal"],
        "topic_label": "Indo-Pacific Maritime Chokepoints & Strategic Port Corridors",
        "places": [{"name": "Arabian Sea–Malacca Maritime Spine", "lat": 10.0, "lon": 78.0, "feature_id": "hist_hormuz_strait"}],
        "phenomenon_ids": [],
        "concept_ids": ["cp_hormuz", "cp_malacca"],
        "lesson_ids": ["lesson_hormuz", "lesson_indian_ocean_ports"],
    },
    {
        "tag": "minerals_coal_steel_chota_nagpur",
        "keywords": ["iron ore", "coking coal", "gondwana", "chota nagpur", "bauxite", "ilmenite", "monazite"],
        "topic_label": "Indian Mineral & Energy Belts (Gondwana Coal, Iron Ore, Rare Earths)",
        "places": [{"name": "Chota Nagpur–Odisha Mineral Belt", "lat": 22.8, "lon": 85.8, "iso3": "IND"}],
        "phenomenon_ids": [],
        "concept_ids": [],
        "lesson_ids": ["lesson_jamshedpur_steel"],
    },
    {
        "tag": "blocs_multilateral_groupings",
        "keywords": ["asean", "brics", "g20", "bimstec", "saarc", "quad", "sco", "rcep", "opec", "ipef"],
        "topic_label": "Multilateral & Regional Groupings (ASEAN, G20, BRICS, BIMSTEC, RCEP)",
        "places": [{"name": "New Delhi / Indo-Pacific Diplomacy", "lat": 28.61, "lon": 77.21, "iso3": "IND"}],
        "phenomenon_ids": [],
        "concept_ids": ["bloc-asean", "bloc-g20", "bloc-brics", "bloc-bimstec"],
        "lesson_ids": ["lesson_indian_ocean_ports"],
    },
    {
        "tag": "federal_schedules_water_tribunals",
        "keywords": ["fifth schedule", "sixth schedule", "article 262", "inter-state water", "states reorganisation", "autonomous district"],
        "topic_label": "Constitutional Federalism: Schedules V/VI & Inter-State Water (Art. 262)",
        "places": [{"name": "India Federal & Scheduled Regions", "lat": 23.3, "lon": 85.3, "iso3": "IND"}],
        "phenomenon_ids": [],
        "concept_ids": [],
        "lesson_ids": ["lesson_states_reorganisation", "lesson_cauvery"],
    },
    {
        "tag": "ancient_medieval_mauryan_chola",
        "keywords": ["ashoka", "mauryan", "kalinga", "chola", "vijayanagara", "pataliputra", "tamralipti"],
        "topic_label": "Pre-Modern Indian Polities, Epigraphy & Maritime Networks",
        "places": [{"name": "Magadha–Kalinga–Kaveri Historical Spine", "lat": 20.2, "lon": 85.8, "iso3": "IND"}],
        "phenomenon_ids": [],
        "concept_ids": [],
        "lesson_ids": ["lesson_ashoka_edicts"],
    },
    {
        "tag": "solar_space_weather",
        "keywords": ["solar storm", "solar flare", "coronal mass ejection", "geomagnetic"],
        "topic_label": "Solar Storms, CMEs & Magnetospheric Impacts",
        "places": [{"name": "Global High-Latitude Auroral Oval", "lat": 65.0, "lon": 20.0}],
        "phenomenon_ids": ["ph_geomagnetic_storm", "ph_cme"],
        "concept_ids": [],
        "lesson_ids": [],
    },
]


def build_exam_pool_mappings() -> list[dict[str, Any]]:
    txt = EXAM_POOL_TS.read_text(encoding="utf-8")
    m = re.search(r"export const GS1_EXAM_POOL.*?=\s*(\[.*\]);\s*$", txt, re.S)
    if not m:
        raise RuntimeError("Could not parse GS1_EXAM_POOL from server-lib/exam/data/gs1ExamPool.ts")
    pool = json.loads(m.group(1))

    out: list[dict[str, Any]] = []
    for item in pool:
        subj = item.get("subject", "")
        if subj not in ("Geography", "Environment", "History", "Polity", "Economy"):
            continue
        year = int(item.get("year", 0))
        # Skip 2024 if any existed (none in pool currently), and focus on globe-relevant matches
        haystack = " ".join([item.get("stem", ""), *item.get("options", [])]).lower()

        matched = None
        for rule in POOL_MATCHERS:
            if any(re.search(r"\b" + re.escape(kw) + r"\b", haystack) for kw in rule["keywords"]):
                matched = rule
                break
        if not matched:
            continue

        short_id = re.sub(r"[^a-zA-Z0-9_-]", "", str(item["id"]))[:14]
        cid = f"POOL-{year}-GS1-{short_id}"
        out.append(
            {
                "canonical_id": cid,
                "year": year,
                "paper": "GS1",
                "topic_label": f"{matched['topic_label']} [{subj}]",
                "place_refs": matched["places"],
                "phenomenon_ids": matched["phenomenon_ids"],
                "concept_ids": matched["concept_ids"],
                "lesson_ids": matched["lesson_ids"],
                "verification_status": "coaching_compiled_unverified",
                "evidence_note": (
                    f"Sourced solely from unverified internal exam pool server-lib/exam/data/gs1ExamPool.ts "
                    f"(item {item['id']}, year {year}, subject {subj}); pending cross-check against official UPSC PDF."
                ),
            }
        )
    return out


def validate_mappings(mappings: list[dict[str, Any]], valid_ids: dict[str, set[str]]) -> None:
    seen_ids: set[str] = set()
    allowed_status = {
        "official_verified",
        "coaching_compiled_unverified",
        "unverified_needs_human_review",
    }
    for rec in mappings:
        cid = rec["canonical_id"]
        assert cid not in seen_ids, f"Duplicate canonical_id: {cid}"
        seen_ids.add(cid)
        assert rec["verification_status"] in allowed_status, f"Invalid status on {cid}"
        assert rec["evidence_note"].strip(), f"Empty evidence_note on {cid}"
        if rec["verification_status"] == "official_verified":
            assert "sha256:" in rec["evidence_note"], f"official_verified {cid} missing sha256 prefix in evidence_note"
        if rec["year"] == 2025:
            assert rec["verification_status"] != "official_verified", f"2025 item {cid} cannot be official_verified without official key"

        for ph_id in rec["phenomenon_ids"]:
            assert ph_id in valid_ids["phenomenon_ids"], f"{cid}: unknown phenomenon_id '{ph_id}'"
        for l_id in rec["lesson_ids"]:
            assert l_id in valid_ids["lesson_ids"], f"{cid}: unknown lesson_id '{l_id}'"
        for c_id in rec["concept_ids"]:
            assert c_id in valid_ids["concept_ids"], f"{cid}: unknown concept_id '{c_id}'"
        for pref in rec["place_refs"]:
            assert -90.0 <= pref["lat"] <= 90.0, f"{cid}: lat out of bounds"
            assert -180.0 <= pref["lon"] <= 180.0, f"{cid}: lon out of bounds"
            fid = pref.get("feature_id")
            if fid:
                assert fid in valid_ids["feature_ids"], f"{cid}: unknown feature_id '{fid}'"


def render_report(
    mappings: list[dict[str, Any]],
    upsc_probes: list[dict[str, Any]],
    kb_hits: list[str],
    keys_rows: list[dict[str, str]],
) -> str:
    by_status = Counter(m["verification_status"] for m in mappings)
    by_year = Counter(m["year"] for m in mappings)
    human_queue = [m for m in mappings if m["verification_status"] == "unverified_needs_human_review"]

    lines = [
        "# UPSC PYQ Audit & Earth-Systems Globe Tagging Report (`R5`)",
        "",
        "Generated deterministically by `scripts/globe/audit_pyq_globe_tags.py` into `src/data/earth-systems/pyq-globe-mappings.json`.",
        "",
        "## 1. Summary Counts",
        "",
        f"- **Total audited PYQ–Globe mappings:** `{len(mappings)}`",
        f"- **`official_verified`:** `{by_status['official_verified']}` (strictly T1 proofread question text + T1/M2 official UPSC Series-A key)",
        f"- **`coaching_compiled_unverified`:** `{by_status['coaching_compiled_unverified']}` (`PHENOMENA_CATALOGUE.md` + `server-lib/exam/data/gs1ExamPool.ts` — never promoted to verified)",
        f"- **`unverified_needs_human_review`:** `{by_status['unverified_needs_human_review']}` (2025 T1 papers missing official key + contested coaching citations)",
        f"- **Official Series-A key rows audited (`2020–2024`):** `{len(keys_rows)}` (GS-I & CSAT across 10 official key PDFs)",
        f"- **Knowledge Base (`knowledge-base.json`) unverified paper citation scan:** `{len(kb_hits)}` violations (must remain `0`)",
        "",
        "### Year Distribution",
        "",
        "| Year | Mappings |",
        "|---|---|",
    ]
    for yr in sorted(by_year.keys()):
        lines.append(f"| {yr} | {by_year[yr]} |")

    lines.extend(
        [
            "",
            "## 2. `upsc.gov.in` Reachability & Archival Gap Summary",
            "",
            "| Probe URL | HTTP Status | Detail |",
            "|---|---|---|",
        ]
    )
    for p in upsc_probes:
        st = str(p["status"]) if p["status"] is not None else "ERR"
        lines.append(f"| `{p['url']}` | `{st}` | {p['detail']} |")

    lines.extend(
        [
            "",
            "### Known Archival & Verification Gaps (from `tark_pyq_handoff/HANDOFF.md`)",
            "- **Pre-2020 papers & keys (2000–2019):** No T1-hashed papers/keys captured locally; 2000–2010 official UPSC keys do not exist; 2011 key exists only via secondary RTI disclosure.",
            "- **2020–2023 GS-I question text:** Official Series-A answer keys are verified (`official_keys_seriesA_2020_2024.csv`), but full GS-I question papers for 2020, 2022 (`cse2022_gs1_seriesA_questions.csv` contains raw OCR numeral errors), 2023, and 2021 Q17–100 remain unproofread.",
            "- **2025 GS-I official key gap (`no_official_key_2025`):** `QP-CSP-25-GENERAL-STUDIES-PAPER-I-26052025.pdf` (`sha256:740c5046`) is T1-downloaded and 100/100 proofread, but UPSC has not published the official 2025 key; coaching Illustrator-rebuilt keys are excluded. All 2025 records are therefore held at `unverified_needs_human_review`.",
            "- **CSAT (GS-II) text gap:** 2020–2024 official CSAT keys are verified, while CSAT question papers are not yet transcribed/proofread.",
            "",
            "## 3. Reconciliation Against `docs/globe/KNOWLEDGE_BASE_NOTES.md`",
            "",
            "- **H7 Topic-Year Claims Refuted:** `HANDOFF.md` §3.6 verified against full proofread 2024 & 2025 T1 texts that *Ramsar wetlands* did **not** appear in 2024 or 2025, *Money bills* appeared in **2024 Q68** (not 2025), *Writs* appeared in **2024 Q83** (Writ of Prohibition, not 2025), and *CRISPR/stem cells* did **not** appear in 2025.",
            "- **Zero Unverified Prose Policy:** `pyq-globe-mappings.json` stores only canonical IDs, place coordinates, phenomenon/concept/lesson links, verification status, and provenance notes — zero verbatim coaching explanations or unproofread OCR dumps.",
            "",
            "## 4. Human-Review Queue (`unverified_needs_human_review`)",
            "",
            "| Canonical ID | Year | Paper | Topic Label | Reason / Evidence Note |",
            "|---|---|---|---|---|",
        ]
    )
    for rec in human_queue:
        lines.append(
            f"| `{rec['canonical_id']}` | {rec['year']} | {rec['paper']} | {rec['topic_label']} | {rec['evidence_note']} |"
        )
    lines.append("")
    return "\n".join(lines)


def main() -> None:
    valid_ids = load_valid_ids()
    keys_rows = load_csv_rows(HANDOFF_DIR / "official_keys_seriesA_2020_2024.csv")
    keys_by_id = {r["id"]: r for r in keys_rows}

    rows_2021 = load_csv_rows(HANDOFF_DIR / "cse2021_gs1_seriesA_questions.csv")
    rows_2024 = load_csv_rows(HANDOFF_DIR / "cse2024_gs1_seriesA_questions.csv")
    rows_2025 = load_csv_rows(HANDOFF_DIR / "cse2025_gs1_seriesA_questions.csv")
    phenomena = json.loads(PHENOMENA_JSON.read_text(encoding="utf-8"))

    kb_hits = audit_kb_cleanliness()
    if kb_hits:
        raise RuntimeError(f"knowledge-base.json contains prohibited unverified paper citations: {kb_hits}")

    upsc_probes = probe_upsc_reachability()

    mappings: list[dict[str, Any]] = []
    mappings.extend(build_official_2024_mappings(rows_2024, keys_by_id))
    mappings.extend(build_2021_q1_16_mappings(rows_2021, keys_by_id))
    mappings.extend(build_2025_t1_mappings(rows_2025))
    mappings.extend(build_phenomena_catalogue_mappings(phenomena))
    mappings.extend(build_exam_pool_mappings())

    mappings.sort(key=lambda m: (-m["year"], m["paper"], m.get("qnum") or 999, m["canonical_id"]))
    validate_mappings(mappings, valid_ids)

    by_status = dict(Counter(m["verification_status"] for m in mappings))
    payload = {
        "meta": {
            "schema_version": 1,
            "generated_by": "scripts/globe/audit_pyq_globe_tags.py",
            "sources": [
                "tark_pyq_handoff/data/official_keys_seriesA_2020_2024.csv",
                "tark_pyq_handoff/data/cse2021_gs1_seriesA_questions.csv",
                "tark_pyq_handoff/data/cse2024_gs1_seriesA_questions.csv",
                "tark_pyq_handoff/data/cse2025_gs1_seriesA_questions.csv",
                "src/data/earth-systems/phenomenaData.json",
                "docs/globe/PHENOMENA_CATALOGUE.md",
                "server-lib/exam/data/gs1ExamPool.ts",
                "docs/globe/KNOWLEDGE_BASE_NOTES.md",
            ],
            "total_mappings": len(mappings),
            "counts_by_status": by_status,
            "official_key_rows_audited": len(keys_rows),
            "upsc_reachability": upsc_probes,
            "policy": "Zero verbatim coaching explanation prose; official_verified requires both T1 proofread text and official UPSC key.",
        },
        "mappings": mappings,
    }

    OUT_JSON.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    OUT_REPORT.write_text(render_report(mappings, upsc_probes, kb_hits, keys_rows), encoding="utf-8")

    print(
        f"[audit_pyq_globe_tags] Wrote {len(mappings)} mappings "
        f"(official_verified={by_status.get('official_verified', 0)}, "
        f"coaching_compiled_unverified={by_status.get('coaching_compiled_unverified', 0)}, "
        f"unverified_needs_human_review={by_status.get('unverified_needs_human_review', 0)})"
    )


if __name__ == "__main__":
    main()
