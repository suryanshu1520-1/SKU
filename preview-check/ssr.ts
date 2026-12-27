import fs from 'node:fs';
import { renderSeoHtml } from '../server-lib/seo/bot-renderer.js';
const s = JSON.parse(fs.readFileSync('preview-check/sample.json', 'utf8'));
const r = s.rows[0]; r.summary.prelims_trap_radar = 'State Commissions, not the Ministry of Power, fix the tariff a household pays.';
r.summary.revision_targets = { data_metric: 'Losses of ₹68,832 crore', nodal_body: 'Ministry of Power', statutory_legal: 'Electricity Act, 2003' };
r.summary.static_linkages = [{ concept: 'Concurrent List', textbook_context: 'Electricity is entry 38.' }];
const m = s.mcqs[0];
fs.writeFileSync('dist/ssr-sample.html', renderSeoHtml({ ...r, mcq: m, historical_twin: { year: 2016, stem: 'UDAY is a scheme of the Government. Its purpose is:', anchor: 'Ministry of Power, 2015', takeaway: 'Read the full name of a scheme.' } } as any, '/x'));
process.exit(0);
