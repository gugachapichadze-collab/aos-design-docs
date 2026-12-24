import * as THREE from 'three';
import { clamp, lerp, smooth, angDiff, R, Spring } from './util.js';
import { Painter } from './paint.js';
import { quad } from './rig.js';

// Everything on the table that is not a khinkali. Pick it up, eat it, drink it, hand it to somebody, put it back.
// Each dish does one useful thing for the hand that is losing:
//   shirt - soaks a little broth up    song - refills the streak clock    cool - the next drink is easier and cannot burn
const S = (P, pts, o) => P.spline(pts, o);
const WHEAT = ['#6a3410', '#d08c40', '#fbdc9c'], CRUMB = ['#a87c4c', '#f0dcb0', '#fffaea'];
const PIECES = {
  bread: P => { P.form(S(P, [[58, 16], [140, 8], [150, 80], [128, 170], [100, 250], [74, 178], [50, 86]]), WHEAT, { len: 46, dir: 1.4 }); P.form(S(P, [[62, 18], [136, 12], [132, 40], [70, 44]]), CRUMB, { len: 14 }); for (let i = 0; i < 4; i++) P.brush([[74 + i * 4, 70 + i * 34], [124 - i * 4, 62 + i * 34]], '#8a4a1a', 5); },
  khachapuri: P => { P.form(S(P, [[20, 18], [100, 6], [180, 18], [146, 130], [100, 240], [54, 130]]), WHEAT, { len: 40, dir: 1.2 }); P.form(S(P, [[36, 32], [100, 24], [164, 32], [134, 120], [100, 196], [66, 120]]), ['#c8871c', '#ffd873', '#fffbe0'], { len: 26 }); for (const [x, y] of [[76, 60], [118, 82], [96, 128]]) P.form(P.oval(x, y, 13, 9), ['#9a5a18', '#e0a23c', '#ffd98a'], { len: 8 }); },
  fruit: P => { P.form(P.oval(100, 92, 78, 74), ['#4a0810', '#b8202c', '#ff8a70'], { len: 40 }); P.form(P.oval(98, 74, 58, 44), ['#e0b080', '#f6dcb0', '#fff4da'], { len: 20 }); for (let i = 0; i < 34; i++) { const a = i * 2.4, r = Math.sqrt(i / 34) * 46; P.form(P.oval(98 + Math.cos(a) * r, 74 + Math.sin(a) * r * .72, 7, 6), ['#5a0614', '#d01c34', '#ff9a94'], { len: 5, n: 8 }); } P.brush([[92, 160], [100, 178], [108, 160]], '#8a4a26', 12); },
  mtsvadi: P => { P.brush([[100, 4], [100, 254]], '#b4b2aa', 7, { taper: false }); for (let i = 0; i < 4; i++) { const y = 26 + i * 46; P.form(S(P, [[62, y - 8], [104, y - 18], [142, y - 4], [138, y + 24], [98, y + 28], [60, y + 20]]), ['#2a0e06', '#8a4020', '#e09858'], { len: 18 }); P.brush([[70, y + 4], [130, y]], '#241008', 4); } },
  herbs: P => { for (let i = 0; i < 9; i++) { const x = 100 + (i - 4) * 15, y = 26 + Math.abs(i - 4) * 9; P.brush([[100, 246], [100 + (i - 4) * 5, 140], [x, y]], '#4a7a30', 5); for (let j = 0; j < 4; j++) P.form(P.oval(x + (j % 2 ? 10 : -10), y + j * 20, 11, 7, j % 2 ? .6 : -.6), ['#1c3a14', '#4f8a34', '#b4dc78'], { len: 8, n: 12 }); } },
  cheese: P => { P.form(S(P, [[30, 26], [160, 12], [176, 90], [150, 200], [60, 214], [28, 110]]), ['#b09050', '#f4e2a8', '#fffcec'], { len: 34 }); for (const [x, y, r] of [[70, 70, 11], [120, 60, 8], [104, 118, 13], [76, 160, 9], [138, 146, 7]]) P.form(P.oval(x, y, r, r * .8), ['#8a6a30', '#c8a860', '#e8cc88'], { len: 6, n: 14 }); },
  sweets: P => { P.brush([[100, 2], [100, 40]], '#d8c8a0', 5, { taper: false }); for (let i = 0; i < 6; i++) P.form(P.oval(100 + (i % 2 ? 4 : -4), 50 + i * 34, 27 - Math.abs(i - 2) * 1.6, 23), ['#2c0810', '#7a2430', '#d87a6a'], { len: 16 }); },
  flowers: P => { P.brush([[100, 250], [96, 170], [100, 96]], '#3f6a2c', 9, { taper: false }); P.form(S(P, [[100, 170], [140, 146], [160, 156], [130, 184]]), ['#1c3a14', '#4f8a34', '#b4dc78'], { len: 16 }); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; P.form(P.oval(100 + Math.cos(a) * 36, 66 + Math.sin(a) * 34, 26, 20, a), ['#7a0c18', '#d8323c', '#ff9a84'], { len: 14 }); } P.form(P.oval(100, 66, 18, 17), ['#a8701c', '#f0bc48', '#fff0b0'], { len: 8 }); },
  stars: P => { const pts = []; for (let i = 0; i < 10; i++) { const a = -1.5708 + i * .6283, r = i % 2 ? 42 : 92; pts.push([100 + Math.cos(a) * r, 104 + Math.sin(a) * r]); } P.form(P.poly(pts), ['#c08a28', '#ffe28a', '#fffdf0'], { len: 26 }); P.glow(100, 104, 60, '#ffffff', .5, P.poly(pts)); },
  crescent: P => { P.form(S(P, [[150, 12], [80, 28], [38, 100], [52, 190], [120, 246], [168, 236], [116, 180], [104, 110], [128, 52]]), WHEAT, { len: 36 }); P.form(S(P, [[122, 34], [72, 72], [58, 120], [72, 180], [112, 220], [92, 170], [84, 110]]), ['#c8871c', '#ffd873', '#fffbe0'], { len: 20 }); },
};
const INFO = { // what it does, how many are on the plate, how big in the hand
  bread: { does: 'shirt', n: 3, s: 1.0 }, khachapuri: { does: 'song', n: 3, s: 1.15 }, fruit: { does: 'cool', n: 3, s: .95 }, mtsvadi: { does: 'song', n: 2, s: 1.25 }, herbs: { does: 'cool', n: 3, s: .95 }, cheese: { does: 'song', n: 3, s: .95 },
  sweets: { does: 'song', n: 3, s: 1.2 }, flowers: { does: 'none', n: 3, s: 1.2 }, stars: { does: 'shirt', n: 3, s: .9 }, crescent: { does: 'song', n: 3, s: 1.05 }, kantsi: { drink: 1, does: 'cool', n: 1 }, mug: { drink: 1, does: 'cool' }, pepper: { tool: 1 }, jug: { tool: 1 },
};
const DOES = { shirt: 'Soaked some up', song: 'The song holds', cool: 'Cool mouth', none: 'A flower. All right' };
const cache = {};
function pieceTex(id) { // whole, one bite, two bites
  if (cache[id]) return cache[id]; return cache[id] = [0, 1, 2].map(b => { const P = new Painter(200, 260, 70 + id.length); PIECES[id](P); if (b) { const y = b * 66; P.erase(P.rect(0, 0, 200, y - 14)); for (const [x, r] of [[48, 30], [96, 34], [148, 31]]) P.erase(P.oval(x, y - 14, r, 26)); } return P.tex(); });
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Vector3();

export class Sides {
  constructor(G) { this.G = G; this.piece = quad(pieceTex('bread')[0], 1, 1.3, { rim: .5, two: true }); this.piece.renderOrder = 772; this.piece.visible = false; G.w.scene.add(this.piece); this.fly = []; this.sway = new Spring(0, 90, 7); this.pos = new THREE.Vector3(); this.reset(); }
  reset() { this.drop(true); this.left = {}; this.fed = new Set(); this.level = 1; this.refill = 0; this.hot = null; this.piece.visible = false; for (const f of this.fly) this.G.w.scene.remove(f.m); this.fly = []; }
  newTable() { this.left = {}; this.fed.clear(); }
  /** paint this table's pieces while the screen is black, so the first grab never stutters */
  warm() { for (const id of this.list) if (PIECES[id]) pieceTex(id); }
  get list() { const st = this.G.w.still; return Object.keys(INFO).filter(k => k === 'mug' || k === 'pepper' ? 1 : st[k]?.visible); }
  obj(id) { const w = this.G.w; return id === 'mug' ? w.mug : id === 'pepper' ? w.pepper : w.still[id]; }
  count(id) { return this.left[id] ?? INFO[id].n; }
  /** the dish under a screen point, or null */
  hit(x, y) {
    const w = this.G.w; let best = null, bd = 1; for (const id of this.list) {
      const m = this.obj(id); if (id === 'mug') _a.copy(w.mugHome).setY(.6); else if (id === 'pepper') _a.copy(w.pepperHome).setY(.45); else _a.copy(m.position); const c = w.project(_a, {}), W = id === 'mug' ? 1.0 : id === 'pepper' ? .5 : m.scale.x * .86, H = id === 'mug' ? 1.3 : id === 'pepper' ? 1.0 : Math.max(.7, m.scale.y * .8);
      const e = w.project(_b.copy(_a).setX(_a.x + W / 2), {}), f = w.project(_b.copy(_a).setY(_a.y + H / 2), {}); const rx = Math.max(26, Math.abs(e.x - c.x)), ry = Math.max(26, Math.abs(f.y - c.y)); const d = Math.hypot((x - c.x) / rx, (y - c.y) / ry); if (d < bd) { bd = d; best = id; }
    } return best;
  }
  grab(id) {
    const G = this.G, I = INFO[id]; if (id === 'mug' && this.level <= .02) { G.pop('It is being refilled', G.w.mugHome.x, 1.7, G.w.mugHome.z, 'warn'); return false; }
    if (!I.drink && !I.tool && this.count(id) <= 0) { G.pop('You finished it', _a.copy(G.w.still[id].position).x, 1.2, _a.z, 'warn'); return false; }
    if (id === 'kantsi' && this.count(id) <= 0) { G.pop('The horn is empty', G.w.still.kantsi.position.x, 1.3, G.w.still.kantsi.position.z, 'warn'); return false; }
    this.held = id; this.stage = 0; this.eatT = 0; this.near = 0; this.hornLv = 1; this.sipT = 0; this.did = 0; G.phase = 'item'; G.you.pinch = 1; G.snd.fx(id === 'mug' ? 'clink' : 'lift'); G.buzz(8); G.w.camS.y.kick(-.3); this.home = id === 'mug' ? G.w.mugHome.clone() : id === 'pepper' ? G.w.pepperHome.clone() : G.w.still[id].position.clone(); this.moved = 0; this.shakeN = 0; this.pos.copy(this.home); if (!I.drink && !I.tool) this.pos.y += .3; this.rot = 0; this.sway.snap(0);
    this.mesh = I.drink || I.tool ? this.obj(id) : this.piece; if (this.mesh === this.piece) { this.piece.material.uniforms.map.value = pieceTex(id)[0]; this.piece.scale.set(I.s, I.s * 1.3, 1); this.piece.visible = true; this.left[id] = this.count(id) - 1; } else if (id === 'kantsi' || id === 'jug') { this.baseO = this.mesh.renderOrder; this.mesh.renderOrder = 772; this.baseR = this.mesh.rotation.x; } G.learn('side'); return true;
  }
  /** let go: offered to a guest, or it goes home */
  release() {
    const G = this.G, id = this.held; if (!id) return; const tool = INFO[id].tool; if (tool && (G.ptr.moved || 0) < 9) { this.drop(true); return G.poke(G.ptr.x, G.ptr.y); } const g = this.near < .5 && !INFO[id].drink && !tool && G.guestAt(G.ptr.x, G.ptr.y); if (g) return this.offer(g); if (this.stage && this.mesh === this.piece && this.near > .3) { this.swallow(); return; } this.drop();
  }
  offer(g) {
    const G = this.G, id = this.held, m = this.clonePiece(); this.stop(); this.fly.push({ m, t: 0, d: .28, a: this.pos.clone(), b: g.headAt(new THREE.Vector3()), done: () => { G.snd.fx('chomp', 0); g.face.chew = 1.6; const first = !this.fed.has(g); this.fed.add(g); g.emote(id === 'flowers' ? 'joy' : 'bliss', 1.8, 2); g.nod(1.2); if (first) { G.gift(1, g); if (G.sayT <= 0) G.sayText(['He feeds others. Write that down.', 'Good. The hand that gives is also greasy.', 'A guest who serves. The table has turned.', 'Now they will argue about who you like best.'].filter(l => !G.used.has(l))[0] || 'Good.'); } else G.pop('Thank you', g.group.position.x, 4, 0, 'good'); } });
  }
  clonePiece() { const m = quad(this.piece.material.uniforms.map.value, this.piece.scale.x, this.piece.scale.y, { rim: .5, two: true }); m.renderOrder = 772; m.position.copy(this.pos); m.rotation.z = this.rot; this.G.w.scene.add(m); return m; }
  stop() { const G = this.G; this.piece.visible = false; G.snd.slurpOff(true); if (this.held === 'kantsi' || this.held === 'jug') { this.mesh.renderOrder = this.baseO; this.mesh.rotation.x = this.baseR; } this.held = null; G.you.pinch = 0; if (G.phase === 'item') G.phase = 'idle'; G.you.puff.t = 0; G.after(.6, () => G.phase === 'idle' && !G.over && G.you.mood('deadpan')); }
  drop(quiet) { // back where it came from, along an arc
    const G = this.G, id = this.held; if (!id) return; if (this.mesh === this.piece) { const m = this.clonePiece(); if (!this.stage) this.left[id]++; this.fly.push({ m, t: 0, d: .30, a: this.pos.clone(), b: this.home.clone(), done: () => { if (!quiet) G.snd.fx('clackS'); } }); } else { const mesh = this.mesh, from = this.pos.clone(), r0 = this.rot; this.back = { mesh, id, from, r0, home: this.home.clone(), t: 0 }; } this.stop();
  }
  benefit(id) {
    const G = this.G, d = INFO[id].does; G.belly += INFO[id].drink ? .05 : .035; G.you.belly.t = G.bellyShape(); G.you.belly.kick(1.4); if (d === 'shirt') G.shirtHeal(6, .12); if (d === 'song' && G.combo) G.comboT = G.comboMax(); if (d === 'cool') { G.burnT = 0; G.cool = 9; } G.idleT = 0; G.you.mood('bliss'); G.pop(d === 'song' && !G.combo ? 'Good' : DOES[d], ...G.beside(), 'good'); if (G.belly >= 1) G.after(.25, () => G.popBelt());
  }
  swallow() { const id = this.held; this.G.snd.fx('gulp'); this.G.you.face.chew = 1; this.stop(); this.benefit(id); }
  update(dt, raw) {
    const G = this.G, w = G.w, you = G.you; this.sway.step(dt);
    for (const f of this.fly) { f.t += dt / f.d; const k = Math.min(1, f.t); f.m.position.lerpVectors(f.a, f.b, smooth(0, 1, k)); f.m.position.y += Math.sin(k * Math.PI) * .5; f.m.scale.multiplyScalar(1 - dt * 1.6 * k); if (k >= 1) { w.scene.remove(f.m); f.done(); } } this.fly = this.fly.filter(f => f.t < 1);
    if (this.level <= .02 && this.held !== 'mug') { this.refill += dt; if (this.refill > 3) { this.level = 1; this.refill = 0; G.snd.fx('sip'); if (G.mode === 'play') G.pop('Poured', w.mugHome.x, 1.7, w.mugHome.z, 'good'); } }
    w.beer.scale.y = Math.max(.02, this.level);
    if (this.back) { const b = this.back; b.t += dt / .34; const k = smooth(0, 1, b.t); b.mesh.position.lerpVectors(b.from, b.home, k); b.mesh.position.y += Math.sin(k * Math.PI) * .3; b.mesh.rotation.z = lerp(b.r0, 0, k); if (b.t >= 1) { b.mesh.position.copy(b.home); b.mesh.rotation.z = 0; G.snd.fx(b.id === 'mug' ? 'thump' : 'clackS'); if (b.id === 'mug') w.thump(.6); this.back = null; } }
    else if (this.held !== 'mug') { w.mug.position.copy(w.mugHome); w.mug.rotation.z = 0; }
    w.mug.position.y += this.held === 'mug' ? 0 : w.tableG.position.y; w.mugSh.position.set(w.mugHome.x + .12, .013, w.mugHome.z);
    // whatever the hand is over leans up a little to meet it
    const over = G.mode === 'play' && G.phase === 'idle' && !G.ptr.touch ? this.hit(G.ptr.x, G.ptr.y) : null; for (const id of this.list) { const m = this.obj(id), u = m.userData; u.up = lerp(u.up || 0, over === id ? 1 : 0, 1 - Math.exp(-14 * raw)); if (this.held === id || this.back?.id === id) continue; if (id === 'mug') { m.scale.setScalar(1 + u.up * .07); m.rotation.z = u.up * -.05; } else if (id === 'pepper') m.scale.setScalar(1 + u.up * .1); else { m.position.y = (u.y0 ?? m.position.y) + u.up * .10; const e = m.material.uniforms.uTint.value, c = INFO[id].tool || this.count(id) > 0 ? 1 + u.up * .22 : .5; e.set(c, c, c, 1); } }
    if (!this.held) return;
    const id = this.held, I = INFO[id], mouth = G.mouthPoint(_m), h = G.hover; const grip = id === 'mug' ? .55 : 0; const d = Math.hypot(h.x - mouth.x, h.y - mouth.y); const want = smooth(1.75, .85, d); this.near = lerp(this.near, want, 1 - Math.exp(-18 * raw)); const n = this.near, lv = id === 'mug' ? this.level : this.hornLv; let rot, tx, ty, tz;
    if (I.tool) { // pepper: shake it over the plate. jug: tip it over the mug
      const sp = Math.hypot(h.x - (this.hx ?? h.x), h.y - (this.hy ?? h.y)) / Math.max(raw, .004); this.hx = h.x; this.hy = h.y; const overMug = id === 'jug' && Math.hypot(h.x - w.mugHome.x, (h.y - 1.4) * .6) < 1.1 && this.level < .98; rot = id === 'pepper' ? 2.6 : overMug ? .95 : 0; tx = h.x; ty = Math.max(id === 'pepper' ? .9 : .9, h.y + (id === 'pepper' ? .4 : .2)); tz = h.z;
      if (id === 'pepper') { this.near = 0; if (d < .9 && !this.sneezed) { this.sneezed = 1; G.sneeze(); G.after(1.4, () => { this.sneezed = 0; }); } this.shakeN += sp > 5 ? dt * sp * .12 : 0; if (this.shakeN > .5) { this.shakeN = 0; G.pepperAt(this.pos.x, this.pos.z, this.pos.y); } }
      else { if (overMug) { this.level = Math.min(1, this.level + dt * .9); this.refill = 0; if ((this.pour = (this.pour || 0) + dt) > .16) { this.pour = 0; G.snd.fx('drip'); } for (let i = 0; i < 2; i++) G.bits.add({ x: this.pos.x - .55, y: this.pos.y + .35, z: this.pos.z + .1, vx: -.5, vy: -1, g: -12, r: .045, col: [.85, .45, .08], life: .45, a: 1, k: .2 }); if (this.level >= .98) G.pop('Full', w.mugHome.x, 1.7, w.mugHome.z, 'good'); } if (d < 1 && !G.used.has('jugmouth')) { G.used.add('jugmouth'); G.sayText('Not from the jug. There are children present.'); } this.near = 0; } }
    else if (I.drink) { rot = id === 'mug' ? n * lerp(1.55, .75, lv) : n * lerp(-.9, -.1, lv); const lx = id === 'mug' ? -.38 : .60, ly = id === 'mug' ? 1.06 : .42, c = Math.cos(rot), s = Math.sin(rot); const mx = mouth.x - (lx * c - ly * s), my = mouth.y + .10 - (lx * s + ly * c); tx = lerp(h.x - grip, mx, n); ty = lerp(Math.max(.05, h.y - (id === 'mug' ? .55 : 0)), my, n); tz = lerp(h.z, mouth.z + .42, n); }
    else { rot = lerp(clamp((h.x - this.pos.x) * -.4, -.5, .5), .42, n); tx = lerp(h.x, mouth.x + .22, n); ty = lerp(h.y, mouth.y + .20 - I.s * (.56 - this.stage * .33), n); tz = lerp(h.z, mouth.z + .22, n); }
    const f = 1 - Math.exp(-28 * raw), ox = this.pos.x; this.pos.x += (tx - this.pos.x) * f; this.pos.y += (ty - this.pos.y) * f; this.pos.z += (tz - this.pos.z) * f; this.sway.kick((this.pos.x - ox) * -3 * (1 - n)); this.rot += angDiff(rot, this.rot) * (1 - Math.exp(-14 * raw)); const m = this.mesh; m.position.copy(this.pos); m.rotation.z = this.rot + clamp(this.sway.x, -.6, .6); if (id === 'kantsi') m.rotation.x = lerp(this.baseR, 0, n); if (I.tool) { const c0 = Math.cos(m.rotation.z), s0 = Math.sin(m.rotation.z), o = id === 'pepper' ? .4 : 0; m.position.x += s0 * o; m.position.y -= c0 * o; }
    { const c = Math.cos(m.rotation.z), s = Math.sin(m.rotation.z), gx = id === 'mug' ? .56 : id === 'kantsi' ? -.25 : .02, gy = id === 'mug' ? .50 : id === 'kantsi' ? -.2 : id === 'pepper' ? .75 : id === 'jug' ? .35 : -(I.s || 1) * .42; you.handPos.set(this.pos.x + gx * c - gy * s, this.pos.y + gx * s + gy * c, this.pos.z + .06); if (id === 'pepper') you.handPos.set(m.position.x - s * .16, m.position.y + c * .16, m.position.z + .06); you.handRot += angDiff(id === 'pepper' ? -.7 : lerp(-.5, -2.3, smooth(.8, 2.4, this.pos.y)), you.handRot) * (1 - Math.exp(-14 * raw)); }
    if (I.tool) return; if (G.freeze) { you.mood('ready'); G.snd.slurpOff(true); this.sipping = false; return; } if (n < .8) { if (this.sipping) { this.sipping = false; G.snd.slurpOff(); you.puff.t = 0; } you.mood(n > .15 ? 'aah' : 'ready'); return; }
    if (I.drink) { // tip it up, keep holding
      if (!this.sipping) { this.sipping = true; G.snd.slurpOn(); you.mood('slurp'); } const rate = id === 'mug' ? .55 : .5; const v = Math.max(0, lv - dt * rate); this.did += lv - v; if (id === 'mug') this.level = v; else this.hornLv = v; G.snd.slurpSet(clamp(1 - v) * .8, .2); you.puff.t = .35 + Math.sin(G.t * 16) * .25; this.sipT += dt; if (this.sipT > .42) { this.sipT = 0; G.snd.fx('gulp'); you.nodS.kick(-1.6); }
      if (id === 'mug' && (this.did >= .5 || v <= 0)) { this.did = 0; G.beers++; this.benefit(id); this.sipping = false; if (G.beers === 4) { G.gag('hiccup'); G.hic = 5; G.sayText('Now he has the hiccups. In six-eight.'); } }
      if (id === 'mug' && v <= 0) { G.snd.slurpOff(); return this.drop(); }
      if (id === 'kantsi' && v <= 0) { G.snd.slurpOff(); this.left[id] = 0; this.benefit(id); G.gift(3, null); G.snd.toast(1); G.guests.forEach(g => { g.emote('joy', 1.8, 2); g.raise(1, 1.4); }); G.sayText('To the bottom. A horn cannot be put down.'); this.drop(); }
    } else { this.eatT += dt; if (this.eatT > .17 || !this.stage) { you.mood('aah'); you.puff.t = this.stage * .12; } if (this.eatT > (this.stage ? .34 : .14)) { this.eatT = 0; this.stage++; G.snd.fx('chomp', this.stage); you.mood('eat'); you.face.v[6].kick(-12); you.nodS.kick(-1.6); you.puff.t = .45; you.bob.kick(-.8); G.crumbs(mouth, id); if (this.stage >= 3) return this.swallow(); this.piece.material.uniforms.map.value = pieceTex(id)[this.stage]; } }
  }
}
