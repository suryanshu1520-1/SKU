import type { DistrictData } from '../../data/earth-systems/districts';
import type { GlobeLabel } from './globeLenses';

/** Crops in the district table that have an explainer to open, as the table spells them. */
const EXPLAINER: Record<string, string> = {
  Rice: 'crop-rice',
  Wheat: 'crop-wheat',
  Soyabean: 'crop-soybean',
  Cotton: 'crop-cotton',
  Bajra: 'crop-bajra',
  Sugarcane: 'crop-sugarcane',
  Coconut: 'crop-coconut',
  Jowar: 'crop-jowar',
  Ragi: 'crop-ragi',
  Jute: 'crop-jute',
  'Black Pepper': 'crop-black-pepper',
};

/** Each crop named on the district with the most land under it. */
export function cropPins(data: DistrictData): GlobeLabel[] {
  const taken = new Set<string>();
  return Object.entries(EXPLAINER).flatMap(([crop, conceptId], i) => {
    let most = 0;
    let top = null;
    for (const d of data.districts) {
      const ha = d.crops?.find((c) => c.name === crop)?.ha ?? 0;
      if (ha > most) [most, top] = [ha, d];
    }
    if (!top) return [];
    // Two crops can share a district: set the second a little south, so both can be read close up
    const shared = taken.has(top.name);
    taken.add(top.name);
    return [
      {
        key: `crop-${crop}`,
        text: `${crop === 'Soyabean' ? 'Soybean' : crop}: ${top.name}`,
        lat: top.at[0] - (shared ? 0.5 : 0),
        lon: top.at[1],
        kind: 'feature' as const,
        conceptId,
        swatch: '#9bd36a',
        priority: 900 - i,
      },
    ];
  });
}
