import * as THREE from 'three';
import { rng, clamp, lerp } from './util.js';

// Oil painting on black oilcloth, done with a 2D canvas: each form is laid in flat, then worked
// over with bristly strokes whose colour follows one light (upper left).
const hex = h => h.length === 4 ? [1, 2, 3].map(i => parseInt(h[i] + h[i], 16)) : [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(clamp(lerp(v, B[i], t), 0, 255)).toString(16).padStart(2, '0')).join(''); };
const ramp = (lo, mid, hi, t) => (t < 0.5 ? mix(lo, mid, clamp(t * 2)) : mix(mid, hi, clamp(t * 2 - 1)));

export class Painter {
  constructor(w, h, seed = 1, scale = 1) { this.w = w; this.h = h; this.cv = document.createElement('canvas'); this.cv.width = w * scale; this.cv.height = h * scale; this.c = this.cv.getContext('2d'); this.c.scale(scale, scale); this.r = rng(seed); this.c.lineCap = 'round'; this.c.lineJoin = 'round'; }
  // closed or open Catmull-Rom through points; returns path + bbox
  spline(pts, closed = true, tension = 0.5) {
    const p = new Path2D(), n = pts.length, g = i => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]; p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < (closed ? n : n - 1); i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), k = tension / 3 * 2 * 0.5; p.bezierCurveTo(b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k, c[0] - (d[0] - b[0]) * k, c[1] - (d[1] - b[1]) * k, c[0], c[1]); }
    if (closed) p.closePath(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    p.bb = [x0, y0, x1, y1]; return p;
  }
  poly(pts) { const p = new Path2D(); pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]); p.bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; return p; }
  oval(x, y, rx, ry = rx, rot = 0) { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, 7); const m = Math.max(rx, ry); p.bb = rot ? [x - m, y - m, x + m, y + m] : [x - rx, y - ry, x + rx, y + ry]; return p; }
  rect(x, y, w, h) { const p = new Path2D(); p.rect(x, y, w, h); p.bb = [x, y, x + w, y + h]; return p; }
  /** pal = [lo, mid, hi]. dir: stroke angle or fn(x,y). n: strokes. round: shade as a volume rather than a slope. */
  form(path, pal, o = {}) {
    const { c, r } = this, [lo, mid, hi] = pal, [x0, y0, x1, y1] = path.bb, w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const { dir = -0.9, len = Math.min(w, h) * 0.3, lw = 2.4, round = 1, gain = 1, bias = 0, edge = 0.55, chaos = 0.28, br = 4, alpha = 0.34 } = o; const n = o.n ?? Math.min(900, Math.round(w * h / (len * lw * 2.6)));
    const shade = (x, y) => { const u = (x - cx) / (w / 2 || 1), v = (y - cy) / (h / 2 || 1); const slope = -(u * 0.42 + v * 0.34), vol = round ? (0.35 - (u * u + v * v) * 0.42) * round : 0; return 0.5 + (slope + vol) * gain * 0.8 + bias; };
    c.save(); c.fillStyle = mid; c.fill(path); c.clip(path);
    if (edge) { c.lineWidth = Math.max(4, Math.min(w, h) * 0.12); c.strokeStyle = lo; c.globalAlpha = edge * 0.6; c.stroke(path); c.globalAlpha = 1; }
    c.lineWidth = lw;
    for (let i = 0; i < n; i++) {
      const x = r.range(x0, x1), y = r.range(y0, y1), a = (typeof dir === 'function' ? dir(x, y) : dir) + r.range(-0.22, 0.22), L = len * r.range(0.5, 1.2), dx = Math.cos(a), dy = Math.sin(a), t = shade(x, y) + r.range(-chaos, chaos);
      c.strokeStyle = ramp(lo, mid, hi, t); const bend = r.range(-0.12, 0.12) * L;
      for (let b = 0; b < br; b++) { const o2 = (b - br / 2) * lw * 0.9; c.globalAlpha = alpha * r.range(0.4, 1.3); const sx = x - dx * L / 2 - dy * o2 + r.range(-2, 2), sy = y - dy * L / 2 + dx * o2; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(x - dy * (o2 + bend), y + dx * (o2 + bend), sx + dx * L, sy + dy * L); c.stroke(); }
    }
    c.restore(); return this;
  }
  // a single loaded brush drag along a polyline
  brush(pts, col, width, o = {}) {
    const { c, r } = this, { alpha = 0.9, taper = true, br = Math.max(3, Math.round(width / 1.6)), dry = 0.25 } = o; c.save(); if (o.clip) c.clip(o.clip); const p = this.spline(pts, false);
    c.strokeStyle = col; if (!taper) { c.globalAlpha = alpha * 0.8; c.lineWidth = width; c.stroke(p); }
    const N = 14 * pts.length, at = this.sample(pts, N);
    if (taper) { c.fillStyle = col; c.globalAlpha = alpha; const L = [], Rr = []; at.forEach(([x, y, dx, dy], i) => { const f = i / (at.length - 1), wd = width / 2 * (o.shape ? o.shape(f) : Math.pow(Math.sin(Math.PI * clamp(f * 0.88 + 0.08)), 0.55)) * r.range(0.93, 1.07); L.push([x - dy * wd, y + dx * wd]); Rr.push([x + dy * wd, y - dx * wd]); }); c.fill(this.poly(L.concat(Rr.reverse()))); }
    for (let b = 0; b < br; b++) { const off = (b / (br - 1 || 1) - 0.5) * width * 0.8; c.lineWidth = r.range(0.8, 1.9); c.strokeStyle = r() < 0.5 ? mix(col, '#fff2d8', r.range(0.05, 0.3)) : mix(col, '#0a0706', r.range(0.1, 0.4)); c.globalAlpha = alpha * dry * r.range(0.4, 1.5); c.beginPath(); at.forEach(([x, y, dx, dy], i) => { const f = i / (at.length - 1), k = off * (o.shape ? o.shape(f) : taper ? Math.sin(Math.PI * clamp(f * 0.88 + 0.08)) : 1); i ? c.lineTo(x - dy * k, y + dx * k) : c.moveTo(x - dy * k, y + dx * k); }); c.stroke(); }
    c.restore(); return this;
  }
  sample(pts, N) { const out = [], n = pts.length, g = i => pts[clamp(i, 0, n - 1)]; for (let k = 0; k <= N; k++) { const f = k / N * (n - 1), i = Math.min(n - 2, Math.floor(f)), u = f - i, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); const q = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u); out.push([q(0), q(1), 0, 0]); } for (let k = 0; k <= N; k++) { const a = out[Math.max(0, k - 1)], b = out[Math.min(N, k + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; out[k][2] = (b[0] - a[0]) / L; out[k][3] = (b[1] - a[1]) / L; } return out; }
  glow(x, y, rad, col, a = 0.5, clip) { const { c } = this; c.save(); if (clip) c.clip(clip); const g = c.createRadialGradient(x, y, 0, x, y, rad), h = hex(col).join(','); g.addColorStop(0, `rgba(${h},${a})`); g.addColorStop(1, `rgba(${h},0)`); c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2); c.restore(); return this; }
  erase(path) { const { c } = this; c.save(); c.globalCompositeOperation = 'destination-out'; c.fill(path); c.restore(); }
  text(str, x, y, font, col, o = {}) { const { c } = this; c.save(); c.font = font; c.textAlign = o.align || 'center'; c.textBaseline = 'middle'; c.translate(x, y); c.rotate(o.rot || 0); if (o.shadow) { c.fillStyle = o.shadow; c.fillText(str, 4, 5); } c.fillStyle = col; c.fillText(str, 0, 0); c.restore(); }
  tex(o = {}) { const t = new THREE.CanvasTexture(this.cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = o.aniso || 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t; }
}
