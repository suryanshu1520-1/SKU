import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { SOURCES } from '../../src/data/earth-systems/sources';
import { COUNTRY_ATLAS } from '../../src/data/earth-systems/country-atlas';
import { COUNTRY_INDICATORS_BY_ISO3 } from '../../src/data/earth-systems/countryIndicators';
import {
  COUNTRY_NUMBERS,
  TRADE_SOURCE_ID,
  WORLD_BANK_SOURCE_ID,
  fmtBillions,
  fmtNumber,
  fmtShare,
  type CountryEconomyData,
} from '../../src/data/earth-systems/countryEconomy';

const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../public/assets/globe', f), 'utf8')) as T;
const data = read<CountryEconomyData>('countries.json');
const atlas = read<{ countries: { iso3: string }[] }>('atlas.json');

test('every country with figures is on the map, and shares add up', () => {
  const known = new Set(atlas.countries.map((c) => c.iso3));
  assert.ok(Object.keys(data.countries).length > 190);
  for (const [iso, c] of Object.entries(data.countries)) {
    assert.ok(known.has(iso), iso);
    assert.ok(c.name);
    for (const t of [c.sells, c.buys]) {
      if (!t) continue;
      for (const list of [t.with, t.goods]) {
        assert.ok(list.length > 0 && list.length <= 8, iso);
        assert.ok(list.reduce((s, [, v]) => s + v, 0) <= 100.5, iso);
        list.forEach(([, v], i) => assert.ok(v >= 0 && (i === 0 || v <= list[i - 1][1]), `${iso} is biggest first`));
      }
      for (const [k] of t.with) {
        assert.notEqual(k, iso, `${iso} trades with itself`);
        assert.ok(data.meta.names[k], `${k} has a name`);
      }
    }
  }
});

test('world exports and imports balance, and India looks like India', () => {
  const total = (side: 'sells' | 'buys') => Object.values(data.countries).reduce((s, c) => s + (c[side]?.bn ?? 0), 0);
  assert.ok(Math.abs(total('sells') / total('buys') - 1) < 0.03);
  assert.ok(total('sells') > data.meta.world_trade_bn * 0.96);
  const ind = data.countries.IND;
  assert.equal(ind.sells!.with[0][0], 'USA');
  assert.equal(ind.buys!.with[0][0], 'CHN');
  assert.equal(ind.buys!.goods[0][0], 'crude oil');
});

test('World Bank values agree with the checked 36-country file', () => {
  let n = 0;
  for (const [iso, c] of Object.entries(COUNTRY_INDICATORS_BY_ISO3))
    for (const [code, ind] of Object.entries(c.indicators)) {
      const v = data.countries[iso]?.wb?.[code];
      if (!v || ind.value === null) continue;
      n++;
      assert.equal(v[1], ind.year, `${iso} ${code}`);
      assert.ok(Math.abs(v[0] - ind.value) <= Math.max(0.06, Math.abs(ind.value) * 0.001), `${iso} ${code}`);
    }
  assert.ok(n > 180, `${n}`);
  for (const c of Object.values(data.countries)) for (const [code, [v, y]] of Object.entries(c.wb ?? {})) {
    assert.ok(COUNTRY_NUMBERS.some((x) => x.code === code) && y >= 2015 && y <= 2026);
    if (code === 'SI.POV.GINI') assert.ok(v > 15 && v < 70);
  }
});

test('atlas countries have partners, sources resolve, and numbers read plainly', () => {
  for (const c of COUNTRY_ATLAS) assert.ok(data.countries[c.iso3]?.sells && data.countries[c.iso3]?.buys, c.name);
  for (const id of [TRADE_SOURCE_ID, WORLD_BANK_SOURCE_ID]) assert.ok(SOURCES[id]?.url?.startsWith('https://') && SOURCES[id].licence_class === 'cc_by', id);
  assert.equal(fmtBillions(3610), 'US$3.61 trillion');
  assert.equal(fmtBillions(0.0888), 'US$89 million');
  assert.equal(fmtShare(0.4), 'under 1%');
  assert.equal(fmtNumber(1463865525, 'people'), '1.46 billion');
});
