// the real loop, real input, real time: storage blocked, keyboard, touch, tab-away. node tools/env.mjs <storage|keys|touch|away> <outdir>
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url';
const { chromium, devices } = createRequire(import.meta.url)('playwright'); const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); const [, , C, out] = process.argv; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch(); const o = C === 'touch' ? { viewport: { width: 780, height: 360 }, hasTouch: true, isMobile: true } : { viewport: { width: 480, height: 300 } }; const p = await (await b.newContext(o)).newPage(); let errs = 0;
p.on('pageerror', e => { errs++; console.log(C, 'PAGEERROR', e.stack.slice(0, 500)); }); p.on('console', m => { if (m.type() === 'error') { errs++; console.log(C, m.text().slice(0, 300)); } });
if (C === 'storage') await p.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied'); } }));
await p.goto('file://' + root + '/dist/index.html?pr=.5&live'); await p.waitForTimeout(6000);
const say = async (n) => console.log(C, n, JSON.stringify(await p.evaluate(() => ({ on: [...document.querySelectorAll('.scr.on')].map(e => e.id), mode: window.G?.game.mode, phase: window.G?.game.phase, knots: document.querySelector('.score b')?.textContent, paused: document.body.className }))));
await say('loaded');
if (C === 'keys') { await p.keyboard.press('Enter'); await p.waitForTimeout(3500); await say('enter'); for (let i = 0; i < 14; i++) { await p.keyboard.down('Space'); await p.waitForTimeout(i % 4 === 2 ? 900 : 90); await p.keyboard.up('Space'); await p.waitForTimeout(700); } await say('after 14 presses'); await p.keyboard.press('Escape'); await p.waitForTimeout(900); await say('escape'); await p.keyboard.press('Escape'); await p.waitForTimeout(900); await say('escape2'); }
else if (C === 'touch') { await p.tap('#bStart'); await p.waitForTimeout(4000); await say('tap'); }
else { await p.click('#bStart'); await p.waitForTimeout(3500); await say('start'); }
if (C === 'away') { await p.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); Object.defineProperty(document, 'visibilityState', { get: () => 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(900); await say('hidden'); }
await p.screenshot({ path: `${out}/${C}.png` }); console.log(C, 'errors', errs); await b.close();
