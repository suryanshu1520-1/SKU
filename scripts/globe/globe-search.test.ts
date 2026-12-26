import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { buildSearchIndex, searchGlobe } from '../../src/components/globe/GlobeSearch';
import { loadAtlas } from '../../src/components/globe/globeAtlas';
import { loadPlates } from '../../src/components/globe/globeClimate';
import { setPlateNames } from '../../src/components/globe/globeConcepts';
import { loadRivers } from '../../src/components/globe/globeRivers';
import { JUMPS } from '../../src/components/globe/globeTopics';
import { loadDistrictNames, loadDistricts } from '../../src/data/earth-systems/districts';
import { PHENOMENA_CATALOGUE } from '../../src/data/earth-systems/phenomenaCatalogue';

// Serve /assets/* from public/ so the browser loaders run unchanged
const PUBLIC = path.join(process.cwd(), 'public');
globalThis.fetch = (async (url: string) => {
  const body = fs.readFileSync(path.join(PUBLIC, String(url).replace(/^\//, '')), 'utf8');
  return { ok: true, status: 200, json: async () => JSON.parse(body) } as Response;
}) as typeof fetch;

const plates = await loadPlates();
setPlateNames(Object.fromEntries(plates.plates.map((p) => [p.code, p.name])));
const names = await loadDistrictNames();
const index = buildSearchIndex(await loadAtlas(), await loadRivers(), true, PHENOMENA_CATALOGUE, names);
const first = (q: string) => {
  const h = searchGlobe(index, q)[0];
  return h && `${h.kind}: ${h.title}`;
};

test('districts: all 784 names are there and match the full file', async () => {
  const { districts } = await loadDistricts();
  assert.equal(names.length, 784);
  const full = new Map(districts.map((d) => [`${d.name}|${d.state}`, d]));
  assert.equal(full.size, 784);
  for (const [name, state, lat, lon] of names) {
    const d = full.get(`${name}|${state}`);
    assert.ok(d, `${name}, ${state}`);
    assert.ok(Math.abs(d.at[0] - lat) <= 0.0051 && Math.abs(d.at[1] - lon) <= 0.0051, name);
  }
  assert.equal(index.filter((h) => h.kind === 'district').length, 784);
  for (const [name, state] of names) assert.ok(searchGlobe(index, `${name} district ${state}`).some((h) => h.kind === 'district' && h.title === name && h.sub === state), `${name}, ${state}`);
});

test('everyday words find the right thing first', () => {
  const expected: Record<string, string> = {
    'chennai winter rain': 'view: Chennai’s winter rain',
    'winter rain chennai': 'view: Chennai’s winter rain',
    'Why does Chennai rain in November?': 'view: Chennai’s winter rain',
    'black soil': 'view: Black soil',
    'el nino monsoon': 'view: El Niño and the monsoon',
    'partition': 'view: Partition, 1947',
    jaisalmer: 'district: Jaisalmer',
    ganga: 'river: Ganga',
    ganges: 'river: Ganga',
    'river ganga': 'river: Ganga',
    cauvery: 'river: Kaveri',
    kaveri: 'river: Kaveri',
    bombay: 'city: Mumbai',
    madras: 'city: Chennai',
    calcutta: 'city: Kolkata',
    benares: 'city: Varanasi',
    banaras: 'city: Varanasi',
    peking: 'city: Beijing',
    burma: 'country: Myanmar',
    ceylon: 'country: Sri Lanka',
    persia: 'country: Iran',
    india: 'country: India',
    sahara: 'landform: Sahara',
    'thar desert': 'landform: Thar Desert',
    everest: 'landform: Mount Everest',
    tromso: 'city: Tromsø',
    'lake victoria': 'lake: Nyanza',
    'ahmednagar district': 'district: Ahilyanagar (Ahmednagar)',
    'bilaspur himachal': 'district: Bilaspur',
    godavari: 'river: Godavari',
  };
  for (const [q, want] of Object.entries(expected)) assert.equal(first(q), want, q);
  assert.equal(searchGlobe(index, 'Mohenjo-daro')[0]?.title, 'Mohenjo-daro');
  assert.equal(searchGlobe(index, 'mohenjodaro')[0]?.title, 'Mohenjo-daro');
  // A filler word on its own is the start of a name
  assert.ok(searchGlobe(index, 'in').some((h) => h.title === 'India'));
});

test('a town leads the district of the same name, unless "district" is typed', () => {
  const both = searchGlobe(index, 'chennai');
  assert.equal(both[0].kind, 'city');
  assert.ok(both.some((h) => h.kind === 'district' && h.title === 'Chennai'));
  assert.equal(first('chennai district'), 'district: Chennai');
  assert.equal(first('district varanasi'), 'district: Varanasi');
});

test('every jump is found by its own title, with its topic as the tag', () => {
  for (const j of JUMPS) assert.ok(searchGlobe(index, j.title).slice(0, 3).some((h) => h.kind === 'view' && h.id === j.id), j.title);
  assert.equal(searchGlobe(index, 'black soil')[0].tag, 'Soil & plants');
  assert.equal(searchGlobe(index, 'measure a distance')[0].tag, 'Map tools');
});

test('one slip is forgiven, two are not, and nonsense finds nothing', () => {
  assert.equal(first('jaisalmir'), 'district: Jaisalmer');
  assert.equal(first('jaisalmr'), 'district: Jaisalmer');
  assert.equal(first('jaissalmer'), 'district: Jaisalmer');
  assert.equal(first('jaislamer'), 'district: Jaisalmer');
  assert.equal(first('chenai winter rain'), 'view: Chennai’s winter rain');
  assert.equal(first('jeisalmir'), undefined);
  assert.equal(first('qqzzxx'), undefined);
  assert.deepEqual(searchGlobe(index, '  '), []);
  assert.deepEqual(searchGlobe(index, '?!'), []);
});

test('coordinates go to the point', () => {
  const [h] = searchGlobe(index, '12.97, 77.59');
  assert.deepEqual([h.kind, h.lat, h.lon], ['coord', 12.97, 77.59]);
  assert.equal(searchGlobe(index, '33.9 S, 18.4 E')[0].lat, -33.9);
});

test('a keystroke stays under 8 ms on 9,000 entries', () => {
  const big = [...index, ...index].slice(0, 9000);
  assert.equal(big.length, 9000);
  for (const q of ['a', 'in', 'chennai winter rain', 'jaisalmir', 'qqzzxx']) {
    searchGlobe(big, q);
    const runs = Array.from({ length: 15 }, () => {
      const t = performance.now();
      searchGlobe(big, q);
      return performance.now() - t;
    }).sort((a, b) => a - b);
    assert.ok(runs[7] < 8, `“${q}” took ${runs[7].toFixed(1)} ms`);
  }
});
