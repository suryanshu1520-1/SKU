import { execSync, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Page } from 'playwright';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');
const HOST = '127.0.0.1';
const PORT = 4179;
const BASE_URL = `http://${HOST}:${PORT}`;

const REQUIRED_ASSETS = [
  '/assets/globe/earth_relief.glb',
  '/assets/globe/earth_layers.glb',
  '/assets/globe/globe_geodata.json',
  '/assets/draco/draco_decoder.wasm',
];

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) {
    throw new Error(`E2E_ASSERTION_FAILED: ${message}`);
  }
}

async function waitForServerReady(url: string, timeoutMs = 30000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server still starting
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for preview server at ${url} after ${timeoutMs}ms`);
}

function killServerTree(proc: ChildProcess | null) {
  if (!proc || proc.killed) return;
  try {
    if (process.platform === 'win32' && proc.pid) {
      execSync(`taskkill /F /T /PID ${proc.pid}`, { stdio: 'ignore' });
    } else {
      proc.kill('SIGTERM');
    }
  } catch {
    // Process may have already exited
  }
}

/** The globe UI is organised as question lenses; each control lives in the lens that uses it. */
async function openLens(page: Page, lens: 'land' | 'rain' | 'ocean' | 'rivers' | 'history' | 'all') {
  const button = page.getByTestId(`globe-lens-${lens}`);
  await button.waitFor({ state: 'visible', timeout: 10000 });
  await button.click();
  await page.waitForFunction(
    (key) => document.querySelector(`[data-testid="globe-lens-${key}"]`)?.getAttribute('aria-pressed') === 'true',
    lens,
    { timeout: 5000 }
  );
}

async function setRangeControl(page: Page, testId: string, value: number) {
  const locator = page.getByTestId(testId);
  await locator.waitFor({ state: 'visible', timeout: 10000 });
  await locator.scrollIntoViewIfNeeded();
  await locator.fill(String(value));
  // Ensure React synthetic onChange/onInput fires reliably for range inputs
  await locator.evaluate((el, val) => {
    const input = el as HTMLInputElement;
    if (Number(input.value) !== val) {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, String(val));
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, value);
}

async function waitForDebugReady(page: Page, timeoutMs = 30000) {
  await page.waitForFunction(
    () => {
      const dbg = window.__TARK_GLOBE_DEBUG__;
      return Boolean(dbg && dbg.ready === true && dbg.glbLoaded === true && dbg.meshCount > 0);
    },
    // Interval, not rAF: software-rendered frames can starve rAF polling on a busy machine
    { timeout: timeoutMs, polling: 500 }
  );
}

async function main() {
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error(`Missing build directory at ${DIST_DIR}. Run "npm run build" before running E2E.`);
  }

  let serverProc: ChildProcess | null = null;
  let serverLogs = '';

  const previewCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  serverProc = spawn(
    previewCmd,
    ['vite', 'preview', '--host', HOST, '--port', String(PORT), '--strictPort'],
    {
      cwd: ROOT,
      shell: process.platform === 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );

  serverProc.stdout?.on('data', (chunk) => {
    serverLogs += chunk.toString();
  });
  serverProc.stderr?.on('data', (chunk) => {
    serverLogs += chunk.toString();
  });

  try {
    await waitForServerReady(`${BASE_URL}/`, 30000);
    console.log(`[verify-globe-e2e] Preview server ready at ${BASE_URL}`);

    const browser = await chromium.launch({
      headless: true,
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
      ],
    });

    try {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
      });
      const page = await context.newPage();
      let groundTiles = 0;
      page.on('response', (r) => {
        if (/\/ground\/\d+\/\d+\/\d+\.webp/.test(r.url()) && r.ok()) groundTiles += 1;
      });

      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      const assetStatuses = new Map<string, number>();

      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          consoleErrors.push(msg.text());
        }
      });
      page.on('pageerror', (err) => {
        pageErrors.push(err.message);
      });
      page.on('response', (res) => {
        try {
          const pathname = new URL(res.url()).pathname;
          if (REQUIRED_ASSETS.includes(pathname) || pathname.startsWith('/assets/globe/') || pathname.startsWith('/assets/draco/')) {
            assetStatuses.set(pathname, res.status());
          }
        } catch {
          // Ignore non-URL responses
        }
      });

      // 1. Navigate to /globe and assert real WebGL + GLB load
      console.log('[verify-globe-e2e] Navigating to /globe...');
      await page.goto(`${BASE_URL}/globe`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.getByTestId('earth-globe-canvas').waitFor({ state: 'visible', timeout: 20000 });

      await waitForDebugReady(page, 35000);

      const initialDebug = await page.evaluate(() => window.__TARK_GLOBE_DEBUG__);
      assert(initialDebug, 'window.__TARK_GLOBE_DEBUG__ is undefined');
      assert(initialDebug.ready === true, `Expected debug.ready === true, got ${String(initialDebug.ready)}`);
      assert(initialDebug.glbLoaded === true, `Expected debug.glbLoaded === true, got ${String(initialDebug.glbLoaded)}`);
      assert(initialDebug.meshCount > 0, `Expected debug.meshCount > 0, got ${initialDebug.meshCount}`);

      const canvasBox = await page.locator('[data-testid="earth-globe-canvas"] canvas').first().boundingBox();
      assert(
        canvasBox && canvasBox.width > 100 && canvasBox.height > 100,
        `WebGL canvas bounding box invalid: ${JSON.stringify(canvasBox)}`
      );

      for (const assetPath of REQUIRED_ASSETS) {
        const status = assetStatuses.get(assetPath);
        assert(status === 200, `Expected HTTP 200 for ${assetPath}, got ${String(status)}`);
      }
      console.log(
        `[verify-globe-e2e] WebGL & GLB verified: meshCount=${initialDebug.meshCount}, assets=${REQUIRED_ASSETS.length} HTTP 200`
      );

      // A first visit is one question, whose answer turns the globe
      await page.getByTestId('strip-option-0').click();
      await page.getByTestId('rain-bars').waitFor({ state: 'visible', timeout: 10000 });
      await page.waitForFunction(() => window.__TARK_GLOBE_DEBUG__?.activeMonth === 11, { timeout: 10000 });
      assert((await page.getByTestId('strip-answer').innerText()).includes('November'), 'The first question must say its answer');

      // The strip folds to its question and comes back
      await page.getByTestId('strip-fold').click();
      await page.getByTestId('control-month-slider').waitFor({ state: 'hidden', timeout: 5000 });
      assert((await page.getByTestId('strip-fold').getAttribute('aria-expanded')) === 'false', 'The folded strip must say so');
      await page.getByTestId('strip-fold').click();
      await page.getByTestId('control-month-slider').waitFor({ state: 'visible', timeout: 5000 });

      // 2. Control 1: Z_Exaggeration slider (6 -> 20)
      await openLens(page, 'land');
      await page.getByTestId('lens-more-toggle').click();
      await setRangeControl(page, 'control-z-exaggeration', 20);
      await page.waitForFunction(
        () => (window.__TARK_GLOBE_DEBUG__?.morphInfluence ?? 0) > 0.7,
        { timeout: 10000 }
      );
      const zReadout = (await page.getByTestId('readout-z-exaggeration').innerText()).trim();
      const debugAfterZ = await page.evaluate(() => window.__TARK_GLOBE_DEBUG__!);
      assert(zReadout.includes('20'), `Expected readout-z-exaggeration to include '20', got "${zReadout}"`);
      assert(debugAfterZ.morphInfluence > 0.7, `Expected morphInfluence > 0.7, got ${debugAfterZ.morphInfluence}`);
      console.log(`[verify-globe-e2e] Control 1 (Z_Exaggeration) PASS: readout="${zReadout}", morphInfluence=${debugAfterZ.morphInfluence.toFixed(3)}`);

      // 3. Control 2: Tectonics toggle off & back on
      const statusBeforeTec = (await page.getByTestId('status-tectonics').innerText()).trim();
      await page.getByTestId('layer-toggle-tectonics').click();
      await page.waitForFunction(
        () => window.__TARK_GLOBE_DEBUG__?.activeLayerVisibility?.tectonics === false,
        { timeout: 10000 }
      );
      const statusOffTec = (await page.getByTestId('status-tectonics').innerText()).trim();
      assert(
        statusOffTec !== statusBeforeTec || /off|hidden|inactive/i.test(statusOffTec),
        `Expected status-tectonics to change when toggled off (before="${statusBeforeTec}", after="${statusOffTec}")`
      );
      await page.getByTestId('layer-toggle-tectonics').click();
      await page.waitForFunction(
        () => window.__TARK_GLOBE_DEBUG__?.activeLayerVisibility?.tectonics === true,
        { timeout: 10000 }
      );
      console.log(`[verify-globe-e2e] Control 2 (Tectonics toggle) PASS: "${statusBeforeTec}" -> "${statusOffTec}" -> restored`);

      // 4. Control 3: Month slider (Month 1 vs Month 7 ITCZ & monsoon reversal)
      await openLens(page, 'rain');
      await setRangeControl(page, 'control-month-slider', 1);
      await page.waitForFunction(
        () => window.__TARK_GLOBE_DEBUG__?.activeMonth === 1,
        { timeout: 10000 }
      );
      const month1Text = (await page.getByTestId('readout-month-state').innerText()).trim();
      assert(
        /jan/i.test(month1Text) && /ne|winter/i.test(month1Text),
        `Expected Month 1 readout to show January / NE Winter Monsoon, got "${month1Text}"`
      );

      await setRangeControl(page, 'control-month-slider', 7);
      await page.waitForFunction(
        () => window.__TARK_GLOBE_DEBUG__?.activeMonth === 7,
        { timeout: 10000 }
      );
      const month7Text = (await page.getByTestId('readout-month-state').innerText()).trim();
      assert(
        /jul/i.test(month7Text) && /sw|summer/i.test(month7Text) && month7Text !== month1Text,
        `Expected Month 7 readout to show July / SW Summer Monsoon, got "${month7Text}"`
      );
      console.log(`[verify-globe-e2e] Control 3 (Month ITCZ/Monsoon) PASS: "${month1Text}" vs "${month7Text}"`);

      // 5. Control 4: ENSO selector (El Nino -> La Nina -> Neutral)
      await openLens(page, 'ocean');
      await page.getByTestId('lens-more-toggle').click();
      await page.getByTestId('more-phase').click();
      await page.getByTestId('control-enso-el_nino').click();
      await page.waitForFunction(
        () => window.__TARK_GLOBE_DEBUG__?.ensoPhase === 'el_nino',
        { timeout: 10000 }
      );
      const elNinoText = (await page.getByTestId('readout-enso-state').innerText()).trim();
      assert(elNinoText.length > 5, `Empty readout-enso-state for El Nino`);

      await page.getByTestId('control-enso-la_nina').click();
      await page.waitForFunction(
        () => window.__TARK_GLOBE_DEBUG__?.ensoPhase === 'la_nina',
        { timeout: 10000 }
      );
      const laNinaText = (await page.getByTestId('readout-enso-state').innerText()).trim();
      assert(laNinaText !== elNinoText, `ENSO readout did not update between El Nino and La Nina`);

      await page.getByTestId('control-enso-neutral').click();
      await page.waitForFunction(
        () => window.__TARK_GLOBE_DEBUG__?.ensoPhase === 'neutral',
        { timeout: 10000 }
      );
      console.log(`[verify-globe-e2e] Control 4 (ENSO state) PASS: el_nino="${elNinoText}" | la_nina="${laNinaText}"`);

      // An El Niño left on must not follow the student into the next topic
      await page.getByTestId('control-enso-el_nino').click();
      await openLens(page, 'rain');
      assert(
        (await page.evaluate(() => window.__TARK_GLOBE_DEBUG__?.ensoPhase)) === 'neutral',
        'El Niño stayed on after leaving Oceans'
      );
      await page.getByTestId('pill-undo').click();
      await page.waitForFunction(() => window.__TARK_GLOBE_DEBUG__?.ensoPhase === 'el_nino', { timeout: 5000 });

      // 6. Control 5: Orographic cross-section trigger (Himalayas -> Andes)
      await openLens(page, 'rain');
      await page.getByTestId('lens-more-toggle').click();
      await page.getByTestId('orographic-trigger-himalayas').click();
      const oroPanel = page.getByTestId('orographic-cross-section');
      await oroPanel.waitFor({ state: 'visible', timeout: 10000 });
      const himalayaOroText = (await oroPanel.innerText()).trim();
      assert(
        /himalaya/i.test(himalayaOroText) && /windward/i.test(himalayaOroText) && /leeward/i.test(himalayaOroText),
        `Expected Himalayas windward/leeward cross-section callout, got "${himalayaOroText.slice(0, 120)}"`
      );

      await page.getByTestId('orographic-trigger-andes').click();
      await page.waitForFunction(
        () => {
          const el = document.querySelector('[data-testid="orographic-cross-section"]');
          return Boolean(el && /andes/i.test(el.textContent || ''));
        },
        { timeout: 10000 }
      );
      const andesOroText = (await oroPanel.innerText()).trim();
      assert(andesOroText !== himalayaOroText, 'Orographic cross-section did not switch to Andes');
      console.log('[verify-globe-e2e] Control 5 (Orographic cross-section) PASS: Himalayas & Andes verified');

      // 7. Control 6: River basin upstream trace (Indus -> Ganga)
      await openLens(page, 'rivers');
      await page.getByTestId('river-trace-indus').click();
      const riverReadout = page.getByTestId('readout-river-trace');
      await riverReadout.waitFor({ state: 'visible', timeout: 10000 });
      const indusTraceText = (await riverReadout.innerText()).trim();
      assert(
        /indus/i.test(indusTraceText) &&
          /kailash/i.test(indusTraceText) &&
          /arabian sea/i.test(indusTraceText),
        `Expected where the Indus rises and ends, got "${indusTraceText.slice(0, 140)}"`
      );

      await page.getByTestId('river-trace-ganga').click();
      await page.waitForFunction(
        () => {
          const el = document.querySelector('[data-testid="readout-river-trace"]');
          return Boolean(el && /ganga/i.test(el.textContent || ''));
        },
        { timeout: 10000 }
      );
      const gangaTraceText = (await riverReadout.innerText()).trim();
      assert(gangaTraceText !== indusTraceText, 'River trace did not switch to Ganga');
      console.log('[verify-globe-e2e] Control 6 (River upstream trace) PASS: Indus & Ganga verified');

      // 8. Control 7: Pin click -> camera fly-to + causal illumination + dossier panel
      await openLens(page, 'history');
      await page.getByTestId('lens-more-toggle').click();
      await page.getByTestId('more-anchors').click();
      await page.getByTestId('anchor-pin-hist_khyber_pass').click();
      await page.waitForFunction(
        () => {
          const dbg = window.__TARK_GLOBE_DEBUG__;
          return Boolean(
            dbg &&
              dbg.cameraTargetLatLon !== null &&
              dbg.illuminatedFeatureIds.length > 0
          );
        },
        { timeout: 10000 }
      );

      const debugAfterKhyber = await page.evaluate(() => window.__TARK_GLOBE_DEBUG__!);
      const [kLat, kLon] = debugAfterKhyber.cameraTargetLatLon!;
      assert(
        Math.abs(kLat - 34.09) < 3 && Math.abs(kLon - 71.14) < 3,
        `Expected cameraTargetLatLon near Khyber Pass (34.09, 71.14), got [${kLat}, ${kLon}]`
      );

      const banner = page.getByTestId('causal-illumination-banner');
      await banner.waitFor({ state: 'visible', timeout: 10000 });
      const bannerText = (await banner.innerText()).trim();
      assert(bannerText.length > 5, 'causal-illumination-banner is empty');

      const dossierPanel = page.getByTestId('causal-dossier-panel');
      await dossierPanel.waitFor({ state: 'visible', timeout: 10000 });
      const khyberDossierText = (await dossierPanel.innerText()).trim();
      assert(
        /khyber/i.test(khyberDossierText) && khyberDossierText.length > 80,
        `Expected Khyber causal dossier content, got "${khyberDossierText.slice(0, 140)}"`
      );

      // The sheet comes back as it was left, with the same list still open
      await page.getByTestId('lens-more-toggle').click();
      await page.getByTestId('more-sheet').waitFor({ state: 'visible', timeout: 5000 });
      assert((await page.getByTestId('more-anchors').getAttribute('aria-expanded')) === 'true', 'The sheet must come back with its list still open');
      await page.getByTestId('anchor-pin-hist_malacca_strait').click();
      await page.waitForFunction(
        () => {
          const dbg = window.__TARK_GLOBE_DEBUG__;
          if (!dbg?.cameraTargetLatLon) return false;
          const [lat, lon] = dbg.cameraTargetLatLon;
          return Math.abs(lat - 2.5) < 4 && Math.abs(lon - 101.2) < 4;
        },
        { timeout: 10000 }
      );
      const malaccaDossierText = (await dossierPanel.innerText()).trim();
      assert(
        /malacca/i.test(malaccaDossierText),
        `Expected Malacca Strait dossier content after pin click, got "${malaccaDossierText.slice(0, 140)}"`
      );
      console.log(
        `[verify-globe-e2e] Control 7 (Pin fly-to + Causal Illumination + Dossier) PASS: illuminated=${debugAfterKhyber.illuminatedFeatureIds.length}`
      );

      // 8b. Control 8: Reasoning Engine — Farakka Lesson, Predict Before Reveal, Break the Earth & Time Ladder
      await openLens(page, 'rivers');
      await page.getByTestId('lens-more-toggle').click();
      await page.getByTestId('open-lesson-lesson_farakka').click();
      await page.getByTestId('lesson-reasoning-drawer').waitFor({ state: 'visible', timeout: 10000 });
      await page.getByTestId('scene-step-2').click();
      await page.getByTestId('predict-prompt-box').waitFor({ state: 'visible', timeout: 5000 });
      // The schedule is the answer, so it must stay hidden until the prediction is committed
      assert(
        (await page.getByTestId('lesson-sharing-schedule').count()) === 0,
        'Sharing schedule must not be visible before the prediction is checked'
      );
      for (const m of [3, 4, 5]) {
        await page.getByTestId(`predict-month-${m}`).click();
      }
      await page.getByTestId('predict-submit-btn').click();
      const predFeedback = await page.getByTestId('prediction-feedback').innerText();
      assert(/100%/.test(predFeedback), `Expected 100% for March–May (below 75,000 cusecs), got "${predFeedback}"`);
      await page.getByTestId('lesson-sharing-schedule').waitFor({ state: 'visible', timeout: 5000 });

      await page.getByTestId('lesson-tab-break').click();
      await page.getByTestId('break-node-node_farakka_barrage').click();
      await page.waitForFunction(
        () => window.__TARK_GLOBE_DEBUG__?.brokenNodeIds?.includes('node_farakka_barrage'),
        { timeout: 5000 }
      );
      await page.getByTestId('contested-mechanism-note').click();

      await page.getByLabel('Close lesson drawer').click();

      await openLens(page, 'land');
      await page.getByTestId('time-stop-ice_age').click();
      await page.waitForFunction(
        () => window.__TARK_GLOBE_DEBUG__?.seaLevelM === -120 && window.__TARK_GLOBE_DEBUG__?.timeStop === 'ice_age',
        { timeout: 5000 }
      );
      await page.getByTestId('lens-more-toggle').click();
      await page.getByTestId('sea-level-slider').waitFor({ state: 'visible', timeout: 5000 });
      await page.getByTestId('more-close').click();
      await openLens(page, 'history');
      await page.getByTestId('history-year--267').click();
      await page.waitForFunction(
        () => window.__TARK_GLOBE_DEBUG__?.historicalYear === -267 && window.__TARK_GLOBE_DEBUG__?.timeStop === 'history',
        { timeout: 5000 }
      );
      console.log('[verify-globe-e2e] Control 8 (Reasoning Engine, Farakka, Break-the-Earth, Time Ladder) PASS');

      // 9. Verify /earth-systems alias route
      if (groundTiles === 0) throw new Error('No sharp ground tiles loaded while the camera was close');
      console.log(`[verify-globe-e2e] Ground tiles loaded: ${groundTiles}. Verifying /earth-systems route...`);
      await page.goto(`${BASE_URL}/earth-systems`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.getByTestId('earth-globe-canvas').waitFor({ state: 'visible', timeout: 20000 });
      await waitForDebugReady(page, 35000);

      // 10. Smoke-check / and /arena routes
      for (const route of ['/', '/arena']) {
        console.log(`[verify-globe-e2e] Smoke-checking ${route}...`);
        await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForFunction(
          () => {
            const root = document.getElementById('root');
            return Boolean(root && root.innerText.trim().length > 20);
          },
          { timeout: 15000 }
        );
      }

      assert(
        consoleErrors.length === 0,
        `Console errors observed (${consoleErrors.length}):\n  - ${consoleErrors.join('\n  - ')}`
      );
      assert(
        pageErrors.length === 0,
        `Uncaught page errors observed (${pageErrors.length}):\n  - ${pageErrors.join('\n  - ')}`
      );

      console.log('[verify-globe-e2e] ALL E2E CHECKS PASSED (0 console errors, 0 page errors).');
    } finally {
      await browser.close();
    }
  } catch (err) {
    if (serverLogs.trim().length > 0) {
      console.error('[verify-globe-e2e] Vite preview output:\n' + serverLogs.slice(-1500));
    }
    throw err;
  } finally {
    killServerTree(serverProc);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
