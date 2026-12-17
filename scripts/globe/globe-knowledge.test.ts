import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { buildRiverLabels, loadRivers, riverEnds, riverRings } from '../../src/components/globe/globeRivers';
import { explainPlace, loadPlates } from '../../src/components/globe/globeClimate';
import { BIOMES, BIOME_REGIONS } from '../../src/components/globe/globeBiomes';
import zlib from 'node:zlib';
import { conceptIndex, getConcept, setPlateNames } from '../../src/components/globe/globeConcepts';
import { buildSearchIndex } from '../../src/components/globe/GlobeSearch';
import type { GlobeGeodata } from '../../src/types/earthSystems';

// Serve /assets/* from public/ so the browser loaders run unchanged
const PUBLIC = path.join(process.cwd(), 'public');
globalThis.fetch = (async (url: string) => {
  const p = path.join(PUBLIC, String(url).replace(/^\//, ''));
  const body = fs.readFileSync(p, 'utf8');
  return { ok: true, status: 200, json: async () => JSON.parse(body) } as Response;
}) as typeof fetch;

const geodata = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'assets/globe/globe_geodata.json'), 'utf8')) as GlobeGeodata;

test('rivers: India’s main rivers rise and end where the textbooks say', async () => {
  const d = await loadRivers();
  const one = (name: string) => {
    const r = d.byName.get(name)?.[0];
    assert.ok(r, `${name} missing`);
    return r;
  };
  const ganga = one('Ganga');
  assert.match(ganga.risesIn ?? '', /Uttarakhand/);
  assert.equal(ganga.into?.name, 'Bay of Bengal');
  assert.ok(ganga.km > 2000 && ganga.km < 2700, `Ganga ${ganga.km} km`);
  assert.equal(one('Yamuna').into?.name, 'Ganga');
  assert.equal(one('Godavari').into?.name, 'Bay of Bengal');
  assert.equal(one('Brahmaputra').into?.name, 'Bay of Bengal');
  assert.equal(one('Mekong').into?.name, 'South China Sea');
  assert.equal(one('Nile').into?.name, 'Mediterranean Sea');
  assert.match(riverEnds(ganga).rises, /Uttarakhand/);
  // Source is upstream: higher than the mouth for every big river
  for (const n of ['Ganga', 'Godavari', 'Mekong', 'Amazon', 'Mississippi']) {
    const r = one(n);
    assert.notDeepEqual(r.source, r.mouth, n);
  }
});

test('rivers: every named river gets a label, and the network draws', async () => {
  const d = await loadRivers();
  const labels = buildRiverLabels(d, true);
  assert.ok(labels.length > 900, `${labels.length} labels`);
  assert.ok(labels.every((l) => l.kind === 'river' && l.riverId));
  assert.equal(buildRiverLabels(d, false).length, 0);
  const net = riverRings(d);
  assert.ok(net && net.major.length > 100 && net.minor.length > 100);
});

test('plates: Thar is on the Indian Plate near the Eurasian boundary', async () => {
  const plates = await loadPlates();
  setPlateNames(Object.fromEntries(plates.plates.map((p) => [p.code, p.name])));
  const ex = explainPlace(26.9, 70.9, 7, { geodata, biomes: null, plates, rivers: null });
  assert.equal(ex.plate?.code, 'IN');
  assert.ok(ex.factors.some((f) => f.concept === 'subtropical-high'));
  assert.ok(ex.factors.some((f) => f.concept === 'monsoon'));
});

test('climate: Atacama is explained by a cold current; Tokyo sits in the East Asian monsoon', async () => {
  const plates = await loadPlates();
  const atacama = explainPlace(-23.5, -70.3, 1, { geodata, biomes: null, plates, rivers: null });
  assert.ok(atacama.factors.some((f) => f.concept === 'cold-current'), JSON.stringify(atacama.factors));
  assert.equal(atacama.plate?.code, 'SA');
  const tokyo = explainPlace(35.7, 139.7, 7, { geodata, biomes: null, plates, rivers: null });
  assert.ok(tokyo.factors.some((f) => f.concept === 'monsoon'));
});

test('concepts: every link resolves, and plates read like a wiki', async () => {
  const plates = await loadPlates();
  setPlateNames(Object.fromEntries(plates.plates.map((p) => [p.code, p.name])));
  for (const c of conceptIndex()) {
    const full = getConcept(c.id, geodata.tectonic_boundaries);
    assert.ok(full, `${c.id} does not open`);
    for (const r of full.related) assert.ok(getConcept(r, geodata.tectonic_boundaries), `${c.id} → ${r} is a dead link`);
  }
  for (const code of ['NZ', 'PA', 'CO', 'PS']) {
    const p = getConcept(`plate-${code}`, geodata.tectonic_boundaries);
    assert.ok(p && p.body.length > 60, code);
  }
  assert.equal(BIOMES.length, 16);
  for (const b of BIOMES) for (const s of b.systems) assert.ok(getConcept(s), `biome ${b.num} → ${s}`);
});

test('search: rivers, concepts and dossiers are findable', async () => {
  const d = await loadRivers();
  const idx = buildSearchIndex(null, d, true);
  const has = (kind: string, t: RegExp) => idx.some((h) => h.kind === kind && t.test(h.title));
  assert.ok(has('river', /^Godavari$/));
  assert.ok(has('concept', /Ring of Fire/));
  assert.ok(has('concept', /Nazca/));
  assert.ok(has('dossier', /^Thailand/));
});

test('knowledge base: research entries are linked, sourced, located, and carry no unchecked exam citations', async () => {
  const kb = JSON.parse(fs.readFileSync('src/data/earth-systems/knowledge-base.json', 'utf8')) as {
    concepts: { id: string; title: string; related: string[]; sources: { title: string }[]; flyTo?: number[]; examAngle?: string; pin?: string; points?: string[]; body: string }[];
    plateIds: Record<string, string>;
  };
  const plates = await loadPlates();
  setPlateNames(Object.fromEntries(plates.plates.map((p) => [p.code, p.name])));
  assert.ok(kb.concepts.length >= 40);
  for (const c of kb.concepts) {
    assert.ok(c.sources.length > 0, `${c.id} has no source`);
    const linkId = kb.plateIds[c.id] ? `plate-${kb.plateIds[c.id]}` : c.id;
    const concept = getConcept(linkId);
    assert.ok(concept, `${c.id} does not open`);
    for (const r of c.related) assert.ok(getConcept(r), `${c.id} links to missing ${r}`);
    if (c.flyTo) {
      assert.ok(Math.abs(c.flyTo[0]) <= 90 && Math.abs(c.flyTo[1]) <= 180, `${c.id} flyTo out of range`);
    }
    if (c.pin) assert.ok(c.flyTo, `${c.id} has a pin but no place`);
    const text = [c.examAngle ?? '', c.body, ...(c.points ?? [])].join(' ');
    // Paper/year citations were not checked against the papers, so they must not ship
    assert.doesNotMatch(c.examAngle ?? '', /\b(Prelims|Mains|GS ?\d|CDS)\s*20\d\d|\bQ\d{2,3}\b/, `${c.id} cites an exam paper`);
    assert.doesNotMatch(text, /Remove |or note:/, `${c.id} carries a fact-check instruction as text`);
  }
  // Research plate entries fold into the PB2002 plate pages rather than duplicating them
  const pa = getConcept('plate-PA');
  assert.ok(pa?.examAngle && pa.sources?.length);
  assert.equal(getConcept('plate-pacific'), null);
  assert.ok(conceptIndex().some((c) => c.id === 'bloc-asean'));
});

/** Reads the biome raster (8-bit RGB, not interlaced) and returns the biome id at a point. */
function readBiomeRaster(): (lat: number, lon: number) => number {
  const buf = fs.readFileSync(path.join(PUBLIC, 'assets/globe/biomes.png'));
  let off = 8;
  let w = 0;
  let h = 0;
  const idat: Buffer[] = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      assert.equal(data[8], 8, 'bit depth');
      assert.equal(data[9], 2, 'colour type RGB');
      assert.equal(data[12], 0, 'not interlaced');
    }
    if (type === 'IDAT') idat.push(data);
    off += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = 3;
  const stride = w * bpp;
  const px = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x];
      const a = x >= bpp ? px[y * stride + x - bpp] : 0;
      const b = y > 0 ? px[(y - 1) * stride + x] : 0;
      const c = x >= bpp && y > 0 ? px[(y - 1) * stride + x - bpp] : 0;
      let pred = 0;
      if (f === 1) pred = a;
      else if (f === 2) pred = b;
      else if (f === 3) pred = (a + b) >> 1;
      else if (f === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[y * stride + x] = (v + pred) & 255;
    }
  }
  return (lat, lon) => {
    const x = Math.min(w - 1, Math.floor(((lon + 180) / 360) * w));
    const y = Math.min(h - 1, Math.floor(((90 - lat) / 180) * h));
    return px[y * stride + x * bpp];
  };
}

test('biomes: every map label sits on its own biome, and every biome is labelled somewhere', () => {
  const at = readBiomeRaster();
  for (const r of BIOME_REGIONS) {
    assert.equal(at(r.lat, r.lon), r.biome, `${r.name} should sit on biome ${r.biome}`);
  }
  const labelled = new Set(BIOME_REGIONS.map((r) => r.biome));
  for (const b of BIOMES) assert.ok(labelled.has(b.num), `biome ${b.num} (${b.short}) has no map label`);
});
