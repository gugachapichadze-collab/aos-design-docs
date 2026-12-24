// QA autopilot: plays through the same pointer handlers a human uses. Injected by tools/play.mjs.
window.Bot = class {
  constructor(o = {}) { this.o = { skill: 1, react: .12, ...o }; this.t = 0; this.wait = .3; this.log = []; this.drag = null; }
  step(dt) {
    const { game: g, world: w } = G, o = this.o; this.t += dt; if (g.mode !== 'play' || g.over) return; this.wait -= dt; const scr = v => w.project(v, {}), rnd = () => Math.random(), bad = rnd() > o.skill; const V = g.eye.constructor;
    if (g.toastTap > 0 && !g.ptr.down && this.wait <= 0) { g.down(w.w / 2, w.h * .9); g.up(w.w / 2, w.h * .9); this.wait = .3; return; }
    if (g.phase === 'idle' && this.wait <= 0 && !g.freeze) { const d = g.dishes.filter(d => d && d.drop <= 0 && !(d.wait > 0)).sort((a, b) => (b.k.brothMax > 0) - (a.k.brothMax > 0))[0]; if (!d) return; const p = g.knotScreen(d); g.down(p.x, p.y); if (g.phase === 'held') { this.drag = { t: 0, x: p.x, y: p.y }; } this.wait = o.react; return; }
    if (g.phase === 'held' && this.drag) { const D = this.drag; D.t += dt; const k = g.k, L = .97 * k.size, a = g.ideal + (bad ? .1 : 0), m = new V(0, 3.04, .74 + (k.size - 1) * .75), q = scr(new V(m.x + Math.sin(a) * L, m.y - Math.cos(a) * L, m.z)); const f = Math.min(1, D.t / .42), e = f * f * (3 - 2 * f); g.move(D.x + (q.x - D.x) * e, D.y + (q.y - D.y) * e); if (D.t > .62) { g.up(g.ptr.x, g.ptr.y); this.drag = null; this.wait = .16 + o.react; } return; }
    if (g.phase === 'mouth' && this.wait <= 0 && !g.freeze && !g.ptr.down) { g.down(w.w * .6, w.h * .5); this.up = o.boom && rnd() < o.boom ? .5 : .07; this.wait = this.up; this.pressing = 1; return; }
    if (this.pressing && this.wait <= 0) { this.pressing = 0; g.up(w.w * .6, w.h * .5); this.wait = o.react; return; }
    if ((g.phase === 'bitten' || g.phase === 'mouth') && g.ptr.down && !this.pressing) { g.up(w.w * .6, w.h * .5); this.wait = o.react * 2; return; }
    if (g.phase === 'bitten' && this.wait <= 0 && !g.freeze && !g.ptr.down) { g.down(w.w * .6, w.h * .5); const z = g.z0 + g.zw * .45; this.rel = rnd() < o.skill ? z : z + (rnd() - .35) * .6; return; }
    if (g.phase === 'slurp') { if (g.k.level <= this.rel) { g.up(w.w * .6, w.h * .5); this.wait = o.react; } return; }
    if (g.phase === 'knot' && g.knotT > .22 && this.wait <= 0) { const T = g.boss?.wantsKnots && g.boss.target(); const h = scr(g.you.handPos), q = T ? scr(T.pos) : { x: h.x - 180, y: h.y + 160 }; if (o.eatHat && !this.ate) { const m = scr(new V(0, 3.1, .5)); this.ate = 1; g.down(h.x, h.y); g.move(m.x, m.y); g.up(m.x, m.y); this.wait = 1; return; } const l = Math.hypot(q.x - h.x, q.y - h.y); g.down(h.x, h.y); g.move(h.x + (q.x - h.x) / l * 110, h.y + (q.y - h.y) / l * 110); g.up(g.ptr.x, g.ptr.y); this.wait = o.react; }
  }
};
window.run = (sec, bot, until, dt = 1 / 60) => { const n = sec / dt; for (let i = 0; i < n; i++) { bot && bot.step(dt); G.step(1, dt); if (until && until(G.game)) return i * dt; } return -1; };
