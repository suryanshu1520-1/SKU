import { getItczLatitude, getMonsoonPhase, type WindVectorSample } from './geoMath';

export interface ClimatologicalParticleSample extends WindVectorSample {
  regime: 'somali_jet' | 'sw_monsoon' | 'ne_monsoon' | 'trade_winds' | 'westerlies' | 'polar_easterlies' | 'enso_walker_anomaly';
  speedMs: number;
}

/**
 * Generates a dense monthly climatological wind vector grid calibrated to:
 *  1. Seasonal ITCZ migration (getItczLatitude)
 *  2. Cross-equatorial Somali / Findlater Low-Level Jet (June–Sept peaking 14–18 m/s off Somalia/Arabian Sea)
 *  3. East & South Asian monsoon winter/summer thermal reversal
 *  4. Southern Ocean Roaring Forties (~40°–60°S westerlies)
 *  5. Pacific Walker Circulation sensitivity to ENSO (El Niño slackens/reverses Central-East Pacific trades)
 */
export function generateMonthlyClimatologyField(
  month: number,
  ensoPhase: 'neutral' | 'el_nino' | 'la_nina' = 'neutral'
): ClimatologicalParticleSample[] {
  const out: ClimatologicalParticleSample[] = [];
  const monsoon = getMonsoonPhase(month);
  const clampedMonth = ((Math.round(month) - 1 + 12) % 12) + 1;

  for (let lat = -72; lat <= 72; lat += 12) {
    const lonStep = Math.abs(lat) > 55 ? 20 : 15;
    for (let lon = -172; lon <= 172; lon += lonStep) {
      const itcz = getItczLatitude(lon, clampedMonth);
      const relLat = lat - itcz;

      // 1. Somali / Findlater Cross-Equatorial Jet (Jun–Sep: 2°S..18°N, 42°E..72°E)
      if (monsoon === 'SW Summer Monsoon' && lat >= -4 && lat <= 20 && lon >= 42 && lon <= 72) {
        out.push({
          lat,
          lon,
          bearingDeg: 42, // strong SW -> NE jet across Arabian Sea
          belt: 'monsoon_sw',
          regime: 'somali_jet',
          strength: 1.48,
          speedMs: 15.5,
        });
        continue;
      }

      // 2. South & East Asian Monsoon Domain (0..30°N, 65°E..132°E)
      if (lat >= 0 && lat <= 30 && lon >= 65 && lon <= 132) {
        if (monsoon === 'SW Summer Monsoon') {
          out.push({
            lat,
            lon,
            bearingDeg: lon > 102 ? 25 : 48, // Bay of Bengal curves SE/S toward Ganga plain
            belt: 'monsoon_sw',
            regime: 'sw_monsoon',
            strength: 1.32,
            speedMs: 11.8,
          });
          continue;
        }
        if (monsoon === 'NE Winter Monsoon') {
          out.push({
            lat,
            lon,
            bearingDeg: 225, // NE -> SW continental outflow
            belt: 'monsoon_ne',
            regime: 'ne_monsoon',
            strength: 1.05,
            speedMs: 8.4,
          });
          continue;
        }
      }

      // 3. Central–East Equatorial Pacific ENSO Modulation (-12°..+12°, -175°..-85°)
      if (Math.abs(lat) <= 12 && lon >= -175 && lon <= -85 && ensoPhase !== 'neutral') {
        if (ensoPhase === 'el_nino') {
          out.push({
            lat,
            lon,
            bearingDeg: 95, // relaxed / westerly burst toward South America
            belt: 'trade',
            regime: 'enso_walker_anomaly',
            strength: 0.78,
            speedMs: 5.5,
          });
          continue;
        }
        out.push({
          lat,
          lon,
          bearingDeg: 268, // intensified La Niña Walker trades
          belt: 'trade',
          regime: 'trade_winds',
          strength: 1.35,
          speedMs: 12.2,
        });
        continue;
      }

      // 4. Polar Easterlies (|lat| >= 60°)
      if (Math.abs(lat) >= 60) {
        out.push({
          lat,
          lon,
          bearingDeg: lat > 0 ? 235 : 305,
          belt: 'polar',
          regime: 'polar_easterlies',
          strength: 0.92,
          speedMs: 9.0,
        });
        continue;
      }

      // 5. Mid-Latitude Westerlies / Roaring Forties (32°..59°)
      if (Math.abs(lat) >= 32) {
        const southernRoaring = lat < -38 && lat > -58;
        out.push({
          lat,
          lon,
          bearingDeg: lat > 0 ? 78 : 102,
          belt: 'westerly',
          regime: 'westerlies',
          strength: southernRoaring ? 1.42 : 1.15,
          speedMs: southernRoaring ? 14.8 : 10.6,
        });
        continue;
      }

      // 6. Tropical Trade Winds converging cleanly into shifted ITCZ
      if (relLat > 0) {
        out.push({
          lat,
          lon,
          bearingDeg: 222, // NE Trades toward SW
          belt: 'trade',
          regime: 'trade_winds',
          strength: 1.0,
          speedMs: 7.8,
        });
      } else {
        out.push({
          lat,
          lon,
          bearingDeg: lat > 0 ? 45 : 318, // Cross-equatorial curve (SE -> SW when lat > 0)
          belt: lat > 0 ? 'monsoon_sw' : 'trade',
          regime: 'trade_winds',
          strength: 1.04,
          speedMs: 8.2,
        });
      }
    }
  }

  return out;
}
