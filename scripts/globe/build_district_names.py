"""
Build public/assets/globe/district_names.json: district names for the search box.

districts.json holds every figure for every district, too heavy to load for a search. This keeps
only [name, state, lat, lon], sorted by name.

Run: python -P scripts/globe/build_district_names.py
"""

import json
from pathlib import Path

GLOBE = Path(__file__).resolve().parents[2] / "public" / "assets" / "globe"
OUT = GLOBE / "district_names.json"


def main():
    districts = json.loads((GLOBE / "districts.json").read_text(encoding="utf-8"))["districts"]
    rows = sorted([d["name"], d["state"], round(d["at"][0], 2), round(d["at"][1], 2)] for d in districts)
    meta = {"generated_by": "scripts/globe/build_district_names.py", "from": "public/assets/globe/districts.json", "row": ["name", "state", "lat", "lon"]}
    OUT.write_text(json.dumps({"meta": meta, "districts": rows}, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    print(len(rows), "districts;", round(OUT.stat().st_size / 1024), "KB")


if __name__ == "__main__":
    main()
