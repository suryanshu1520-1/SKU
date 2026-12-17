import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { CONCEPT_TERMS, findConceptTerms } from '../../src/components/globe/conceptLinks';
import { getConcept } from '../../src/components/globe/globeConcepts';
import { usdaClass, phWord } from '../../src/components/globe/globeSoil';
import { erasAt, formatSpan, loadPlaceHistory, tToYear, wikipediaUrl, yearToT } from '../../src/components/globe/globeHistory';

const ROOT = path.resolve(import.meta.dirname, '../..');

test('every linked term opens an explainer that carries a source', () => {
  for (const [pattern, id] of CONCEPT_TERMS) {
    const c = getConcept(id);
    assert.ok(c, `${pattern} -> ${id} resolves`);
    assert.ok(c.sources && c.sources.length > 0, `${id} lists a source a student can check`);
    for (const s of c.sources) assert.ok(s.url?.startsWith('https://'), `${id}: ${s.title} links out`);
  }
});

test('adiabatic subsidence and its cousins become links, first mention only', () => {
  const text = 'Dried air subsides and warms at the dry adiabatic rate, adiabatic again, leaving the plateau in rain shadow.';
  const ids = findConceptTerms(text).map((m) => m.id);
  assert.deepEqual(ids, ['subsidence', 'adiabatic', 'rain-shadow']);
  assert.deepEqual(findConceptTerms('Adiabatic subsidence under the subtropical high').map((m) => m.id), ['subsidence', 'subtropical-high']);
  // The explainer does not link to itself
  assert.deepEqual(findConceptTerms('Sinking air warms adiabatically.', 'subsidence').map((m) => m.id), ['adiabatic']);
  // Land subsidence in geology is not the weather term
  assert.deepEqual(findConceptTerms('Darwin subsidence of coral atolls').map((m) => m.id), []);
});

test('USDA texture rules match the textbook corners of the triangle', () => {
  assert.equal(usdaClass(5, 92, 3), 12, 'sand');
  assert.equal(usdaClass(60, 20, 20), 1, 'clay');
  assert.equal(usdaClass(18, 40, 42), 7, 'loam');
  assert.equal(usdaClass(5, 10, 85), 10, 'silt');
  assert.equal(usdaClass(30, 35, 35), 4, 'clay loam');
  assert.equal(usdaClass(10, 65, 25), 9, 'sandy loam');
  assert.equal(phWord(5.0), 'strongly acid');
  assert.equal(phWord(7.0), 'neutral');
  assert.equal(phWord(8.0), 'alkaline');
});

test('soil rasters and legend are baked with their source', () => {
  const dir = path.join(ROOT, 'public/assets/globe/soil');
  const legend = JSON.parse(fs.readFileSync(path.join(dir, 'soil.json'), 'utf8'));
  assert.equal(legend.usda.length, 12);
  assert.equal(legend.wrb.length, 30);
  assert.equal(legend.depths.length, 6);
  assert.match(legend.source.url, /doi\.org\/10\.5194\/soil-7-217-2021/);
  assert.equal(legend.source.licence, 'CC BY 4.0');
  for (const f of ['classes.png', 'chem.png', ...legend.depths.map((_: string, k: number) => `texture_d${k}.png`)]) {
    assert.ok(fs.statSync(path.join(dir, f)).size > 50_000, `${f} present`);
  }
});

test('timeline scale round-trips and gives recent centuries room', () => {
  for (const y of [-3400, -500, 0, 1200, 1757, 1947, 2024]) assert.ok(Math.abs(tToYear(yearToT(y)) - y) <= 3, `${y}`);
  assert.ok(yearToT(1500) > 0.6, 'the last 500 years get more than a third of the slider');
  assert.equal(formatSpan(-318, -226), '318–226 BCE');
  assert.equal(formatSpan(1210, 1293), '1210–1293');
  assert.equal(formatSpan(320, 550), '320–550 CE');
  assert.equal(formatSpan(-250, 1947), '250 BCE – 1947');
  assert.equal(wikipediaUrl('Maurya Empire'), 'https://en.wikipedia.org/wiki/Maurya_Empire');
  assert.equal(wikipediaUrl('id.wikipedia.org/wiki/Kesultanan_Sambaliung'), 'https://id.wikipedia.org/wiki/Kesultanan_Sambaliung');
});

test('Patna’s record runs Magadha → Maurya → Gupta → Mughal → Republic of India', async () => {
  const dir = path.join(ROOT, 'public/assets/globe/history/');
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string) => {
    const file = path.join(dir, String(url).replace('/assets/globe/history/', ''));
    const buf = fs.readFileSync(file);
    return new Response(buf);
  }) as typeof fetch;
  try {
    const h = await loadPlaceHistory(25.6, 85.1);
    assert.ok(h);
    const names = h.eras.map((e) => e.name);
    for (const n of ['Maurya Empire', 'Gupta Empire', 'Mughal Empire', 'Republic of India']) assert.ok(names.includes(n), n);
    assert.ok(!names.some((n) => n.startsWith('(')), 'groupings show through their members');
    assert.ok(!names.some((n) => /subject to/.test(n)), 'suzerainty relations are left out');
    assert.deepEqual(erasAt(h.eras, -250).map((e) => e.name), ['Maurya Empire']);
    assert.equal(erasAt(h.eras, 2024)[0]?.name, 'Republic of India');
    const tughlaq = h.eras.find((e) => e.name === 'Tughlaq Dynasty');
    assert.equal(tughlaq?.within, 'Delhi Sultanate');
    // Open sea has no record
    const sea = await loadPlaceHistory(-30, -120);
    assert.equal(sea?.eras.length, 0);
  } finally {
    globalThis.fetch = realFetch;
  }
});
