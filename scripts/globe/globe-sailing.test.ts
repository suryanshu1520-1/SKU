import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  angleBetween,
  bearingTo,
  boatSpeedKmh,
  distanceKm,
  stepVoyage,
  windAt,
  windFrom,
  type SailState,
  type WindField,
} from '../../src/components/globe/sailing';
import { sampleElevNorm } from '../../src/components/globe/geoMath';

const winds = JSON.parse(readFileSync('public/assets/globe/winds.json', 'utf8')) as WindField;
const geo = JSON.parse(readFileSync('public/assets/globe/globe_geodata.json', 'utf8'));
const isSea = (la: number, lo: number) => sampleElevNorm(la, lo, geo.elev_grid) < 0;

test('real winds: NE trades, westerlies, SE trades and Roaring Forties blow the right way', () => {
  const from = (m: number, la: number, lo: number) => windFrom(windAt(winds, m, la, lo)).fromDeg;
  assert.ok(angleBetween(from(1, 20, -30), 60) < 45, 'NE trades at 20N 30W');
  assert.ok(angleBetween(from(1, 45, -30), 240) < 50, 'westerlies at 45N 30W');
  assert.ok(angleBetween(from(7, -15, -20), 115) < 45, 'SE trades at 15S 20W');
  assert.ok(angleBetween(from(7, -45, 20), 270) < 45, 'westerlies at 45S 20E');
});

test('the boat cannot sail into the wind and goes fastest across it', () => {
  assert.equal(boatSpeedKmh(8, 30), 0);
  assert.ok(boatSpeedKmh(8, 100) > boatSpeedKmh(8, 65));
  assert.ok(boatSpeedKmh(8, 100) > boatSpeedKmh(8, 180));
});

test('geometry helpers agree', () => {
  assert.ok(Math.abs(distanceKm(0, 0, 0, 1) - 111.2) < 0.5);
  assert.ok(Math.abs(bearingTo(0, 0, 10, 0)) < 0.01);
  assert.equal(angleBetween(350, 10), 20);
});

// A simple autopilot: head for each waypoint, tacking when the wind is too far ahead
function sail(start: [number, number], target: [number, number], month0: number, wps: [number, number][], maxDays = 200) {
  const monthAt = (d: number) => ((month0 - 1 + Math.floor(d / 30.4)) % 12) + 1;
  let s: SailState = { lat: start[0], lon: start[1], heading: 0, day: 0, km: 0, trail: [], status: 'sailing', stuckHours: 0 };
  let i = 0;
  while (s.day < maxDays && s.status !== 'arrived') {
    while (i < wps.length - 1 && distanceKm(s.lat, s.lon, wps[i][0], wps[i][1]) < 250) i++;
    const b = bearingTo(s.lat, s.lon, wps[i][0], wps[i][1]);
    const w = windFrom(windAt(winds, monthAt(s.day), s.lat, s.lon));
    let h = b;
    if (angleBetween(b, w.fromDeg) < 65) {
      const a = (w.fromDeg + 65) % 360;
      const c = (w.fromDeg + 295) % 360;
      h = angleBetween(a, b) < angleBetween(c, b) ? a : c;
    }
    s = stepVoyage({ ...s, heading: h }, 6, winds, monthAt, isSea, { lat: target[0], lon: target[1], radiusKm: 150 }).state;
  }
  return s;
}

test('volta do mar: from the Gold Coast, the wide loop west beats hugging the African coast', () => {
  const ELMINA: [number, number] = [4.0, -1.5];
  const LISBON: [number, number] = [38.6, -9.8];
  const loop = sail(ELMINA, LISBON, 7, [[3.5, -12], [8, -22], [25, -35], [38, -30], LISBON]);
  const coast = sail(ELMINA, LISBON, 7, [[3.5, -12], [10, -19], [21, -18.5], [28, -14], LISBON]);
  assert.equal(loop.status, 'arrived');
  assert.ok(loop.day < 100, `loop took ${loop.day.toFixed(0)} days`);
  assert.ok(coast.status !== 'arrived' || coast.day > loop.day * 2, `coast took ${coast.day.toFixed(0)} days`);
});
