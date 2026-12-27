import { chromium } from 'playwright';
import fs from 'node:fs';
const [,, kind, brief] = process.argv; const part = 'live';
const after = part === 'after';
const base = 'https://www.tark.live';
const phone = kind === 'phone';
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 860 }, isMobile: phone, hasTouch: phone });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('EXC ' + e.message.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error' && !/zzz/.test(m.text())) errs.push('CON ' + m.text().slice(0, 250)); });

// Look only: nothing that saves or sends a test is allowed out.
await page.route('**/api/**', (r) => r.request().method() !== 'GET' && !/explanation|daily-challenge.check|training-questions/.test(r.request().url()) ? (console.log('TEXT blocked', r.request().url()), r.abort()) : r.continue());
page.on('response', (r) => { if (r.status() >= 400) console.log('TEXT status', r.status(), r.url().slice(0, 160)); });
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (n) => {
  const info = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - (matchMedia('(pointer: coarse)').matches ? 390 : innerWidth), wide: [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > (matchMedia('(pointer: coarse)').matches ? 391 : innerWidth) && getComputedStyle(e).position !== 'fixed'; }).slice(0, 6).map((e) => e.tagName + '.' + String(e.className).slice(0, 60)), h: document.documentElement.scrollHeight, title: document.title, h1: document.querySelector('h1')?.textContent?.slice(0, 80) }));
  console.log('PAGE', n, JSON.stringify(info));
  const b = (await page.screenshot({ type: 'jpeg', quality: 50 })).toString('base64');
  for (let i = 0; i < b.length; i += 3000) console.log('IMG', `${kind}-${part}-${n}`, b.slice(i, i + 3000));
};
const go = async (p, ms = 2500) => { await page.goto(base + p, { waitUntil: 'domcontentloaded' }); await wait(ms); };
const click = async (name, role = 'button') => { const l = page.getByRole(role, { name }).filter({ visible: true }).first(); try { await l.click({ timeout: 4000 }); await wait(700); return true; } catch (e) { console.log('NOCLICK', String(name), e.message.split('\n')[0]); return false; } };
const text = async (re) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(re); console.log('TEXT', String(re), m ? JSON.stringify(m[0].slice(0, 200)) : 'none'); return !!m; };
const step = async (name, fn) => { try { await fn(); } catch (e) { console.log('STEPFAIL', name, e.message.split('\n').slice(0, 2).join(' ')); } };

const sheet = async (n) => { // the page as it would print
  await wait(800); await page.emulateMedia({ media: 'print' }); await wait(500); await shot(n); 
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); await page.emulateMedia({ media: null }); await wait(300); };
const see = async (sel, n, block = 'center') => { const ok = await page.evaluate(([q, b]) => { const e = document.querySelector(q); e?.scrollIntoView({ block: b }); return !!e; }, [sel, block]); await wait(400); if (ok) await shot(n); else console.log('NOSEE', n); };


await step('home', async () => { await go('/', 4000); await shot('home'); await text(/₹\s?\d+/); });
await step('brief', async () => { await go('/intelligence', 5000); await shot('brief'); await click(/^Read brief/); await wait(2500); await shot('reader'); });
await step('question', async () => { await go(new URL(brief).pathname, 5000); await shot('deeplink'); });
await step('edition', async () => { await go('/daily-edition', 5000); await shot('edition'); });
await step('drill', async () => { await go('/', 3000); await click(/8-minute/); await wait(4000); await shot('daily-drill'); await page.locator('[role=radiogroup] [role=radio]').first().click(); await click(/Check answer/); await wait(2500); await shot('daily-checked'); });
await step('papers', async () => { await go('/arena', 3500); await click(/Past questions/, 'tab') || await click(/Past questions/); await wait(2000); await shot('papers'); await click(/^Start 20/); await wait(4000); await shot('paper-q1'); });
await step('practice', async () => { await go('/arena', 3500); await click(/Practice/, 'tab') || await click(/^Practice/); await wait(1500); await shot('practice'); });
await step('404', async () => { await go('/no-such-page', 2500); await shot('404'); });
await step('observatory', async () => { await go('/observatory', 4000); await shot('observatory'); });
await step('support', async () => { await go('/manifesto', 3000); await shot('manifesto'); await text(/[Ss]upport[^.]{0,120}/); });
await step('privacy', async () => { await go('/privacy', 2500); await shot('privacy'); });
const fonts = await page.evaluate(() => [...new Set([...document.querySelectorAll('body *')].map((e) => getComputedStyle(e).fontFamily.split(',')[0]))]);
console.log('TEXT fonts', fonts.join(' | '));
console.log('ERRORS', errs.length); [...new Set(errs)].forEach((e) => console.log(e));
await browser.close(); process.exit(0);
