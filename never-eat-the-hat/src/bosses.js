import * as THREE from 'three';
import { clamp, lerp, damp, smooth, R, Spring, TAU } from './util.js';
import { Guest, quad } from './rig.js';
import { paintArm } from './cast.js';
import { STILL } from './scenery.js';
import { PLATTER, KNOTS } from './world.js';
import { Khinkali, KNOT_Y, K_SCALE } from './khinkali.js';
import { BEBIA, ENDLESS } from './script.js';
import { LU } from './shaders.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), _p = V(), _q = V();
const slideIn = (g, home, side, dt, k) => { k.t = Math.min(1, k.t + dt * 1.4); const f = 1 - Math.pow(1 - k.t, 3); g.home.set(home.x + side * (1 - f) * 5, home.y - (1 - f) * .6, home.z); };

// ------------------------------------------------------------ 1. The Tourist. He has brought his own.
class Tourist {
  constructor(G) {
    this.G = G; this.hp = 3; this.wantsKnots = true; const p = G.w.portrait; this.guest = new Guest('tourist', 1); this.side = 1; this.home = V(lerp(1.95, 1.25, p), lerp(-.42, .55, p), -.75); this.guest.place(9, 0, -.75); this.guest.arm.visible = false; this.guest.armS.t = -1; G.w.scene.add(this.guest.group); this.sl = { t: 0 }; this.guest.emote('joy', 9);
    this.arm = quad(paintArm('tourist').tex(), 1.5, 3.0, { two: true, imp: 1.8 }); this.arm.renderOrder = 940; G.w.scene.add(this.arm); this.tip = V(3, 4, 2); this.goal = V(2, 3, 2); this.state = 'hover'; this.T = 6.5; this.t = -1.2; this.out = 0; this.spin = null; this.vic = null; G.say('tourist', 3); G.ui.boss({ name: 'The Tourist', sub: 'Eat. Every knot goes at his fork', n: 3 }); G.guests.forEach(g => g.emote('horror', 2, 2)); G.snd.fx('camera'); G.after(.25, () => G.snd.fx('camera')); G.w.post.u.uFlash.value = 1.2; this.stuck = [];
  }
  target() { return this.state === 'gone' || this.state === 'won' ? null : { pos: this.tip.clone().add(_p.set(.12, .35, 0)), boss: 1 }; }
  pickVictim() { const G = this.G, c = G.dishes.filter(d => d && d.drop <= 0 && !d.k.torn); return c.length ? c[Math.floor(R() * c.length)] : null; }
  onHit() {
    const G = this.G; if (this.state === 'gone' || this.state === 'won') return; this.hp--; G.ui.bossHp(this.hp); G.snd.fx('fork'); G.snd.fx('slam'); G.stop = .09; G.slow(.3, .5); G.shakeIt(.6); this.state = 'gone'; this.t = 0; this.guest.emote('horror', 2, 3); G.guests.forEach(g => g.emote('joy', 1.6, 1.5)); const f = quad(STILL.fork().tex(), .34, 1.5, { rim: .4 }); f.position.copy(this.tip); f.renderOrder = 945; G.w.scene.add(f); this.stuck.push({ m: f, t: 0, a: this.tip.clone(), b: V(R.range(-3.5, 3.5), R.range(4.2, 5.2), -6.5), r: R.range(20, 30) }); G.pop(['He is out of forks!', 'One left!', 'Disarmed!'][this.hp], this.tip.x, this.tip.y + .5, 1, 'gold'); G.combo && (G.comboT = G.comboMax()); if (this.hp > 0) G.say('touristHit', 2); else this.win(); }
  win() { const G = this.G; this.state = 'won'; this.t = 0; G.stage = 'won'; this.guest.emote('grief', 1); G.after(.9, () => { G.say('touristWin', 3); this.arm.visible = false; this.guest.emote('aah', .8); const k = this.pet = new Khinkali('kalakuri', { size: .9 }); k.held = true; G.w.scene.add(k.group); }); G.after(1.9, () => { this.guest.emote('bliss', 5); this.guest.face.wet = 1; if (this.pet) { G.w.scene.remove(this.pet.group); this.pet = null; } G.snd.perfect(4); G.snd.toast(.9); G.guests.forEach(g => { g.raise(1, 2); g.emote('joy', 2.4, 2); }); G.gift(5, this.guest); }); G.bossDone(3.9); }
  onEaten() { } stop() { this.arm.visible = false; }
  update(dt, t) {
    const G = this.G, g = this.guest; slideIn(g, this.home, 1, dt, this.sl); g.update(dt, t, this.state === 'aim' && this.vic ? _q.set(this.vic.x, 1, 2) : G.eye, 0); this.t += dt; if (this.pet) { this.pet.group.position.set(this.home.x + .15, this.home.y + 2.55, .2); this.pet.group.rotation.z = -2.6; this.pet.update(dt, G.w.cam); }
    for (const s of this.stuck) { s.t = Math.min(1, s.t + dt * 2.4); s.m.position.lerpVectors(s.a, s.b, s.t); s.m.position.y += Math.sin(s.t * Math.PI) * 1.4; s.m.rotation.z = s.t < 1 ? s.t * s.r : s.r % TAU + Math.exp(-(s.d = (s.d || 0) + dt) * 5) * Math.sin(s.d * 50) * .3; if (s.t >= 1 && !s.h) { s.h = 1; G.snd.fx('thump'); s.m.renderOrder = -15; } }
    if (this.state === 'gone') { this.goal.set(this.home.x + 1.2, 5.4, 1); if (this.t > 1.7 && this.hp > 0) { this.state = 'hover'; this.t = 0; this.T = lerp(3.6, 6, this.hp / 3); this.guest.emote('joy', 3); G.snd.fx('fork'); } }
    if (this.state === 'hover') { this.goal.set(1.5 + Math.sin(t * 2.2) * .4, 2.9 + Math.sin(t * 3.1) * .15, 1.7); if (this.t > 1.1) { this.vic = this.pickVictim(); if (this.vic) { this.state = 'aim'; this.t = 0; } } }
    if (this.state === 'aim') { const d = this.vic; if (!G.dishes.includes(d)) { this.state = 'hover'; this.t = .3; } else { const f = this.t / this.T; this.goal.set(d.x + .1 + Math.sin(t * (5 + f * 22)) * .07 * (1 + f), lerp(2.7, 1.75, f), d.z + .1); d.k.jig = Math.max(d.k.jig, f * .5); G.ui.bossT(f); if (f >= 1) { this.state = 'stab'; this.t = 0; } } }
    if (this.state === 'stab') { this.goal.set(this.vic.x, .75, this.vic.z + .1); if (this.t > .10 && !this.did) { this.did = 1; const d = this.vic; G.snd.fx('fork'); if (G.dishes.includes(d) && !G.over) { G.clearDish(d.i); G.w.scene.remove(d.k.group); G.snd.fx('boom'); G.shakeIt(.8); G.stop = .08; G.broth.burst(_p.set(d.x, .7, d.z), 60, 7, .10, [0, .8, -.25]); for (let i = 0; i < 5; i++) { G.puddles.add(d.x + R.range(-1, 1), d.z + R.range(-.4, 1), R.range(.3, .55)); } G.hurt(13); for (let i = 0; i < 3; i++) G.you.splat(R.range(-.8, .8), R.range(.8, 1.9), R.range(.09, .2), .2); G.react('horror', 1); G.say('touristStab', 3); G.breakCombo(true); G.after(.8, () => G.fillPlatter()); } else { G.snd.fx('slam'); G.pop('Clang', 0, 1.4, 2, 'good'); } } if (this.t > .7) { this.did = 0; this.state = 'hover'; this.t = 0; } }
    const sp = this.state === 'stab' ? 40 : 7; this.tip.lerp(this.goal, 1 - Math.exp(-sp * dt)); // arm quad: fork end at tip, shoulder off to his side
    const sh = _q.set(this.home.x + .9, 3.4, .1), L = 3.0; _p.copy(this.tip).sub(sh); const a = Math.atan2(_p.y, _p.x); const vis = this.state !== 'won' && !(this.state === 'gone' && this.t > .15) && this.arm.visible; this.arm.material.uniforms.uTint.value.w = damp(this.arm.material.uniforms.uTint.value.w, vis ? 1 : 0, 20, dt); this.arm.rotation.z = a - Math.PI / 2; this.arm.position.set(this.tip.x - Math.cos(a) * L * .46, this.tip.y - Math.sin(a) * L * .46, this.tip.z);
  }
  dispose() { const s = this.G.w.scene; s.remove(this.guest.group, this.arm); this.stuck.forEach(x => s.remove(x.m)); if (this.pet) s.remove(this.pet.group); this.guest.dispose(); }
}

// ------------------------------------------------------------ 2. The Grandmother. You ate nothing.
class Bebia {
  constructor(G) {
    this.G = G; this.slots = 7; this.need = 6; this.have = 0; this.lines = BEBIA.slice().sort(() => R() - .5); const p = G.w.portrait; this.guest = new Guest('bebia', 1.1); this.home = V(lerp(-1.95, -1.3, p), lerp(-.62, .5, p), -.72); this.guest.place(-9, 0, -.72); this.guest.rest = 'suspicious'; G.w.scene.add(this.guest.group); this.sl = { t: 0 }; this.t = 1.6; this.every = 3.1; G.say('bebia', 3); G.ui.boss({ name: 'The Grandmother', sub: 'Eat faster than she loves you', n: 6 }); G.guests.forEach(g => { g.emote('respect', 1.6); g.nod(1.4); }); G.snd.layer += 1;
  }
  target() { return null; }
  onEaten(k, r) { const G = this.G; if (this.done) return; const v = /perfect|greedy/.test(r) ? 2 : 1; this.have += v; G.ui.bossHp(Math.max(0, this.need - this.have)); this.guest.emote(v > 1 ? 'proud' : 'suspicious', 1.4, 1); if (v > 1) this.guest.nod(1); if (this.have >= this.need) this.win(); }
  win() { const G = this.G; this.done = true; G.stage = 'won'; this.guest.emote('proud', 6, 2); G.say('bebiaWin', 3); G.after(1.3, () => { this.wipeT = 1.3; G.snd.fx('wipe'); G.snd.fx2('wipe', .35); G.you.mood('strain'); }); G.after(2.4, () => { G.shirt = Math.min(100, G.shirt + 30); G.you.clean(.8); G.you.mood('proud'); G.pop('She cleaned your shirt', 0, 2.6, 1, 'gold'); G.sayText('Now at least you look like somebody’s.', 'Grandmother'); G.gift(5, this.guest); G.snd.toast(.8); }); G.bossDone(4.8); }
  stop() { this.done = true; }
  update(dt, t) {
    const G = this.G, g = this.guest; slideIn(g, this.home, -1, dt, this.sl); g.talkT = Math.max(0, (g.talkT || 0) - dt); g.face.talk = g.talkT; g.update(dt, t, G.eye, 0); if (this.wipeT > 0) { this.wipeT -= dt; if (!this.nap) { this.nap = quad(STILL.napkin().tex(), 1.1, 1.1, {}); this.nap.renderOrder = 944; G.w.scene.add(this.nap); } this.nap.position.set(Math.sin(t * 17) * .55, 1.75 + Math.sin(t * 11) * .4, 1.0); this.nap.rotation.z = Math.sin(t * 17) * .3; this.nap.visible = true; } else if (this.nap) this.nap.visible = false;
    if (this.done || G.over) return; this.t -= dt; if (this.t <= 0) { this.every = Math.max(1.7, this.every * .95); this.t = this.every; const free = []; for (let i = 0; i < 7; i++) if (!G.dishes[i] && !(G.phase === 'held' && i === G.slot)) free.push(i); const line = this.lines.pop(); if (line && G.sayT < .6) G.sayText(line, 'Grandmother'); g.raise(1, .5); g.nod(.5); if (free.length) { G.serve(free[0], 0, { size: .92 }); if (free.length === 1) { G.pop('One more and it falls!', PLATTER.x, 1.7, PLATTER.z, 'bad'); G.shakeIt(.2); } } else this.avalanche(); }
  }
  avalanche() { const G = this.G; G.snd.fx('boom'); G.shakeIt(1); G.stop = .08; G.slow(.3, .7); for (let i = 3; i < 7; i++) { const d = G.clearDish(i); if (!d) continue; G.w.scene.remove(d.k.group); G.broth.burst(_p.set(d.x, .8, d.z), 22, 5.5, .09, [0, .7, -.2]); G.puddles.add(d.x, d.z + .4, .55); } G.hurt(17); for (let i = 0; i < 4; i++) G.you.splat(R.range(-.8, .8), R.range(.8, 2.0), R.range(.1, .2), .3); G.react('horror', 1); G.breakCombo(true); G.sayText('You see? You left it. Now I will make more.', 'Grandmother'); G.pop('Avalanche of love', 0, 2.4, 1.4, 'bad'); }
  dispose() { this.G.w.scene.remove(this.guest.group); if (this.nap) this.G.w.scene.remove(this.nap); this.guest.dispose(); this.G.dishes.slice(3).forEach((d, i) => { if (d) { this.G.clearDish(i + 3); this.G.w.scene.remove(d.k.group); } }); }
}

// ------------------------------------------------------------ 3. The Endless Toast. He shall be brief.
class EndlessToast {
  constructor(G) { this.G = G; this.guest = G.tamada; this.need = 4; this.have = 0; this.cold = true; this.i = 0; this.state = 'open'; this.t = 0; this.len = 3.0; this.time = 0; G.say('toast', 3); G.ui.boss({ name: 'The Endless Toast', sub: 'Eat only while he breathes in', n: 4 }); this.guest.raise(1, 999); this.speak(); this.g0 = this.guest.home.clone(); G.guests.forEach(g => g !== this.guest && g.raise(1, 999)); this.stare = true; }
  target() { return null; }
  speak() { const G = this.G; this.state = 'speak'; this.t = 0; const s = ENDLESS[this.i++ % ENDLESS.length]; this.len = clamp(1.4 + s.length * .030, 2.0, 3.4); G.freeze = !G.cfg.deaf; G.ui.freeze(true); G.ui.say(s, this.len + 1, 'Tamada'); G.snd.babble(46, this.len * .85); this.guest.emote('talk', 99); }
  breathe() { this.state = 'breathe'; this.t = 0; this.len = R.range(3.0, 4.2) - this.have * .15; this.G.freezeOff(); this.guest.emote('bliss', 99); this.G.snd.nz(this.G.snd.t, .7, 900, 1.2, .12, this.G.snd.sfx, 'bandpass', 2400); this.G.ui.situation('He breathes in', 'Now'); }
  onCaught() { this.t = Math.max(0, this.t - 1.2); this.guest.emote('suspicious', 1.2); }
  onEaten() { if (this.done) return; this.have++; this.G.ui.bossHp(this.need - this.have); this.G.guests.forEach(g => g !== this.guest && g.emote('proud', 1.2)); if (this.have >= this.need) this.win(true); }
  win(good) { const G = this.G; this.done = true; this.stare = false; G.stage = 'won'; G.freezeOff(); if (good) G.st.toastwins = 1; G.after(.5, () => { G.say('toastWin', 3); G.snd.toast(1.5); G.snd.fx('clink'); G.cheer = 3; G.w.thump(5); G.shakeIt(.7); G.pile.jolt(3); G.pop('Gaumarjos!', 0, 4.1, 1, 'gold'); G.guests.forEach(g => { g.emote('joy', 3, 4); g.raise(1, 3); }); G.combo && G.updateLayer(); this.guest.emote('joy', 3, 3); if (good) G.gift(6, null); for (let i = 0; i < 70; i++) G.bits.add({ x: R.range(-4, 4), y: R.range(4, 7), z: R.range(-1, 2.5), vx: R.range(-1, 1), vy: R.range(-1, 1), g: -2, drag: .8, sway: 1, r: R.range(.03, .07), col: R.pick([[.7, .05, .07], [.95, .85, .65], [.9, .55, .12]]), life: 3, a: 1, k: .9, vr: R.range(-6, 6) }); }); G.bossDone(3.6); }
  stop() { this.done = true; }
  update(dt, t) { const G = this.G, g = this.guest; if (this.done || G.over) return; this.t += dt; this.time += dt; g.home.x = damp(g.home.x, lerp(this.g0.x * .72, this.g0.x, G.w.portrait), 2, dt); g.home.z = damp(g.home.z, -.95, 2, dt); g.home.y = damp(g.home.y, this.g0.y + .25, 2, dt); if (this.state === 'speak') { g.face.talk = 1; G.ui.bossT(1 - this.t / this.len); if (this.t > this.len) this.breathe(); } else if (this.state === 'breathe') { G.ui.bossT(this.t / this.len); const w = this.len - this.t; if (w < .55 && !this.warn) { this.warn = 1; g.emote('gasp', .8); G.snd.fx('fork'); G.ui.situation('…and', 'Stop chewing'); } if (this.t > this.len) { this.warn = 0; this.speak(); } } if (this.time > 62) this.win(false); }
  dispose() { this.G.guests.forEach(g => g.raise(0)); }
}

// ------------------------------------------------------------ 4. The Moon. It was always a khinkali.
class Moon {
  constructor(G) {
    this.G = G; this.slots = 0; const k = this.k = G.skyMoon; G.skyMoon = null; k.moon = true; this.p0 = k.group.position.clone(); this.r0 = k.group.rotation.z; k.stage = 0; k.dbl = 1; k.u.uWet.value = .8; this.t = 0; for (let i = 0; i < 7; i++) { const d = G.clearDish(i); if (d) { d.k.group.visible = true; this.rise = (this.rise || []).concat(d.k); } } this.state = 'fall'; G.say('moon', 3); G.ui.boss({ name: 'The Moon', sub: 'Four mouths of soup. One hat', n: 4 }); G.guests.forEach(g => g.emote('gasp', 3)); G.snd.fx('wind'); this.halo = null; LU.uKeyCol.value.multiplyScalar(1);
  }
  target() { return null; }
  onStage(n) { this.G.ui.bossHp(4 - n); this.G.shakeIt(.3); this.G.w.thump(2); }
  onEaten() { }
  onHat(from) { // the last flick goes up, not down
    const G = this.G; G.st.moonEaten = 1; this.state = 'star'; G.stage = 'won'; G.over = false; G.snd.toast(1.4); this.star = { t: 0, a: from.clone() }; G.pile.toss(from, { to: V(-1.6, 7.6, -6.5), time: 1.5, scale: 2.2, cb: () => { G.w.post.u.uFlash.value = .9; G.shakeIt(.8); G.snd.perfect(6); G.snd.fx('clink'); G.pop('A new star', -1.9, 4.9, -1, 'gold'); for (let i = 0; i < 60; i++) { const a = R() * TAU, s = R.range(1, 7); G.spark.add({ x: -1.5, y: 7, z: -6, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: R(), drag: 1.6, r: R.range(.03, .1), r1: .01, col: [1.6, 1.7, 2.2], life: R.range(1, 2.2), a: 1, k: .2 }); } G.guests.forEach(g => { g.emote('joy', 6, 3); g.raise(1, 6); }); G.cheer = 5; } }); G.after(1.7, () => { G.say('moonWin', 3); G.gift(9, null); }); G.after(4.6, () => G.finish(true)); G.ui.boss(null); }
  stop() { }
  update(dt, t) { const G = this.G, k = this.k; this.t += dt; if (this.rise) { this.rise.forEach((r, i) => { r.group.position.y += dt * (1.5 + i * .4) * (1 + this.t); r.group.rotation.z += dt * .6; r.update(dt, G.w.cam); if (r.group.position.y > 9) r.group.visible = false; }); if (this.t > 3) { this.rise.forEach(r => G.w.scene.remove(r.group)); this.rise = null; } }
    if (this.state === 'fall') { const f = smooth(0, 1, this.t / 2.5), rest = KNOT_Y * K_SCALE * k.size + .06; k.group.position.set(lerp(this.p0.x, PLATTER.x, f), lerp(this.p0.y, rest, f * f), lerp(this.p0.z, PLATTER.z, f)); k.group.rotation.z = lerp(this.r0, 0, f); k.group.scale.setScalar(K_SCALE * lerp(1.62, k.size, f)); k.update(dt, G.w.cam); if (f >= 1) { k.squash.kick(7); k.jiggle(1.5); G.snd.fx('slam'); G.w.thump(6); G.shakeIt(1); G.pile.jolt(4); G.w.scene.remove(k.group); G.dishes.forEach((x, i) => { if (x) { G.clearDish(i); G.w.scene.remove(x.k.group); } }); const d = G.serve(0, 0); G.w.scene.remove(d.k.group); d.k = k; d.drop = 0; G.w.scene.add(k.group); G.seat(d); d.sh.scale.set(2.9, 2.6, .9); this.state = 'eat'; this.slots = 0; } } k.temp = Math.max(k.temp, .5); k.u.uGlow.value = Math.max(k.u.uGlow.value, .10 + .04 * Math.sin(t * 2)); }
  dispose() { this.G.w.scene.remove(this.k.group); }
}
export const BOSSES = { tourist: Tourist, bebia: Bebia, toast: EndlessToast, moon: Moon };
