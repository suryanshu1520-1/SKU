import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import type { GlobeGeodata } from '../../src/components/globe/geoMath.ts';
import {
  DEFAULT_MAP_LAYERS,
  buildAtlasLabels,
  readPlace,
  type Atlas,
} from '../../src/components/globe/globeAtlas.ts';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const atlas = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/assets/globe/atlas.json'), 'utf-8')) as Atlas;
const geodata = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'public/assets/globe/globe_geodata.json'), 'utf-8')
) as GlobeGeodata;

const fact = (r: ReturnType<typeof readPlace>, label: string) =>
  r.sections.flatMap((s) => s.facts).find((f) => f.label === label)?.text ?? '';

test('atlas: India is drawn from the India point-of-view boundary', () => {
  const india = atlas.countries.find((c) => c.iso3 === 'IND');
  assert.ok(india, 'India polygon missing');
  const lats = india.rings.flatMap((r) => r.filter((_, i) => i % 2 === 1));
  assert.ok(Math.max(...lats) > 36.5, 'India outline must include the full north of Jammu & Kashmir and Ladakh');
  assert.equal(atlas.states.length, 36, 'expected 28 states and 8 union territories');
});

test('place reader: Uttar Pradesh plain in July', () => {
  const r = readPlace(27.1, 81.6, 7, atlas, geodata);
  assert.equal(r.countryIso3, 'IND');
  assert.equal(r.title, 'Uttar Pradesh');
  assert.match(fact(r, 'Winds'), /south-west monsoon/);
  assert.match(fact(r, 'River'), /Ganges|Ghaghara|Gandak|Rapti/);
  assert.ok(r.chains.length > 0, 'chains should run through the Gangetic plain');
});

test('place reader: Arabian Sea in July is monsoon, not trade winds', () => {
  const r = readPlace(8.8, 59.3, 7, atlas, geodata);
  assert.equal(r.isOcean, true);
  assert.match(fact(r, 'Winds'), /south-west monsoon/);
});

test('place reader: Aksai Chin and Gilgit read as India (Ladakh)', () => {
  for (const [lat, lon] of [
    [35.2, 79.2],
    [35.9, 74.3],
  ] as const) {
    const r = readPlace(lat, lon, 1, atlas, geodata);
    assert.equal(r.countryIso3, 'IND', `${lat},${lon} should be India`);
  }
});

test('place reader: central Sahara sits under the subtropical high, far from the monsoon', () => {
  const r = readPlace(24, 12, 1, atlas, geodata);
  assert.match(fact(r, 'Winds'), /trade winds|subtropical high/);
  assert.ok(r.notHere.some((n) => /monsoon/.test(n)));
});

test('atlas labels: unique keys and zoom-banded cities', () => {
  const labels = buildAtlasLabels(atlas, { ...DEFAULT_MAP_LAYERS, graticule: true });
  const keys = new Set(labels.map((l) => l.key));
  assert.equal(keys.size, labels.length, 'label keys must be unique');
  const delhi = labels.find((l) => l.kind === 'city' && l.text === 'New Delhi');
  assert.ok(delhi, 'New Delhi label missing');
  assert.equal(delhi.capital, 1);
});

test('place reader: Bohai is a shallow shelf sea under the East Asian summer monsoon', () => {
  const r = readPlace(37.7, 119.4, 7, atlas, geodata);
  assert.match(fact(r, 'Height'), /Shallow sea/);
  assert.match(fact(r, 'Winds'), /East Asian summer monsoon/);
  assert.ok(r.chains.some((c) => /Yellow/.test(c.name)), 'the Yellow River chain should be found at its delta');
});
