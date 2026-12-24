import * as THREE from 'three';
import { Spring, clamp, lerp, damp, smooth, R, TAU } from './util.js';
import { withLights, GL_NOISE, GL_LIGHT } from './shaders.js';
import { CAST, FACE, paintHead, paintBody, paintArm, paintMoustache, paintShirt, paintSleeve, paintHand, paintBelt, paintBuckle } from './cast.js';
import { Painter } from './paint.js';

// ------------------------------------------------------------ the painted material
const QUAD = new THREE.PlaneGeometry(1, 1), QUAD_FINE = new THREE.PlaneGeometry(1, 1, 28, 28);
const PVERT = /* glsl */`varying vec2 vUv; varying vec3 vW; uniform float uBelly,uBend;
void main(){ vUv=uv; vec3 p=position;
  #ifdef BELLY
  float g=exp(-pow((p.y+.27)*3.4,2.)); p.x*=1.+uBelly*.30*g; p.y-=uBelly*.03*g; p.z+=uBelly*.25*g*(1.-4.*p.x*p.x);
  #endif
  p.x+=uBend*(p.y+.5)*(p.y+.5);
  vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const PFRAG = /* glsl */`varying vec2 vUv; varying vec3 vW; uniform sampler2D map; uniform vec2 uTx; uniform vec4 uTint; uniform float uPuff,uImp,uEm,uFlush,uRimK,uFl; ${GL_NOISE}${GL_LIGHT}
#ifdef STAIN
uniform sampler2D stain; uniform float uBlack;
#endif
float lum(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
void main(){
  vec2 uv=vUv; if(uFl>.5) uv.x=1.-uv.x;
  #ifdef HEAD
  for(int i=0;i<2;i++){ vec2 c=vec2(i==0?.335:.665,.355), d=uv-c; uv=c+d*(1.-uPuff*.42*exp(-dot(d,d)*60.)); }
  #endif
  vec4 t=texture2D(map,uv); if(t.a<.012) discard;
  vec3 alb=t.rgb/max(t.a,.001)*1.; alb=t.rgb; // canvas textures arrive un-premultiplied
  float l=lum(texture2D(map,uv-vec2(uTx.x,0.)).rgb), r=lum(texture2D(map,uv+vec2(uTx.x,0.)).rgb), d=lum(texture2D(map,uv-vec2(0.,uTx.y)).rgb), u=lum(texture2D(map,uv+vec2(0.,uTx.y)).rgb);
  vec3 n=normalize(vec3((l-r)*uImp,(d-u)*uImp,1.));
  alb*=uTint.rgb;
  #ifdef HEAD
  float fl=0.; for(int i=0;i<2;i++){ vec2 dd=uv-vec2(i==0?.335:.665,.38); fl+=exp(-dot(dd,dd)*70.); } alb=mix(alb,alb*vec3(1.35,.52,.38),clamp(uFlush*(fl+.30),0.,.9));
  #endif
  float wet=0.;
  #ifdef STAIN
  if(uBlack>.5) alb=alb*vec3(.045,.042,.05);
  vec2 sp=vec2(1./512.); vec4 s=texture2D(stain,vUv+ (vec2(n2(vUv*60.),n2(vUv*60.+9.))-.5)*.010); float a=smoothstep(.10,.42,s.r); float ring=smoothstep(.08,.20,s.r)*(1.-smoothstep(.24,.50,s.r));
  vec3 sc=mix(vec3(.93,.74,.44),vec3(.66,.36,.13),smoothstep(.40,.85,s.r)); alb=mix(alb,alb*sc,a*(uBlack>.5?.0:.92)); alb*=1.-ring*vec3(.22,.34,.46)*step(uBlack,.5); wet=s.g*a;
  vec4 s2=texture2D(stain,vUv+vec2(2.5,-2.5)*sp); n=normalize(n+vec3((s.r-s2.r)*1.6,(s2.r-s.r)*1.6,0.)*wet);
  #endif
  vec3 Lk,Lr; vec3 key=keyAt(vW,Lk), rim=rimAt(vW,Lr); vec3 V=normalize(cameraPosition-vW);
  float dk=dot(n,normalize(Lk+vec3(0.,0.,.75)))*.72+.28; dk=max(dk,0.);
  vec3 c=alb*(key*dk*.95+uAmb*1.0);
  vec3 H=normalize(Lk+V); c+=key*pow(max(dot(n,H),0.),34.)*(.028+wet*.5)*(.4+lum(alb));
  // silhouettes catch the light behind them
  vec2 rd=normalize(Lr.xy+vec2(0.,.35)); float ra=texture2D(map,uv+rd*uTx*5.*vec2(uFl>.5?-1.:1.,1.)).a; float re=t.a*(1.-ra); c+=rim*re*uRimK*(.35+alb*1.8);
  vec2 kd=normalize(Lk.xy); float ka=texture2D(map,uv+kd*uTx*4.*vec2(uFl>.5?-1.:1.,1.)).a; c+=key*t.a*(1.-ka)*alb*.7*min(1.,uRimK*2.);
  c+=alb*uEm; c=fogIt(c,vW)*(1.-uDark*.985);
  gl_FragColor=vec4(c,t.a*uTint.a);
}`;
export function paintMat(tex, o = {}) {
  const img = tex.image, defines = {}; for (const k of ['HEAD', 'STAIN', 'BELLY']) if (o[k]) defines[k] = 1;
  const m = new THREE.ShaderMaterial({ defines, vertexShader: PVERT, fragmentShader: PFRAG, transparent: true, depthWrite: false, side: o.two ? THREE.DoubleSide : THREE.FrontSide, uniforms: withLights({ map: { value: tex }, uTx: { value: new THREE.Vector2(1.4 / img.width, 1.4 / img.height) }, uTint: { value: new THREE.Vector4(1, 1, 1, 1) }, uPuff: { value: 0 }, uImp: { value: o.imp ?? 2.2 }, uEm: { value: o.em || 0 }, uFlush: { value: 0 }, uRimK: { value: o.rim ?? 1 }, uFl: { value: 0 }, uBelly: { value: 0 }, uBend: { value: 0 }, ...(o.STAIN ? { stain: { value: o.STAIN }, uBlack: { value: 0 } } : {}) }) });
  return m;
}
export function quad(tex, w, h, o = {}) { const m = new THREE.Mesh(o.BELLY || o.fine ? QUAD_FINE : QUAD, paintMat(tex, o)); m.scale.set(w, h, 1); m.renderOrder = o.order || 0; m.frustumCulled = false; return m; }

// ------------------------------------------------------------ eyes and mouths are drawn live
const FVERT = `varying vec2 vP; varying vec3 vW; void main(){ vP=uv*2.-1.; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const EYE = /* glsl */`varying vec2 vP; varying vec3 vW; uniform vec2 uLook; uniform vec3 uIris,uSkin; uniform float uOpen,uWide,uSq,uWet,uGhost; ${GL_NOISE}${GL_LIGHT}
void main(){ vec2 p=vP*1.12; float x=p.x; float a=max(0.,1.-x*x*1.18); float top=pow(a,.72)*(.58+.24*uWide)+.03*x; float bot=-pow(a,.85)*(.40+.12*uWide)*(1.-uSq*.6)-.02;
  float lid=mix(bot,top,clamp(uOpen,0.,1.)); float aa=fwidth(p.y)*1.3; float inA=step(.0001,a);
  float shape=smoothstep(top+aa,top-aa,p.y)*smoothstep(bot-aa,bot+aa,p.y)*inA; float open=smoothstep(lid+aa,lid-aa,p.y);
  vec3 Lk; vec3 key=keyAt(vW,Lk); vec3 light=key*.85+uAmb;
  vec3 w=vec3(.86,.80,.70)*(1.-.45*smoothstep(lid-.42,lid,p.y))*(1.-.25*x*x); w=mix(w,w*vec3(1.,.7,.6),smoothstep(.65,1.,abs(x))*.6);
  vec2 q=p-vec2(uLook.x*.40,uLook.y*.26-.0); float r=length(q); float ir=.44; float an=atan(q.y,q.x);
  vec3 iris=mix(uIris*1.5,uIris*.35,smoothstep(.10,ir,r))*(.8+.4*n2(vec2(an*5.,r*8.))); iris+=uIris*1.2*smoothstep(.1,-.3,q.y)*(1.-smoothstep(.2,ir,r));
  vec3 c=mix(w,iris,smoothstep(ir+aa,ir-aa,r)); c=mix(c,vec3(.006),smoothstep(ir+.03,ir-.0,r)*smoothstep(ir-.09,ir-.01,r)*.85); float pr=.21-.06*uWide; c=mix(c,vec3(.004),smoothstep(pr+aa,pr-aa,r));
  c*=light; c+=key*1.1*smoothstep(.105+aa,.105-aa,length(q-vec2(-.15,.17))); c+=key*.35*smoothstep(.06+aa,.06-aa,length(q-vec2(.13,-.14)));
  c+=key*uWet*.6*smoothstep(.10,.0,abs(p.y-bot-.05))*a;
  vec3 skin=uSkin*light*(.62+.25*smoothstep(lid,top,p.y)); c=mix(skin,c,open);
  float lash=smoothstep(.115,.055,abs(p.y-lid-.045))*step(.02,a); float ll=smoothstep(.05,.015,abs(p.y-bot))*step(.03,a)*.5;
  float al=max(shape,lash*smoothstep(top+.12,top+.02,p.y)); c=mix(c,vec3(.012,.007,.005),max(lash*.95,ll)); c+=vec3(.35,.5,1.)*uGhost*(1.-smoothstep(.0,.8,r))*.9;
  if(al<.01) discard; vec3 dk=mix(fogIt(c,vW),vec3(.75,.68,.55)*open*smoothstep(ir,ir+aa*2.,r),uDark); gl_FragColor=vec4(dk,al); }`;
const MOUTH = /* glsl */`varying vec2 vP; varying vec3 vW; uniform float uOpen,uWid,uSmile,uPuck,uTeeth,uTong,uSkew; uniform vec3 uLip; ${GL_NOISE}${GL_LIGHT}
void main(){ vec2 p=vP*vec2(1.25,1.35); float W=mix(.78,.30,uPuck)*uWid; float x=(p.x)/W; float a=max(0.,1.-x*x); float mid=uSmile*.30*(x*x-.35)+uSkew*x*.14+.30*uOpen*0.;
  float bow=.030*(cos(x*9.)*exp(-x*x*9.)); float U=pow(a,.55)*uOpen*.36, D=pow(a,.5)*uOpen*.80; float up=mid+U-bow*(1.-uOpen), lo=mid-D-bow*.4*(1.-uOpen);
  float aa=fwidth(p.y)*1.4; float lt=(.055+.050*uPuck+.02*uOpen)*pow(a,.45); float lb=(.085+.06*uPuck+.025*uOpen)*pow(a,.5);
  float in_=smoothstep(up+aa,up-aa,p.y)*smoothstep(lo-aa,lo+aa,p.y)*step(.001,a)*smoothstep(.0,.05,uOpen);
  float lip=smoothstep(up+lt+aa,up+lt-aa,p.y)*smoothstep(lo-lb-aa,lo-lb+aa,p.y)*step(.001,a);
  vec3 Lk; vec3 key=keyAt(vW,Lk); vec3 light=key*.85+uAmb;
  vec3 lc=uLip*(p.y>mid?.62:1.)*(.9+.2*n2(p*vec2(30.,6.))); lc*=light; lc+=key*.22*smoothstep(.03,.0,abs(p.y-(lo-lb*.45)))*smoothstep(.6,.1,abs(x+.15));
  vec3 cav=mix(vec3(.13,.012,.012),vec3(.02,.002,.003),smoothstep(lo,up,p.y))*light;
  float ty=up-.02-(.17*uTeeth)*(1.-x*x*.35); float te=smoothstep(ty-aa,ty+aa,p.y)*uTeeth; vec3 tc=vec3(.82,.74,.58)*light*(.8+.2*smoothstep(.0,.04,abs(fract(x*3.5)-.5)*.3)); cav=mix(cav,tc,te*step(.12,uOpen));
  float ton=smoothstep(.02,-.02,length((p-vec2(0.,lo-.02))/vec2(W*.62,.17+.28*uOpen))-1.); cav=mix(cav,vec3(.55,.12,.10)*light*(.7+.5*smoothstep(.2,0.,abs(x))),ton*(1.-te)*uTong);
  float line=smoothstep(.034,.012,abs(p.y-mid+bow*.6))*(1.-smoothstep(.0,.1,uOpen))*step(.003,a); vec3 c=mix(lc,cav,in_); c=mix(c,vec3(.03,.008,.006),line*.9);
  float cr=smoothstep(.09,.02,length(p-vec2(sign(p.x)*W*1.0,mid+uSmile*.18)))*.55; float al=max(lip,max(cr*step(uPuck,.6),in_)); c=mix(vec3(.04,.012,.008),c,clamp(lip+in_,0.,1.));
  if(al<.01) discard; gl_FragColor=vec4(fogIt(c,vW)*(1.-uDark*.97),al); }`;

// expression targets: [brow raise, brow tilt(+ = worried), eye open, eye wide, squint, smile, mouth open, mouth width, pucker]
export const MOOD = {
  sleep: [-.1, .1, .0, 0, 0, -.15, .10, .46, .1],
  deadpan: [0, 0, .84, 0, 0, -.12, 0, .74, 0], stare: [.1, -.25, .95, .1, 0, -.2, 0, .66, 0], suspicious: [-.35, -.55, .55, 0, .5, -.35, 0, .62, .1], horror: [1, .75, 1, 1, 0, -.7, .75, .72, 0], gasp: [1.1, .3, 1, 1, 0, 0, .62, .52, .3],
  respect: [.25, .1, .04, 0, .1, .28, 0, .78, 0], proud: [.3, -.05, .62, 0, .35, .75, 0, .98, 0], joy: [.55, .1, .5, 0, .7, .95, .5, 1.05, 0], sing: [.45, .25, .22, 0, .2, .1, .72, .62, .25], disgust: [-.15, -.35, .5, 0, .6, -.95, .1, .82, 0], grief: [.45, 1.1, .5, 0, .2, -.95, .15, .8, 0],
  talk: [.25, -.1, .8, 0, 0, .1, .35, .74, 0], eat: [0, 0, .8, 0, .1, 0, 0, .55, .2], slurp: [.35, .35, .8, .35, 0, 0, .26, 1.05, .85], bliss: [.6, .45, .03, 0, .3, .7, 0, .8, 0], burn: [.9, 1.1, 1, 1, 0, -.5, .95, .7, 0], strain: [-.2, .8, .3, 0, .9, -.4, .2, .9, 0], ready: [.3, .15, .95, .15, 0, .05, .30, .6, .1], aah: [.65, .2, 1, .4, 0, .1, 1.0, .72, 0],
};
const KEYS = 9;

export class Face {
  constructor(head, spec, S) {
    this.head = head; const sk = spec.skin === 'moon' ? [.30, .38, .58] : { warm: [.62, .33, .17], pale: [.72, .42, .26], tan: [.45, .23, .11], ruddy: [.62, .30, .16] }[spec.skin]; this.spec = spec;
    const col = new THREE.Color(spec.iris), px = S / 512; this.S = S; this.eyes = []; this.brows = []; const mk = (fs, u, w, h, o) => { const m = new THREE.Mesh(QUAD, new THREE.ShaderMaterial({ vertexShader: FVERT, fragmentShader: fs, uniforms: withLights(u), transparent: true, depthWrite: false })); m.scale.set(w, h, 1); m.renderOrder = o; m.frustumCulled = false; head.add(m); return m; };
    for (const d of [-1, 1]) {
      const e = mk(EYE, { uLook: { value: new THREE.Vector2() }, uIris: { value: col }, uSkin: { value: new THREE.Color(...sk) }, uOpen: { value: .8 }, uWide: { value: 0 }, uSq: { value: 0 }, uWet: { value: 0 }, uGhost: { value: spec.ghost ? 1 : 0 } }, 78 * px, 66 * px, 0); e.position.set(d * FACE.eyeX * px, (256 - FACE.eyeY) * px, .012); e.userData.w = 78 * px; this.eyes.push(e);
      const b = quad(browTex(), 86 * px, (13 + spec.brow) * 1.35 * px, { rim: .3 }); const hc = new THREE.Color(spec.hair); b.material.uniforms.uTint.value.set(hc.r * 1.3 + .004, hc.g * 1.3 + .003, hc.b * 1.3 + .002, 1); if (d > 0) b.material.uniforms.uFl.value = 1; b.userData.d = d; head.add(b); this.brows.push(b);
    }
    this.mouth = mk(MOUTH, { uOpen: { value: 0 }, uWid: { value: .8 }, uSmile: { value: 0 }, uPuck: { value: 0 }, uTeeth: { value: 1 }, uTong: { value: 1 }, uSkew: { value: 0 }, uLip: { value: new THREE.Color(...(spec.ghost ? [.35, .45, .75] : spec.lips ? [.55, .05, .05] : [.50, .17, .11])) } }, 128 * px, 118 * px, 0); this.mouth.position.set(0, (256 - FACE.mouthY) * px, .010);
    this.v = MOOD.deadpan.map(x => new Spring(x, 150, 15)); this.look = new THREE.Vector2(); this.lookT = new THREE.Vector2(); this.blink = R.range(1, 4); this.bl = 0; this.chew = 0; this.chewT = 0; this.talk = 0; this.sing = 0; this.wet = 0; this.pucker = 0;
  }
  mood(name, k) { const m = MOOD[name] || MOOD.deadpan; this.name = name; for (let i = 0; i < KEYS; i++) this.v[i].t = m[i]; if (k) for (let i = 0; i < KEYS; i++) this.v[i].k = k; }
  update(dt, t) {
    const v = this.v.map(s => s.step(dt)), px = this.S / 512; this.blink -= dt; if (this.blink < 0) { this.blink = R.range(1.6, 5.5); this.bl = 1; } this.bl = Math.max(0, this.bl - dt * 7); const bk = this.bl > 0 ? Math.sin(this.bl * Math.PI) : 0;
    this.look.x = damp(this.look.x, clamp(this.lookT.x, -1, 1), 13, dt); this.look.y = damp(this.look.y, clamp(this.lookT.y, -1, 1), 13, dt);
    for (const e of this.eyes) { const u = e.material.uniforms; u.uLook.value.copy(this.look); u.uOpen.value = clamp(v[2]) * (1 - bk); u.uWide.value = clamp(v[3], -.2, 1.3); u.uSq.value = clamp(v[4]); u.uWet.value = this.wet; const s = e.userData.w * (1 + .16 * clamp(v[3])); e.scale.x = s; e.scale.y = s * .846 * (1 + .1 * clamp(v[3])); }
    for (const b of this.brows) { const d = b.userData.d; b.position.set(d * (FACE.eyeX + 3) * px, (256 - FACE.browY + 7 + v[0] * 20) * px, .016); b.rotation.z = d * (-.02 - v[1] * .34); }
    const u = this.mouth.material.uniforms; let open = v[6], wid = v[7], pk = v[8];
    if (this.chew > 0) { this.chewT += dt * 15; open = Math.max(0, open * .3 + .05 * Math.sin(this.chewT)); u.uSkew.value = Math.sin(this.chewT * .5) * 1.2; this.mouth.position.x = Math.sin(this.chewT * .5) * 9 * px; } else { u.uSkew.value = damp(u.uSkew.value, 0, 10, dt); this.mouth.position.x = damp(this.mouth.position.x, 0, 10, dt); }
    if (this.talk > 0) { open = clamp(.12 + .34 * Math.abs(Math.sin(t * 11 + this.S)) * (.5 + .5 * Math.sin(t * 5.3))); wid = .62 + .16 * Math.sin(t * 7.1); }
    if (this.sing > 0) { open = lerp(open, .42 + .22 * Math.sin(t * 2.1 + this.S * 9), this.sing); pk = lerp(pk, .30 + .25 * Math.sin(t * 1.3), this.sing); }
    u.uOpen.value = clamp(open, 0, 1.25); u.uSmile.value = v[5]; u.uWid.value = clamp(wid, .3, 1.2); u.uPuck.value = clamp(pk);
    this.openness = u.uOpen.value;
  }
}
let _brow; function browTex() { if (_brow) return _brow; const P = new Painter(128, 48, 4); P.brush([[6, 34], [40, 18], [84, 16], [122, 27]], '#c9c0b4', 27, { shape: f => .45 + .75 * Math.sin(Math.PI * Math.min(1, f * .75 + .22)), alpha: 1, br: 18, dry: .8 }); return _brow = P.tex(); }

// Paint each sitter once.
const _tex = new Map(); const T = (k, f, o) => { if (!_tex.has(k)) _tex.set(k, f().tex(o)); return _tex.get(k); };
export const paintAhead = name => { T('h:' + name, () => paintHead(name)); T('b:' + name, () => paintBody(name)); T('a:' + name, () => paintArm(name)); if (CAST[name].mo) T('m:' + name, () => paintMoustache(name)); };
export const miniPortrait = name => { const P = new Painter(256, 320, 2); P.c.drawImage(paintBody(name).cv, -14, 208, 284, 310); P.c.drawImage(paintHead(name).cv, 0, 0, 256, 256); if (CAST[name].mo) P.c.drawImage(paintMoustache(name).cv, 48, 140, 160, 64); return P; };

const HEAD_S = 2.36, BODY_W = 2.6, BODY_H = 2.84, NECK = 2.62;
export class Guest {
  constructor(name, scale = 1) {
    this.name = name; const s = this.spec = CAST[name], em = s.ghost ? .75 : 0; this.group = new THREE.Group(); this.scale = scale; const k = s.small ? .8 : 1; this.group.scale.setScalar(scale * k);
    this.body = quad(T('b:' + name, () => paintBody(name)), BODY_W, BODY_H, { em, fine: true }); this.body.position.y = BODY_H / 2 - .2; this.group.add(this.body);
    this.neck = new THREE.Group(); this.neck.position.set(0, NECK - .2, .02); this.group.add(this.neck); this.headG = new THREE.Group(); this.neck.add(this.headG);
    this.head = quad(T('h:' + name, () => paintHead(name)), HEAD_S, HEAD_S, { HEAD: true, em }); this.headG.add(this.head); this.headG.position.y = 3.61 - NECK; this.face = new Face(this.headG, s, HEAD_S);
    if (s.mo) { this.mo = quad(T('m:' + name, () => paintMoustache(name)), HEAD_S * .6, HEAD_S * .24, { rim: .5, em }); this.mo.position.set(0, (256 - 340) / 512 * HEAD_S, .02); this.headG.add(this.mo); this.moS = new Spring(0, 220, 9); }
    this.arm = new THREE.Group(); this.arm.position.set(.98, .35, .10); this.armQ = quad(T('a:' + name, () => paintArm(name)), .98, 1.96, { em }); this.armQ.position.y = .98; this.arm.add(this.armQ); this.group.add(this.arm); this.armS = new Spring(-1, 70, 10);
    this.bare = [-1, 1].map(d => { const a = new THREE.Group(), q = quad(T('A:' + name, () => paintArm(name, true)), 1.02, 2.04, { em }); q.position.y = 1.02; q.material.uniforms.uFl.value = d > 0 ? 1 : 0; a.add(q); a.userData = { d, q }; a.visible = false; this.group.add(a); return a; }); this.hs = new Spring(0, 130, 11); this.pose = 'cheeks'; this.recoil = new Spring(0, 80, 8);
    this.group.traverse(o => { if (o.isMesh) o.userData.guest = this; });
    this.bob = new Spring(0, 170, 10); this.nodS = new Spring(0, 120, 11); this.tilt = new Spring(0, 90, 9); this.lean = new Spring(0, 60, 9); this.turn = 0;
    this.ph = R() * TAU; this.t = R() * 9; this.hold = 0; this.rest = s.mo || s.age > .5 ? 'stare' : 'deadpan'; this.face.mood(this.rest); this.singing = 0; this.home = new THREE.Vector3(); this.target = null; this.pokes = 0; this.pt = R.range(-.075, .075); this.hs0 = s.small ? 1 : R.range(.95, 1.05);
  }
  headAt(out) { return out.set(this.group.position.x, this.group.position.y + 3.3 * this.scale, this.group.position.z + .3); }
  place(x, y, z) { this.home.set(x, y, z); this.group.position.copy(this.home); this.setOrder(Math.round((z + 20) * 40)); return this; }
  setOrder(o) { this.order = o; const f = this.face; this.body.renderOrder = o; this.head.renderOrder = o + 1; f.eyes.forEach(e => e.renderOrder = o + 2); f.mouth.renderOrder = o + 2; f.brows.forEach(b => b.renderOrder = o + 3); if (this.mo) this.mo.renderOrder = o + 4; this.armQ.renderOrder = o + 5; this.bare.forEach(a => a.userData.q.renderOrder = o + 6); }
  emote(mood, dur = 1.6, kick = 0) { this.face.mood(mood); this.hold = dur; if (kick) this.bob.kick(kick); const h = { horror: 'cheeks', joy: 'up', gasp: 'mouth' }[mood]; if (h && (h !== 'mouth' || R() < .4)) { this.pose = h; this.poseT = dur * R.range(.75, 1); this.hs.t = 1; if (h === 'cheeks') this.recoil.kick(-5); } else { this.hs.t = 0; } }
  nod(n = 1) { this.nodS.kick(-3.2 * n); }
  raise(up, dur = 0) { this.armS.t = up ? 1 : -1; this.raiseT = dur; }
  update(dt, t, eyeTarget, beat) {
    this.hold -= dt; if (this.hold < 0 && this.face.name !== this.rest) this.face.mood(this.rest); if (this.raiseT > 0 && (this.raiseT -= dt) <= 0) this.armS.t = -1;
    this.face.sing = damp(this.face.sing, this.singing, 5, dt); if (this.singing && this.hold < 0 && this.face.name !== 'sing') this.face.mood('sing');
    this.bob.step(dt); this.nodS.step(dt); this.tilt.step(dt); this.lean.step(dt);
    const br = Math.sin(t * 1.5 + this.ph), sw = this.singing * Math.sin(beat * Math.PI + this.ph * .15), g = this.group; const b = this.bob.x + this.singing * Math.abs(Math.sin(beat * Math.PI)) * .05;
    this.ox = damp(this.ox || 0, this.oxT || 0, this.oxK || 1.6, dt); this.oz = damp(this.oz || 0, this.ozT || 0, this.oxK || 1.6, dt); this.droop = damp(this.droop || 0, this.droopT || 0, this.droopT ? .9 : 16, dt);
    g.position.set(this.home.x + sw * .06 + this.lean.x + this.ox, this.home.y + b * .25, this.home.z + this.oz); this.body.scale.y = BODY_H * (1 + br * .008 + b * .05); this.body.scale.x = BODY_W * (1 - b * .03);
    this.neck.position.y = NECK - .2 + br * .012 + b * .1; this.neck.rotation.z = this.pt + this.tilt.x + sw * .05 + Math.sin(t * .5 + this.ph) * .012; this.headG.position.y = 3.61 - NECK + this.nodS.x * .35; this.headG.scale.y = this.hs0 * (1 + this.nodS.x * .35); this.headG.scale.x = this.hs0 * (1 - this.nodS.x * .12);
    if (this.droop > .01) { this.neck.position.y -= this.droop * (.20 + .03 * Math.sin(t * 1.4)); this.neck.rotation.z += this.droop * .20 * (this.home.x < 0 ? 1 : -1); }
    { const s = this.sus = damp(this.sus || 0, this.susT || 0, this.susT > (this.sus || 0) ? 5 : 13, dt), c = Math.sign(this.home.x); g.position.z += s * .55; g.position.x -= c * s * .20; this.neck.rotation.z += c * s * .10; this.neck.position.y -= s * .05; this.headG.scale.x *= 1 + s * .05; this.headG.scale.y *= 1 + s * .05; }
    if (this.poseT > 0 && (this.poseT -= dt) <= 0) this.hs.t = 0; const h = this.hs.step(dt), rc = this.recoil.step(dt); g.position.z += rc * .28; g.position.y += Math.max(0, -rc) * .10; const ub = this.body.material.uniforms.uBend; ub.value = clamp(this.tilt.x * -.10 + sw * .05 + Math.sin(t * .6 + this.ph) * .006, -.2, .2); this.neck.position.x = ub.value * BODY_W;
    for (const A of this.bare) { const d = A.userData.d; A.visible = h > .06; if (!A.visible) continue; const P = this.pose, j = Math.sin(t * (P === 'up' ? 11 : 23) + d + this.ph); if (P === 'up') { A.position.set(d * 1.12 + this.neck.position.x, lerp(-.6, 2.15, h), .12); A.rotation.z = -d * (.20 + .13 * j) * h; } else if (P === 'mouth') { A.position.set(d * .95, lerp(-1.2, .72, h), .12); A.rotation.z = d * .42 * h; if (d < 0) A.visible = false; } else { A.position.set(d * 1.28, lerp(-1.0, 1.36, h) + j * .012, .12); A.rotation.z = d * .20 * h; } }
    const a = this.armS.step(dt); this.arm.visible = a > -.9; this.arm.position.y = lerp(-1.75, .75, (a + 1) / 2); this.arm.rotation.z = lerp(-.5, -.10, (a + 1) / 2) + sw * .1;
    if (eyeTarget) { const wx = g.position.x, wy = g.position.y + 3.7 * this.scale; const dx = eyeTarget.x - wx, dy = eyeTarget.y - wy, dz = Math.max(1.2, eyeTarget.z - g.position.z); this.face.lookT.set(dx / dz * .8, dy / dz * .8); this.headG.position.x = damp(this.headG.position.x, clamp(dx / dz, -1, 1) * .05, 6, dt); }
    if (this.mo) { this.moS.t = -this.nodS.x * .6 + (this.face.openness || 0) * -.12; this.moS.step(dt); this.mo.position.y = (256 - 340) / 512 * HEAD_S + this.moS.x * .2; this.mo.scale.y = HEAD_S * .24 * (1 + this.moS.x * .8); this.mo.scale.x = HEAD_S * .6 * (1 - this.moS.x * .25); }
    this.face.update(dt, t);
  }
  dispose() { this.group.traverse(o => o.isMesh && o.material.dispose()); }
}

// ------------------------------------------------------------ you
const SH = 3.25; export const SHIRT_TOP = 2.93;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3();
export class Player {
  constructor() {
    const s = this.spec = CAST.you, g = this.group = new THREE.Group(); this.stainCv = document.createElement('canvas'); this.stainCv.width = this.stainCv.height = 512; this.sc = this.stainCv.getContext('2d', { willReadFrequently: false }); this.sc.fillStyle = '#000'; this.sc.fillRect(0, 0, 512, 512);
    this.stainTex = new THREE.CanvasTexture(this.stainCv); this.stainTex.generateMipmaps = false; this.stainTex.minFilter = THREE.LinearFilter; this.live = [];
    this.body = quad(T('shirt', paintShirt), SH, SH, { BELLY: true, STAIN: this.stainTex }); this.body.position.y = SHIRT_TOP - SH / 2; g.add(this.body);
    this.belt = quad(T('belt', paintBelt), 2.75, .42, { BELLY: false, rim: .4 }); this.belt.position.set(0, .60, .06); g.add(this.belt); this.buckle = quad(T('buckle', paintBuckle), .52, .52, { rim: .8 }); this.buckle.position.set(0, .59, .09); g.add(this.buckle);
    this.neck = new THREE.Group(); this.neck.position.set(0, NECK, .04); g.add(this.neck); this.headG = new THREE.Group(); this.headG.position.y = 3.61 - NECK; this.neck.add(this.headG);
    this.head = quad(T('h:you', () => paintHead('you')), HEAD_S, HEAD_S, { HEAD: true }); this.headG.add(this.head); this.face = new Face(this.headG, s, HEAD_S);
    const mk = (k, w, h) => { const m = quad(T('s:' + k, () => paintSleeve(k)), 1, 1, { two: true }); m.matrixAutoUpdate = false; m.userData.w = w; g.add(m); return m; }; this.upper = mk('upper', .84); this.fore = mk('fore', .74); this.upperL = mk('upper', .84); this.foreL = mk('fore', .70);
    const hq = p => quad(T('hand:' + p, () => paintHand(p)), 1.62, 1.62, { two: true, imp: 1.8, rim: p === 'front' ? 0 : .5 }); this.hand = new THREE.Group(); this.hBack = hq('back'); this.hFront = hq('front'); this.hOpen = hq('open'); this.hand.add(this.hBack, this.hFront, this.hOpen); g.add(this.hand);
    this.hBack.position.set(-.03, .10, -.16); this.hFront.position.set(-.03, .10, .22); this.hOpen.position.set(0, .30, .1); this.handL = hq('open'); this.handL.scale.setScalar(1.35); this.handL.material.uniforms.uFl.value = 1; g.add(this.handL);
    const o = 760; this.body.renderOrder = o; this.belt.renderOrder = o + 1; this.buckle.renderOrder = o + 2; this.head.renderOrder = o + 4; this.face.eyes.forEach(e => e.renderOrder = o + 5); this.face.mouth.renderOrder = o + 5; this.face.brows.forEach(b => b.renderOrder = o + 6); this.upperL.renderOrder = o + 3; this.foreL.renderOrder = o + 7; this.handL.renderOrder = o + 8; this.upper.renderOrder = o + 9; this.fore.renderOrder = o + 10; this.hBack.renderOrder = o + 11; this.hFront.renderOrder = o + 13; this.hOpen.renderOrder = o + 12;
    this.pinch = 0; this.handPos = new THREE.Vector3(1.6, .8, 1.4); this.handRot = 0; this.belly = new Spring(0, 90, 7); this.puff = new Spring(0, 170, 13); this.bob = new Spring(0, 190, 12); this.lean = new Spring(0, 110, 13); this.tilt = new Spring(0, 110, 12); this.dy = new Spring(0, 130, 13); this.flush = 0; this.flushT = 0; this.nodS = new Spring(0, 130, 11); this.notch = 0; this.buckleS = new Spring(1, 300, 10);
  }
  wear(ids) { // house rules are worn, not listed
    const has = k => ids.includes(k), o = 760; if (has('moustache') && !this.mo) { this.mo = quad(T('m:tamada', () => paintMoustache('tamada')), HEAD_S * .66, HEAD_S * .27, { rim: .5 }); this.mo.position.set(0, (256 - 338) / 512 * HEAD_S, .03); this.mo.renderOrder = o + 6; this.headG.add(this.mo); this.moS = new Spring(0, 220, 9); } if (this.mo) this.mo.visible = has('moustache');
    const tint = has('chalk') ? [1.35, 1.42, 1.6] : has('tongue') ? [1.15, .82, .72] : [1, 1, 1]; for (const h of [this.hBack, this.hFront, this.hOpen, this.handL]) h.material.uniforms.uTint.value.set(...tint, 1);
    this.sleeves ||= [this.upper, this.fore, this.upperL, this.foreL]; const b = has('black') ? .06 : 1; for (const m of [this.upper, this.upperL]) m.material.uniforms.uTint.value.set(b, b, b, 1);
    if (has('deaf') && !this.cotton) { this.cotton = quad(T('cotton', () => { const P = new Painter(64, 64, 5); P.form(P.oval(32, 32, 24, 22), ['#9a958c', '#f0ece2', '#ffffff'], { len: 14 }); return P; }), .30, .30, { rim: .5 }); this.cotton.position.set(-.80, .02, .04); this.cotton.renderOrder = o + 6; this.headG.add(this.cotton); } if (this.cotton) this.cotton.visible = has('deaf'); }
  mouthWorld(out) { this.face.mouth.getWorldPosition(out); return out; }
  mood(m) { this.face.mood(m); }
  clean(k = 1) { this.live.length = 0; const c = this.sc; c.fillStyle = `rgba(0,0,0,${k})`; c.fillRect(0, 0, 512, 512); this.stainTex.needsUpdate = true; }
  /** soak a stain in at a world position. size in world units */
  splat(x, y, size, drip = 0) {
    const u = (x - this.group.position.x) / SH + .5, v = (SHIRT_TOP - y) / SH; if (u < .05 || u > .95 || v < .10 || v > .93) return false; const blobs = [], n = 5 + Math.floor(size * 16), px = 512 / SH;
    blobs.push([0, 0, size]); for (let i = 0; i < n; i++) { const a = R() * TAU, d = size * (.55 + R() * .9); blobs.push([Math.cos(a) * d, Math.sin(a) * d, size * R.range(.08, .42) * (1.3 - d / size * .55)]); }
    this.live.push({ x: u * 512, y: v * 512, blobs: blobs.map(b => b.map(q => q * px)), t: 0, drip: drip * px, w: size * px }); if (this.live.length > 14) this.live.shift(); return true;
  }
  soak(dt) {
    if (!this.live.length) return; const c = this.sc; c.globalCompositeOperation = 'lighten';
    for (const s of this.live) { const p = s.t; s.t += dt * 1.5; const f = 1 - Math.pow(1 - clamp(s.t), 3), f0 = 1 - Math.pow(1 - clamp(p), 3); if (f === f0) continue; for (const [bx, by, r] of s.blobs) { const rr = Math.max(1, r * (.45 + .62 * f)), g = c.createRadialGradient(s.x + bx, s.y + by, 0, s.x + bx, s.y + by, rr * 1.5); g.addColorStop(0, 'rgb(170,200,0)'); g.addColorStop(.55, 'rgb(120,170,0)'); g.addColorStop(1, 'rgb(0,0,0)'); c.fillStyle = g; c.fillRect(s.x + bx - rr * 1.5, s.y + by - rr * 1.5, rr * 3, rr * 3); } if (s.drip) { const y = s.y + s.drip * f, rr = s.w * .34 * (1.1 - f * .3); const g = c.createRadialGradient(s.x, y, 0, s.x, y, rr * 1.4); g.addColorStop(0, 'rgb(150,190,0)'); g.addColorStop(1, 'rgb(0,0,0)'); c.fillStyle = g; c.fillRect(s.x - rr * 1.4, y - rr * 1.4, rr * 2.8, rr * 2.8); } }
    c.globalCompositeOperation = 'source-over'; this.live = this.live.filter(s => s.t < 1); this.stainTex.needsUpdate = true;
  }
  strip(m, a, b, w, cam) { _a.copy(b).sub(a); const L = _a.length(); _a.divideScalar(L || 1); _b.copy(a).add(b).multiplyScalar(.5); _c.copy(cam).sub(_b).normalize(); _d.crossVectors(_a, _c).normalize(); _e.crossVectors(_d, _a); m.matrix.makeBasis(_d.multiplyScalar(-w), _a.multiplyScalar(-L), _e); m.matrix.setPosition(_b); m.matrixWorldNeedsUpdate = true; }
  arm(up, fo, S, W, side, cam) { // two-bone reach with the elbow out and down
    const d = _dd.copy(W).sub(S), L = d.length(), l1 = 1.42, l2 = 1.36, k = Math.max(1, L / (l1 + l2 - .06)); const a1 = l1 * k, a2 = l2 * k, x = (L * L + a1 * a1 - a2 * a2) / (2 * L), h = Math.sqrt(Math.max(.0001, a1 * a1 - x * x)); d.divideScalar(L); _pole.set(side * .8, -1.0, .15); _pole.addScaledVector(d, -_pole.dot(d)).normalize(); _el.copy(S).addScaledVector(d, x).addScaledVector(_pole, h); this.strip(up, S, _el2.copy(_el).addScaledVector(_dd2.copy(_el).sub(S).normalize(), .16), up.userData.w, cam); this.strip(fo, _el, W, fo.userData.w, cam); }
  update(dt, t, cam, eyeTarget) {
    const g = this.group; [this.belly, this.puff, this.bob, this.lean, this.tilt, this.dy, this.nodS, this.buckleS].forEach(s => s.step(dt)); this.soak(dt);
    const br = Math.sin(t * 1.9), b = this.bob.x; this.body.material.uniforms.uBelly.value = this.belly.x; this.body.scale.y = SH * (1 + br * .005 + b * .04); this.body.position.y = SHIRT_TOP - SH / 2 + b * .06;
    const bw = 1 + this.belly.x * .30; this.belt.scale.x = 2.75 * bw; this.belt.scale.y = .42; this.buckle.scale.setScalar(.52 * this.buckleS.x); this.buckle.position.x = -.12 * this.notch; this.belt.position.y = .60 - this.belly.x * .06; this.buckle.position.y = this.belt.position.y - .01; this.belt.position.z = .06 + this.belly.x * .3; this.buckle.position.z = this.belt.position.z + .03;
    this.neck.position.set(this.lean.x, NECK + br * .012 + b * .09 + this.dy.x, .04); this.neck.rotation.z = this.tilt.x; this.headG.position.y = 3.61 - NECK + this.nodS.x * .3; this.headG.scale.set(1 - this.nodS.x * .1, 1 + this.nodS.x * .3, 1);
    this.flush = damp(this.flush, this.flushT, 5, dt); const hu = this.head.material.uniforms; hu.uPuff.value = this.puff.x; hu.uFlush.value = this.flush;
    if (eyeTarget) { _a.copy(eyeTarget); this.face.lookT.set((_a.x - this.neck.position.x) * .55, (_a.y - 3.6) * .5); } this.face.update(dt, t);
    if (this.mo?.visible) { this.moS.t = -this.nodS.x * .6 - (this.face.openness || 0) * .1; this.moS.step(dt); this.mo.position.y = (256 - 338) / 512 * HEAD_S + this.moS.x * .2; this.mo.scale.y = HEAD_S * .27 * (1 + this.moS.x * .8); }
    // hands
    const p = this.pinch > .5; this.hBack.visible = this.hFront.visible = p; this.hOpen.visible = !p; this.hand.position.copy(this.handPos); this.hand.rotation.z = this.handRot;
    _w.set(Math.sin(-this.handRot) * -.0, 0, 0); const ca = Math.cos(this.handRot), sa = Math.sin(this.handRot); const wy = p ? .78 : .98; _w.set(this.handPos.x - sa * wy, this.handPos.y + ca * wy, this.handPos.z - .04); _s.set(1.12 + this.lean.x * .3, 2.28 + b * .06, .22); this.arm(this.upper, this.fore, _s, _w, 1, cam);
    _s.set(-1.12, 2.28, .10); _w.set(-1.55, .62 + br * .01, .95); this.arm(this.upperL, this.foreL, _s, _w, -1, cam); this.handL.position.set(-1.5, .20, 1.15); this.handL.rotation.z = .25; this.handL.rotation.x = -.5;
  }
}
const _dd = new THREE.Vector3(), _dd2 = new THREE.Vector3(), _pole = new THREE.Vector3(), _el = new THREE.Vector3(), _el2 = new THREE.Vector3(), _w = new THREE.Vector3(), _s = new THREE.Vector3();
