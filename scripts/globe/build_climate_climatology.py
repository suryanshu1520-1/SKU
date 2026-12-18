"""
Build public/assets/globe/climate_stations.json from NASA POWER Climatology API
(20-year monthly climatology: T2M, T2M_MAX, T2M_MIN, PRECTOTCORR; US Govt Public Domain / CC0).

Explicitly avoids Open-Meteo's free NC endpoint per paid-tier licence rules.
Caches per-station raw JSON in scripts/globe/raw/nasa_power/ (gitignored).

Run:
    python -X utf8 scripts/globe/build_climate_climatology.py
"""

import json
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "scripts" / "globe" / "raw" / "nasa_power"
OUT = ROOT / "public" / "assets" / "globe" / "climate_stations.json"

MONTH_KEYS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"]
DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

SOURCE_ID = "src_nasa_power_climatology"
LICENCE = "Public Domain / CC0 (NASA POWER)"
ATTRIBUTION = "NASA Langley Research Center (LaRC) POWER Project funded through the NASA Earth Science/Applied Science Program (US Govt Public Domain / CC0)"

# 72 deterministic stations: India state/UT capitals & lesson hubs + South Asia/ASEAN + global climate-exception sites
STATIONS = [
    # India (43)
    {"id": "stn_delhi", "name": "New Delhi", "iso3": "IND", "region_group": "india", "lat": 28.614, "lon": 77.209},
    {"id": "stn_mumbai", "name": "Mumbai", "iso3": "IND", "region_group": "india", "lat": 19.076, "lon": 72.878},
    {"id": "stn_kolkata", "name": "Kolkata", "iso3": "IND", "region_group": "india", "lat": 22.573, "lon": 88.364},
    {"id": "stn_chennai", "name": "Chennai", "iso3": "IND", "region_group": "india", "lat": 13.083, "lon": 80.271},
    {"id": "stn_bengaluru", "name": "Bengaluru", "iso3": "IND", "region_group": "india", "lat": 12.972, "lon": 77.595},
    {"id": "stn_hyderabad", "name": "Hyderabad", "iso3": "IND", "region_group": "india", "lat": 17.385, "lon": 78.487},
    {"id": "stn_jaipur", "name": "Jaipur", "iso3": "IND", "region_group": "india", "lat": 26.912, "lon": 75.787},
    {"id": "stn_bhopal", "name": "Bhopal", "iso3": "IND", "region_group": "india", "lat": 23.260, "lon": 77.413},
    {"id": "stn_lucknow", "name": "Lucknow", "iso3": "IND", "region_group": "india", "lat": 26.847, "lon": 80.946},
    {"id": "stn_patna", "name": "Patna", "iso3": "IND", "region_group": "india", "lat": 25.594, "lon": 85.138},
    {"id": "stn_ranchi", "name": "Ranchi", "iso3": "IND", "region_group": "india", "lat": 23.344, "lon": 85.310},
    {"id": "stn_bhubaneswar", "name": "Bhubaneswar", "iso3": "IND", "region_group": "india", "lat": 20.296, "lon": 85.825},
    {"id": "stn_guwahati", "name": "Guwahati", "iso3": "IND", "region_group": "india", "lat": 26.145, "lon": 91.736},
    {"id": "stn_srinagar", "name": "Srinagar", "iso3": "IND", "region_group": "india", "lat": 34.084, "lon": 74.797},
    {"id": "stn_leh", "name": "Leh", "iso3": "IND", "region_group": "india", "lat": 34.153, "lon": 77.577},
    {"id": "stn_shimla", "name": "Shimla", "iso3": "IND", "region_group": "india", "lat": 31.105, "lon": 77.173},
    {"id": "stn_dehradun", "name": "Dehradun", "iso3": "IND", "region_group": "india", "lat": 30.317, "lon": 78.032},
    {"id": "stn_chandigarh", "name": "Chandigarh", "iso3": "IND", "region_group": "india", "lat": 30.733, "lon": 76.779},
    {"id": "stn_thiruvananthapuram", "name": "Thiruvananthapuram", "iso3": "IND", "region_group": "india", "lat": 8.524, "lon": 76.937},
    {"id": "stn_panaji", "name": "Panaji", "iso3": "IND", "region_group": "india", "lat": 15.491, "lon": 73.828},
    {"id": "stn_gandhinagar", "name": "Gandhinagar", "iso3": "IND", "region_group": "india", "lat": 23.216, "lon": 72.637},
    {"id": "stn_raipur", "name": "Raipur", "iso3": "IND", "region_group": "india", "lat": 21.251, "lon": 81.630},
    {"id": "stn_imphal", "name": "Imphal", "iso3": "IND", "region_group": "india", "lat": 24.817, "lon": 93.937},
    {"id": "stn_shillong", "name": "Shillong", "iso3": "IND", "region_group": "india", "lat": 25.579, "lon": 91.893},
    {"id": "stn_aizawl", "name": "Aizawl", "iso3": "IND", "region_group": "india", "lat": 23.727, "lon": 92.718},
    {"id": "stn_kohima", "name": "Kohima", "iso3": "IND", "region_group": "india", "lat": 25.675, "lon": 94.109},
    {"id": "stn_itanagar", "name": "Itanagar", "iso3": "IND", "region_group": "india", "lat": 27.084, "lon": 93.605},
    {"id": "stn_agartala", "name": "Agartala", "iso3": "IND", "region_group": "india", "lat": 23.831, "lon": 91.287},
    {"id": "stn_gangtok", "name": "Gangtok", "iso3": "IND", "region_group": "india", "lat": 27.339, "lon": 88.607},
    {"id": "stn_port_blair", "name": "Port Blair", "iso3": "IND", "region_group": "india", "lat": 11.623, "lon": 92.726},
    {"id": "stn_puducherry", "name": "Puducherry", "iso3": "IND", "region_group": "india", "lat": 11.942, "lon": 79.808},
    {"id": "stn_varanasi", "name": "Varanasi", "iso3": "IND", "region_group": "india", "lat": 25.318, "lon": 82.974},
    {"id": "stn_jodhpur", "name": "Jodhpur", "iso3": "IND", "region_group": "india", "lat": 26.239, "lon": 73.024},
    {"id": "stn_jamshedpur", "name": "Jamshedpur", "iso3": "IND", "region_group": "india", "lat": 22.805, "lon": 86.203},
    {"id": "stn_amritsar", "name": "Amritsar", "iso3": "IND", "region_group": "india", "lat": 31.634, "lon": 74.872},
    {"id": "stn_nagpur", "name": "Nagpur", "iso3": "IND", "region_group": "india", "lat": 21.146, "lon": 79.088},
    {"id": "stn_bhuj", "name": "Bhuj", "iso3": "IND", "region_group": "india", "lat": 23.242, "lon": 69.667},
    {"id": "stn_sundarbans", "name": "Sundarbans (Sagar Island)", "iso3": "IND", "region_group": "india", "lat": 21.950, "lon": 88.850},
    {"id": "stn_cherrapunji_mawsynram", "name": "Cherrapunji / Mawsynram", "iso3": "IND", "region_group": "india", "lat": 25.298, "lon": 91.582},
    {"id": "stn_kavaratti", "name": "Kavaratti", "iso3": "IND", "region_group": "india", "lat": 10.567, "lon": 72.642},
    {"id": "stn_visakhapatnam", "name": "Visakhapatnam", "iso3": "IND", "region_group": "india", "lat": 17.687, "lon": 83.219},
    {"id": "stn_kochi", "name": "Kochi", "iso3": "IND", "region_group": "india", "lat": 9.931, "lon": 76.267},
    {"id": "stn_jaisalmer", "name": "Jaisalmer", "iso3": "IND", "region_group": "india", "lat": 26.916, "lon": 70.908},
    # South Asia & ASEAN Capitals (15)
    {"id": "stn_dhaka", "name": "Dhaka", "iso3": "BGD", "region_group": "south_asia_asean", "lat": 23.810, "lon": 90.413},
    {"id": "stn_lahore", "name": "Lahore", "iso3": "PAK", "region_group": "south_asia_asean", "lat": 31.520, "lon": 74.359},
    {"id": "stn_karachi", "name": "Karachi", "iso3": "PAK", "region_group": "south_asia_asean", "lat": 24.861, "lon": 67.001},
    {"id": "stn_kathmandu", "name": "Kathmandu", "iso3": "NPL", "region_group": "south_asia_asean", "lat": 27.717, "lon": 85.324},
    {"id": "stn_thimphu", "name": "Thimphu", "iso3": "BTN", "region_group": "south_asia_asean", "lat": 27.473, "lon": 89.639},
    {"id": "stn_colombo", "name": "Colombo", "iso3": "LKA", "region_group": "south_asia_asean", "lat": 6.927, "lon": 79.861},
    {"id": "stn_male", "name": "Malé", "iso3": "MDV", "region_group": "south_asia_asean", "lat": 4.175, "lon": 73.509},
    {"id": "stn_kabul", "name": "Kabul", "iso3": "AFG", "region_group": "south_asia_asean", "lat": 34.555, "lon": 69.208},
    {"id": "stn_yangon", "name": "Yangon", "iso3": "MMR", "region_group": "south_asia_asean", "lat": 16.841, "lon": 96.174},
    {"id": "stn_bangkok", "name": "Bangkok", "iso3": "THA", "region_group": "south_asia_asean", "lat": 13.756, "lon": 100.502},
    {"id": "stn_hanoi", "name": "Hanoi", "iso3": "VNM", "region_group": "south_asia_asean", "lat": 21.028, "lon": 105.834},
    {"id": "stn_singapore", "name": "Singapore", "iso3": "SGP", "region_group": "south_asia_asean", "lat": 1.352, "lon": 103.820},
    {"id": "stn_jakarta", "name": "Jakarta", "iso3": "IDN", "region_group": "south_asia_asean", "lat": -6.209, "lon": 106.846},
    {"id": "stn_manila", "name": "Manila", "iso3": "PHL", "region_group": "south_asia_asean", "lat": 14.600, "lon": 120.984},
    {"id": "stn_kuala_lumpur", "name": "Kuala Lumpur", "iso3": "MYS", "region_group": "south_asia_asean", "lat": 3.139, "lon": 101.687},
    # Global climate-exception & mystery-place cities (14)
    {"id": "stn_bandar_abbas", "name": "Bandar Abbas", "iso3": "IRN", "region_group": "global", "lat": 27.183, "lon": 56.267},
    {"id": "stn_muscat", "name": "Muscat", "iso3": "OMN", "region_group": "global", "lat": 23.588, "lon": 58.383},
    {"id": "stn_atacama_antofagasta", "name": "Antofagasta (Atacama)", "iso3": "CHL", "region_group": "global", "lat": -23.650, "lon": -70.400},
    {"id": "stn_namib_walvis_bay", "name": "Walvis Bay (Namib)", "iso3": "NAM", "region_group": "global", "lat": -22.958, "lon": 14.505},
    {"id": "stn_gobi_dalanzadgad", "name": "Dalanzadgad (Gobi)", "iso3": "MNG", "region_group": "global", "lat": 43.571, "lon": 104.425},
    {"id": "stn_sahara_tamanrasset", "name": "Tamanrasset (Sahara)", "iso3": "DZA", "region_group": "global", "lat": 22.785, "lon": 5.523},
    {"id": "stn_london", "name": "London", "iso3": "GBR", "region_group": "global", "lat": 51.507, "lon": -0.128},
    {"id": "stn_lisbon", "name": "Lisbon", "iso3": "PRT", "region_group": "global", "lat": 38.722, "lon": -9.139},
    {"id": "stn_vladivostok", "name": "Vladivostok", "iso3": "RUS", "region_group": "global", "lat": 43.116, "lon": 131.885},
    {"id": "stn_tokyo", "name": "Tokyo", "iso3": "JPN", "region_group": "global", "lat": 35.676, "lon": 139.650},
    {"id": "stn_cairo", "name": "Cairo", "iso3": "EGY", "region_group": "global", "lat": 30.044, "lon": 31.236},
    {"id": "stn_manaus", "name": "Manaus", "iso3": "BRA", "region_group": "global", "lat": -3.119, "lon": -60.022},
    {"id": "stn_patagonia_rio_gallegos", "name": "Río Gallegos (Patagonia)", "iso3": "ARG", "region_group": "global", "lat": -51.623, "lon": -69.217},
    {"id": "stn_nairobi", "name": "Nairobi", "iso3": "KEN", "region_group": "global", "lat": -1.292, "lon": 36.822},
]


def fetch_station(stn: dict) -> dict:
    RAW.mkdir(parents=True, exist_ok=True)
    cache = RAW / f"{stn['id']}.json"
    if cache.exists():
        return json.loads(cache.read_text(encoding="utf-8"))

    url = (
        "https://power.larc.nasa.gov/api/temporal/climatology/point"
        f"?parameters=T2M,T2M_MAX,T2M_MIN,PRECTOTCORR&community=AG"
        f"&longitude={stn['lon']}&latitude={stn['lat']}&format=JSON"
    )
    last_err: Exception | None = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "TarkGlobeETL/1.0 (+https://github.com/suryanshu1520-1/tark)"},
            )
            with urllib.request.urlopen(req, timeout=35) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            cache.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
            time.sleep(0.35)
            return data
        except Exception as err:
            last_err = err
            time.sleep(1.5 * (attempt + 1))
    assert last_err is not None
    raise RuntimeError(f"Failed NASA POWER fetch for {stn['id']}: {last_err}")


def main() -> None:
    print(f"[build_climate_climatology] Fetching NASA POWER climatology for {len(STATIONS)} stations...")
    out_stations = []
    for idx, stn in enumerate(sorted(STATIONS, key=lambda s: s["id"]), start=1):
        raw = fetch_station(stn)
        coords = raw.get("geometry", {}).get("coordinates", [stn["lon"], stn["lat"], 0])
        elev_m = round(float(coords[2])) if len(coords) >= 3 and coords[2] is not None else 0
        params = raw.get("properties", {}).get("parameter", {})

        t2m = params["T2M"]
        tmin = params["T2M_MIN"]
        tmax = params["T2M_MAX"]
        precip_rate = params["PRECTOTCORR"]

        temp_c = [round(float(t2m[m]), 1) for m in MONTH_KEYS]
        tmin_c = [round(float(tmin[m]), 1) for m in MONTH_KEYS]
        tmax_c = [round(float(tmax[m]), 1) for m in MONTH_KEYS]
        precip_mm = [round(max(0.0, float(precip_rate[m])) * DAYS_IN_MONTH[i], 1) for i, m in enumerate(MONTH_KEYS)]

        for arr_name, arr in [("T2M", temp_c), ("T2M_MIN", tmin_c), ("T2M_MAX", tmax_c), ("PRECTOTCORR", precip_mm)]:
            if any(v <= -900 for v in arr):
                raise ValueError(f"Sentinel missing value in {stn['id']} {arr_name}: {arr}")

        out_stations.append({
            "id": stn["id"],
            "name": stn["name"],
            "iso3": stn["iso3"],
            "region_group": stn["region_group"],
            "lat": stn["lat"],
            "lon": stn["lon"],
            "elev_m": elev_m,
            "temp_c": temp_c,
            "tmin_c": tmin_c,
            "tmax_c": tmax_c,
            "precip_mm": precip_mm,
            "source_id": SOURCE_ID,
            "licence": LICENCE,
        })
        if idx % 15 == 0 or idx == len(STATIONS):
            print(f"  [{idx}/{len(STATIONS)}] processed {stn['id']}")

    doc = {
        "meta": {
            "source": "NASA POWER Climatology API (20-year monthly climatology)",
            "source_id": SOURCE_ID,
            "licence": LICENCE,
            "licence_class": "public_domain",
            "attribution": ATTRIBUTION,
            "url": "https://power.larc.nasa.gov/",
            "parameters": ["T2M", "T2M_MAX", "T2M_MIN", "PRECTOTCORR"],
            "days_in_month": DAYS_IN_MONTH,
            "station_count": len(out_stations),
        },
        "stations": out_stations,
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        json.dumps(doc, indent=2, sort_keys=True, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(
        f"[build_climate_climatology] wrote {OUT} ({OUT.stat().st_size // 1024} KB): "
        f"{len(out_stations)} stations"
    )


if __name__ == "__main__":
    main()
