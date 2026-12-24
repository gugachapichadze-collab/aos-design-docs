// node tools/play.mjs <scenario.js> <outdir> [w] [h] [query] — runs dist/index.html headless in stepped time.
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright'); const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [, , scen, out, w = 1280, h = 720, q = ''] = process.argv; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: +w < 600 }); let errs = 0;
p.on('console', m => { if (/GPU stall|GL Driver/.test(m.text())) return; if (m.type() === 'error' || m.type() === 'warning') errs++; console.log(`[${m.type()}]`, m.text().slice(0, 900)); }); p.on('pageerror', e => { errs++; console.log('PAGEERROR', e.stack.slice(0, 900)); });
await p.goto('file://' + root + '/dist/index.html?test&pr=1' + q); await p.waitForFunction('window.ready', null, { timeout: 60000 }); await p.addScriptTag({ path: root + '/tools/bot.js' });
const shot = async n => { await p.evaluate(() => G.render()); await p.screenshot({ path: `${out}/${n}.png` }); }; const s = (await import(path.resolve(scen))).default; await s({ p, shot, ev: (f, a) => p.evaluate(f, a) }); console.log('console errors/warnings:', errs); await b.close();
