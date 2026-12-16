import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import {
  flatUniforms,
  latFromProjY,
  morphLatLon,
  planeToLatLon,
  projectionWeights,
  projY,
  realSunDirection,
  setFlatCenter,
} from '../../src/components/globe/globeFlat';
import { latLonToVector3 } from '../../src/components/globe/geoMath';
import { greatCirclePoints, measure, rhumbPoints } from '../../src/components/globe/globeMeasure';

const DEG = Math.PI / 180;
const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

function withProjection(p: 'equirect' | 'mercator' | 'equalArea', fn: () => void) {
  const prev = flatUniforms.uProjW.value.clone();
  const prevFlat = flatUniforms.uFlat.value;
  flatUniforms.uProjW.value.set(...projectionWeights(p));
  try {
    fn();
  } finally {
    flatUniforms.uProjW.value.copy(prev);
    flatUniforms.uFlat.value = prevFlat;
  }
}

test('morph at t=0 is exactly the globe', () => {
  setFlatCenter(78);
  flatUniforms.uFlatShift.value = 0;
  flatUniforms.uFlat.value = 0;
  for (const [lat, lon] of [[28.6, 77.2], [-33.9, 18.4], [64, -150], [0, 0]]) {
    const out = morphLatLon(new THREE.Vector3(), lat * DEG, lon * DEG, 1.02);
    const [x, y, z] = latLonToVector3(lat, lon, 1.02);
    close(out.x, x, 1e-5);
    close(out.y, y, 1e-5);
    close(out.z, z, 1e-5);
  }
});

test('morph at t=1 lays places on a flat grid around the centre longitude', () => {
  withProjection('equirect', () => {
    setFlatCenter(78);
    flatUniforms.uFlatShift.value = 0;
    flatUniforms.uFlat.value = 1;
    const C = flatUniforms.uFlatC.value;
    const E = flatUniforms.uFlatE.value;
    const p = morphLatLon(new THREE.Vector3(), 28.6 * DEG, 77.2 * DEG, 1);
    const rel = p.clone().sub(C);
    close(rel.dot(E), (77.2 - 78) * DEG, 1e-4); // x = longitude offset in radians
    close(p.y, 28.6 * DEG, 1e-4); // y = latitude in radians
    close(rel.dot(C), 0, 1e-4); // on the plane
  });
});

test('plane coordinates round-trip back to latitude and longitude for every projection', () => {
  for (const proj of ['equirect', 'mercator', 'equalArea'] as const) {
    withProjection(proj, () => {
      setFlatCenter(78);
      flatUniforms.uFlatShift.value = 0;
      flatUniforms.uFlat.value = 1;
      for (const [lat, lon] of [[28.6, 77.2], [-33.9, 18.4], [60, 130], [-10, -40]]) {
        const y = projY(lat * DEG);
        close(latFromProjY(y)! / DEG, lat, 1e-3);
        const back = planeToLatLon((((lon - 78 + 540) % 360) - 180) * DEG, y)!;
        close(back[0], lat, 1e-3);
        close(back[1], lon, 1e-3);
      }
    });
  }
});

test('Mercator stretches high latitudes; equal-area squashes them', () => {
  // How far 60° N sits from the equator compared with 10° N: the stretch towards the poles
  const stretch = (p: 'equirect' | 'mercator' | 'equalArea') => {
    let r = 0;
    withProjection(p, () => {
      r = projY(60 * DEG) / projY(10 * DEG);
    });
    return r;
  };
  assert.ok(stretch('mercator') > stretch('equirect'));
  assert.ok(stretch('equalArea') < stretch('equirect'));
});

test('the real sun sits over the Tropic of Cancer at noon UTC in June, over Greenwich', () => {
  const d = realSunDirection(new THREE.Vector3(), 6.5, 12);
  const lat = Math.asin(d.y) / DEG;
  assert.ok(lat > 21 && lat < 23.6, `declination ${lat}`);
  const lon = Math.atan2(-d.z, d.x) / DEG;
  close(lon, 0, 0.5);
});

test('Delhi to London: great circle about 6,700 km, rhumb line longer, 4 minutes of sun time per degree', () => {
  const s = measure([28.61, 77.21], [51.51, -0.13]);
  assert.ok(s.greatCircleKm > 6650 && s.greatCircleKm < 6760, `gc ${s.greatCircleKm}`);
  assert.ok(s.rhumbKm > s.greatCircleKm);
  close(s.solarMinutes, Math.abs(s.dLonDeg) * 4, 1e-9);
  assert.ok(s.bearingDeg > 290 && s.bearingDeg < 330, `bearing ${s.bearingDeg}`);
});

test('route point lists start and end at the chosen places', () => {
  for (const pts of [greatCirclePoints([28.61, 77.21], [40.71, -74.0]), rhumbPoints([28.61, 77.21], [40.71, -74.0])]) {
    close(pts[0][0], 28.61, 1e-6);
    close(pts[pts.length - 1][0], 40.71, 1e-6);
    close(((pts[pts.length - 1][1] + 540) % 360) - 180, -74.0, 1e-6);
  }
});
