/**
 * "Why is the climate like this here?" For any point, the systems that shape its climate,
 * each linked to its glossary entry. These are textbook rules of thumb read from latitude,
 * height, distance from the sea, the month's rain belt and known current zones; they explain,
 * they do not measure.
 */
import { getItczLatitude, sampleElevNorm, type GlobeGeodata } from './geoMath';
import { biomeAt, type BiomeData, type BiomeDef } from './globeBiomes';
import { distToPolylineKm, inRings, nearest } from './globeAtlas';
import { plateName } from './globeConcepts';
import { nearestRiver, type RiverData, type RiverRec } from './globeRivers';
import { MONTH_NAMES } from './geoMath';

export interface ClimateFactor {
  concept: string;
  text: string;
}

export interface PlateInfo {
  code: string;
  name: string;
  boundary?: { other: string; otherName: string; type: 'convergent' | 'divergent' | 'transform'; km: number };
}

export interface KoppenClass {
  code: string;
  label: string;
  group: 'A · Tropical' | 'B · Arid' | 'C · Temperate' | 'D · Continental' | 'E · Polar / Alpine' | 'Marine';
  mechanism: string;
  /** Divergence note between Peel/Beck (2023) 0 °C and NCERT Class 11 -3 °C C/D isotherm. */
  ncertNote?: string;
}

export interface PlaceExtras {
  factors: ClimateFactor[];
  biome: { biome: BiomeDef; ecoregion: string; realm: string } | null;
  plate: PlateInfo | null;
  river: { river: RiverRec; km: number } | null;
  koppen: KoppenClass;
}

export interface PlateData {
  plates: { code: string; name: string; rings: number[][] }[];
}

let platesPromise: Promise<PlateData> | null = null;
export function loadPlates(): Promise<PlateData> {
  if (!platesPromise) {
    platesPromise = fetch('/assets/globe/plates.json').then((r) => {
      if (!r.ok) throw new Error(`plates.json ${r.status}`);
      return r.json() as Promise<PlateData>;
    });
    platesPromise.catch(() => {
      platesPromise = null;
    });
  }
  return platesPromise;
}

/** West-coast cold current zones (lat range, lon range). */
const COLD_CURRENTS: { name: string; lat: [number, number]; lon: [number, number] }[] = [
  { name: 'Humboldt (Peru) current', lat: [-42, -4], lon: [-82, -68] },
  { name: 'Benguela current', lat: [-34, -15], lon: [8, 20] },
  { name: 'California current', lat: [22, 44], lon: [-126, -110] },
  { name: 'Canary current', lat: [14, 33], lon: [-20, -8] },
  { name: 'West Australian current', lat: [-34, -20], lon: [110, 117] },
];

/** Distance (km, coarse) to the nearest ocean cell on the 1-degree height grid. */
function kmToSea(lat: number, lon: number, geodata: GlobeGeodata | null): number {
  const g = geodata?.elev_grid;
  if (!g) return 0;
  if (sampleElevNorm(lat, lon, g) < 0) return 0;
  for (let r = 1; r <= 30; r++) {
    for (let a = 0; a < 24; a++) {
      const t = (a / 24) * Math.PI * 2;
      const la = lat + Math.sin(t) * r;
      const lo = lon + (Math.cos(t) * r) / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
      if (Math.abs(la) < 89 && sampleElevNorm(la, lo, g) < -0.05) return r * 111;
    }
  }
  return 3400;
}

/**
 * Deterministic Köppen–Geiger climate classification rule engine (Beck et al. 2023 v2 / Peel 2007 thresholds)
 * synthesized from latitude, continentality, elevation lapse rate, cold offshore currents, monsoon box,
 * and RESOLVE biome signal — paired with the NCERT Class 11 (-3 °C) vs Beck (0 °C) C/D exam note.
 */
export function classifyKoppen(
  lat: number,
  lon: number,
  en: number,
  ocean: boolean,
  kmSea: number,
  biomeNum: number | null,
  coldOffshore: boolean
): KoppenClass {
  if (ocean) {
    return {
      code: 'Marine',
      label: 'Open Ocean Surface',
      group: 'Marine',
      mechanism: 'Governed by wind-driven surface gyres, SST gradients, and latent heat flux rather than land Köppen classes.',
    };
  }
  const absLat = Math.abs(lat);
  const estElevM = Math.max(0, en) * 5500;
  // Rough mean winter cold-month temperature estimate (sea-level lapse minus 6.5 °C/km)
  const estTcoldSea = 27 - absLat * 0.62 - Math.min(18, kmSea / 140) * 0.65;
  const estTcold = estTcoldSea - (estElevM / 1000) * 5.2;
  const estThot = 28 - absLat * 0.25 + Math.min(10, kmSea / 250) - (estElevM / 1000) * 6.0;
  const inSouthAsiaMonsoon = lat > 5 && lat < 32 && lon > 68 && lon < 102;
  const inEastAsiaMonsoon = lat >= 20 && lat < 45 && lon >= 105 && lon <= 145;

  // High alpine / Polar E
  if (biomeNum === 11 || estThot < 10 || estElevM >= 4400) {
    if (estThot <= 0 || absLat >= 75 || estElevM >= 5500) {
      return {
        code: 'EF',
        label: 'Ice Cap / Perpetual Frost',
        group: 'E · Polar / Alpine',
        mechanism: 'Warmest-month temperature ≤ 0 °C (Beck 2023); high ice-albedo feedback maintains year-round glacial cover.',
      };
    }
    return {
      code: 'ET',
      label: 'Tundra / Alpine',
      group: 'E · Polar / Alpine',
      mechanism: 'Warmest-month temperature between 0 °C and 10 °C; supports alpine meadows, permafrost, and sparse scrub.',
    };
  }

  // Arid B
  if (biomeNum === 13 || coldOffshore || (kmSea > 950 && absLat > 30 && absLat < 52 && lon > 55 && lon < 120)) {
    const hot = estTcold >= 4 && absLat < 35 && estElevM < 1800;
    const coldDesert = (absLat >= 33 && estElevM >= 2200) || (absLat >= 38 && kmSea > 700) || lat < -40;
    if (biomeNum === 13 || coldOffshore || (absLat >= 18 && absLat <= 33 && lon < 75 && lon > -18)) {
      return {
        code: coldDesert || !hot ? 'BWk' : 'BWh',
        label: coldDesert || !hot ? 'Cold Desert' : 'Hot Desert',
        group: 'B · Arid',
        mechanism: 'Mean annual rainfall falls below 5 × threshold P_th due to subtropical sinking air, cold current inversion, or mountain rain shadow.',
      };
    }
    return {
      code: hot ? 'BSh' : 'BSk',
      label: hot ? 'Hot Semi-Arid Steppe' : 'Cold Semi-Arid Steppe',
      group: 'B · Arid',
      mechanism: 'Transitional moisture deficit (5 × P_th ≤ MAP < 10 × P_th) bordering subtropical desert rims or rain-shadow interiors.',
    };
  }

  // Tropical A (T_cold >= 18 °C)
  if (absLat < 23.5 && estTcold >= 18) {
    if (biomeNum === 1 && absLat < 10) {
      return {
        code: 'Af',
        label: 'Tropical Rainforest',
        group: 'A · Tropical',
        mechanism: 'All months ≥ 18 °C and driest month ≥ 60 mm rain under near-permanent ITCZ convection.',
      };
    }
    if (inSouthAsiaMonsoon && (lat < 14 && lon >= 78 && lon <= 82)) {
      return {
        code: 'As',
        label: 'Tropical Savanna (Winter-Wet NE Monsoon)',
        group: 'A · Tropical',
        mechanism: 'Coromandel exception: lies in SW monsoon rain shadow, receiving peak rain Oct–Dec from northeast winds picking up Bay of Bengal moisture.',
      };
    }
    if (inSouthAsiaMonsoon && (lon < 77.5 || lon > 88)) {
      return {
        code: 'Am',
        label: 'Tropical Monsoon',
        group: 'A · Tropical',
        mechanism: 'Brief dry season offset by massive windward orographic SW monsoon totals (P_dry ≥ 100 - MAP/25).',
      };
    }
    return {
      code: biomeNum === 1 ? 'Am' : 'Aw',
      label: biomeNum === 1 ? 'Tropical Monsoon' : 'Tropical Savanna (Wet/Dry)',
      group: 'A · Tropical',
      mechanism: 'Pronounced wet summer and dry winter driven by seasonal north-south migration of the ITCZ and trade-wind belt.',
    };
  }

  // Continental D (Beck/Peel 2023 uses T_cold <= 0 °C; NCERT 1936 uses -3 °C)
  if (estTcold <= 0 || biomeNum === 6) {
    const borderNcert = estTcold > -3 && estTcold <= 0;
    const ncertNote =
      borderNcert
        ? 'Exam note: Beck (2023) / Peel (2007) classify T_cold ≤ 0 °C as Cold/Continental (D); NCERT Class 11 uses Köppen’s legacy -3 °C boundary, so transition zones between -3 °C and 0 °C appear as C in NCERT tables.'
        : 'Threshold note: Beck et al. (2023) use T_cold ≤ 0 °C for group D, whereas NCERT Class 11 cites -3 °C.';
    if (inEastAsiaMonsoon || inSouthAsiaMonsoon) {
      return {
        code: estThot >= 22 ? 'Dwa' : 'Dwb',
        label: 'Monsoon-Influenced Continental',
        group: 'D · Continental',
        mechanism: 'Cold, dry Siberian-outflow winter alternating with warm monsoon summer rain (P_wdry < P_swet/10).',
        ncertNote,
      };
    }
    return {
      code: absLat >= 53 ? 'Dfc' : estThot >= 22 ? 'Dfa' : 'Dfb',
      label: absLat >= 53 ? 'Subarctic / Taiga' : 'Humid Continental',
      group: 'D · Continental',
      mechanism: 'Strong landmass continentality and mid-latitude cyclonic precipitation through all seasons.',
      ncertNote,
    };
  }

  // Temperate C (0 < T_cold < 18 °C)
  if (biomeNum === 12 || (absLat >= 30 && absLat <= 42 && kmSea < 400 && !inEastAsiaMonsoon && ((lon > -126 && lon < -114) || (lon > -10 && lon < 38) || (lon > -75 && lon < -68) || (lon > 15 && lon < 26)))) {
    return {
      code: estThot >= 22 ? 'Csa' : 'Csb',
      label: 'Mediterranean (Dry-Summer Subtropical)',
      group: 'C · Temperate',
      mechanism: 'Poleward shift of subtropical high parches summers (P_sdry < 40 mm), while equatorward westerlies bring winter rain.',
    };
  }
  if (inSouthAsiaMonsoon || inEastAsiaMonsoon) {
    if (inEastAsiaMonsoon && absLat < 35) {
      return {
        code: 'Cfa',
        label: 'Humid Subtropical (Warm East-Coast)',
        group: 'C · Temperate',
        mechanism: 'Warm-current moisture plus monsoon inflow keep both summer and shoulder seasons wet.',
      };
    }
    return {
      code: estElevM > 1400 ? 'Cwb' : 'Cwa',
      label: estElevM > 1400 ? 'Subtropical Highland Monsoon' : 'Monsoon-Influenced Humid Subtropical',
      group: 'C · Temperate',
      mechanism: 'Distinct dry winter and wet SW monsoon summer (P_wdry < P_swet/10); typical across the Indo-Gangetic Plain.',
    };
  }
  if (absLat >= 45 && kmSea < 600) {
    return {
      code: 'Cfb',
      label: 'Marine West Coast',
      group: 'C · Temperate',
      mechanism: 'Year-round prevailing westerlies blowing off a warm boundary current moderate winters and distribute rainfall evenly.',
    };
  }
  return {
    code: estThot >= 22 ? 'Cfa' : 'Cfb',
    label: 'Humid Subtropical / Temperate',
    group: 'C · Temperate',
    mechanism: 'Mild winters (0 °C < T_cold < 18 °C) with year-round moisture from storm tracks or onshore flows.',
    ncertNote: estTcold <= 3 ? 'Beck et al. (2023) use 0 °C as the Temperate/Continental boundary (vs. NCERT Class 11 -3 °C).' : undefined,
  };
}

export function explainPlace(
  lat: number,
  lon: number,
  month: number,
  d: { geodata: GlobeGeodata | null; biomes: BiomeData | null; plates: PlateData | null; rivers: RiverData | null; onLandPolygon?: boolean }
): PlaceExtras {
  const factors: ClimateFactor[] = [];
  const a = Math.abs(lat);
  const en = sampleElevNorm(lat, lon, d.geodata?.elev_grid);
  const ocean = !d.onLandPolygon && en < 0;
  const clampedEn = d.onLandPolygon && en < 0 ? 0.005 : en;
  const mName = MONTH_NAMES[month - 1];

  // 1. Latitude and the pressure belts
  if (a < 10) factors.push({ concept: 'itcz', text: 'Close to the equator: the sun is high all year and the rain belt passes overhead, so it is hot with frequent convectional rain.' });
  else if (a < 25) factors.push({ concept: 'trade-winds', text: 'In the tropics, in the belt of the trade winds. Rain comes mainly when the rain belt swings this way in summer.' });
  else if (a < 36) factors.push({ concept: 'subtropical-high', text: 'Near the subtropical high: sinking, drying air for much of the year, unless a monsoon, the sea or mountains bring moisture.' });
  else if (a < 62) factors.push({ concept: 'westerlies', text: 'In the westerlies: rain-bearing storms arrive from the west, with four clear seasons.' });
  else factors.push({ concept: 'latitude', text: 'High latitude: the sun stays low, winters are long and dark, and summers are short.' });

  // 2. This month's rain belt
  const itcz = getItczLatitude(lon, month);
  if (Math.abs(lat - itcz) < 7 && a < 25) factors.push({ concept: 'itcz', text: `In ${mName} the rain belt (ITCZ) lies about ${Math.round(Math.abs(itcz))}° ${itcz >= 0 ? 'N' : 'S'}, close to here: this is the rainy season.` });

  // 3. Monsoon realm
  // South Asian monsoon box, plus the East Asian monsoon (China, Korea, Japan)
  if ((lat > -2 && lat < 36 && lon > 42 && lon < 125) || (lat >= 20 && lat < 45 && lon >= 105 && lon < 146)) factors.push({ concept: 'monsoon', text: 'Inside the Asian monsoon: the winds reverse with the seasons, and most of the year’s rain falls in a few summer months.' });

  // 4. Height
  if (!ocean && clampedEn > 0.2) factors.push({ concept: 'altitude', text: 'High ground: it is cooler here than the lowlands at the same latitude, about 6.5 °C colder per kilometre of height.' });

  const kmSea = ocean ? 0 : kmToSea(lat, lon, d.geodata);
  // 5. Distance from the sea
  if (!ocean) {
    if (kmSea >= 1000) factors.push({ concept: 'continentality', text: `Far from the sea (very roughly ${Math.round(kmSea / 100) * 100} km): little moisture reaches here, and summers and winters are extreme.` });
    else if (kmSea <= 150) factors.push({ concept: a < 30 ? 'warm-current' : 'westerlies', text: 'Near the coast: the sea evens out the temperature and supplies moisture.' });
  }

  // 6. Cold current offshore
  const cold = COLD_CURRENTS.find((c) => lat >= c.lat[0] && lat <= c.lat[1] && lon >= c.lon[0] && lon <= c.lon[1]);
  if (cold) factors.push({ concept: 'cold-current', text: `The ${cold.name} runs offshore: it chills the air, which gives fog rather than rain, and keeps this coast dry.` });

  // 7. Biome
  const biome = biomeAt(d.biomes, lat, lon);
  if (biome?.biome.num === 13 && !cold && a > 15 && a < 36 && !factors.some((f) => f.concept === 'subtropical-high')) {
    factors.push({ concept: 'rain-shadow', text: 'Dry despite its latitude: look for mountains upwind that wring the moisture out first.' });
  }

  // Plate
  let plate: PlateInfo | null = null;
  const pl = d.plates?.plates.find((p) => inRings(lon, lat, p.rings) || inRings(lon + 360, lat, p.rings) || inRings(lon - 360, lat, p.rings));
  if (pl) {
    plate = { code: pl.code, name: plateName(pl.code) };
    const bs = d.geodata?.tectonic_boundaries;
    if (bs?.length) {
      const own = bs.filter((b) => b.name.includes(pl.code));
      const nb = nearest(own.length ? own : bs, (b) => distToPolylineKm(lat, lon, b.coords as unknown as number[][], true));
      const m = nb ? /^([A-Z]{2})[-\\/]([A-Z]{2})$/.exec(nb.item.name) : null;
      if (nb && m && nb.km < 900) {
        const other = m[1] === pl.code ? m[2] : m[1];
        plate.boundary = { other, otherName: plateName(other), type: nb.item.type, km: nb.km };
      }
    }
  }

  const koppen = classifyKoppen(lat, lon, clampedEn, ocean, kmSea, biome?.biome.num ?? null, Boolean(cold));

  return { factors, biome, plate, river: ocean ? null : nearestRiver(d.rivers, lat, lon, 25), koppen };
}
