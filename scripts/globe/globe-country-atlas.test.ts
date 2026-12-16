import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { COUNTRY_ATLAS } from '../../src/data/earth-systems/country-atlas';
import { BLOCS, UNSHADED_MEMBERS } from '../../src/components/globe/globeBlocs';

const atlas = JSON.parse(fs.readFileSync(path.resolve('public/assets/globe/atlas.json'), 'utf-8')) as {
  countries: { iso3: string; name: string; rings: number[][] }[];
};
const known = new Set(atlas.countries.map((c) => c.iso3));

function bbox(iso3: string) {
  const c = atlas.countries.find((x) => x.iso3 === iso3)!;
  let [a, b, d, e] = [90, -90, 180, -180];
  for (const r of c.rings)
    for (let i = 0; i < r.length; i += 2) {
      d = Math.min(d, r[i]);
      e = Math.max(e, r[i]);
      a = Math.min(a, r[i + 1]);
      b = Math.max(b, r[i + 1]);
    }
  return { latMin: a, latMax: b, lonMin: d, lonMax: e };
}

test('India and all 11 ASEAN members have an atlas dossier', () => {
  const asean = BLOCS.find((b) => b.key === 'asean')!.members;
  const have = new Set(COUNTRY_ATLAS.map((c) => c.iso3));
  for (const iso of ['IND', ...asean]) assert.ok(have.has(iso), `missing ${iso}`);
  assert.equal(asean.length, 11);
});

test('every trade partner and grouping member is a country on the map', () => {
  for (const c of COUNTRY_ATLAS) {
    assert.ok(known.has(c.iso3), c.iso3);
    for (const iso of [...c.sellsTo, ...c.buysFrom]) assert.ok(known.has(iso), `${c.iso3} partner ${iso}`);
    assert.ok(!c.sellsTo.includes(c.iso3) && !c.buysFrom.includes(c.iso3), `${c.iso3} trades with itself`);
  }
  for (const b of BLOCS)
    for (const iso of b.members) assert.ok(known.has(iso) || UNSHADED_MEMBERS[iso], `${b.key} member ${iso}`);
  for (const iso of Object.keys(UNSHADED_MEMBERS)) assert.ok(!known.has(iso), `${iso} is on the map now: shade it`);
});

test('every on-land producing place sits inside (or just off) its own country', () => {
  // Offshore fields, the Timor Sea and imported-water sources are allowed a wider margin
  const offshore = /field|offshore|sea|mumbai high|basin|lng|johor river|natuna|bach ho|malampaya|yadana|shwe|bayu|sunrise|erawan/i;
  for (const c of COUNTRY_ATLAS) {
    const bb = bbox(c.iso3);
    for (const p of [...c.grows.flatMap((g) => g.where), ...c.resources.flatMap((r) => r.where), c.capital]) {
      const m = offshore.test(p.name) ? 4 : 0.6;
      assert.ok(
        p.lat >= bb.latMin - m && p.lat <= bb.latMax + m && p.lon >= bb.lonMin - m && p.lon <= bb.lonMax + m,
        `${c.iso3}: ${p.name} (${p.lat}, ${p.lon}) is outside the country`
      );
    }
  }
});

test('dossiers carry no dollar values or percentages (draft content is qualitative)', () => {
  const text = JSON.stringify(COUNTRY_ATLAS);
  assert.ok(!/\$\s?\d|US\$|\d+(\.\d+)?\s?%/.test(text), 'found a figure that needs a source');
});
