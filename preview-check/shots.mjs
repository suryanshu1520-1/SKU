import { chromium } from 'playwright';
import fs from 'node:fs';
const [,, kind, part] = process.argv;
const after = part === 'after';
const base = 'http://127.0.0.1:3000';
const live = 'https://www.tark.live';
const phone = kind === 'phone';
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 860 }, isMobile: phone, hasTouch: phone });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('EXC ' + e.message.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|supabase/i.test(m.text())) errs.push('CON ' + m.text().slice(0, 250)); });
let submit = 'local'; let mark = true;
// Read-only addresses come from the live site, so the pages show real stories. Nothing is written.
await page.route('**/api/**', async (route) => {
  const req = route.request(); const u = new URL(req.url());
  if (u.pathname === '/api/submit-quiz' && submit === 'guest') return route.fulfill({ json: { sessionId: null, guest: true, percentile: 0, reviewItems: sample.mcqs.slice(0, 4).map((m, n) => ({ questionId: m.id, questionText: m.question, options: Object.fromEntries(m.options.map((o, k) => ['ABCD'[k], o])), correctOption: 'ABCD'[m.correct_index], selectedOption: n === 1 ? null : n === 2 ? 'D' : 'ABCD'[m.correct_index], verdict: n === 1 ? 'blank' : n === 2 ? 'wrong' : 'correct', timeSpentSeconds: 20 + n, subject: m.subject, explanation: n === 3 ? null : m.explanation, unavailable: false })), stats: { correct: 1, incorrect: 0, unattempted: 9, totalTimeSeconds: 42, subjectStats: { Polity: { correct: 1, total: 10 } } } } });
  if (u.pathname === '/api/current-affairs-quiz') return route.fulfill({ json: { questions: sample.mcqs.slice(0, 5).map((m) => ({ id: m.id, affair_url: m.affair_url, question_text: m.question, options_matrix: Object.fromEntries(m.options.map((o, n) => ['ABCD'[n], o])), subject_category: m.subject })) } });
  if (u.pathname === '/api/explanation' && mark) return route.fulfill({ json: { correct_option: 'A', explanation: sample.mcqs[0].explanation } });
  if (req.method() === 'GET' && !/mode=(daily|pyq)/.test(u.search) && /^\/api\/(intelligence|questions|policy-radar|syllabus)/.test(u.pathname)) {
    try { const r = await fetch(live + u.pathname + u.search); return route.fulfill({ status: r.status, contentType: r.headers.get('content-type') || 'application/json', body: Buffer.from(await r.arrayBuffer()) }); } catch { return route.abort(); }
  }
  return route.continue();
});
const sample = JSON.parse(fs.readFileSync(new URL('./sample.json', import.meta.url), 'utf8'));
const stamp = (n) => new Date(Date.now() - n * 1800e3).toISOString();
const stories = sample.rows.map((r, n) => ({ ...r, created_at: stamp(n), published_at: stamp(n) }));
stories[0].summary.revision_targets = { data_metric: 'Discom losses of ₹68,832 crore in 2022-23', nodal_body: 'Ministry of Power', statutory_legal: 'Electricity Act, 2003' };
stories[0].summary.prelims_trap_radar = 'State Commissions, not the Ministry of Power, fix the tariff a household pays.';
stories[0].summary.mains_analysis = { context: 'States own most distribution companies and set out to keep farm and home tariffs low.', core_implications: 'Losses return to state budgets as subsidy and debt.', way_forward: 'Pay subsidies on time and meter every feeder.' };
await page.addInitScript(() => { window.print = () => {}; });
await page.route('**/*.supabase.co/**', (r) => {
  const u = new URL(r.request().url()); const t = u.pathname.split('/').pop();
  if (t === 'current_affairs') { const src = u.searchParams.getAll('source'); const prs = src.includes('eq.PRS'); const id = u.searchParams.get('id');
    return r.fulfill({ json: id?.startsWith('eq.') ? stories.filter((x) => 'eq.' + x.id === id) : stories.filter((x, n) => prs ? x.source === 'PRS' : true).map((x) => (prs || x.source !== 'PRS') ? x : { ...x, source: 'PIB' }) }); }
  if (t === 'current_affairs_mcqs') { const url = u.searchParams.get('affair_url'); return r.fulfill({ json: sample.mcqs.filter((m) => !url || 'eq.' + m.affair_url === url) }); }
  if (t === 'pib_digests') return r.fulfill({ json: sample.digests });
  return r.fulfill({ json: [] });
});
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (n) => {
  const info = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, h: document.documentElement.scrollHeight, title: document.title, h1: document.querySelector('h1')?.textContent?.slice(0, 80) }));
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

await step('home', async () => { await go('/', 3500); await shot('home'); await page.evaluate(() => scrollTo(0, innerHeight * 1.1)); await wait(400); await shot('home2'); });
await step('brief', async () => { await go('/intelligence', 4500); await click(/^Latest|^All briefs/, 'tab'); await wait(800); await shot('brief'); });
await step('edition', async () => { await go('/daily-edition', 4000); await shot('edition'); if (after) { await click(/Export PDF/); await sheet('print-edition'); } await click(/Quiz me/); await wait(1200); await shot('edition-quiz'); });
await step('reader', async () => { await go('/intelligence', 4000); await click(/^Latest|^All briefs/, 'tab'); await click(/^Read brief/); await wait(1500); await shot('reader');
  if (after) { await see('.brief-mcq', 'reader-question'); await page.locator('.brief-mcq-options [role=radio]').first().click({ timeout: 4000 }); await wait(900); await shot('reader-marked'); await click(/Export PDF/); await sheet('print-brief'); }
  await see('.brief-practice', 'reader-end'); });
await step('observatory', async () => { await go('/observatory', 3500); await shot('observatory'); await click(/Past questions/, 'tab'); await wait(2000); await shot('observatory-past'); });
await step('arena', async () => { await go('/arena'); await shot('arena'); await click(/Practice/, 'tab') || await click(/^Practice/); await wait(800); await shot('arena-practice'); });
await step('profile', async () => { await go('/profile', 2500); await shot('profile'); });
await step('drill8', async () => { await go('/', 3000); await click(/8-minute/); await wait(2500); await shot('daily-drill'); });
if (after) {
  await step('404', async () => { await go('/no-such-page'); await shot('404'); });
  for (const [p, n] of [['/globe/lesson_farakka', 'lesson'], ['/humanities/kant', 'thinker']]) await step(n, async () => { await go(p, 3000); await shot(n); });
  await step('papers', async () => { await go('/arena'); await click(/Past questions/, 'tab') || await click(/Past questions/); await wait(1800); await shot('papers'); await click(/By topic/, 'radio') || await click(/By topic/); await shot('papers-topic'); await click(/By year/, 'radio'); });
  await step('sit', async () => { await click(/^Start 20/); await wait(2500); await shot('paper-q1'); await page.locator('[role=radiogroup][aria-label=Answers] [role=radio]').first().click(); mark = true; await click(/Check answer/); await wait(1500); await shot('paper-checked');
    if (phone) await click(/All questions/); await click(/Finish now/); await click(/Finish and see results/); await wait(2000); await shot('send-failed');
    submit = 'guest'; await click(/Send again|Send my answers/); await wait(2500); await shot('results'); await see('#session-review', 'review', 'start'); });
  await step('ssr', async () => { const c2 = await browser.newContext({ viewport: page.viewportSize(), javaScriptEnabled: false }); const p2 = await c2.newPage(); await p2.goto(base + '/globe/lesson_farakka'); await p2.waitForTimeout(1500); const b = (await p2.screenshot({ type: 'jpeg', quality: 50 })).toString('base64'); for (let i = 0; i < b.length; i += 3000) console.log('IMG', `${kind}-${part}-server-lesson`, b.slice(i, i + 3000)); });
}
const fonts = await page.evaluate(() => [...new Set([...document.querySelectorAll('body *')].map((e) => getComputedStyle(e).fontFamily.split(',')[0]))]);
console.log('TEXT fonts', fonts.join(' | '));
console.log('ERRORS', errs.length); [...new Set(errs)].forEach((e) => console.log(e));
await browser.close(); process.exit(0);
