import * as THREE from 'three';
import { R, TAU, clamp, lerp, damp } from './util.js';
import { withLights, GL_NOISE, GL_LIGHT } from './shaders.js';
import { K_SCALE, knotGeometry, knotMaterial, KNOT_Y } from './khinkali.js';
import { KNOTS } from './world.js';
import { shadow } from './world.js';

const V = () => new THREE.Vector3(), _v = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = V();
const quadGeo = () => { const p = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv); return g; };
const attr = (g, n, c, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(c * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };

// ---------------------------------------------------------------- broth
// Ballistic blobs stretched along their velocity; neighbours emitted together overlap into strings.
export class Broth {
  constructor(scene, max = 260) {
    this.max = max; this.p = []; const g = this.g = quadGeo(); this.aP = attr(g, 'iP', max, 4); this.aV = attr(g, 'iV', max, 4);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: withLights({}), vertexShader: `attribute vec4 iP,iV; varying vec2 v; varying vec3 vW; varying float vK; void main(){ v=uv*2.-1.; vec4 c=viewMatrix*vec4(iP.xyz,1.); vec3 vel=(viewMatrix*vec4(iV.xyz,0.)).xyz; float sp=length(vel.xy); vec2 d=sp>.01?vel.xy/sp:vec2(0.,1.); float st=1.+min(3.2,sp*.17); vec2 o=position.x*vec2(d.y,-d.x)*iP.w*2./sqrt(st)+position.y*d*iP.w*2.*st; c.xy+=o; vW=iP.xyz; vK=iV.w; gl_Position=projectionMatrix*c; }`,
      fragmentShader: `varying vec2 v; varying vec3 vW; varying float vK; ${GL_LIGHT} void main(){ float d=dot(v,v); if(d>1.) discard; vec3 n=vec3(v,sqrt(1.-d)); vec3 Lk; vec3 key=keyAt(vW,Lk); vec3 c=mix(vec3(.75,.34,.05),vec3(1.,.72,.30),1.-n.z)*(key*(.45+.5*pow(clamp(-dot(n.xy,Lk.xy)+.4,0.,1.),1.5))+uAmb); c+=key*pow(max(dot(n,normalize(Lk+vec3(0,0,1))),0.),40.)*2.2; float a=smoothstep(1.,.75,d)*(.62+.38*(1.-n.z)); gl_FragColor=vec4(c*(1.-uDark),a*vK); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 960; scene.add(this.mesh); this.onHit = null; this.grav = -13;
  }
  add(x, y, z, vx, vy, vz, r, life = 2.2) { if (this.p.length >= this.max) this.p.shift(); this.p.push({ x, y, z, vx, vy, vz, r, t: life, a: 1 }); }
  burst(o, n, sp, r, dir = [0, .6, .4], spread = 1) { for (let i = 0; i < n; i++) { const a = R() * TAU, u = R.range(-1, 1), k = sp * (.35 + R() * .85), s = Math.sqrt(1 - u * u) * spread; const vx = (Math.cos(a) * s + dir[0]) * k, vy = (u * spread + dir[1]) * k, vz = (Math.sin(a) * s * .6 + dir[2]) * k, rr = r * (.3 + Math.pow(R(), 2.2) * 1.1); this.add(o.x, o.y, o.z, vx, vy, vz, rr); if (i % 3 === 0) for (let j = 1; j < 4; j++) this.add(o.x - vx * .012 * j, o.y - vy * .012 * j, o.z - vz * .012 * j, vx * (1 - j * .07), vy * (1 - j * .07), vz * (1 - j * .07), rr * (1 - j * .2)); } }
  update(dt) {
    let w = 0; const P = this.aP.array, W = this.aV.array; for (const d of this.p) { d.t -= dt; d.vy += this.grav * dt; const oz = d.z; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vx *= 1 - .4 * dt; d.vz *= 1 - .4 * dt; if (this.onHit && this.onHit(d, oz)) d.t = -1; if (d.y > 11 || d.y < -2) d.t = -1; }
    this.p = this.p.filter(d => d.t > 0); for (const d of this.p) { const i = w * 4; P[i] = d.x; P[i + 1] = d.y; P[i + 2] = d.z; P[i + 3] = d.r; W[i] = d.vx; W[i + 1] = d.vy; W[i + 2] = d.vz; W[i + 3] = clamp(d.t * 4); w++; } this.g.instanceCount = w; this.aP.needsUpdate = this.aV.needsUpdate = true; this.mesh.visible = w > 0;
  }
}

// wet marks on the tablecloth
export class Puddles {
  constructor(parent, n = 26) { this.items = []; const mat = i => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: withLights({ uT: { value: 0 }, uS: { value: i * 7.3 } }), vertexShader: `varying vec2 v; varying vec3 vW; void main(){ v=uv*2.-1.; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `varying vec2 v; varying vec3 vW; uniform float uT,uS; ${GL_NOISE}${GL_LIGHT} float f(vec2 p){ float a=atan(p.y,p.x); return length(p)*(1.25+.5*n2(vec2(cos(a),sin(a))*2.2+uS))-.5*n2(p*5.+uS)*.35; } void main(){ float g=smoothstep(0.,.25,uT); float d=f(v/max(.01,g)); if(d>.95) discard; float e=.05; vec3 n=normalize(vec3(f(v+vec2(e,0.))-d,.16+.0*d,f(v-vec2(0.,e))-d)); n=normalize(mix(vec3(0.,1.,0.),n,smoothstep(.35,.9,d))); vec3 Lk; vec3 key=keyAt(vW,Lk),V=normalize(cameraPosition-vW); vec3 c=vec3(.38,.19,.05)*(key*.6+uAmb); c+=key*pow(max(dot(n,normalize(V+Lk)),0.),50.)*.9; gl_FragColor=vec4(c*(1.-uDark),smoothstep(.95,.80,d)*.62*(1.-smoothstep(14.,20.,uT))); }` }); this.pool = Array.from({ length: n }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(i)); m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = -4; parent.add(m); return m; }); this.i = 0; }
  add(x, z, r) { const m = this.pool[this.i++ % this.pool.length]; m.visible = true; m.position.set(x, .014 + this.i % 9 * .0006, z); m.scale.set(r * 2, r * 2, 1); m.material.uniforms.uT.value = 0; }
  update(dt) { for (const m of this.pool) if (m.visible && (m.material.uniforms.uT.value += dt) > 20) m.visible = false; }
  clear() { this.pool.forEach(m => m.visible = false); }
}

// ---------------------------------------------------------------- soft and hard flecks
const SOFT = `varying vec2 v; varying vec4 c; varying float k; uniform float uTime; ${GL_NOISE} void main(){ float d=length(v); float n=fbm2(v*1.5+vec2(k*9.,k*5.-uTime*.35)); float a=smoothstep(1.,.0,d+n*.75-.18); gl_FragColor=vec4(c.rgb,a*c.a); }`;
const HARD = `varying vec2 v; varying vec4 c; varying float k; void main(){ float d=k>.5?max(abs(v.x)*1.6,abs(v.y)):length(v); if(d>1.) discard; gl_FragColor=vec4(c.rgb*(.75+.35*v.y),c.a*smoothstep(1.,.7,d)); }`;
export class Puffs {
  constructor(scene, max, soft, order, add) { this.max = max; this.p = []; const g = this.g = quadGeo(); this.a = attr(g, 'iP', max, 4); this.b = attr(g, 'iC', max, 4); this.c = attr(g, 'iR', max, 2); this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: withLights({}), vertexShader: `attribute vec4 iP,iC; attribute vec2 iR; varying vec2 v; varying vec4 c; varying float k; void main(){ v=uv*2.-1.; c=iC; k=iR.y; vec4 p=viewMatrix*vec4(iP.xyz,1.); float s=sin(iR.x),q=cos(iR.x); p.xy+=mat2(q,s,-s,q)*position.xy*iP.w*2.; gl_Position=projectionMatrix*p; }`, fragmentShader: soft ? SOFT : HARD })); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; scene.add(this.mesh); }
  add(o) { if (this.p.length >= this.max) this.p.shift(); this.p.push({ vx: 0, vy: 0, vz: 0, g: 0, drag: 0, r: .1, r1: null, rot: R() * TAU, vr: 0, col: [1, 1, 1], a: 1, t: 0, life: 1, k: R(), fade: 1, sway: 0, ...o }); }
  update(dt, t) { let w = 0; const A = this.a.array, B = this.b.array, C = this.c.array; for (const p of this.p) { p.t += dt; p.vy += p.g * dt; const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy *= f; p.vz *= f; p.x += (p.vx + (p.sway ? Math.sin(t * 2.3 + p.k * 40) * p.sway : 0)) * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt; if (p.floor !== undefined && p.y < p.floor) { p.y = p.floor; p.vx = p.vz = p.vy = 0; p.vr = 0; p.sway = 0; } } this.p = this.p.filter(p => p.t < p.life); for (const p of this.p) { const u = p.t / p.life, i = w * 4, r = p.r1 == null ? p.r : lerp(p.r, p.r1, 1 - (1 - u) * (1 - u)); A[i] = p.x; A[i + 1] = p.y; A[i + 2] = p.z; A[i + 3] = r; B[i] = p.col[0]; B[i + 1] = p.col[1]; B[i + 2] = p.col[2]; B[i + 3] = p.a * (p.fade ? Math.min(1, u * 8) * Math.pow(1 - u, .9) : 1); C[w * 2] = p.rot; C[w * 2 + 1] = p.shape ?? p.k; w++; } this.g.instanceCount = w; this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true; this.mesh.visible = w > 0; }
}

// Weather per location: motes, snow, petals, stars falling the wrong way.
export class Weather {
  constructor(scene) { const N = this.N = 260, g = quadGeo(); const s = attr(g, 'iS', N, 4); for (let i = 0; i < N * 4; i++) s.array[i] = R(); g.instanceCount = N; this.g = g; this.u = withLights({ uMode: { value: 0 }, uWind: { value: 0 }, uC: { value: new THREE.Color(1, 1, 1) } }); this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `attribute vec4 iS; varying vec2 v; varying float a,k; varying vec3 vW; uniform float uMode,uTime,uWind; void main(){ v=uv*2.-1.; k=iS.w; float t=uTime; vec3 p; float r;
    if(uMode<.5){ p=vec3(iS.x*14.-7.+sin(t*.2+iS.w*30.)*.6,mod(iS.y*7.+t*.07*(iS.z-.4),7.),iS.z*7.-3.); r=.012+.014*iS.w; a=.55*(.5+.5*sin(t*.9+iS.x*40.)); }
    else if(uMode<1.5){ float sp=1.6+iS.w*2.2; p=vec3(mod(iS.x*18.+t*(1.8+uWind*5.)*(.6+iS.w),18.)-9.,8.-mod(iS.y*9.+t*sp,9.),iS.z*11.-6.); p.x+=sin(t*2.+iS.w*30.)*.2; r=.022+.05*iS.w*iS.w; a=.85; }
    else if(uMode<2.5){ p=vec3(iS.x*16.-8.+sin(t*.8+iS.w*30.)*.6,8.-mod(iS.y*9.+t*(.5+iS.w*.4),9.),iS.z*9.-4.); r=.05+.05*iS.w; a=.9*step(.45,iS.w); }
    else { p=vec3(iS.x*18.-9.,mod(iS.y*9.+t*.16*(.4+iS.w),9.),iS.z*10.-6.); r=.018+.04*iS.w*iS.w*iS.w; a=.9*(.4+.6*sin(t*2.*iS.w+iS.x*50.)); }
    vW=p; vec4 c=viewMatrix*vec4(p,1.); float an=uMode>1.5&&uMode<2.5?t*2.*iS.w+iS.x*9.:0.; vec2 q=position.xy*2.*r; if(uMode>1.5&&uMode<2.5) q*=vec2(1.,.55+.45*sin(t*3.+iS.y*30.)); if(uMode>.5&&uMode<1.5) q+=vec2(.05+uWind*.1,-.05)*position.y*r*8.; q=mat2(cos(an),sin(an),-sin(an),cos(an))*q; c.xy+=q; gl_Position=projectionMatrix*c; }`, fragmentShader: `varying vec2 v; varying float a,k; varying vec3 vW; uniform vec3 uC; uniform float uMode; ${GL_LIGHT} void main(){ float d=length(v); if(d>1.) discard; vec3 Lk; vec3 key=keyAt(vW,Lk); vec3 c=uC; if(uMode>1.5&&uMode<2.5) c=k>.8?vec3(.62,.05,.06):(k>.62?vec3(.9,.82,.66):vec3(.85,.5,.12)); float s=uMode<.5||uMode>2.5?pow(1.-d,1.6):smoothstep(1.,.55,d); gl_FragColor=vec4(c*(uMode>2.5?vec3(1.6):key*.9+uAmb*1.4),a*s*(1.-uDark)); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 940; scene.add(this.mesh); }
  set(mode, col) { this.u.uMode.value = mode; this.u.uC.value.setRGB(...col); }
}

// Slurp stream + chalk ring share one overlay quad-strip helper
export class Gauge { // a stroke of gold paint around the dumpling: broth left, and the note to land on
  constructor(scene) { this.u = { uV: { value: 1 }, uA: { value: 0 }, uZ: { value: new THREE.Vector2(.02, .18) }, uHit: { value: 0 }, uTime: { value: 0 }, uBurn: { value: 0 }, uGreed: { value: .05 } }; this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: this.u, vertexShader: `varying vec2 v; void main(){ v=uv*2.-1.; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy*length(modelMatrix[0].xyz); gl_Position=projectionMatrix*c; }`, fragmentShader: `varying vec2 v; uniform float uV,uA,uHit,uTime,uBurn,uGreed; uniform vec2 uZ; ${GL_NOISE}
    // the arc runs clockwise from 7 o'clock to 5 o'clock; f=1 full, f=0 empty
    void main(){ float r=length(v); float a=atan(v.x,v.y); float f=1.-(a+3.14159)/6.28318; float g0=.11; float s=(f-g0)/(1.-2.*g0); if(s<-.012||s>1.012||r<.70||r>1.) discard; float br=n2(vec2(s*30.,r*70.)),b2=n2(vec2(s*9.,r*150.)); float R0=.87; float aa=fwidth(r)*1.3; float tp=smoothstep(0.,.05,s)*smoothstep(1.,.93,s); float dr=abs(r-R0-.012*sin(s*9.));
      float w=(.030+.012*br)*mix(.45,1.,tp); float al=smoothstep(w+aa,w-aa,dr)*.62; vec3 c=vec3(.016,.010,.007);
      float zone=smoothstep(uZ.x-.004,uZ.x+.004,s)*smoothstep(uZ.y+.004,uZ.y-.004,s); float zw=.066+.016*br+.02*uHit; float zb=smoothstep(zw+aa,zw-aa,dr)*zone; vec3 zc=mix(vec3(.80,.42,.05),vec3(1.25,.85,.28),uHit)*(.65+.55*b2); float gz=zone*step(s,uZ.x+uGreed); zc=mix(zc,vec3(.62,.05,.04)*(.7+.5*b2),gz*(1.-uHit*.6)); c=mix(c,zc,zb); al=max(al,zb*.96);
      float fw=(.026+.012*br)*mix(.5,1.,tp); float fill=smoothstep(fw+aa,fw-aa,dr)*step(s,uV)*step(0.,s); vec3 fc=mix(vec3(.92,.56,.17),vec3(.9,.12,.04),uBurn)*(.7+.55*b2); fc+=vec3(.35,.22,.08)*smoothstep(.012,.0,abs(r-R0-.012)); c=mix(c,fc,fill); al=max(al,fill);
      float tip=smoothstep(.055+aa,.055-aa,length(vec2((s-uV)*4.6,(r-R0)))); c=mix(c,vec3(1.05,.92,.66),tip); al=max(al,tip); gl_FragColor=vec4(c,al*uA); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 975; scene.add(this.mesh); }
}

// ---------------------------------------------------------------- the pile of knots: the score, literally
export class KnotPile {
  constructor(scene, parent, max = 170) { this.max = max; this.items = []; this.fly = []; this.im = new THREE.InstancedMesh(knotGeometry(), knotMaterial(), max); this.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.im.frustumCulled = false; this.im.count = 0; scene.add(this.im); this.onLand = null; this.lost = []; }
  clear() { this.items = []; this.fly = []; this.lost = []; }
  get size() { return .60 * (this.kS || 1); }
  // rest spot: random disc sample, dropped on whatever is already there
  slot() { const r0 = .60 * (this.kS || 1), n = this.items.length; let best = null; for (let k = 0; k < 22; k++) { const lim = Math.min(.86, .30 + Math.sqrt(n) * .11) * (this.kS || 1), a = R() * TAU, d = Math.sqrt(R()) * lim, x = Math.cos(a) * d, z = Math.sin(a) * d; let y = .10; for (const o of this.items) { const dx = o.x - x, dz = o.z - z, q = dx * dx + dz * dz, D = .30 * r0 / .6; if (q < D * D * 1.5) y = Math.max(y, o.y + Math.sqrt(Math.max(0, D * D * 1.5 - q)) * .62); } const c = y + d * .22; if (!best || c < best.c) best = { x, y, z, c }; } return best; }
  toss(from, o = {}) { // ballistic arc from the fingers to the plate (or to someone's hat)
    const T = o.time || .42, to = o.to ? o.to.clone() : null; let slot = null; if (!to) { slot = this.slot(); this.items.push(slot); Object.assign(slot, { live: false, sq: 0, rx: R.range(-.9, .9), ry: R() * TAU, rz: R.range(-1.3, 1.3), n: o.n || 1 }); } const end = to || _v.set(KNOTS.x + slot.x, slot.y, KNOTS.z + slot.z).clone(); const g = -19; this.fly.push({ x: from.x, y: from.y, z: from.z, vx: (end.x - from.x) / T, vy: (end.y - from.y - .5 * g * T * T) / T, vz: (end.z - from.z) / T, g, t: 0, T, slot, r: [R() * 6, R() * 6, R() * 6], w: [R.range(-16, 16), R.range(-9, 9), R.range(-16, 16)], cb: o.cb, scale: o.scale || 1, bounce: o.bounce }); return this.fly[this.fly.length - 1]; }
  get count() { return this.items.length; }
  remove(n, broth) { for (let i = 0; i < n && this.items.length; i++) { const s = this.items.pop(); if (s.live) this.lost.push({ x: KNOTS.x + s.x, y: s.y, z: KNOTS.z + s.z, vx: R.range(-3, 3), vy: R.range(4, 7), vz: R.range(0, 4), r: [s.rx, s.ry, s.rz], t: 0 }); } }
  jolt(v) { for (const s of this.items) if (s.live) s.hop = (s.hop || 0) + v * (.5 + R()) * (.5 + s.y); }
  update(dt, tilt = 0) {
    let n = 0; const S = this.size, put = (x, y, z, rx, ry, rz, k = 1, sq = 0) => { if (n >= this.max) return; _e.set(rx, ry, rz); _q.setFromEuler(_e); _v.set(0, -1.36 * S * k, 0).applyQuaternion(_q); _s.set(S * k * (1 + sq * .5), S * k * (1 - sq), S * k * (1 + sq * .5)); _m.compose(_v.add(new THREE.Vector3(x, y + .16 * S / .6, z)), _q, _s); this.im.setMatrixAt(n++, _m); };
    for (const f of this.fly) { f.t += dt; f.vy += f.g * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; for (let i = 0; i < 3; i++) f.r[i] += f.w[i] * dt; if (f.t >= f.T && !f.done) { f.done = 1; if (f.slot) { f.slot.live = true; f.slot.sq = .5; f.slot.sv = 0; f.slot.hop = 1.2; f.slot.oy = 0; for (const o of this.items) if (o.live && o !== f.slot && Math.abs(o.x - f.slot.x) + Math.abs(o.z - f.slot.z) < .5) o.hop = (o.hop || 0) + .9; } f.cb && f.cb(f); if (this.onLand && f.slot) this.onLand(f.slot); if (f.bounce) { f.bounce--; f.done = 0; f.T += 9; f.vy = Math.abs(f.vy) * .45; f.vx *= -.4; f.vz = 3; f.dead = 1; } } }
    this.fly = this.fly.filter(f => !f.done && f.y > -3); for (const f of this.fly) put(f.x, f.y, f.z, ...f.r, f.scale);
    for (const s of this.items) { if (!s.live) continue; s.sq = damp(s.sq, 0, 12, dt); if (s.hop || s.oy) { s.hop = (s.hop || 0) - 19 * dt; s.oy = (s.oy || 0) + s.hop * dt; if (s.oy < 0) { s.oy = 0; s.hop = s.hop < -1 ? -s.hop * .3 : 0; } } put(KNOTS.x + s.x, s.y + (s.oy || 0), KNOTS.z + s.z, s.rx, s.ry, s.rz, 1, s.sq); }
    for (const s of this.lost) { s.t += dt; s.vy -= 19 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.r[0] += 9 * dt; put(s.x, s.y, s.z, ...s.r); } this.lost = this.lost.filter(s => s.t < 1.6);
    this.im.count = n; this.im.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- the nimbus
// Gold leaf behind the head, as on an old icon: tooled ring, brushed rays. A perfect slurp lights it.
export class Nimbus {
  constructor(scene) {
    this.u = withLights({ uA: { value: 0 }, uN: { value: 0 }, uK: { value: 0 }, uB: { value: 0 } });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `varying vec2 v; uniform float uA,uN,uK,uB; ${GL_NOISE}${GL_LIGHT} void main(){ float r=length(v)*2.6, a=atan(v.x,v.y); float br=n2(vec2(a*26.,r*3.))*.55+n2(vec2(a*70.,r*5.))*.45; float gro=smoothstep(0.,1.,uA);
      float disc=smoothstep(.985,.965,r)*gro; vec3 gold=mix(vec3(.50,.25,.045),vec3(1.05,.68,.20),br); gold*=.62+.5*smoothstep(1.,.2,r); gold+=vec3(1.,.75,.35)*pow(max(0.,cos(a*1.-.6+sin(r*3.)*.3)),14.)*.35;
      float ring=smoothstep(.03,.012,abs(r-.925))+smoothstep(.02,.008,abs(r-.80)); float dots=smoothstep(.030,.018,length(vec2((fract(a/6.2832*44.)-.5)*.125,r-.862))); gold=mix(gold,vec3(.26,.09,.02),clamp(ring*.8+dots*.75,0.,1.)); gold+=vec3(.5,.32,.1)*dots*uK;
      float cnt=24.; float id=floor((a/6.2832+.5)*cnt), f=fract((a/6.2832+.5)*cnt)-.5; float h=fract(sin(id*91.7)*437.); float len=1.06+(.25+.32*mod(id,2.)+.18*h)*(uK*1.25+uN*.75)*(1.+.10*sin(uB*3.14159+id)); float w=(.36-.22*smoothstep(1.,2.4,r))*(.8+.3*h); float ray=smoothstep(w,w-.09,abs(f)+(br-.5)*.10)*smoothstep(1.03,1.06,r)*smoothstep(len,len-.10,r+br*.12)*gro; vec3 rc=mix(vec3(.72,.36,.06),vec3(1.25,.82,.26),br)*(.75+.8*uK); if(mod(id,2.)<.5) rc=mix(rc,vec3(.62,.07,.05)*(.7+.6*br)*(1.+uK),.85);
      vec3 c=mix(rc,gold,disc); c*=(uKeyCol*.55+.30)*(1.+uK*.7); float al=max(disc*(.45+.5*min(1.,uN+uK)),ray); gl_FragColor=vec4(c*(1.-uDark*.6),al*min(1.,uA*1.5)*(.88+.12*br)); }` })); this.mesh.renderOrder = 757; this.mesh.frustumCulled = false; scene.add(this.mesh); this.a = 0; this.k = 0; this.n = 0;
  }
  hit(n) { this.k = 1; this.a = Math.max(this.a, .35); }
  update(dt, x, y, combo, beat) { this.k *= Math.exp(-2.1 * dt); this.n = damp(this.n, clamp((combo - 1) / 9), 3, dt); this.a = damp(this.a, this.k > .10 || combo >= 3 ? 1 : 0, this.k > .5 ? 16 : 5, dt); this.mesh.visible = this.a > .01; const u = this.u; u.uA.value = this.a; u.uK.value = this.k; u.uN.value = this.n; u.uB.value = beat; this.mesh.position.set(x, y, -.35); this.mesh.scale.setScalar((3.15 + .35 * this.n) * (.55 + .45 * this.a) * (1 + this.k * .10) * 2.6 / 2); }
}
