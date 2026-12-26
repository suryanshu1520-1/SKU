import test from 'node:test';
import assert from 'node:assert/strict';
import { GUESSES, guessNear } from '../../src/components/globe/globeGuesses';
import { LENSES } from '../../src/components/globe/globeLenses';
import { SOURCES } from '../../src/data/earth-systems/sources';
import { greatCirclePoints } from '../../src/components/globe/globeMeasure';
import { getItczLatitude, getMeanItczLatitude } from '../../src/components/globe/geoMath';

test('every question is sourced, shows something on the globe, and has distinct options', () => {
  assert.equal(new Set(GUESSES.map((q) => q.id)).size, GUESSES.length);
  for (const q of GUESSES) {
    assert.ok(SOURCES[q.source_id]?.publisher, `${q.id} has no source: ${q.source_id}`);
    assert.equal(new Set(q.options).size, 3, q.id);
    assert.ok(Object.keys(q.act).length > 0, q.id);
  }
});

test('every topic has a question, except People & trade, which waits for someone to write one', () => {
  for (const l of LENSES) if (l.key !== 'people') assert.ok(GUESSES.some((q) => q.lens === l.key), l.key);
});

test('a place ends with the question that belongs to it, and most places with none', () => {
  const at: [number, number, string | null][] = [
    [28, 86.9, 'himalaya-volcanoes'],
    [34.2, 77.6, 'ladakh-desert'],
    [30, 31.2, 'nile-flood'],
    [-23.5, -69.5, 'atacama-coast'],
    [1.3, 103.8, 'malacca-closed'],
    [0, -140, 'el-nino-water'],
    [13.08, 80.27, 'chennai-november'],
    [28.6, 77.2, null],
    [51.5, 0, null],
  ];
  for (const [lat, lon, id] of at) assert.equal(guessNear(lat, lon)?.id ?? null, id, `${lat},${lon}`);
  // Everything but the flat-map questions can be met by reading a place
  for (const q of GUESSES) assert.equal(Boolean(q.near?.length), q.lens !== 'map', q.id);
});

test('a rain-shadow answer opens the slice over its own mountains', () => {
  const barrier = (id: string) => GUESSES.find((q) => q.id === id)?.act.barrier;
  assert.equal(barrier('ladakh-desert'), 'himalayas');
});

test('the right answer is not always in the same place', () => {
  const at = [0, 1, 2].map((i) => GUESSES.filter((q) => q.answer === i).length);
  assert.ok(Math.max(...at) <= GUESSES.length / 2, at.join());
});

test('answers the globe computes itself agree with it', () => {
  assert.ok(getMeanItczLatitude(1) < 0, 'January rain belt sits south of the equator');
  const july = getItczLatitude(80, 7);
  assert.ok(july > 22 && july < 27, `July rain belt over India sits at ${july}`);
  const top = Math.max(...greatCirclePoints([28.6, 77.2], [40.7, -74]).map((p) => p[0]));
  assert.ok(top > 66.6, `Delhi to New York tops out at ${top}`);
});
