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

export interface PlaceExtras {
  factors: ClimateFactor[];
  biome: { biome: BiomeDef; ecoregion: string; realm: string } | null;
  plate: PlateInfo | null;
  river: { river: RiverRec; km: number } | null;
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

export function explainPlace(
  lat: number,
  lon: number,
  month: number,
  d: { geodata: GlobeGeodata | null; biomes: BiomeData | null; plates: PlateData | null; rivers: RiverData | null }
): PlaceExtras {
  const factors: ClimateFactor[] = [];
  const a = Math.abs(lat);
  const en = sampleElevNorm(lat, lon, d.geodata?.elev_grid);
  const ocean = en < 0;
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
  if (!ocean && en > 0.2) factors.push({ concept: 'altitude', text: 'High ground: it is cooler here than the lowlands at the same latitude, about 6.5 °C colder per kilometre of height.' });

  // 5. Distance from the sea
  if (!ocean) {
    const km = kmToSea(lat, lon, d.geodata);
    if (km >= 1000) factors.push({ concept: 'continentality', text: `Far from the sea (very roughly ${Math.round(km / 100) * 100} km): little moisture reaches here, and summers and winters are extreme.` });
    else if (km <= 150) factors.push({ concept: a < 30 ? 'warm-current' : 'westerlies', text: 'Near the coast: the sea evens out the temperature and supplies moisture.' });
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

  return { factors, biome, plate, river: ocean ? null : nearestRiver(d.rivers, lat, lon, 25) };
}
