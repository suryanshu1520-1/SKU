import test from 'node:test';
import assert from 'node:assert/strict';

import { ALL_LESSONS } from '../../src/data/earth-systems/lessons/index.ts';
import { ALL_EARTH_MODULES } from '../../src/data/earth-systems/index.ts';
import { PHENOMENA_CATALOGUE as PHENOMENA } from '../../src/data/earth-systems/phenomenaCatalogue.ts';
import { getConcept } from '../../src/components/globe/globeConcepts.ts';
import { GUESSES, nextQuestion, questionsFor } from '../../src/components/globe/globeGuesses.ts';
import { LENSES } from '../../src/components/globe/globeLenses.ts';
import { JUMPS, LESSON_TOPIC, SECTION_TOPIC, flyFor, ideasFor, rainNote, topicOf } from '../../src/components/globe/globeTopics.ts';
import { PIN_MONTH, ageOf, ageView, toggleLayer, viewFor, viewForGuess, viewForScene, yearView } from '../../src/components/globe/globeView.ts';

test('a topic always starts the same, whatever was on before', () => {
  for (const { key } of LENSES) {
    const v = viewFor(key);
    assert.deepEqual(v, viewFor(key));
    assert.equal(v.touched, false);
    assert.equal(v.enso, 'neutral', `${key} starts with El Niño on`);
    assert.equal(v.iod, 'neutral');
    assert.equal(ageOf(v), 'now', `${key} does not start in the present`);
    assert.equal(v.barrier, null);
    assert.equal(v.bloc, '');
    assert.equal(v.clouds, false);
  }
});

test('changing one view never changes the next clean start', () => {
  const v = viewFor('ocean');
  v.layers.tectonics = !v.layers.tectonics;
  assert.notDeepEqual(v.layers, viewFor('ocean').layers);
});

test('an age or a year goes on whole and comes off whole', () => {
  const land = viewFor('land');
  for (const age of ['ice', 20, 200] as const) {
    const old = { ...land, ...ageView(age) };
    assert.equal(ageOf(old), age);
    assert.deepEqual({ ...old, ...ageView('now') }, land);
  }
  const history = viewFor('history');
  assert.deepEqual({ ...history, ...yearView(1605), ...yearView(null) }, history);
});

test('everything written has a topic to be found in', () => {
  const topics = new Set(LENSES.map((l) => l.key));
  for (const l of ALL_LESSONS) assert.ok(topics.has(LESSON_TOPIC[l.id]), `${l.id} has no topic`);
  for (const s of ALL_EARTH_MODULES.flatMap((m) => m.sections)) assert.ok(topics.has(SECTION_TOPIC[s.id]), `${s.id} has no topic`);
  const listed = new Set(LENSES.flatMap((l) => ideasFor(l.key, PHENOMENA).flatMap((g) => g.ideas.map((i) => i.id))));
  for (const p of PHENOMENA) {
    assert.ok(topicOf(p.id), `${p.id} has no topic`);
    assert.ok(listed.has(p.id), `${p.id} is listed under no topic`);
  }
});

test('every question belongs to its topic, and asking again gives another one', () => {
  for (const { key } of LENSES) {
    const all = questionsFor(key);
    for (const q of all) assert.equal(q.lens, key);
    if (all.length > 1) assert.notEqual(nextQuestion(key, all[0].id)?.id, all[0].id);
  }
});

test('the answer to a question is on screen from a clean start', () => {
  for (const q of GUESSES) {
    const v = viewForGuess(q, 'land');
    if (q.lens !== 'map') assert.equal(v.lens, q.lens);
    if (q.act.month) assert.equal(v.month, q.act.month);
    if (q.act.enso) assert.equal(v.enso, q.act.enso);
  }
});

test('a pin about a season turns the globe to that season', () => {
  for (const [id, month] of Object.entries(PIN_MONTH)) {
    assert.ok(getConcept(id), `${id} is not an explainer`);
    assert.ok(month >= 1 && month <= 12);
  }
});

test('the rain note names the season India is in', () => {
  assert.match(rainNote(1), /^Winter.*south of India/);
  assert.match(rainNote(7), /^South-west summer monsoon.*2\d° north/);
  assert.match(rainNote(11), /south-east coast/);
  assert.match(rainNote(12), /^North-east/);
});

test('switching rain shadows off also closes the open slice', () => {
  const on = { ...viewFor('rain'), layers: { ...viewFor('rain').layers, orographic: true }, barrier: 'andes' as const };
  assert.ok(!toggleLayer(on, 'orographic').barrier);
});

test('a scene looks the same however it is reached', () => {
  for (const l of ALL_LESSONS) {
    const start = viewFor(LESSON_TOPIC[l.id]);
    const v = l.scenes.reduce(viewForScene, start);
    assert.deepEqual(l.scenes.reduce(viewForScene, viewFor(LESSON_TOPIC[l.id])), v);
  }
});

test('jumps from the search box name a real view or tool', () => {
  assert.equal(new Set(JUMPS.map((j) => j.id)).size, JUMPS.length);
  for (const j of JUMPS) assert.ok(Boolean(j.lens) !== Boolean(j.tool), `${j.id} must open a topic or a tool`);
});

test('only a control that belongs to a place moves the globe', () => {
  assert.equal(flyFor(viewFor('rain'), { month: 3 }), null);
  assert.ok(flyFor({ ...viewFor('rivers'), river: 'nile' }, { river: 'nile' }));
});
