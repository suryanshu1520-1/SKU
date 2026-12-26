import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { SOURCES } from '../../src/data/earth-systems/sources';
import {
  DISTRICT_SOURCE_IDS,
  EXCEPTION_PUZZLES,
  TWIN_MEASURES,
  candidates,
  dailyException,
  districtByCode,
  governance,
  inOutline,
  puzzleChart,
  aboutCount,
  sharedWith,
  splitNote,
  stateMiddle,
  twinDifference,
  twinValues,
  type District,
  type DistrictData,
  type StateOutlines,
} from '../../src/data/earth-systems/districts';

const DIR = path.resolve(import.meta.dirname, '../../public/assets/globe');
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'districts.json'), 'utf8')) as DistrictData;
const outlines: StateOutlines = {};
for (const { file } of Object.values(data.meta.states)) Object.assign(outlines, JSON.parse(fs.readFileSync(path.join(DIR, 'districts', `${file}.json`), 'utf8')));
const allAt = (lat: number, lon: number) => candidates(data, lat, lon).filter((d) => inOutline(outlines[d.code], lat, lon));
const by = (name: string, state?: string) => {
  const d = data.districts.filter((x) => x.name === name && (!state || x.state === state));
  assert.equal(d.length, 1, name);
  return d[0];
};

test('every district of every state is present once, with values in range', () => {
  const count = (s: string) => data.districts.filter((d) => d.state === s).length;
  assert.equal(Object.keys(data.meta.states).length, 36);
  assert.deepEqual(['Punjab', 'Odisha', 'Meghalaya', 'Uttar Pradesh', 'Kerala', 'Telangana', 'Rajasthan', 'Delhi'].map(count), [23, 30, 12, 75, 14, 33, 41, 13]);
  assert.equal(new Set(data.districts.map((d) => d.code)).size, data.districts.length);
  assert.equal(data.districts.length, 784);
  assert.equal(Object.keys(outlines).length, 784);
  for (const d of data.districts) {
    for (const v of Object.values(d.health ?? {})) assert.ok(v === null || (v >= 0 && v <= 100), d.name);
    if (d.water) {
      const w = d.water;
      assert.equal(w.safe + w.semi_critical + w.critical + w.over_exploited + w.saline, w.total, `${d.name} blocks add up`);
    }
    if (d.work) assert.ok(d.work.days > 0 && d.work.days <= 150 && d.work.wage > 150 && d.work.wage <= 500, d.name);
    for (const c of d.crops ?? []) assert.ok(c.share >= 0 && c.share <= 100);
    assert.doesNotMatch(d.name, /^[A-Z]{5,}$/, 'no shouting');
  }
});

test('published values survive the build', () => {
  const wkh = by('West Khasi Hills');
  assert.deepEqual([wkh.health?.women_literate, wkh.health?.stunted, wkh.health?.institutional_births], [87.4, 59, 41.7]);
  const punjab = data.districts.filter((d) => d.state === 'Punjab');
  assert.equal(punjab.reduce((s, d) => s + d.water!.total, 0), 153);
  assert.equal(punjab.reduce((s, d) => s + d.water!.over_exploited, 0), 111);
  assert.ok(punjab.every((d) => d.crops!.some((c) => c.name === 'Wheat')), 'wheat is not missing from Punjab');
});

test('jobs, businesses, products and lights match the published tables', () => {
  // From the printed reports, not the spreadsheets the build reads
  const jobs = (n: string) => { const j = by(n).jobs!; return [j.lfpr, j.ur, j.neet]; };
  assert.deepEqual(jobs('Visakhapatnam'), [57.3, 5.8, 25]);
  assert.deepEqual(jobs('Guntur'), [50.4, 5.4, 15.1]);
  const gaya = by('Gaya').firms!;
  assert.deepEqual([gaya.count, gaya.workers, gaya.women], [204329, 285112, 23.7]);
  assert.equal(by('Kangra').firms!.count, 101813);
  assert.equal(by('Prayagraj').firms!.count, 631531);
  assert.ok(data.districts.filter((d) => d.jobs).length > 700 && data.districts.filter((d) => d.firms).length > 700);
  for (const d of data.districts) {
    for (const k of ['lfpr', 'ur', 'neet', 'women'] as const) assert.ok(d.jobs?.[k] == null || (d.jobs[k]! >= 0 && d.jobs[k]! <= 100), d.name);
    if (d.jobs?.with) assert.match(sharedWith(data, d) ?? '', /one figure (for \d+ districts together|together with \S)/, d.name);
    if (d.firms?.count && d.firms.workers) assert.ok(d.firms.workers >= d.firms.count * 0.9, d.name);
    assert.ok(d.lights === null || (d.lights > 0.3 && d.lights < 6), d.name);
    for (const p of d.products ?? []) assert.ok(p.trim().length > 1, d.name);
  }
  // Estimates shared by several districts are the same in each, and stay out of the state's middle
  const j = by('Jaisalmer').jobs!;
  assert.equal(j.lfpr, by('Barmer').jobs!.lfpr);
  assert.match(sharedWith(data, by('Jaisalmer'))!, /Barmer.*Sanchore/);
  const alone = data.districts.filter((d) => d.state === 'Rajasthan' && d.jobs && !d.jobs.with).map((d) => d.jobs!.lfpr!).sort((a, b) => a - b);
  assert.ok(stateMiddle(data, 'Rajasthan', 'lfpr')! >= alone[0] && stateMiddle(data, 'Rajasthan', 'lfpr')! <= alone[alone.length - 1]);
  assert.match(splitNote(data, by('Jodhpur')) ?? '', /December 2024/);
  assert.equal(by('Jodhpur').jobs, null);
  assert.equal(aboutCount(204329), 'about 2 lakh');
  assert.equal(aboutCount(29434), 'about 29,000');
});

test('a tap finds the right district, and borders never overlap', () => {
  const places: [number, number, string][] = [
    [30.245, 75.844, 'Sangrur'], [30.53, 75.88, 'Malerkotla'], [25.57, 91.88, 'East Khasi Hills'], [20.27, 85.84, 'Khordha'],
    [12.97, 77.59, 'Bengaluru Urban'], [26.85, 80.95, 'Lucknow'], [9.93, 76.27, 'Ernakulam'], [23.03, 72.58, 'Ahmedabad'],
    [22.57, 88.36, 'Kolkata'], [18.52, 73.86, 'Pune'], [26.14, 91.74, 'Kamrup Metro'], [34.15, 77.58, 'Leh'], [11.67, 92.73, 'South Andaman'],
    [27.33, 88.61, 'Gangtok'], [17.69, 83.22, 'Visakhapatnam'], [8.52, 76.94, 'Thiruvananthapuram'], [25.6, 85.13, 'Patna'],
  ];
  for (const [lat, lon, name] of places) assert.deepEqual(allAt(lat, lon).map((d) => d.name), [name]);
  assert.equal(allAt(28.613, 77.209)[0]?.state, 'Delhi');
  assert.deepEqual(allAt(27.7, 85.32), [], 'Kathmandu');
  assert.deepEqual(allAt(11.7, 75.54), [], 'Mahe is not Puducherry');
  for (const d of data.districts) assert.ok(allAt(d.at[0], d.at[1]).includes(d), `${d.name} contains its own centre`);
  let hits = 0;
  const overlaps: string[] = [];
  for (let lat = 6.8; lat < 37; lat += 0.071)
    for (let lon = 68.1; lon < 97.4; lon += 0.073) {
      const n = allAt(lat, lon);
      hits += n.length > 0 ? 1 : 0;
      if (n.length > 1) overlaps.push(n.map((d) => d.name).join('/'));
    }
  assert.ok(hits > 50000, `${hits}`);
  assert.ok(overlaps.length <= hits / 500, `${overlaps.length} overlapping points of ${hits}: ${[...new Set(overlaps)].join(', ')}`);
});

test('divided and redrawn districts carry a note and no borrowed numbers', () => {
  for (const d of data.districts) {
    const note = splitNote(data, d);
    if (d.gaps) {
      assert.match(note ?? '', /no figure of its own/, d.name);
      for (const k of d.gaps) assert.equal(d[k], null, `${d.name} ${k}`);
      assert.ok(d.cut_from!.every((c) => districtByCode(data, c)));
    }
    for (const k of d.dropped ?? []) {
      assert.equal(d[k], null, `${d.name} ${k}`);
      assert.ok(note, d.name);
    }
    if (d.also_covers?.health) assert.match(note ?? '', /older, larger/, d.name);
    if (d.also_covers?.health || d.also_covers?.water || !d.health) assert.equal(d.twins.length, 0, d.name);
    if (note) assert.doesNotMatch(note, /undefined| {2}|from \.|before {1,2}w/, `${d.name}: ${note}`);
  }
  for (const n of ['Malerkotla', 'Eastern West Khasi Hills', 'Maihar', 'Vijayanagara']) assert.equal(by(n).health, null, n);
  for (const n of ['Sangrur', 'West Khasi Hills', 'Rewa']) assert.match(splitNote(data, by(n)) ?? '', /older, larger/);
  assert.match(splitNote(data, by('Guntur')) ?? '', /over half its old area/);
  assert.equal(splitNote(data, by('Kalahandi')), null);
  assert.equal(splitNote(data, by('Lucknow')), null);
  // Code 766 was Itanagar in the MGNREGA table's edition and is Mauganj now
  assert.equal(by('Mauganj').work, null);
});

test('state middle is a true median, and absent where too few districts have a value', () => {
  const v = data.districts.filter((d) => d.state === 'Meghalaya' && d.health).map((d) => d.health!.stunted!).sort((a, b) => a - b);
  assert.equal(v.length, 11);
  assert.equal(stateMiddle(data, 'Meghalaya', 'stunted'), v[5]);
  assert.equal(stateMiddle(data, 'Goa', 'stunted'), null);
  assert.equal(stateMiddle(data, 'Chandigarh', 'days'), null);
});

test('look-alikes are in other states, nearest first, with a named difference', () => {
  assert.equal(data.districts.filter((d) => d.twins.length === 3).length, data.meta.twin_pool);
  for (const d of data.districts) {
    if (!d.twins.length) continue;
    const mine = twinValues(d);
    assert.ok(mine);
    let last = 0;
    for (const { code, gap } of d.twins) {
      const t = districtByCode(data, code)!;
      assert.notEqual(t.state, d.state);
      assert.ok(gap >= last);
      last = gap;
      const theirs = twinValues(t)!;
      const rms = Math.sqrt(mine.reduce((s, x, i) => s + ((x - theirs[i]) / data.meta.spread[i]) ** 2, 0) / TWIN_MEASURES.length);
      assert.ok(Math.abs(rms - gap) < 0.02, `${d.name} / ${t.name}: ${rms} vs ${gap}`);
      assert.ok(TWIN_MEASURES.includes(twinDifference(data, d, t)!.measure));
    }
  }
});

test('government lines follow the two Schedules', () => {
  for (const d of data.districts) {
    const g = governance(d);
    assert.ok(SOURCES[g.source_id], g.source_id);
    if (d.state === 'Meghalaya') assert.match(g.text, /Sixth Schedule/);
    if (d.state === 'Punjab') assert.match(g.text, /no Scheduled Areas/);
  }
  const has = (n: string, r: RegExp, state?: string) => assert.match(governance(by(n, state)).text, r, n);
  has('Malkangiri', /whole district/);
  has('Kalahandi', /Part of it/);
  has('Khunti', /whole district/);
  has('Banswara', /whole district/);
  has('Dhar', /Sardarpur/);
  has('Dangs', /whole district/);
  has('Kokrajhar', /Bodoland/);
  has('Siaha', /Mara/);
  has('Kohima', /371A/);
  has('Bilaspur', /Kota revenue circle/, 'Chhattisgarh');
  has('Bilaspur', /No part/, 'Himachal Pradesh');
  has('Hyderabad', /No part/);
  has('Alluri Sitharama Raju', /do not say how much/);
});

test('each puzzle’s answer really is the furthest from the line', () => {
  const residual = (d: District, chart: 'literacy_stunting' | 'punjab_rice_water') => {
    const c = puzzleChart(data, chart);
    const p = c.xy(d);
    return p ? p[1] - (c.intercept + c.slope * p[0]) : null;
  };
  for (const p of EXCEPTION_PUZZLES) {
    assert.ok(p.choices.includes(p.answer));
    const r = p.choices.map((c) => [c, residual(districtByCode(data, c)!, p.chart)] as const);
    assert.ok(r.every(([, v]) => v !== null), p.id);
    assert.equal([...r].sort((a, b) => Math.abs(b[1]!) - Math.abs(a[1]!))[0][0], p.answer, `${p.id}: ${JSON.stringify(r)}`);
    for (const id of p.source_ids) assert.ok(SOURCES[id]?.url, id);
  }
  // The strong claims in the text
  const { points, slope, intercept } = data.meta.literacy_stunting;
  assert.equal(points.length / 2, 706);
  const all: number[] = [];
  for (let i = 0; i < points.length; i += 2) all.push(points[i + 1] - intercept - slope * points[i]);
  assert.ok(Math.abs(Math.max(...all) - residual(by('West Khasi Hills'), 'literacy_stunting')!) < 1e-9);
  const jag = by('Jagatsinghpur');
  assert.equal(Math.round(intercept + slope * jag.health!.women_literate!), 29);
  const muk = residual(by('Sri Muktsar Sahib'), 'punjab_rice_water')!;
  for (const d of data.districts.filter((x) => x.state === 'Punjab')) assert.ok(residual(d, 'punjab_rice_water')! >= muk, d.name);
  assert.equal(new Set([0, 1, 2].map((n) => dailyException(new Date(2026, 11, 23 + n)))).size, 3);
});

test('district sources resolve', () => {
  for (const id of DISTRICT_SOURCE_IDS) assert.ok(SOURCES[id]?.url?.startsWith('https://'), id);
});
