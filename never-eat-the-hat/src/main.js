import { World } from './world.js';
import { prepareGeometry } from './khinkali.js';
import { paintAhead } from './rig.js';
import { Sound } from './audio.js';
import { UI } from './ui.js';
import { Game } from './game.js';
import { Save, TABLES } from './data.js';
import { damp, clamp } from './util.js';

const Q = new URLSearchParams(location.search), test = Q.has('test'); Save.load();
const cv = document.getElementById('gl'), ld = document.getElementById('ldb'), lt = document.getElementById('ldt');
const coarse = matchMedia('(pointer:coarse)').matches, small = Math.min(innerWidth, innerHeight) < 500; const lo = Q.has('lo') || (coarse && small);
const prog = (f, t) => { ld.style.transform = `scaleX(${f})`; if (t) lt.textContent = t; return new Promise(r => setTimeout(r, 0)); };

async function boot() {
  await Promise.all([document.fonts.load('40px Oi', 'Hat'), document.fonts.load('900 40px "Noto Serif Georgian"', 'ხინკალი'), document.fonts.load('600 16px "Noto Serif Georgian"', 'Hat')]).catch(() => { });
  await prog(.08, 'Boiling the water'); let world; try { world = new World(cv, { test, lo }); } catch (e) { lt.textContent = 'This browser has no WebGL, and the painting needs it.'; throw e; }
  await prog(.22, 'Pinching nineteen pleats'); prepareGeometry(lo); const names = TABLES[0].guests.map(g => g[0]); for (let i = 0; i < names.length; i++) { await prog(.3 + i * .07, i % 3 ? 'Seating the guests' : 'Hiding the forks'); paintAhead(names[i]); }
  await prog(.86, 'Lighting the lamp'); const snd = new Sound(), ui = new UI(document.getElementById('ui')); const game = new Game(world, snd, ui); const S = Save.d.set; if (matchMedia('(prefers-reduced-motion:reduce)').matches && !Save.d.runs) S.calm = true; snd.muted = S.mute; snd.vol = { music: S.music, sfx: S.sfx }; world.reduced = S.calm;

  let pr = Math.min(devicePixelRatio || 1, lo ? 1.6 : 2), slow = 0; if (Q.has('pr')) pr = +Q.get('pr'); const size = () => { const w = innerWidth, h = innerHeight; if (w < 2 || h < 2) return; const cap = lo ? 1.5e6 : 3.2e6; world.resize(w, h, Math.min(pr, Math.sqrt(cap / (w * h)))); if (game.guests.length) game.resized(); titlePan(); };
  const titlePan = () => { const p = world.portrait || 0, t = game.mode === 'title'; world.pan.t = t ? -(1 - p) * 2.95 : 0; world.panY.t = t ? p * .75 : 0; }; addEventListener('resize', size); size(); game.title(); titlePan(); world.pan.snap(world.pan.t); world.panY.snap(world.panY.t);

  // the picture is brushed in and out of black
  let paint = 0, paintT = 1, onBlack = null; const wipe = f => { paintT = 0; onBlack = f; snd.fx('wipe'); };
  ui.cb = {
    start: (t, tn = null) => { snd.init(); snd.resume(); snd.fx('ui', 2); ui.show(null); if (t === 0) { game.begin(0, tn); titlePan(); } else wipe(() => { game.begin(t); titlePan(); }); }, restart: () => { snd.init(); snd.resume(); snd.fx('ui', 2); ui.show(null); const s = game.startTable || 0; game.begin(s, game.tonight); paint = game.ti === s ? .4 : .25; titlePan(); }, pause, resume, quit: () => { snd.fx('ui'); snd.stop(); ui.show(null); wipe(() => { game.title(); titlePan(); world.pan.snap(world.pan.t); world.panY.snap(world.panY.t); ui.show('title'); }); },
    set: (k, v) => { S[k] = v; Save.d.set[k] = v; if (k === 'mute') { snd.init(); snd.setMute(v); } if (k === 'music') snd.setVol('music', v); if (k === 'sfx') { snd.init(); snd.setVol('sfx', v); snd.fx('clack', 3); } if (k === 'calm') world.reduced = v; Save.put(); }, ui: () => { snd.init(); snd.fx('ui', 1); }, hat: () => { snd.init(); snd.voice('i', [70, 76, 62], .3, .3); game.guests.forEach(g => { g.emote('horror', 1.3, 2); }); game.shockT = 1; }, wipe, count: v => { if (v % 2 === 0) snd.fx('clackS'); },
  };
  function pause() { if (game.mode !== 'play') return; game.letGo(); pid = null; snd.slurpOff(true); game.mode = 'pause'; ui.show('pause'); snd.suspend(); } function resume() { if (game.mode !== 'pause') return; game.mode = 'play'; ui.show(null); snd.resume(); last = performance.now(); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); snd.suspend(); } else if (game.mode !== 'pause') snd.resume(); }); addEventListener('blur', () => { if (!test) pause(); });
  // input: one pointer is the whole controller
  let pid = null; cv.addEventListener('pointerdown', e => { if (e.button > 0) return; if (pid !== null) { if (!e.isPrimary) return; game.letGo(); } pid = e.pointerId; try { cv.setPointerCapture(pid); } catch { } snd.init(); game.ptr.touch = e.pointerType === 'touch'; game.down(e.clientX, e.clientY); e.preventDefault(); }); cv.addEventListener('pointermove', e => { if (pid !== null && e.pointerId !== pid) return; game.move(e.clientX, e.clientY); }); const up = e => { if (e.pointerId !== pid) return; pid = null; game.up(e.clientX, e.clientY); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { if (e.pointerId === pid) { pid = null; game.letGo(); } }); cv.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('touchmove', e => { if (e.target === cv) e.preventDefault(); }, { passive: false });
  addEventListener('keydown', e => { if (e.repeat) return; if ((e.key === 'Enter' || e.code === 'Space') && ['title', 'res', 'pause'].includes(ui.cur) && !document.activeElement?.closest?.('button')) { e.preventDefault(); const b = document.querySelector(ui.cur === 'title' ? '#bStart' : '#' + ui.cur + ' .go'); b?.click(); return; } if (e.code === 'Space' && game.mode === 'play') { e.preventDefault(); snd.init(); game.key(true); } if (e.key === 'Escape' || e.key === 'p') game.mode === 'pause' ? (ui.cur === 'pause' ? resume() : ui.back()) : ['rules', 'set'].includes(ui.cur) ? ui.back() : pause(); if (e.key === 'm') { ui.cb.set('mute', !S.mute); } }); addEventListener('keyup', e => { if (e.code === 'Space') game.key(false); });

  let last = performance.now(), frames = [], acc = 0; const tick = dt => { paint = clamp(paint + (paintT > paint ? 1.9 : -3.2) * dt); if (paintT === 0 && paint <= 0 && onBlack) { const f = onBlack; onBlack = null; paintT = 1; world.post.u.uPaintSeed.value = Math.random() * 40; f(); } world.post.u.uPaint.value = paint; game.update(dt); if (game.mode !== 'pause') ui.tick(dt); };
  let fpsE = null, fw = []; const meter = raw => { if (!fpsE) { fpsE = document.createElement('div'); fpsE.id = 'fps'; document.body.append(fpsE); fw = []; } fw.push(raw); if (fw.length >= 60) { const t = fw.reduce((a, b) => a + b), w = Math.max(...fw); fpsE.textContent = `${Math.round(fw.length / t)} fps, slowest frame ${Math.round(w * 1000)} ms, ${cv.width}×${cv.height}`; fw = []; } };
  const frame = now => { requestAnimationFrame(frame); const raw = Math.min(.1, (now - last) / 1000); last = now; tick(raw); world.render(); if (S.fps) meter(raw); else if (fpsE) { fpsE.remove(); fpsE = null; } frames.push(raw); // step resolution down (never up) if the machine is struggling
    if (frames.length >= 50) { const m = frames.reduce((a, b) => a + b) / frames.length; frames = []; if (m > 1 / 48 && !document.hidden && game.mode !== 'pause') { if (++slow >= 2 && pr > .7) { pr = Math.max(.7, Math.min(pr, world.pr) * .84); slow = 0; size(); } } else slow = 0; } };
  ui.show('title'); document.getElementById('load').classList.add('off'); await prog(1, 'Sit'); if (test) { window.G = { game, world, snd, ui, Save, step: (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) tick(dt); }, render: () => world.render() }; document.getElementById('load').style.display = 'none'; window.ready = true; } else requestAnimationFrame(frame);
}
boot();
