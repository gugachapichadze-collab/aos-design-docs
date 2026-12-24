import { Painter, mix } from './paint.js';
import { TAU } from './util.js';

// Everyone at the table. Heads are painted 512x512 with a fixed face plan so one rig fits all:
// eyes (202|310, 240), nose tip (256, 306), mouth (256, 356), chin ~430.
export const FACE = { eyeY: 240, eyeX: 54, mouthY: 358, browY: 205, noseY: 306 };
const SK = { warm: ['#5c2f1b', '#c4875a', '#f0c79a'], pale: ['#74452f', '#d6a27c', '#f8dcba'], tan: ['#4a2614', '#a96d43', '#dda877'], ruddy: ['#63281a', '#c97d57', '#f3c09a'], moon: ['#26324f', '#7f93b8', '#dfe9f5'] };
const K = '#14100e';
export const CAST = {
  you: { skin: 'pale', hair: '#2a1a12', w: 112, jaw: 0.86, style: 'mop', body: 'shirt', iris: '#3f2a16', brow: 13 },
  tamada: { skin: 'ruddy', hair: '#1b1412', w: 136, jaw: 1.08, style: 'slick', mo: 'grand', body: 'chokha', col: '#1a1715', trim: '#c8963c', iris: '#2a180d', brow: 21, age: 0.45, prop: 'horn', jowl: 1 },
  aunt: { skin: 'warm', hair: '#22140f', w: 118, jaw: 0.95, style: 'bun', body: 'dress', col: '#8f1b26', trim: '#e3c27a', iris: '#33200f', brow: 11, lips: 1, ear: 1, age: 0.3, prop: 'glass' },
  oldman: { skin: 'tan', hair: '#d9d2c2', w: 108, jaw: 0.9, style: 'cap', mo: 'white', beard: 1, body: 'chokha', col: '#3a3027', trim: '#9a8a66', iris: '#40506a', brow: 24, age: 1, prop: 'glass' },
  poet: { skin: 'pale', hair: '#1a1210', w: 98, jaw: 0.74, style: 'long', mo: 'thin', body: 'suit', col: '#33402e', trim: '#d9cdb0', iris: '#3a4a30', brow: 12, age: 0.1, prop: 'glass' },
  cousin: { skin: 'warm', hair: '#120d0b', w: 122, jaw: 1.04, style: 'curls', stubble: 1, body: 'vest', col: '#4f1d1a', trim: '#e9dcc0', iris: '#241409', brow: 22, prop: 'glass' },
  neighbour: { skin: 'pale', hair: '#6b2a14', w: 110, jaw: 0.88, style: 'tower', body: 'dress', col: '#234a4e', trim: '#d7b46a', iris: '#3c5a3c', brow: 9, lips: 1, ear: 1, age: 0.35, prop: 'glass' },
  child: { skin: 'ruddy', hair: '#3a2214', w: 114, jaw: 0.92, style: 'bowl', body: 'shirt2', col: '#c48a2c', trim: '#f1e2c2', iris: '#2f1d10', brow: 9, small: 1 },
  bebia: { skin: 'warm', hair: '#cfc6b6', w: 118, jaw: 0.98, style: 'scarf', body: 'dress', col: '#161314', trim: '#4a4440', iris: '#2b1c12', brow: 14, age: 1, prop: 'spoon' },
  tourist: { skin: 'ruddy', hair: '#c79a4e', w: 114, jaw: 0.96, style: 'sunhat', body: 'floral', col: '#d9762b', trim: '#f4ead0', iris: '#4b86a8', brow: 9, burnt: 1, prop: 'fork' },
  bride: { skin: 'pale', hair: '#1e1310', w: 106, jaw: 0.84, style: 'veil', body: 'bride', col: '#e9e1cf', trim: '#c9a45a', iris: '#2f1f12', brow: 10, lips: 1, ear: 1, prop: 'glass' },
  groom: { skin: 'warm', hair: '#15100d', w: 116, jaw: 1.0, style: 'slick', mo: 'thin', body: 'chokha', col: '#d9cfb8', trim: '#a8792c', iris: '#2a190d', brow: 16, prop: 'horn' },
  highlander: { skin: 'tan', hair: '#6a5a48', w: 124, jaw: 1.04, style: 'felt', mo: 'grand', beard: 0.6, body: 'cloak', col: '#2a2521', trim: '#7d7060', iris: '#3b5570', brow: 22, age: 0.6, prop: 'horn' },
  shepherd: { skin: 'ruddy', hair: '#8d3a16', w: 114, jaw: 0.94, style: 'papakha', beard: 0.8, mo: 'red', body: 'cloak', col: '#4b4234', trim: '#9c8a66', iris: '#4a5a34', brow: 17, age: 0.4, prop: 'glass' },
  star1: { skin: 'moon', hair: '#1a2444', w: 118, jaw: 1, style: 'felt', mo: 'white', beard: 1, body: 'cloak', col: '#141d3a', trim: '#93a9d8', iris: '#b8d0ff', brow: 20, age: 1, prop: 'horn', ghost: 1 },
  star2: { skin: 'moon', hair: '#c9d6ee', w: 112, jaw: 0.9, style: 'scarf', body: 'dress', col: '#111a36', trim: '#8fa4d4', iris: '#b8d0ff', brow: 11, age: 1, prop: 'glass', ghost: 1 },
  star3: { skin: 'moon', hair: '#101a38', w: 126, jaw: 1.06, style: 'papakha', mo: 'grand', body: 'chokha', col: '#0f1832', trim: '#a9bce6', iris: '#b8d0ff', brow: 22, age: 0.6, prop: 'horn', ghost: 1 },
  star4: { skin: 'moon', hair: '#23305a', w: 104, jaw: 0.82, style: 'veil', body: 'bride', col: '#7f93c4', trim: '#dfe9ff', iris: '#b8d0ff', brow: 9, lips: 1, prop: 'glass', ghost: 1 },
};
const x0 = (a, r) => Math.cos(a) * r;
const seedOf = n => [...n].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

export function paintHead(name) {
  const s = CAST[name], P = new Painter(512, 512, seedOf(name)), c = P.c, S = SK[s.skin], [lo, mid, hi] = S, W = s.w, J = s.jaw, age = s.age || 0, cx = 256;
  const hairPal = [mix(s.hair, '#050403', 0.65), s.hair, mix(s.hair, s.ghost ? '#bcd0ff' : '#e8c79a', 0.38)];
  const strand = (pts, w, k = 0) => P.brush(pts, k > 0 ? mix(s.hair, '#f0d9b0', k) : mix(s.hair, '#050403', -k), w, { alpha: 0.95 });
  // ---- behind the head
  if (s.style === 'long') P.form(P.spline([[256, 70], [cx - W - 22, 130], [cx - W - 34, 290], [cx - W - 6, 430], [cx - 60, 452], [cx + 60, 452], [cx + W + 6, 430], [cx + W + 34, 290], [cx + W + 22, 130]]), hairPal, { dir: 1.5, len: 90, gain: 0.8 });
  if (s.style === 'tower') { P.form(P.spline([[256, 6], [180, 20], [150, 90], [cx - W - 12, 190], [cx - W - 2, 300], [cx + W + 2, 300], [cx + W + 12, 190], [362, 90], [332, 20]]), hairPal, { dir: (x, y) => Math.atan2(y - 260, x - 256) + 1.57, len: 70 }); }
  if (s.style === 'bun') { P.form(P.oval(256, 62, 58, 46), hairPal, { dir: 0.4, len: 50 }); P.form(P.spline([[256, 72], [150, 110], [cx - W - 14, 210], [cx - W - 4, 320], [cx + W + 4, 320], [cx + W + 14, 210], [362, 110]]), hairPal, { dir: 1.4, len: 60 }); }
  if (s.style === 'curls') for (let i = 0; i < 26; i++) { const a = Math.PI + (i / 25) * Math.PI, rr = W + 16; P.form(P.oval(cx + Math.cos(a) * rr * 1.02, 200 + Math.sin(a) * 118, 34, 32), hairPal, { dir: a, len: 26, lw: 3 }); }
  if (s.style === 'veil') P.form(P.spline([[256, 52], [140, 84], [92, 220], [60, 500], [180, 512], [332, 512], [452, 500], [420, 220], [372, 84]]), s.ghost ? ['#1b2750', '#5a6fa8', '#cfe0ff'] : ['#8d8571', '#ddd3bd', '#fffaf0'], { dir: 1.5, len: 120, alpha: 0.4 });
  // ---- neck, ears
  P.form(P.spline([[cx - 58 * J, 380], [cx - 60 * J, 440], [cx - 50 * J, 478], [cx, 506], [cx + 50 * J, 478], [cx + 60 * J, 440], [cx + 58 * J, 380]]), [lo, mix(lo, mid, 0.62), mid], { dir: 1.4, bias: -0.12 });
  if (!['scarf', 'veil', 'long', 'papakha'].includes(s.style)) for (const d of [-1, 1]) { P.form(P.spline([[cx + d * (W - 8), 232], [cx + d * (W + 24), 222], [cx + d * (W + 28), 268], [cx + d * (W + 14), 312], [cx + d * (W - 8), 306]]), S, { len: 18, bias: d < 0 ? 0.05 : -0.15 }); P.brush([[cx + d * (W + 6), 246], [cx + d * (W + 14), 262], [cx + d * (W + 4), 290]], lo, 7, { alpha: 0.6 }); }
  // ---- face
  const jw = W * J; const face = P.spline([[256, 98], [cx - W * 0.72, 124], [cx - W, 206], [cx - W * 0.99, 290], [cx - jw * 0.84, 366], [cx - jw * 0.46, 424 + (s.jowl ? 8 : 0)], [256, 440 + (s.jowl ? 8 : 0)], [cx + jw * 0.46, 424 + (s.jowl ? 8 : 0)], [cx + jw * 0.84, 366], [cx + W * 0.99, 290], [cx + W, 206], [cx + W * 0.72, 124]]);
  P.form(face, S, { n: 720, len: 38, lw: 2.6, round: 1.1, gain: 1.05, dir: (x, y) => Math.atan2(y - 270, x - 256) + 1.45, chaos: 0.2, edge: 0.8 });
  c.save(); c.clip(face);
  // planes: shadow side, brow shelf, under-cheek, chin
  c.fillStyle = lo; for (let i = 0; i < 9; i++) { const k = i * 9 - 30 + P.r.range(-3, 3); c.globalAlpha = 0.085; c.beginPath(); c.moveTo(cx + W * 0.66 + k, 90); c.bezierCurveTo(cx + W * 0.42 + k, 200, cx + W * 0.80 + k, 280, cx + W * 0.34 + k, 450); c.lineTo(520, 450); c.lineTo(520, 90); c.fill(); } c.globalAlpha = 1; c.restore();
  for (const d of [-1, 1]) {
    P.glow(cx + d * 56, 236, 52, mix(lo, '#2a100a', 0.3), 0.72, face); P.glow(cx + d * 30, 226, 30, lo, 0.55, face);
    P.glow(cx + d * W * 0.60, 312, 50, s.ghost ? '#8fa8e0' : s.burnt ? '#d8402a' : '#c4452c', s.burnt ? 0.62 : 0.36 + (s.lips ? 0.1 : 0), face);
    P.brush([[cx + d * W * 0.80, 268], [cx + d * W * 0.60, 280], [cx + d * W * 0.40, 276]], hi, 13, { alpha: d < 0 ? 0.62 : 0.3, clip: face });
    if (age > 0.25) { P.brush([[cx + d * 34, 306], [cx + d * 58, 334], [cx + d * 62, 372]], lo, 6 + age * 4, { alpha: 0.55 * age + 0.12 }); P.brush([[cx + d * 30, 268], [cx + d * 54, 280], [cx + d * 82, 268]], lo, 7, { alpha: 0.5 * age }); }
    if (age > 0.7) for (let i = 0; i < 3; i++) P.brush([[cx + d * (W * 0.78), 232 + i * 11], [cx + d * (W * 0.95), 222 + i * 17]], lo, 3.5, { alpha: 0.5 });
  }
  if (age > 0.4) for (let i = 0; i < 3; i++) P.brush([[cx - 62, 160 + i * 15], [cx, 153 + i * 15], [cx + 62, 161 + i * 15]], lo, 4, { alpha: 0.42 * age });
  P.brush([[cx - 40, 146], [cx - 6, 138], [cx + 38, 148]], hi, 22, { alpha: 0.45, clip: face });
  // nose: long, confident, one shadow plane
  c.save(); c.globalAlpha = 0.62; P.brush([[cx + 14, 214], [cx + 22, 262], [cx + 31, 300], [cx + 14, 318]], lo, 16, { alpha: 0.62 }); c.restore();
  P.form(P.spline([[cx - 9, 210], [cx - 11, 262], [cx - 30, 294], [cx - 28, 313], [cx - 8, 318], [cx + 10, 319], [cx + 28, 312], [cx + 29, 293], [cx + 12, 262], [cx + 9, 210]]), [mix(lo, mid, 0.5), mid, hi], { len: 34, dir: 1.5, edge: 0, gain: 1.2, alpha: 0.4 });
  P.brush([[cx - 5, 216], [cx - 6, 262], [cx - 5, 294]], hi, 11, { alpha: 0.85 }); P.brush([[cx - 10, 300], [cx, 303]], '#fff3dc', 9, { alpha: 0.65 });
  P.brush([[cx - 25, 313], [cx - 14, 319], [cx, 322], [cx + 14, 319], [cx + 25, 312]], mix(lo, '#1d0906', 0.55), 7, { alpha: 0.85 });
  // muzzle & chin
  P.brush([[cx - 7, 328], [cx - 8, 340]], lo, 9, { alpha: 0.35 }); P.glow(cx, 392, 34, lo, 0.42, face); P.brush([[cx - 26, 414], [cx, 408], [cx + 22, 414]], hi, 14, { alpha: 0.42, clip: face });
  if (s.stubble) { c.save(); c.clip(face); c.globalAlpha = 0.28; for (let i = 0; i < 1500; i++) { const x = P.r.range(cx - W, cx + W), y = P.r.range(318, 440); if (Math.abs(x - cx) < 26 && y < 330) continue; c.fillStyle = K; c.fillRect(x, y, 1.6, 4); } c.restore(); }
  // ---- beard
  if (s.beard) { const L = 60 * s.beard; P.form(P.spline([[cx - W * 0.98, 292], [cx - W * 0.84, 372], [cx - 58, 440 + L * 0.5], [cx, 452 + L], [cx + 58, 440 + L * 0.5], [cx + W * 0.84, 372], [cx + W * 0.98, 292], [cx + W * 0.72, 338], [cx + 44, 334], [cx + 34, 384], [cx, 394], [cx - 34, 384], [cx - 44, 334], [cx - W * 0.72, 338]]), hairPal, { dir: (x, y) => 1.57 + (x - cx) * -0.004, len: 46, lw: 2.2, n: 520, chaos: 0.4 }); }
  // ---- hair and hats
  const cap = (yb, extra = 8) => P.spline([[cx - W - extra, yb], [cx - W - extra + 2, 170], [cx - W * 0.66, 96], [256, 70], [cx + W * 0.66, 96], [cx + W + extra - 2, 170], [cx + W + extra, yb], [cx + W * 0.86, 176], [cx + W * 0.42, 138], [cx - 20, 134], [cx - W * 0.6, 152], [cx - W * 0.9, 196]]);
  switch (s.style) {
    case 'mop': P.form(P.spline([[cx - W - 12, 262], [cx - W - 16, 160], [cx - 70, 80], [250, 58], [cx + 82, 78], [cx + W + 16, 160], [cx + W + 10, 256], [cx + W - 8, 196], [cx + 70, 160], [cx + 44, 178], [cx + 10, 150], [cx - 22, 182], [cx - 56, 152], [cx - W + 14, 206]]), hairPal, { dir: (x) => 1.2 + (x - cx) * -0.006, len: 60, n: 380 }); for (let i = 0; i < 9; i++) strand([[cx - 70 + i * 18, 78 + Math.abs(i - 4) * 5], [cx - 84 + i * 21, 120], [cx - 92 + i * 23, 168 + (i % 3) * 8]], 11, i % 2 ? 0.16 : -0.25); strand([[260, 66], [286, 40], [310, 48]], 10, 0.05); break;
    case 'slick': P.form(cap(250), hairPal, { dir: (x) => 1.57 + (x - cx) * 0.01, len: 60, n: 300 }); for (let i = -4; i <= 4; i++) strand([[cx + i * 6 - 16, 142], [cx + i * 18, 96], [cx + i * 27, 150 + Math.abs(i) * 8]], 7, i < 0 ? 0.28 : 0.08); break;
    case 'bowl': P.form(P.spline([[cx - W - 14, 252], [cx - W - 14, 150], [cx - 60, 78], [256, 66], [cx + 60, 78], [cx + W + 14, 150], [cx + W + 14, 252], [cx + W - 6, 200], [cx + 60, 186], [256, 190], [cx - 60, 186], [cx - W + 6, 200]]), hairPal, { dir: 1.57, len: 60, n: 360 }); for (let i = -5; i <= 5; i++) strand([[cx + i * 10, 80], [cx + i * 19, 130], [cx + i * 21, 190]], 9, i % 2 ? 0.2 : -0.1); break;
    case 'long': P.form(P.spline([[cx - W - 12, 320], [cx - W - 14, 170], [cx - 60, 84], [246, 66], [cx + 70, 86], [cx + W + 14, 170], [cx + W + 12, 320], [cx + W - 10, 230], [cx + 60, 150], [cx - 34, 128], [cx - 78, 172], [cx - W + 6, 240]]), hairPal, { dir: 1.3, len: 80, n: 340 }); strand([[cx - 34, 116], [cx + 50, 148], [cx + 98, 230]], 15, 0.2); strand([[cx - 30, 110], [cx + 30, 170], [cx + 40, 222]], 9, 0.1); break;
    case 'bun': case 'tower': case 'veil': P.form(P.spline([[cx - W - 8, 280], [cx - W - 8, 170], [cx - 60, 92], [256, 78], [cx + 60, 92], [cx + W + 8, 170], [cx + W + 8, 280], [cx + W - 4, 216], [cx + 62, 150], [256, 116], [cx - 62, 150], [cx - W + 4, 216]]), hairPal, { dir: (x) => (x < cx ? 2.3 : 0.85), len: 60, n: 320 }); for (let i = 0; i < 5; i++) { strand([[256, 92 + i * 5], [cx - 60, 118 + i * 8], [cx - W + 2, 190 + i * 14]], 6, 0.24 - i * 0.05); strand([[256, 92 + i * 5], [cx + 60, 118 + i * 8], [cx + W - 2, 190 + i * 14]], 6, 0.12 - i * 0.05); }
      if (s.style === 'tower') { for (let i = 0; i < 6; i++) strand([[190, 100 - i * 12], [256, 84 - i * 13], [326, 100 - i * 12]], 8, i % 2 ? 0.28 : 0.05); P.form(P.oval(318, 74, 13), ['#6d4a10', '#d9a93c', '#fff0b0'], { len: 8 }); }
      if (s.style === 'bun') P.brush([[206, 74], [256, 90], [306, 74]], '#c8963c', 9);
      if (s.style === 'veil') { P.brush([[150, 128], [200, 92], [256, 82], [312, 92], [362, 128]], s.ghost ? '#dfe9ff' : '#fbf5e4', 18); for (let i = 0; i < 9; i++) P.form(P.oval(162 + i * 23.5, 122 - Math.sin(i / 8 * Math.PI) * 38, 9), s.ghost ? ['#4a5f9a', '#a9bce6', '#ffffff'] : ['#8a6a24', '#f1e6cf', '#ffffff'], { len: 6 }); } break;
    case 'curls': for (let i = 0; i < 30; i++) { const a = Math.PI * 1.05 + (i / 29) * Math.PI * 0.9; P.form(P.oval(cx + Math.cos(a) * (W - 14), 178 + Math.sin(a) * 74 + P.r.range(-8, 8), P.r.range(17, 27)), hairPal, { dir: a + 1, len: 20, lw: 3 }); } break;
    case 'scarf': { const sc = s.ghost ? ['#0c1430', '#2a3a6c', '#8fa8e0'] : ['#0b090a', '#262022', '#6e6260']; P.form(P.spline([[256, 60], [152, 88], [cx - W - 24, 190], [cx - W - 18, 330], [cx - 82, 442], [cx - 96, 512], [cx - 30, 512], [cx, 446], [cx + 30, 512], [cx + 96, 512], [cx + 82, 442], [cx + W + 18, 330], [cx + W + 24, 190], [360, 88]]), sc, { dir: (x, y) => Math.atan2(y - 270, x - 256) + 1.57, len: 90, n: 420 });
      P.c.save(); P.c.clip(P.spline([[256, 118], [cx - W * 0.70, 146], [cx - W * 0.96, 226], [cx - W * 0.90, 330], [cx - 62, 414], [256, 438], [cx + 62, 414], [cx + W * 0.90, 330], [cx + W * 0.96, 226], [cx + W * 0.70, 146]])); const tmp = paintHeadBare(name); P.c.drawImage(tmp, 0, 0); P.c.restore(); for (let i = 0; i < 6; i++) P.brush([[cx - W * 0.8 + i * 10, 150 - i * 3], [cx - W - 10 + i * 6, 230], [cx - W + i * 8, 330]], mix(sc[2], sc[1], i / 6), 5, { alpha: 0.5 }); P.brush([[cx - 80, 142], [256, 122], [cx + 80, 142]], s.hair, 16, { alpha: 0.9 }); break; }
    case 'cap': { P.form(cap(286, 4), hairPal, { dir: 1.57, len: 40 }); P.form(P.spline([[cx - W - 4, 176], [cx - W + 4, 108], [cx - 58, 64], [256, 54], [cx + 58, 64], [cx + W - 4, 108], [cx + W + 4, 176], [256, 158]]), ['#0c0a09', '#262120', '#6e6458'], { dir: 0.1, len: 50 }); P.brush([[cx - W - 2, 172], [256, 152], [cx + W + 2, 172]], '#4d443a', 18); for (let i = -4; i <= 4; i++) P.brush([[cx + i * 24, 150 + Math.abs(i) * 3], [cx + i * 20, 118], [cx + i * 12, 74]], '#8d8069', 3, { alpha: 0.5 }); break; }
    case 'felt': { const f = s.ghost ? ['#1a2650', '#5a70ac', '#cfe0ff'] : ['#3b342b', '#a39a86', '#e9e1cd']; P.form(cap(280, 4), hairPal, { dir: 1.57, len: 40 }); P.form(P.spline([[cx - W - 14, 178], [cx - W - 6, 112], [cx - 62, 58], [256, 40], [cx + 62, 58], [cx + W + 6, 112], [cx + W + 14, 178], [256, 162]]), f, { dir: 0.2, len: 46, n: 300 }); P.brush([[cx - W - 12, 174], [256, 156], [cx + W + 12, 174]], s.ghost ? '#0d1530' : '#1a1512', 17); P.brush([[256, 152], [256, 46]], s.ghost ? '#0d1530' : '#1a1512', 9, { alpha: 0.85 }); P.brush([[cx - W - 2, 120], [256, 98], [cx + W + 2, 120]], s.ghost ? '#0d1530' : '#1a1512', 9, { alpha: 0.85 }); break; }
    case 'papakha': { const f = s.ghost ? ['#0e1636', '#2f4076', '#9db4ea'] : ['#0a0807', '#2c241d', '#75624c']; P.form(P.spline([[cx - W - 16, 180], [cx - W - 18, 100], [cx - 70, 44], [256, 36], [cx + 70, 44], [cx + W + 18, 100], [cx + W + 16, 180], [256, 168]]), f, { dir: 1, len: 24 }); for (let i = 0; i < 260; i++) { const a = P.r() * TAU, rr = Math.sqrt(P.r()); const x = cx + Math.cos(a) * rr * (W + 26), y = 108 + Math.sin(a) * rr * 78 - (Math.abs(x0(a, rr)) > 0.8 ? -14 : 0); P.form(P.oval(x, y, P.r.range(11, 20)), [f[0], mix(f[0], f[1], P.r.range(0.5, 1)), mix(f[1], f[2], P.r())], { dir: P.r() * 6, len: 16, lw: 2.6, n: 9 }); } break; }
    case 'sunhat': { const f = ['#8a6a30', '#dcbf7c', '#fff0c0']; P.form(cap(270, 6), hairPal, { dir: 1.57, len: 40 }); P.form(P.spline([[166, 140], [176, 60], [256, 34], [336, 60], [346, 140]]), f, { dir: 0.05, len: 40 }); P.brush([[164, 128], [256, 112], [348, 128]], '#b3202a', 22, { taper: false }); P.form(P.spline([[58, 170], [120, 136], [256, 122], [392, 136], [454, 170], [380, 176], [256, 164], [132, 176]]), f, { dir: 0.05, len: 70 }); P.c.save(); P.c.clip(face); P.glow(256, 178, 120, '#3a160a', 0.5); P.c.restore(); P.brush([[cx - 26, 300], [cx, 294], [cx + 22, 300]], '#fbfbf2', 20, { alpha: 0.9 }); break; }
  }
  if (s.ear) for (const d of [-1, 1]) { P.form(P.oval(cx + d * (W + 8), 330, 8, 12), s.ghost ? ['#4a5f9a', '#cfe0ff', '#fff'] : ['#6d4a10', '#e0b04a', '#fff3c0'], { len: 6 }); }
  return P;
}
let bareDepth = 0;
function paintHeadBare(name) { // face only, for wrapping in a scarf
  if (bareDepth) return document.createElement('canvas'); bareDepth++; const s = CAST[name], keep = s.style; s.style = 'none'; const P = paintHead(name); s.style = keep; bareDepth--; return P.cv;
}

export function paintMoustache(name) {
  const s = CAST[name], P = new Painter(320, 128, seedOf(name) + 5), t = s.mo, col = s.hair, x = 160;
  const half = d => ({ grand: [[x + d * 4, 44], [x + d * 44, 50], [x + d * 88, 74], [x + d * 126, 62], [x + d * 146, 28]], white: [[x + d * 4, 40], [x + d * 40, 54], [x + d * 78, 88], [x + d * 104, 112]], thin: [[x + d * 5, 52], [x + d * 34, 54], [x + d * 66, 62], [x + d * 84, 48]], red: [[x + d * 4, 42], [x + d * 40, 54], [x + d * 80, 80], [x + d * 108, 84]] }[t]);
  const wd = { grand: 40, white: 46, thin: 15, red: 40 }[t];
  for (const d of [-1, 1]) { const b = half(d), sh = f => Math.pow(1 - f, 0.55) * (0.75 + 0.5 * Math.sin(f * 3)); P.brush(b, mix(col, '#050403', 0.35), wd, { shape: sh, alpha: 1 }); P.brush(b.map(([a, y]) => [a, y - 3]), col, wd * 0.8, { shape: sh, alpha: 0.95, dry: 0.6, br: 16 }); for (let i = 0; i < 5; i++) P.brush(b.slice(0, -1).map(([a, y]) => [a, y - wd * 0.24 + i * wd * 0.1]), mix(col, s.ghost ? '#fff' : '#f3d9ac', 0.5 - i * 0.07), 2.6, { alpha: 0.55 }); }
  return P;
}

export function paintBody(name) {
  const s = CAST[name], P = new Painter(512, 560, seedOf(name) + 9), c = P.c, S = SK[s.skin], col = s.col || '#e6dcc6', pal = [mix(col, '#050403', 0.72), col, mix(col, s.ghost ? '#cfe0ff' : '#f3dcb0', 0.34)], cx = 256, br = s.small ? 0.8 : s.body === 'cloak' ? 1.14 : s.lips ? 0.88 : 1;
  const sh = P.spline([[cx - 64, 40], [cx - 150 * br, 78], [cx - 214 * br, 150], [cx - 236 * br, 330], [cx - 226 * br, 560], [cx + 226 * br, 560], [cx + 236 * br, 330], [cx + 214 * br, 150], [cx + 150 * br, 78], [cx + 64, 40], [cx, 30]]);
  P.form(sh, pal, { n: 620, len: 90, lw: 3, dir: (x, y) => 1.57 + (x - cx) * -0.0022, round: 0.7, chaos: 0.22 });
  for (const d of [-1, 1]) { P.brush([[cx + d * 150 * br, 200], [cx + d * 160 * br, 330], [cx + d * 148 * br, 520]], pal[0], 18, { alpha: 0.7 }); P.brush([[cx + d * 176 * br, 130], [cx + d * 190 * br, 260], [cx + d * 184 * br, 430]], pal[2], 12, { alpha: d < 0 ? 0.6 : 0.25 }); }
  const neck = w => P.form(P.spline([[cx - w, 24], [cx - w * 0.9, 84], [cx, 132], [cx + w * 0.9, 84], [cx + w, 24]]), [S[0], S[1], S[2]], { len: 30, bias: -0.1 });
  switch (s.body) {
    case 'chokha': { P.form(P.poly([[cx - 66, 34], [cx, 214], [cx + 66, 34], [cx + 40, 20], [cx - 40, 20]]), s.ghost ? ['#24305c', '#6378b0', '#dfe9ff'] : ['#6d6350', '#ddd2b8', '#fffaf0'], { len: 40, dir: 1.5 }); P.brush([[cx - 44, 40], [cx, 66], [cx + 44, 40]], mix(s.trim, '#fff', 0.2), 15); P.brush([[cx - 72, 34], [cx - 34, 130], [cx, 224]], s.trim, 9); P.brush([[cx + 72, 34], [cx + 34, 130], [cx, 224]], s.trim, 9); P.brush([[cx, 220], [cx, 420]], pal[0], 9); // masri: the row of cartridge tubes
      for (const d of [-1, 1]) for (let i = 0; i < 6; i++) { const x = cx + d * (70 + i * 17), y = 196 + i * 3; P.form(P.rect(x - 6, y, 12, 52), [mix(s.trim, '#050403', 0.6), s.trim, '#fff0c4'], { len: 22, lw: 1.6, dir: 1.57 }); P.brush([[x - 5, y + 15], [x + 5, y + 15]], K, 4); } P.brush([[cx - 190, 442], [cx, 462], [cx + 190, 442]], mix(s.trim, '#1a0f06', 0.45), 26, { taper: false }); for (let i = -4; i <= 4; i++) P.form(P.oval(cx + i * 38, 460 - i * i * 1.1, 9), ['#4a4a48', '#b9b5aa', '#fff'], { len: 8 }); break; }
    case 'dress': { neck(62); for (let i = 0; i < 13; i++) { const a = i / 12 * Math.PI; P.form(P.oval(cx - Math.cos(a) * 66, 66 + Math.sin(a) * 66, 8.5), [mix(s.trim, '#050403', 0.5), s.trim, '#fffbe6'], { len: 8 }); } P.brush([[cx - 90, 60], [cx - 60, 126], [cx, 160], [cx + 60, 126], [cx + 90, 60]], mix(col, '#050403', 0.4), 17); for (let i = 0; i < 26; i++) { const x = P.r.range(cx - 180 * br, cx + 180 * br), y = P.r.range(200, 540); P.form(P.oval(x, y, 7), [pal[0], s.trim, mix(s.trim, '#fff', 0.4)], { len: 8, n: 8 }); P.brush([[x - 11, y + 9], [x, y + 13], [x + 12, y + 8]], mix(s.trim, col, 0.4), 4, { alpha: 0.6 }); } break; }
    case 'suit': P.form(P.poly([[cx - 58, 30], [cx - 8, 230], [cx + 8, 230], [cx + 58, 30]]), ['#6d6350', '#ddd2b8', '#fffaf0'], { len: 40, dir: 1.5 }); P.form(P.spline([[cx - 34, 74], [cx, 60], [cx + 36, 74], [cx + 58, 120], [cx + 20, 108], [cx, 124], [cx - 20, 108], [cx - 52, 128]]), ['#3f0a10', '#a01f2a', '#e2604f'], { len: 24 }); for (const d of [-1, 1]) P.form(P.poly([[cx + d * 58, 26], [cx + d * 104, 90], [cx + d * 78, 120], [cx + d * 92, 140], [cx + d * 8, 260]]), [pal[0], mix(col, '#fff', 0.06), pal[2]], { len: 50 }); break;
    case 'vest': P.form(P.spline([[cx - 64, 34], [cx - 160, 84], [cx - 210, 150], [cx - 232, 330], [cx - 224, 560], [cx - 150, 560], [cx - 140, 220], [cx - 40, 120], [cx + 40, 120], [cx + 140, 220], [cx + 150, 560], [cx + 224, 560], [cx + 232, 330], [cx + 210, 150], [cx + 160, 84], [cx + 64, 34]]), ['#6d6350', '#ddd2b8', '#fffaf0'], { len: 60, dir: 1.5 }); neck(44); P.form(P.poly([[cx - 60, 30], [cx - 6, 190], [cx + 6, 190], [cx + 60, 30], [cx + 88, 60], [cx + 16, 250], [cx - 16, 250], [cx - 88, 60]]), ['#6d6350', '#e6dcc6', '#fffaf0'], { len: 40, dir: 1.3 }); for (let i = 0; i < 4; i++) P.form(P.oval(cx, 290 + i * 56, 7), ['#2a1a0a', '#c8963c', '#fff0c0'], { len: 6 }); break;
    case 'shirt2': neck(46); for (let i = -4; i <= 4; i++) P.brush([[cx + i * 44, 90], [cx + i * 50, 300], [cx + i * 46, 550]], s.trim, 11, { alpha: 0.65, taper: false }); break;
    case 'floral': neck(60); for (let i = 0; i < 34; i++) { const x = P.r.range(40, 472), y = P.r.range(90, 540); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + i; P.form(P.oval(x + Math.cos(a) * 13, y + Math.sin(a) * 13, 10), i % 2 ? ['#7a1420', '#c42a35', '#f2796a'] : ['#7d765f', '#efe4c8', '#fffdf2'], { len: 9, n: 7 }); } P.form(P.oval(x, y, 6), ['#6d4a10', '#e9b83c', '#fff0a0'], { len: 5, n: 5 }); } c.save(); P.brush([[cx - 70, 30], [cx - 60, 200], [cx - 20, 300]], K, 13, { taper: false }); P.brush([[cx + 70, 30], [cx + 60, 200], [cx + 20, 300]], K, 13, { taper: false }); P.form(P.rect(cx - 62, 292, 124, 82), ['#050505', '#2b2a2c', '#7e7b78'], { len: 40, dir: 0.1 }); P.form(P.oval(cx, 334, 34), ['#050508', '#28303a', '#93a9bd'], { len: 24 }); P.form(P.oval(cx - 8, 326, 10), ['#7d93a8', '#dfeefa', '#ffffff'], { len: 8 }); c.restore(); break;
    case 'bride': neck(64); for (let i = 0; i < 60; i++) { const x = P.r.range(40, 472), y = P.r.range(170, 550); P.brush([[x - 12, y], [x, y - 9], [x + 12, y], [x, y + 9], [x - 12, y]], s.ghost ? '#cfe0ff' : '#fffdf5', 4, { alpha: 0.55 }); } for (let i = 0; i < 15; i++) { const a = i / 14 * Math.PI; P.form(P.oval(cx - Math.cos(a) * 72, 66 + Math.sin(a) * 74, 7), ['#8a7a5a', '#f6efdd', '#ffffff'], { len: 6 }); } break;
    case 'cloak': P.form(P.poly([[cx - 60, 30], [cx - 30, 560], [cx + 30, 560], [cx + 60, 30]]), s.ghost ? ['#0a1028', '#2f4076', '#8fa8e0'] : ['#2a120c', '#7c2a1e', '#c96a45'], { len: 60, dir: 1.57 }); for (let i = 0; i < 9; i++) P.brush([[cx - 40, 90 + i * 52], [cx, 98 + i * 52], [cx + 40, 90 + i * 52]], s.trim, 6, { alpha: 0.7 }); for (const d of [-1, 1]) { P.brush([[cx + d * 66, 30], [cx + d * 50, 300], [cx + d * 40, 560]], s.trim, 14); for (let i = 0; i < 70; i++) { const x = cx + d * P.r.range(70, 250), y = P.r.range(90, 555); P.brush([[x, y], [x + d * 5, y + P.r.range(18, 36)]], P.r() < 0.5 ? pal[2] : pal[0], 4, { alpha: 0.45 }); } } break;
  }
  return P;
}

// Raised arm with whatever that person drinks from. Pivot is bottom centre.
export function paintArm(name) {
  const s = CAST[name], P = new Painter(256, 512, seedOf(name) + 21), S = SK[s.skin], col = ['vest', 'bride'].includes(s.body) ? '#e6dcc6' : s.col || '#e6dcc6', pal = [mix(col, '#050403', 0.7), col, mix(col, '#f3dcb0', 0.34)], x = 128;
  const glass = (gx, gy) => { P.form(P.spline([[gx - 28, gy - 78], [gx - 26, gy - 30], [gx - 9, gy - 8], [gx - 6, gy + 44], [gx + 6, gy + 44], [gx + 9, gy - 8], [gx + 26, gy - 30], [gx + 28, gy - 78]]), s.ghost ? ['#33467c', '#8fa8e0', '#fff'] : ['#3b4a44', '#a9bcb0', '#ffffff'], { len: 26, dir: 1.5, alpha: 0.5 }); P.form(P.spline([[gx - 25, gy - 60], [gx - 23, gy - 30], [gx, gy - 14], [gx + 23, gy - 30], [gx + 25, gy - 60]]), s.ghost ? ['#4a5f9a', '#cfe0ff', '#fff'] : ['#3a0508', '#8d1420', '#d2433c'], { len: 18 }); P.brush([[gx - 17, gy - 70], [gx - 16, gy - 34]], '#ffffff', 5, { alpha: 0.8 }); };
  const horn = () => { P.form(P.spline([[62, 48], [104, 34], [150, 60], [176, 118], [170, 180], [136, 220], [122, 206], [136, 166], [128, 118], [98, 92], [66, 92]]), s.ghost ? ['#33467c', '#a9bce6', '#fff'] : ['#1d120a', '#6e4a2a', '#e0b984'], { len: 40, dir: (a, b) => Math.atan2(b - 180, a - 60) + 1.57 }); P.brush([[60, 44], [58, 70], [64, 96]], s.ghost ? '#fff' : '#d9b04c', 17, { taper: false }); P.brush([[142, 66], [160, 116], [152, 170]], '#fff0d0', 6, { alpha: 0.5 }); };
  const fork = () => { P.brush([[x, 210], [x, 80]], '#b9b8b4', 13, { taper: false }); P.form(P.spline([[x - 25, 74], [x - 22, 94], [x, 108], [x + 22, 94], [x + 25, 74]]), ['#4a4a50', '#c4c4c2', '#ffffff'], { len: 16 }); for (let i = -1.5; i <= 1.5; i++) P.brush([[x + i * 14.5, 84], [x + i * 14.5, 18]], '#dcdcd8', 8, { taper: false }); };
  const spoon = () => { P.brush([[x, 220], [x, 84]], '#8a6034', 14, { taper: false }); P.form(P.oval(x, 56, 34, 44), ['#3a2010', '#9a6a38', '#e0b47c'], { len: 30 }); };
  ({ glass: () => glass(x, 118), horn, fork, spoon }[s.prop] || (() => { }))();
  P.form(P.spline([[82, 520], [86, 330], [100, 256], [156, 256], [172, 330], [178, 520]]), pal, { len: 70, dir: 1.57, n: 200 }); P.brush([[98, 262], [128, 270], [160, 262]], s.trim || '#eee', 16);
  P.form(P.spline([[96, 262], [84, 206], [92, 164], [120, 146], [156, 156], [170, 200], [160, 262]]), S, { len: 28 }); for (let i = 0; i < 4; i++) P.form(P.spline([[88, 162 + i * 19], [128, 152 + i * 19], [148, 160 + i * 19], [146, 178 + i * 19], [112, 178 + i * 19], [88, 178 + i * 19]]), S, { len: 16, bias: 0.05 - i * 0.05 });
  return P;
}

// ---- the player's own parts
export function paintShirt() { // drawn 640x640, the canvas for every mistake you will make
  const P = new Painter(640, 640, 77), pal = ['#8d8fa0', '#ece6da', '#fffdf6'], cx = 320;
  P.form(P.spline([[cx - 70, 34], [cx - 176, 70], [cx - 262, 142], [cx - 296, 330], [cx - 270, 640], [cx + 270, 640], [cx + 296, 330], [cx + 262, 142], [cx + 176, 70], [cx + 70, 34], [cx, 26]]), pal, { n: 520, len: 110, lw: 3, dir: (x) => 1.57 - (x - cx) * 0.0018, round: 0.65, gain: 0.85, bias: 0.12, chaos: 0.16, edge: 0.4 });
  const fold = (pts, w, a, col = '#9a9cb0') => P.brush(pts, col, w, { alpha: a });
  for (const d of [-1, 1]) { fold([[cx + d * 196, 168], [cx + d * 150, 260], [cx + d * 158, 400], [cx + d * 196, 540]], 20, 0.42); fold([[cx + d * 232, 200], [cx + d * 214, 330], [cx + d * 226, 470]], 14, 0.35); fold([[cx + d * 96, 150], [cx + d * 74, 250], [cx + d * 96, 340]], 12, 0.22); fold([[cx + d * 120, 420], [cx + d * 60, 470], [cx + d * 20, 480]], 11, 0.28); fold([[cx + d * 172, 170], [cx + d * 128, 262], [cx + d * 134, 400]], 9, 0.8, '#ffffff'); }
  P.brush([[cx + 14, 130], [cx + 15, 360], [cx + 12, 640]], '#a9a9b8', 5, { taper: false, alpha: 0.7 }); P.brush([[cx - 15, 130], [cx - 14, 360], [cx - 16, 640]], '#c9c7cc', 3, { taper: false, alpha: 0.6 });
  for (let i = 0; i < 5; i++) { P.glow(cx + 2, 196 + i * 92, 12, '#6d6f80', 0.6); P.form(P.oval(cx, 192 + i * 92, 8.5), ['#77736a', '#e9dfc8', '#ffffff'], { len: 7 }); }
  P.form(P.poly([[cx - 58, 26], [cx, 140], [cx + 58, 26]]), SK.pale, { len: 34, bias: -0.14 });
  for (const d of [-1, 1]) { P.form(P.poly([[cx + d * 66, 14], [cx + d * 4, 140], [cx + d * 78, 178], [cx + d * 118, 58]]), ['#a7a8b6', '#f3ede0', '#ffffff'], { len: 44, dir: 1.1, edge: 0.7 }); P.brush([[cx + d * 4, 142], [cx + d * 76, 182], [cx + d * 118, 62]], '#7d7f92', 5, { alpha: 0.6 }); }
  return P;
}
export function paintSleeve(kind) {
  const P = new Painter(160, 320, 31 + kind.length); if (kind === 'upper') { P.form(P.spline([[30, 6], [16, 90], [20, 230], [34, 314], [126, 314], [142, 230], [146, 90], [130, 6]]), ['#8d8fa0', '#e9e3d6', '#fffdf6'], { len: 80, dir: 1.57, bias: 0.1 }); for (let i = 0; i < 5; i++) P.brush([[34, 60 + i * 52], [78, 78 + i * 50], [124, 58 + i * 54]], '#9a9cb0', 11, { alpha: 0.35 }); }
  else { P.form(P.spline([[38, 10], [34, 120], [46, 220], [58, 316], [104, 316], [116, 220], [128, 120], [122, 10]]), SK.pale, { len: 60, dir: 1.57 }); P.form(P.spline([[22, 0], [16, 70], [24, 118], [80, 130], [138, 118], [146, 70], [138, 0]]), ['#8d8fa0', '#ece6da', '#fffdf6'], { len: 50, dir: 1.57, bias: 0.1 }); P.brush([[22, 96], [80, 112], [140, 96]], '#9395a8', 12, { alpha: 0.6 }); P.brush([[22, 112], [80, 128], [140, 112]], '#ffffff', 9, { alpha: 0.7 }); }
  return P;
}
export function paintHand(part) { // fingers point down (toward the dumpling), wrist up
  const P = new Painter(384, 384, 300 + part.length), S = SK.pale, fin = (pts, w, b = 0) => { const at = P.sample(pts, 16), L = [], Rr = []; at.forEach(([x, y, dx, dy], i) => { const f = i / 16, k = w / 2 * (1 - f * 0.2) * (f > 0.86 ? Math.sqrt(1 - ((f - 0.86) / 0.16) ** 2) : 1); L.push([x - dy * k, y + dx * k]); Rr.push([x + dy * k, y - dx * k]); }); const p = P.poly(L.concat(Rr.reverse())); P.form(p, S, { len: 26, dir: 1.5, bias: b, edge: 0.95, n: 70 }); const e = at[14]; P.form(P.oval(e[0], e[1] - 3, w * 0.24, w * 0.32), ['#a06a50', '#efc8a8', '#fff0de'], { len: 7, edge: 0.7 }); P.brush([[at[7][0] - w * 0.26, at[7][1]], [at[7][0] + w * 0.26, at[7][1] + 2]], S[0], 3.5, { alpha: 0.5 }); };
  const palm = () => P.form(P.spline([[140, 0], [118, 60], [104, 128], [128, 176], [200, 182], [270, 168], [284, 110], [262, 50], [244, 0]]), S, { len: 50, dir: 1.4, n: 200 });
  if (part === 'back') { fin([[262, 90], [292, 158], [262, 236], [226, 270]], 47, -0.12); palm(); }
  if (part === 'front') { fin([[256, 120], [272, 168], [256, 208]], 38, -0.1); fin([[222, 118], [236, 182], [226, 238]], 41, -0.02); fin([[178, 112], [170, 190], [186, 276]], 45, 0.05); fin([[136, 118], [118, 194], [150, 270]], 46, 0.1); }
  if (part === 'open') { fin([[262, 90], [318, 150], [330, 212]], 46, -0.12); palm(); fin([[250, 140], [272, 214], [274, 270]], 37, -0.08); fin([[214, 150], [222, 240], [220, 306]], 41); fin([[174, 150], [168, 244], [166, 322]], 43, 0.04); fin([[136, 140], [112, 220], [104, 286]], 41, 0.1); }
  return P;
}
export function paintBelt() { const P = new Painter(640, 96, 12); P.form(P.spline([[4, 30], [160, 44], [320, 48], [480, 44], [636, 30], [636, 74], [480, 88], [320, 92], [160, 88], [4, 74]]), ['#1c0c06', '#5b2f18', '#b0703c'], { len: 80, dir: 0.05, n: 160 }); P.brush([[10, 38], [320, 56], [630, 38]], '#d8a468', 2.5, { alpha: 0.5 }); P.brush([[10, 68], [320, 84], [630, 68]], '#d8a468', 2.5, { alpha: 0.4 }); for (let i = 0; i < 6; i++) P.form(P.oval(400 + i * 34, 66 - i * 1.4, 5, 6), ['#000000', '#120804', '#3a2010'], { len: 4 }); return P; }
export function paintBuckle() { const P = new Painter(128, 128, 13); const f = ['#5a3a0c', '#d3a23a', '#fff2b8']; P.form(P.spline([[14, 24], [64, 14], [114, 24], [118, 64], [114, 104], [64, 114], [14, 104], [10, 64]]), f, { len: 30 }); P.erase(P.rect(38, 40, 52, 48)); P.brush([[24, 64], [100, 64]], '#ffe9a0', 11); return P; }
