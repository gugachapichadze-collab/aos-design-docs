import { clamp, lerp, R } from './util.js';

// Everything you hear is synthesised here: a formant-filtered three-part choir, plucked panduri,
// frame drum, and every wet noise a dumpling can make.
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
// Vowel formants [freq, gain, Q]
const VOW = { a: [[730, 1, 8], [1150, .55, 10], [2600, .22, 12]], o: [[480, 1, 8], [820, .5, 10], [2500, .10, 12]], u: [[330, 1, 8], [720, .28, 10], [2300, .05, 12]], e: [[530, 1, 8], [1780, .45, 12], [2500, .26, 12]], i: [[290, 1, 9], [2150, .35, 14], [2900, .22, 14]] };
// Original piece in D mixolydian, built on parallel fifths, open fourths and the 1-4-5 cluster that
// gives Georgian table song its bite. Two half-bars per entry; [bass, middle, top] in MIDI. The
// last chord of each phrase collapses to unison, as it should.
const SONG = [
  [38, 45, 50], [38, 45, 52], [36, 43, 52], [36, 43, 50], [38, 45, 53.0], [38, 43, 52], [36, 43, 48], [38, 45, 45],
  [38, 45, 54], [38, 47, 54], [40, 47, 52], [40, 45, 52], [43, 50, 55], [41, 48, 53], [36, 43, 52], [38, 45, 50],
  [31, 43, 50], [31, 45, 52], [36, 48, 55], [36, 47, 54], [38, 50, 57], [38, 48, 55], [36, 43, 52], [38, 50, 50],
  [38, 45, 57], [38, 43, 55], [41, 48, 53], [41, 48, 55], [36, 43, 52], [36, 41, 48], [38, 43, 45], [38, 38, 50],
];
const SYL = ['o', 'a', 'e', 'o', 'a', 'i', 'a', 'o'];

export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.vol = { music: .8, sfx: 1 }; this.layer = 0; this.layerS = 0; this.bpm = 104; this.key = 0; this.beat = 0; this.duck = 1; this.playing = false; this.mode = 'table'; this.last = {}; }
  init(ctx) {
    if (this.ctx) { this.ctx.resume?.(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!ctx && !AC) return; try { this.ctx = ctx || new AC({ latencyHint: 'interactive' }); } catch { return; } const c = this.ctx, g = (v, to) => { const n = c.createGain(); n.gain.value = v; to && n.connect(to); return n; };
    this.lim = c.createDynamicsCompressor(); this.lim.threshold.value = -9; this.lim.ratio.value = 9; this.lim.attack.value = .003; this.lim.release.value = .16; this.master = g(this.muted ? 0 : .9, this.lim); this.lim.connect(c.destination);
    const mk = g(1.45, this.master), sk = g(3.4, this.master); this.mus = g(this.vol.music, mk); this.sfx = g(this.vol.sfx, sk); this.verb = c.createConvolver(); this.verb.buffer = this.room(1.9, 2.6); const vr = g(.55, this.master); this.verb.connect(vr); this.sendM = g(.62, this.verb); this.sendS = g(.42, this.verb); this.sfx.connect(this.sendS); this.mus.connect(this.sendM);
    this.noise = this.mkNoise(2); this.pink = this.mkNoise(3, 1); this.pluckB = [38, 45, 50, 52, 54, 57].map(m => [m, this.pluckBuf(mtof(m))]); this.crowdNodes(); this.choir = [0, 1, 2].map(i => this.voicePart(i)); this.next = c.currentTime + .1; this.step = 0;
  }
  setMute(m) { this.muted = m; if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : .9, this.ctx.currentTime, .02); }
  setVol(k, v) { this.vol[k] = v; if (this.ctx) (k === 'music' ? this.mus : this.sfx).gain.setTargetAtTime(v, this.ctx.currentTime, .03); }
  suspend() { this.ctx?.suspend?.(); } resume() { this.ctx?.resume?.(); }
  mkNoise(s, pink) { const c = this.ctx, b = c.createBuffer(1, c.sampleRate * s, c.sampleRate), d = b.getChannelData(0); let a = 0, e = 0, f = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (pink) { a = .997 * a + w * .03; e = .96 * e + w * .1; f = .7 * f + w * .25; d[i] = (a * 2 + e + f) * .5; } else d[i] = w; } return b; }
  room(len, dec) { const c = this.ctx, n = c.sampleRate * len, b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += ((Math.random() * 2 - 1) - lp) * lerp(.7, .12, t); d[i] = lp * Math.pow(1 - t, dec) * (i < 400 ? i / 400 : 1); } for (const [ms, a] of [[17, .6], [29, .45], [41, .35], [59, .25]]) d[Math.floor(c.sampleRate * (ms + k * 4) / 1000)] += a; } return b; }
  pluckBuf(f) { const c = this.ctx, sr = c.sampleRate, n = Math.floor(sr * 1.1), b = c.createBuffer(1, n, sr), d = b.getChannelData(0), N = Math.round(sr / f), q = new Float32Array(N); for (let i = 0; i < N; i++) q[i] = (Math.random() * 2 - 1) * (.6 + .4 * Math.sin(i / N * 9)); let p = 0, lp = 0; for (let i = 0; i < n; i++) { const x = q[p], y = q[(p + 1) % N]; q[p] = (x * .52 + y * .48) * .9945; lp += (x - lp) * .5; d[i] = lp; p = (p + 1) % N; } return b; }
  env(g, t, a, p, d, s = 0.0001) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, p), t + a); g.gain.exponentialRampToValueAtTime(Math.max(.0001, s), t + a + d); }
  // ---- choir: each part is several detuned singers through shared vowel filters
  voicePart(i) {
    const c = this.ctx, out = c.createGain(); out.gain.value = 0; const pan = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (pan.pan) pan.pan.value = [0, -.35, .35][i]; const srcs = [], mixG = c.createGain(); mixG.gain.value = .22; const n = [4, 3, 3][i];
    for (let k = 0; k < n; k++) { const o = c.createOscillator(); o.type = 'sawtooth'; o.detune.value = (k - (n - 1) / 2) * 9 + R.range(-4, 4); const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 4.6 + k * .37 + i * .2; lg.gain.value = [5, 11, 14][i]; lfo.connect(lg); lg.connect(o.detune); lfo.start(); o.start(); o.connect(mixG); srcs.push(o); }
    const breath = c.createBufferSource(); breath.buffer = this.pink; breath.loop = true; const bg = c.createGain(); bg.gain.value = .05; breath.connect(bg); bg.connect(mixG); breath.start(); const F = [0, 1, 2].map(j => { const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; const v = VOW.o[j]; f.frequency.value = v[0]; f.Q.value = v[2] * .6; g.gain.value = v[1] * 2.2; mixG.connect(f); f.connect(g); g.connect(out); return { f, g }; }); const body = c.createBiquadFilter(); body.type = 'lowpass'; body.frequency.value = 380; const bgain = c.createGain(); bgain.gain.value = i === 0 ? .55 : .22; mixG.connect(body); body.connect(bgain); bgain.connect(out); out.connect(pan); pan.connect(this.mus); return { srcs, out, F };
  }
  vowel(p, v, t, tc = .05) { VOW[v].forEach(([f, g], j) => { p.F[j].f.frequency.setTargetAtTime(f, t, tc); p.F[j].g.gain.setTargetAtTime(g * 2.2, t, tc); }); }
  // thirds and sevenths sit between the piano keys, where a village choir puts them
  hz(m) { const c = { 3: 25, 4: -24, 9: -14, 10: 20 }[((Math.round(m) - 38) % 12 + 12) % 12] || 0; return mtof(m + this.key + c / 100); }
  note(p, m, t, tc = .03) { const f = this.hz(m); p.srcs.forEach(o => o.frequency.setTargetAtTime(f, t, tc)); }
  crowdNodes() { const c = this.ctx; const s = c.createBufferSource(); s.buffer = this.pink; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .8; const g = this.crowdG = c.createGain(); g.gain.value = 0; const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = .33; lg.gain.value = 120; l.connect(lg); lg.connect(f.frequency); l.start(); s.connect(f); f.connect(g); g.connect(this.sfx); s.start(); }
  start() { this.playing = true; if (this.ctx) { this.next = Math.max(this.next, this.ctx.currentTime + .06); this.crowdG.gain.setTargetAtTime(.022, this.ctx.currentTime, .5); } }
  stop() { this.playing = false; if (this.ctx) { this.choir.forEach(p => p.out.gain.setTargetAtTime(0, this.ctx.currentTime, .12)); this.crowdG.gain.setTargetAtTime(0, this.ctx.currentTime, .2); } }
  hush(sec = 1.5) { this.hushT = (this.ctx?.currentTime || 0) + sec; if (this.ctx) { const t = this.ctx.currentTime; this.choir.forEach(p => p.out.gain.setTargetAtTime(0, t, .02)); this.crowdG.gain.setTargetAtTime(0, t, .02); this.crowdG.gain.setTargetAtTime(.022, t + sec, .4); } }
  chordNow() { return SONG[(this.chordI || 0) % SONG.length]; }
  /** called every frame; schedules ahead. Returns the beat phase for animation. */
  tick(dt) {
    this.layerS += (this.layer - this.layerS) * Math.min(1, dt * 2.2); const spb = 60 / this.bpm; if (!this.ctx) { this.beat += dt / spb; return this.beat; } const c = this.ctx, now = c.currentTime; if (!this.playing) { this.beat += dt / spb; return this.beat; } if (this.next < now - .3) this.next = now + .05;
    while (this.next < now + .16) { this.sched(this.step, this.next, spb); this.step++; this.next += spb / 2; this.anchor = [this.next, this.step]; } this.beat = this.anchor ? (this.anchor[1] - (this.anchor[0] - now) / (spb / 2)) / 2 : this.beat; return this.beat;
  }
  // Neighbouring scale step, for lines that move while the bass holds.
  stepFrom(m, d) { const S = [0, 2, 4, 5, 7, 9, 10], pc = ((m - 38) % 12 + 12) % 12, o = m - pc; let i = S.indexOf(pc); if (i < 0) i = S.findIndex(x => x > pc) - 1; i += d; return o + S[(i + 7) % 7] + 12 * Math.floor(i / 7); }
  // One piece of music, four ways of singing it. Voices enter in the order of a table song:
  // the middle voice starts alone, the bass answers with a drone, the top arrives last.
  sched(st, t, spb) {
    const L = this.layerS, hush = this.hushT && t < this.hushT, b = st % 6, half = Math.floor(st / 6), ch = SONG[half % SONG.length], nx = SONG[(half + 1) % SONG.length], v = SYL[half % SYL.length], M = this.mode; this.chordI = half; if (hush) return;
    const [B, D, T] = this.choir, e8 = spb / 2, phrase = half % 8, solo = L < 2.6 && phrase < 2, last = phrase === 7, sing = (p, m, at, lv, vw, g = .03) => { this.note(p, m, at, g); if (vw) this.vowel(p, vw, at, .06); p.out.gain.setTargetAtTime(lv, at, .06); };
    const slow = M === 'mountain' || M === 'moon', vb = clamp(.14 + L * .10, 0, .44) * (solo ? .25 : 1), vd = clamp(.10 + (L - .5) * .18, 0, .42) * (slow ? 1.1 : 1), vt = clamp((L - 1.6) * .20, 0, .38);
    // bass: holds one note through half a phrase in the mountains, walks at the wedding
    if (b === 0) sing(B, M === 'mountain' && !last ? SONG[(half - half % 4) % SONG.length][0] : ch[0], t, vb, 'o'); if (b === 3) { if (M === 'wedding' && L > 1) sing(B, ch[0] + (ch[1] - ch[0] === 7 ? 7 : 0), t, vb * .9, 'a'); else B.out.gain.setTargetAtTime(vb * .8, t, .2); }
    // middle: the tune. Leans on the note, leaves it, comes home a step early
    if (b === 0) sing(D, ch[1], t, vd, v); if (L > .7 && !last) { if (b === 2) sing(D, this.stepFrom(ch[1], half % 2 ? 1 : -1), t, vd * .9); if (b === 3) sing(D, ch[1], t, vd, SYL[(half + 3) % 8]); if (b === 5 && nx[1] !== ch[1]) sing(D, this.stepFrom(ch[1], nx[1] > ch[1] ? 1 : -1), t, vd * .85); }
    // top: answers half a bar late, ornaments when the table is awake
    const late = phrase === 0 || phrase === 4; if (b === (late ? 3 : 0)) sing(T, ch[2], t, vt, late ? 'e' : v, .045); else if (b === 0 && late) T.out.gain.setTargetAtTime(vt * .15, t, .08); if (b === 4 && L > 3 && !last) { sing(T, this.stepFrom(ch[2], half % 2 ? 1 : -1), t, vt); sing(T, ch[2], t + e8 * .6, vt); } if (last && b === 4) for (const p of this.choir) p.out.gain.setTargetAtTime(.02, t, .10);
    if (b === 3 && L > 4.6 && M !== 'moon') this.yodel(t, ch[2] + 12, spb);
    if (M === 'moon') { if (b % 3 === 0) this.bell(ch[2] + 24 + (b ? 7 : 0), t, .05); if (b === 0 && half % 2 === 0) this.reed(ch[2] + 12, t, spb * 5, .035); }
    else if (M === 'mountain') { if (b === 0) { this.pluck(ch[0] + 12, t, .20); this.pluck(ch[1] + 12, t + .05, .15); this.pluck(ch[2] + 12, t + .10, .13); } if (b === 4 && L > 1) this.pluck(this.stepFrom(ch[1], 1) + 12, t, .10); if (L > 1.4 && b === 0) this.doli(t, 0, .34); if (L > 3 && b === 3) this.doli(t, 1, .22); }
    else {
      const w = [1, 0, .5, .8, 0, .45][b]; if (w) { this.pluck([ch[0] + 12, 0, ch[1] + 12, ch[2], 0, ch[1] + 12][b], t, w * (.20 + .03 * L)); if (L > 1) this.pluck(ch[1] + 12, t + .012, w * .10); }
      const dr = M === 'wedding' ? L + 1.2 : L; if (dr > .8) { if (b === 0) this.doli(t, 0, .42 + dr * .05); if (b === 3) this.doli(t, 1, .26 + dr * .04); if (dr > 2.2 && (b === 2 || b === 5)) this.doli(t, 2, .16); if (dr > 3 && b === 4) { this.doli(t, 2, .12); this.doli(t + e8 * .5, 2, .10); } } if (dr > 3.2 && b === 3) this.clap(t, .16 + .02 * dr);
      if (M === 'wedding') { const r = [ch[2], 0, this.stepFrom(ch[2], 1), ch[2], this.stepFrom(ch[2], -1), this.stepFrom(ch[2], 1)][b]; if (r && phrase % 4 > 1) this.reed(r + 12, t, e8 * .9, .06 + .008 * L); }
    }
  }
  // squeezebox reed: two detuned pulses, a slow swell
  reed(m, t, d, v) { const c = this.ctx, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2300; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.03, d * .3)); g.gain.setValueAtTime(v, t + d * .7); g.gain.linearRampToValueAtTime(0, t + d); f.connect(g); g.connect(this.mus); for (const k of [-7, 8]) { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = this.hz(m); o.detune.value = k; o.connect(f); o.start(t); o.stop(t + d + .02); } }
  buf(b, t, rate, g, dest, off = 0, dur) { const c = this.ctx, s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; s.connect(g); g.connect(dest); s.start(t, off, dur); return s; }
  pluck(m, t, v) { const c = this.ctx; m += this.key; let best = this.pluckB[0]; for (const b of this.pluckB) if (Math.abs(b[0] - m) < Math.abs(best[0] - m)) best = b; const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .8); this.buf(best[1], t, Math.pow(2, (m - best[0]) / 12), g, this.mus, 0, 1); }
  bell(m, t, v) { const c = this.ctx; for (const [r, a] of [[1, 1], [2.76, .4], [5.4, .15]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = mtof(m + this.key) * r; this.env(g, t, .004, v * a, 1.8 / r); o.connect(g); g.connect(this.mus); o.start(t); o.stop(t + 2); } }
  doli(t, k, v) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); const f = [92, 170, 260][k]; o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f, t + .05); this.env(g, t, .002, v, [.28, .14, .06][k]); o.connect(g); g.connect(this.mus); o.start(t); o.stop(t + .4); this.nz(t, .03, [900, 1900, 3200][k], 1.2, v * .45, this.mus); }
  clap(t, v) { for (const d of [0, .011, .022]) this.nz(t + d + R() * .004, .05, 1500, 1.1, v, this.mus); }
  yodel(t, m, spb) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'triangle'; f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = .8; g.gain.setValueAtTime(0, t); const seq = [0, 5, 0, 7, 3, 5]; seq.forEach((s, i) => { const u = t + i * spb * .25; o.frequency.setValueAtTime(mtof(m + this.key + s - 12), u); g.gain.setTargetAtTime(.10, u, .008); g.gain.setTargetAtTime(.02, u + spb * .18, .01); }); g.gain.setTargetAtTime(0, t + spb * 1.5, .02); o.connect(f); f.connect(g); g.connect(this.mus); o.start(t); o.stop(t + spb * 1.8); }
  nz(t, dur, f, q, v, dest = this.sfx, type = 'bandpass', f1) { if (!this.ctx) return; const c = this.ctx, g = c.createGain(), b = c.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); if (f1) b.frequency.exponentialRampToValueAtTime(f1, t + dur); b.Q.value = q; this.env(g, t, .0015, v, dur); const s = c.createBufferSource(); s.buffer = this.noise; s.connect(b); b.connect(g); g.connect(dest); s.start(t, R() * 1.5, dur + .1); }
  tone(t, f0, f1, dur, v, type = 'sine', dest = this.sfx) { if (!this.ctx) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); this.env(g, t, .003, v, dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + .1); }
  get t() { return this.ctx?.currentTime || 0; }
  // ---- one-shots
  fx(name, a = 0) {
    if (!this.ctx || this.muted) return; const t = this.t, S = this;
    ({
      grab() { S.nz(t, .06, 700, 1.4, .30); S.tone(t, 210, 120, .09, .22); S.nz(t + .02, .10, 1800, 3, .07); },
      miss() { S.nz(t, .16, 500, 1.0, .5, S.sfx, 'lowpass', 180); S.nz(t + .03, .22, 1500, 2.5, .22, S.sfx, 'bandpass', 500); S.tone(t, 160, 60, .2, .3); },
      lift() { S.nz(t, .16, 600, .9, .06, S.sfx, 'bandpass', 1500); }, turn() { S.nz(t, .12, 380, 3, .14, S.sfx, 'bandpass', 760); S.tone(t, 180, 300, .10, .05); },
      bite() { S.nz(t, .035, 2400, .9, .50); S.nz(t + .012, .09, 850, 2.4, .42, S.sfx, 'bandpass', 420); S.tone(t, 330, 95, .09, .38); S.tone(t + .05, 520, 980, .05, .08); },
      boom() { S.nz(t, .5, 1300, .5, .9, S.sfx, 'lowpass', 220); S.tone(t, 170, 38, .42, .85); for (let i = 0; i < 9; i++) S.nz(t + .05 + R() * .5, .05, R.range(700, 2600), 5, .16); },
      drip() { S.tone(t, 900 + R() * 500, 1700, .045, .10); S.nz(t + .01, .05, 1900, 4, .06); }, splat() { S.nz(t, .10, 900, 1.3, .55, S.sfx, 'bandpass', 380); S.tone(t, 260, 110, .07, .14); },
      chomp() { S.nz(t, .05, 1300 + a * 350, 1.2, .70); S.nz(t + .02, .10, 520, 2.2, .75, S.sfx, 'bandpass', 300); S.tone(t, 200 + a * 30, 85, .08, .3); }, gulp() { S.tone(t, 260, 95, .12, .3); S.tone(t + .09, 150, 240, .07, .2); },
      whoosh() { S.nz(t, .2, 500, 1.1, .46, S.sfx, 'bandpass', 2600); }, clack() { const k = 1 + Math.min(14, a) * .035; for (const [f, v, d] of [[1150, .34, .05], [1930, .22, .035], [2890, .13, .025]]) S.tone(t, f * k, f * k * .96, d, v); S.nz(t, .018, 4200, .8, .34); S.tone(t, 320 * k, 210, .05, .25); S.tone(t + .055, 1300 * k, 1250 * k, .025, .07); },
      thump() { S.tone(t, 120, 46, .22, .75); S.nz(t, .06, 380, .9, .45, S.sfx, 'lowpass'); S.nz(t + .02, .10, 3600, 6, .05); }, slam() { S.fx('thump'); for (let i = 0; i < 7; i++) S.tone(t + .03 + R() * .16, R.range(1800, 4200), 1700, .09, .035); },
      clink() { for (const f of [2310, 3480, 5120]) S.tone(t, f + R() * 60, f, .5, .06); }, burn() { S.nz(t, .55, 5200, .7, .20, S.sfx, 'highpass'); S.voice('a', [70, 76, 72], .32, .30); }, pop() { S.tone(t, 420, 90, .10, .65); S.nz(t, .025, 3000, .8, .5); for (let i = 0; i < 5; i++) S.tone(t + .12 + i * .075, 2600 - i * 170, 2500 - i * 170, .06, .10); },
      sneeze() { S.voice('a', [58, 62, 65], .4, .25); S.nz(t + .42, .22, 2600, .6, .7, S.sfx, 'bandpass', 900); }, shake() { for (let i = 0; i < 4; i++) S.nz(t + i * .055, .03, 5200, 1.4, .16); }, sip() { S.nz(t, .3, 700, 3, .16, S.sfx, 'bandpass', 1500); S.fx2('gulp', .3); }, rip() { S.nz(t, .24, 1600, .8, .5, S.sfx, 'bandpass', 3400); }, fork() { for (const f of [2093, 2217, 3322]) S.tone(t, f, f * .995, 1.1, .08); }, wipe() { S.nz(t, .28, 900, 1.2, .14, S.sfx, 'bandpass', 1700); },
      ui() { S.pluckS(62 + a * 5, .3); S.fx('clackS'); }, clackS() { S.tone(t, 1400, 1340, .03, .12); S.nz(t, .012, 4200, .8, .12); }, meow() { S.voice('i', [74, 79, 72], .4, .14, 'triangle'); }, wind() { S.nz(t, 1.6, 500, 1.4, .16, S.sfx, 'bandpass', 900); }, camera() { S.nz(t, .02, 4000, 1, .3); S.nz(t + .07, .03, 2600, 1, .24); },
    })[name]?.();
  }
  fx2(n, d) { setTimeout(() => this.fx(n), d * 1000); }
  pluckS(m, v) { const g = this.ctx.createGain(); let b = this.pluckB[3]; g.gain.setValueAtTime(v, this.t); g.gain.exponentialRampToValueAtTime(.001, this.t + .7); this.buf(b[1], this.t, Math.pow(2, (m + this.key - b[0]) / 12), g, this.sfx, 0, 1); }
  // short sung/spoken gesture with vowel filtering
  voice(v, notes, dur, vol, type = 'sawtooth', when = 0, dest) { if (!this.ctx || this.muted) return; const c = this.ctx, t = this.t + when, o = c.createOscillator(), g = c.createGain(); o.type = type; notes.forEach((m, i) => { const f = mtof(m); i ? o.frequency.linearRampToValueAtTime(f, t + dur * i / (notes.length - 1)) : o.frequency.setValueAtTime(f, t); }); this.env(g, t, .02, vol, dur); for (const [f, a, q] of VOW[v]) { const b = c.createBiquadFilter(), k = c.createGain(); b.type = 'bandpass'; b.frequency.value = f * R.range(.94, 1.06); b.Q.value = q * .5; k.gain.value = a * 1.7; o.connect(b); b.connect(k); k.connect(g); } g.connect(dest || this.sfx); o.start(t); o.stop(t + dur + .1); }
  gasp() { if (!this.ctx) return; for (let i = 0; i < 5; i++) { this.nz(this.t + R() * .06, .28, 1300 + i * 260, 1.6, .10, this.sfx, 'bandpass', 2200); this.voice('a', [50 + i * 4, 57 + i * 4], .26, .09, 'sawtooth', R() * .07); } }
  murmur(k = 1) { if (!this.ctx) return; for (let i = 0; i < 5; i++) this.voice(R.pick(['o', 'u', 'a']), [45 + R() * 14, 43 + R() * 12, 44 + R() * 12], .5 + R() * .4, .07 * k, 'sawtooth', R() * .4); }
  approve() { if (!this.ctx) return; this.voice('u', [45, 48, 43], .55, .22); this.voice('u', [50, 52, 48], .5, .14, 'sawtooth', .06); }
  // GA-U-MAR-JOS! four syllables, whole table, on the current chord
  toast(big = 1) { const ch = this.ctx ? this.chordNow() : [38, 45, 50]; if (!this.ctx) return; const syl = [['a', 0, .13], ['u', .13, .12], ['a', .26, .20], ['o', .48, .6]]; for (const [v, w, d] of syl) ch.forEach((m, i) => { for (let k = 0; k < 2; k++) this.voice(v, [m + 12 * (i === 0 ? 1 : 0) + this.key + R.range(-.12, .12), m + 12 * (i === 0 ? 1 : 0) + this.key], d, .17 * big, 'sawtooth', w + R() * .02); }); this.nz(this.t + .66, .3, 5200, .8, .05 * big, this.sfx, 'highpass'); }
  // speech babble for whoever is talking
  babble(pitch, dur) { if (!this.ctx) return; let u = 0; while (u < dur) { const d = R.range(.07, .15); if (R() > .14) this.voice(R.pick(['a', 'o', 'e', 'i', 'u']), [pitch + R.range(-3, 3), pitch + R.range(-4, 2)], d, .13, 'sawtooth', u); u += d * 1.05; } }
  // ---- the slurp: noise and a singing resonance that climb toward the missing chord tone
  slurpOn() { if (!this.ctx || this.muted) return; this.slurpOff(true); const c = this.ctx, t = this.t, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 5; f.frequency.value = 500; const f2 = c.createBiquadFilter(); f2.type = 'bandpass'; f2.Q.value = 9; f2.frequency.value = 1100; const am = c.createGain(); am.gain.value = .6; const l = c.createOscillator(), lg = c.createGain(); l.type = 'square'; l.frequency.value = 23; lg.gain.value = .4; l.connect(lg); lg.connect(am.gain); const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.42, t + .04); s.connect(f); s.connect(f2); f.connect(am); f2.connect(am); am.connect(g); const o = c.createOscillator(), og = c.createGain(); o.type = 'triangle'; og.gain.value = .0001; og.gain.exponentialRampToValueAtTime(.16, t + .08); const o2 = c.createOscillator(), o2g = c.createGain(); o2.type = 'sawtooth'; o2g.gain.value = .12; const of = c.createBiquadFilter(); of.type = 'bandpass'; of.frequency.value = 800; of.Q.value = 1.4; o.connect(og); o2.connect(o2g); o2g.connect(of); of.connect(og); og.connect(g); g.connect(this.sfx); const m = this.chordNow(); const goal = m[0] + 24 + this.key; o.frequency.value = mtof(goal - 14); o2.frequency.value = mtof(goal - 14); s.start(); l.start(); o.start(); o2.start(); this.sl = { s, l, o, o2, f, f2, g, lg, goal, of }; }
  /** p: 0 at first sip → 1 exactly at the centre of the perfect zone → >1 burning */
  slurpSet(p, hot) { const x = this.sl; if (!x) return; const t = this.t, semis = p < 1 ? lerp(-14, 0, Math.pow(clamp(p), 1.25)) : (p - 1) * 9; const f = mtof(x.goal + semis); for (const o of [x.o, x.o2]) o.frequency.setTargetAtTime(f, t, .018); x.f.frequency.setTargetAtTime(lerp(420, 1500, clamp(p)), t, .02); x.f2.frequency.setTargetAtTime(lerp(900, 3000, clamp(p)), t, .02); x.of.frequency.setTargetAtTime(lerp(500, 1300, clamp(p)), t, .03); x.l.frequency.setTargetAtTime(lerp(17, 38, clamp(p)) + (p > 1 ? 30 : 0), t, .03); }
  slurpOff(hard) { const x = this.sl; if (!x) return; this.sl = null; const t = this.t; x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(.0001, t, hard ? .005 : .018); for (const n of [x.s, x.l, x.o, x.o2]) n.stop(t + .15); }
  // the reward: your note, then the table fills the chord in around it
  perfect(n) { if (!this.ctx || this.muted) return; const ch = this.chordNow(), k = this.key; this.voice('a', [ch[0] + 24 + k, ch[0] + 24 + k], .7, .26); this.voice('a', [ch[1] + 12 + k, ch[1] + 12 + k], .75, .17, 'sawtooth', .05); this.voice('o', [ch[0] + 12 + k, ch[0] + 12 + k], .8, .20, 'sawtooth', .09); if (n > 3) this.voice('e', [ch[2] + 12 + k, ch[2] + 12 + k], .8, .13, 'sawtooth', .13); if (n > 1) [0, 7, 12, 14, 19].slice(0, Math.min(5, n)).forEach((s, i) => this.pluckLater(50 + s + k, .10 + i * .05)); }
  pluckLater(m, d) { const g = this.ctx.createGain(), t = this.t + d, b = this.pluckB[3]; g.gain.setValueAtTime(.26, t); g.gain.exponentialRampToValueAtTime(.001, t + .7); this.buf(b[1], t, Math.pow(2, (m - b[0]) / 12), g, this.sfx, 0, 1); }
}
export { SONG };
