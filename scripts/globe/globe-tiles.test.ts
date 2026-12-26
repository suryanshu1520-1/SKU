import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { pickLevel, readTileIndex, tileCols, tileUrl } from '../../src/components/globe/globeTiles';

const kmPerPx = (z: number) => 40075 / (tileCols(z) * 512);

test('the whole-planet view uses the base picture; closer views get finer levels', () => {
  assert.equal(pickLevel(0.2, 900, 8), 0);
  let last = 0;
  for (const deg of [0.07, 0.04, 0.02, 0.01, 0.005]) {
    const z = pickLevel(deg, 1440, 8);
    assert.ok(z >= last, `${deg}: ${z} after ${last}`);
    last = z;
  }
  assert.equal(last, 7);
  assert.ok(kmPerPx(7) < 0.52, 'finest level is about 0.5 km a pixel');
});

test('a screenful always fits in the slots', () => {
  for (const slots of [5, 8])
    for (const px of [900, 1920, 3840])
      for (let deg = 0.07; deg > 0.002; deg *= 0.8) {
        const z = pickLevel(deg, px, slots);
        if (z > 4) assert.ok((px * deg * tileCols(z)) / 360 + 1 <= slots, `${slots} slots, ${px}px, ${deg}`);
      }
});

test('column and row fit the one-byte slot table', () => {
  assert.ok(tileCols(7) <= 255);
});

test('every tile in the index exists, and South Asia has the finest level', () => {
  const have = readTileIndex(JSON.parse(readFileSync('public/assets/globe/ground/index.json', 'utf8')));
  assert.ok(have.size > 1000);
  for (const key of have) {
    const [z, x, y] = key.split('/').map(Number);
    assert.ok(existsSync(`public${tileUrl(z, x, y)}`), key);
  }
  const at = (z: number, lat: number, lon: number) => `${z}/${Math.floor(((lon + 180) / 360) * tileCols(z))}/${Math.floor(((90 - lat) / 360) * tileCols(z))}`;
  assert.ok(have.has(at(7, 28.6, 77.2)), 'Delhi at 0.5 km');
  for (const [lat, lon] of [[30, 31.3], [47, 8.5], [40.7, -74], [-33.9, 151.2], [-15.8, -69.4], [64.1, -21.9]]) assert.ok(have.has(at(6, lat, lon)), `${lat},${lon} at 1 km`);
});

test('fine borders decode to real coordinates', () => {
  const d = JSON.parse(readFileSync('public/assets/globe/borders_fine.json', 'utf8'));
  for (const kind of ['borders', 'coast', 'states']) {
    assert.ok(d[kind].length > 50, kind);
    for (const line of d[kind]) {
      let x = 0;
      let y = 0;
      for (let i = 0; i < line.length; i += 2) {
        x += line[i];
        y += line[i + 1];
        assert.ok(Math.abs(x / d.q) <= 180.01 && Math.abs(y / d.q) <= 90, `${kind} ${x / d.q},${y / d.q}`);
      }
    }
  }
});
