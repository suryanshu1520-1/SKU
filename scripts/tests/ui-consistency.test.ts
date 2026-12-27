import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { resolveRoute } from '../../src/lib/routes.js';

const ROOT = path.resolve(import.meta.dirname, '../../src');
/** The exam hall keeps its own typefaces, and the globe is styled on its own. */
const OWN_STYLE = [/components\/exam\//, /exam-hall-fonts\.css$/, /components\/globe\//, /EarthSystemsGlobe/, /data\/earth-systems\//];

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(tsx?|css)$/.test(entry.name) && !/\.test\./.test(entry.name) && !OWN_STYLE.some((own) => own.test(full)) ? [full] : [];
  });
}

test('no page asks for a monospaced font', () => {
  const offenders = sourceFiles(ROOT).filter((file) => {
    const text = fs.readFileSync(file, 'utf8');
    // The stylesheet points the mono names at the interface font, and hands them back to the exam hall.
    if (file.endsWith('src/index.css')) return !text.includes('--font-mono: var(--font-sans);');
    return /\bfont-mono\b|monospace|JetBrains|\bMenlo\b|\bConsolas\b/.test(text);
  });
  assert.deepEqual(offenders.map((file) => path.relative(ROOT, file)), []);
});

test('global navigation shell never uses filled-gold primary buttons', () => {
  const shellDir = path.join(ROOT, 'components', 'shell');
  const offenders = sourceFiles(shellDir).filter((file) => {
    const text = fs.readFileSync(file, 'utf8');
    return /\b(?:variant|tone)\s*=\s*(?:\{\s*)?['"]primary['"](?:\s*\})?/.test(text);
  });
  assert.deepEqual(offenders.map((file) => path.relative(ROOT, file)), []);
});

test('addresses open the page they name', () => {
  const tabs = { '/arena': 'arena', '/intelligence': 'tracker', '/daily-edition': 'tracker', '/observatory': 'observatory', '/humanities': 'humanities', '/library': 'library', '/leaderboard': 'leaderboard', '/profile': 'profile', '/globe': 'globe' };
  for (const [address, tab] of Object.entries(tabs)) {
    const route = resolveRoute(address);
    assert.equal(route.view, 'app', address);
    assert.equal(route.tab, tab, address);
  }
  assert.equal(resolveRoute('/').view, 'landing');
  assert.equal(resolveRoute('/').notFound, false);
  assert.equal(resolveRoute('/manifesto').manifesto, true);
  assert.equal(resolveRoute('/privacy').legal, 'privacy');
  assert.equal(resolveRoute('/arena', '?scorecard=abc').scorecardId, 'abc');
});

test('unrecognized non-root paths are flagged as notFound', () => {
  assert.equal(resolveRoute('/').notFound, false);
  assert.equal(resolveRoute('/index.html').notFound, false);
  assert.equal(resolveRoute('/arena').notFound, false);
  assert.equal(resolveRoute('/syllabus').notFound, false);
  assert.equal(resolveRoute('/arenas').notFound, true);
  assert.equal(resolveRoute('/unknown-page').notFound, true);
  assert.equal(resolveRoute('/does/not/exist').notFound, true);
});
