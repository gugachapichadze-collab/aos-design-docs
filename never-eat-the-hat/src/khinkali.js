import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, rng, Spring } from './util.js';
import { withLights, GL_NOISE, GL_LIGHT } from './shaders.js';

// ---------------------------------------------------------------- geometry
// Local space: y up, base at 0, knot ("kudi") on top. Radius of the body is ~1.
export const KNOT_Y = 1.47;   // where fingers pinch
export const NECK_Y = 1.17;
export const K_SCALE = 0.66;
const PROFILE = [[0, 0.03], [0.34, 0.0], [0.66, 0.015], [0.90, 0.11], [1.0, 0.30], [0.985, 0.48], [0.89, 0.67], [0.70, 0.85],
  [0.49, 0.99], [0.335, 1.095], [0.262, 1.18], [0.250, 1.27], [0.285, 1.37], [0.345, 1.475], [0.365, 1.565], [0.315, 1.635], [0.19, 1.625], [0.08, 1.575], [0, 1.565]];
function profile(t) {
  const n = PROFILE.length - 1, f = clamp(t) * n, i = Math.min(n - 1, Math.floor(f)), u = f - i;
  const p = j => PROFILE[clamp(j, 0, n)], a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2);
  const cr = k => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u);
  return [Math.max(0, cr(0)), cr(1)];
}
const PLEATS = 19; // the traditional minimum a respectable cook will admit to
function surface(u, t, pl) {
  // `u` runs along the pleats, not around the axis, so mesh edges follow every fold (no saw-teeth).
  const [r, y] = profile(t);
  const up = smooth(-0.05, 0.80, y) ** 1.05, neck = smooth(0.92, 1.2, y), cap = smooth(1.5, 1.64, y);
  const twist = up * 0.35 + neck * 1.15 + smooth(1.2, 1.6, y) * 1.5;
  const wob = th => Math.sin(th * 3 + 1.3) * 0.42 + Math.sin(th * 5 + y * 2) * 0.24 + Math.sin(th * 2 + y * 5) * 0.3 * neck;
  const ph = (u / TAU) * PLEATS; let theta = u;
  for (let i = 0; i < 6; i++) theta = ((ph - twist * 1.25 - wob(theta) * up) / PLEATS) * TAU;
  const id = ((Math.floor(ph) % PLEATS) + PLEATS) % PLEATS, s = ph - Math.floor(ph);
  // A folded pleat: long soft rise, then the dough tucks sharply under its neighbour.
  const f = s < 0.76 ? smooth(0, 0.76, s) ** 0.8 : 1 - smooth(0.76, 1, s);
  const amp = up * (0.052 + 0.03 * pl[id]) * (1 - neck * 0.25) * (1 - cap * 0.75) + neck * (0.02 + 0.03 * Math.max(0, pl[id])) * (1 - cap);
  const lump = 0.018 * Math.sin(theta * 2 + 0.6) + 0.014 * Math.sin(theta * 3 + y * 4.0);
  const rr = Math.max(0, r * (1 + lump * (1 - neck)) + (f - 0.55) * amp * (r > 0.05 ? 1 : r / 0.05));
  const lean = neck * 0.035;
  return [Math.sin(theta) * rr + lean, y + (f - 0.5) * amp * 0.35 * up + (cap * (0.05 * Math.sin(theta * 2 + 1) + 0.02 * Math.sin(theta * 5))), Math.cos(theta) * rr, up * (1 - f), up];
}
function build(t0, t1, nu, nv, seed, capBottom) {
  const r = rng(seed), pl = Array.from({ length: PLEATS }, () => r.range(-0.6, 1));
  const pos = [], nor = [], cav = [], idx = [];
  const e = 0.004, A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const t = lerp(t0, t1, j / nv), th = (i / nu) * TAU;
    const p = surface(th, t, pl), pu = surface(th + e, t, pl), pu0 = surface(th - e, t, pl), pv = surface(th, Math.min(1, t + e), pl), pv0 = surface(th, Math.max(0, t - e), pl);
    A.set(pu[0] - pu0[0], pu[1] - pu0[1], pu[2] - pu0[2]); B.set(pv[0] - pv0[0], pv[1] - pv0[1], pv[2] - pv0[2]);
    N.crossVectors(A, B); if (N.lengthSq() < 1e-12) N.set(0, t < 0.5 ? -1 : 1, 0); N.normalize();
    if (t < 0.02) N.set(0, -1, 0); if (t > 0.985) N.set(0, 1, 0);
    pos.push(p[0], p[1], p[2]); nor.push(N.x, N.y, N.z); cav.push(p[3]);
  }
  const w = nu + 1;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; idx.push(a, b, d, a, d, c); }
  if (capBottom) { // the chewed-off underside of an eaten knot
    const c0 = pos.length / 3, y = profile(t0)[1]; pos.push(0, y + 0.05, 0); nor.push(0, -1, 0); cav.push(1);
    const base = c0 + 1; for (let i = 0; i <= nu; i++) { pos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); nor.push(0, -1, 0); cav.push(0.6); }
    for (let i = 0; i < nu; i++) idx.push(c0, base + i + 1, base + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aCav', new THREE.Float32BufferAttribute(cav, 1)); g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), 2.4);
  return g;
}
let GEO = [], KNOT_GEO = null, MEAT_GEO = null;
export function prepareGeometry(lo) {
  GEO = [11, 47, 83].map(s => build(0, 1, lo ? 190 : 266, lo ? 60 : 84, s, false));
  KNOT_GEO = build(0.535, 1, 76, 18, 11, true); // slightly below the neck: a skirt of bitten dough stays on
  MEAT_GEO = new THREE.SphereGeometry(0.5, 40, 28);
}
export const knotGeometry = () => KNOT_GEO;

// ---------------------------------------------------------------- shading
const DEFORM = /* glsl */`
uniform float uSag,uSquash,uSuck,uJig,uJigT; uniform vec2 uBend;
vec3 deform(vec3 p){
  float body=clamp((${NECK_Y.toFixed(2)}-p.y)/${NECK_Y.toFixed(2)},0.,1.);
  float r=length(p.xz);
  // hanging from the knot: the bag lengthens, narrows at the shoulder and rounds off underneath
  float s=uSag*smoothstep(0.,.6,body);
  float ny=${NECK_Y.toFixed(2)}-(${NECK_Y.toFixed(2)}-p.y)*(1.+.16*s);
  p.y=mix(p.y,ny,step(p.y,${NECK_Y.toFixed(2)}));
  p.y-=s*.20*(1.-smoothstep(0.,1.,r))*smoothstep(.55,1.,body);
  p.xz*=1.-.10*s*(1.-smoothstep(.35,.95,body))-.03*s;
  // slurping: dough collapses inward between the pleats
  float a=atan(p.x,p.z);
  float dent=.5+.5*sin(a*7.+p.y*5.);
  p.xz*=1.-uSuck*body*(.10+.17*dent)*smoothstep(0.,.35,body);
  p.y+=uSuck*.12*body*dent;
  // standing waves of jelly
  float w=sin(p.y*5.5-uJigT)*uJig*sin(body*3.1416);
  p.xz*=1.+w*.10; p.y+=cos(p.y*4.-uJigT)*uJig*.035*body;
  p.y*=1.-uSquash; p.xz*=1.+uSquash*.55*sin(clamp(body+.12,0.,1.)*2.6);
  p.xz+=uBend*pow(body,1.5);
  return p;
}`;
const VERT = /* glsl */`
attribute float aCav; varying vec3 vP,vD,vN,vW,vVo; varying float vCav; uniform vec3 uCamO;
${DEFORM}
void main(){
  vP=position; vCav=aCav; vec3 d=deform(position); vD=d;
  vec3 n=normalize(normal), t1=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))), t2=cross(n,t1);
  vec3 a=deform(position+t1*.012)-d, b=deform(position+t2*.012)-d; vec3 dn=normalize(cross(a,b)); if(dot(dn,n)<0.) dn=-dn;
  vN=normalize(mat3(modelMatrix)*dn);
  vec4 w=modelMatrix*vec4(d,1.); vW=w.xyz; vVo=d-uCamO;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const COMMON_FRAG = /* glsl */`
varying vec3 vP,vD,vN,vW,vVo; varying float vCav;
uniform vec3 uUp,uFill,uHerb,uDough; uniform float uLevel,uPepper,uCut,uSeed,uHeat,uGlow,uFlash,uWet,uSoup,uMoon,uSheer,uShag;
uniform vec4 uBites[4];
${GL_NOISE}${GL_LIGHT}
vec2 crater(vec3 p,float sc){ p*=sc; vec3 i=floor(p); float bowl=0.,rim=0.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=i+vec3(x,y,z); vec3 c=g+.5+.35*(vec3(h13(g+1.),h13(g+2.),h13(g+3.))-.5); float R=.18+.36*h13(g+7.); float on=step(.45,h13(g+5.)); float d=length(p-c)/R; bowl=max(bowl,on*ss(.95,.55,d)); rim=max(rim,on*exp(-pow((d-1.02)*7.,2.))); } return vec2(bowl,rim); }
float biteEdge(vec3 p){ float n=(n3(p*9.+uSeed)-.5)*.10+(n3(p*23.)-.5)*.05; float d=1e3;
  for(int i=0;i<4;i++){ if(uBites[i].w>0.) d=min(d,distance(p,uBites[i].xyz)-uBites[i].w+n*min(1.,uBites[i].w*3.)); }
  d=min(d,(p.y-uCut)+n*.8); return d; }
vec3 envc(vec3 r){ // a tavern reflected in broth: lamp, a tall window behind, blue cloth below
  vec3 L=normalize(uKeyPos-vW); float lamp=smoothstep(.955,.985,dot(r,L));
  vec3 rl=normalize(uRimPos-vW); float win=smoothstep(.90,.95,dot(r,rl));
  vec3 up=mix(vec3(.012,.02,.05),uAmb*.55,smoothstep(-.4,.7,r.y));
  return up+uKeyCol*lamp*3.4+uRimCol*win*1.2; }
`;
const DOUGH_FRAG = COMMON_FRAG + /* glsl */`
void main(){
  float be=biteEdge(vP); if(be<0.) discard;
  vec3 V=normalize(cameraPosition-vW), N=normalize(vN);
  bool inside=!gl_FrontFacing;
  vec3 Lk,Lr; vec3 key=keyAt(vW,Lk), rim=rimAt(vW,Lr); key=mix(key,vec3(dot(key,vec3(.4,.45,.15))),.22); // the cook lights the food, not the room
  vec3 vo=normalize(vVo);
  const vec3 C=vec3(0.,.44,0.); 
  float h=mix(-.50,.42,uLevel);
  if(inside){
    // looking into the bite: wet inner dough, amber where the broth still stands
    N=-N; float s=dot(vD-C,uUp)-h; float wet=ss(.03,-.03,s);
    vec3 alb=mix(vec3(.86,.70,.46),vec3(.70,.36,.08),wet*.85);
    float d=max(0.,dot(N,Lk))*.6+.32;
    vec3 c=alb*(key*d*.42+uAmb*.6); vec3 H=normalize(V+Lk);
    c+=key*pow(max(dot(N,H),0.),60.)*(.35+wet);
    gl_FragColor=vec4(fogIt(c,vW)*(1.-uDark),1.); return;
  }
  float neck=smoothstep(.98,1.2,vP.y), knot=smoothstep(1.18,1.34,vP.y);
  // micro relief: hand-worked dough plus a film of cooking water
  vec3 q=vP*7.+uSeed; float e=.03; float a0=n3(q);
  vec3 g=vec3(n3(q+vec3(e,0,0))-a0,n3(q+vec3(0,e,0))-a0,n3(q+vec3(0,0,e))-a0)/e;
  vec3 q2=vP*vec3(26.,18.,26.); float b0=n3(q2);
  vec3 g2=vec3(n3(q2+vec3(e*2.,0,0))-b0,n3(q2+vec3(0,e*2.,0))-b0,n3(q2+vec3(0,0,e*2.))-b0)/(e*2.);
  vec3 Nd=normalize(N-g*.085-g2*.028), Nw=normalize(N-g*.05-g2*.05);
  float ndv=max(dot(N,V),0.);
  float ridge=1.-vCav;
  // --- see-through interior: march the view ray against broth plane and filling
  vec3 E=vec3(.95,.52,.95); vec3 ro=(vD-C)/E, rd=vo/E; float A=dot(rd,rd),B=dot(ro,rd),Q=dot(ro,ro)-1.; float disc=max(0.,B*B-A*Q); float tE=max(.02,(-B+sqrt(disc))/A);
  vec3 mc=vec3(uUp.x*-.12,.36-uUp.y*.02,uUp.z*-.12), mr=vec3(.55,.36,.55)*uFill.x*0.+vec3(.56,.37,.56);
  vec3 mo=(vD-mc)/mr, md=vo/mr; float A2=dot(md,md),B2=dot(mo,md),Q2=dot(mo,mo)-1.; float d2=B2*B2-A2*Q2; float tM=d2>0.?(-B2-sqrt(d2))/A2:1e3; float hit=step(0.,tM)*step(tM,tE);
  float soft=smoothstep(0.,1.0,d2/A2); soft*=soft;
  float tEnd=min(tE,mix(tE,max(tM,0.),hit*soft));
  float s0=dot(vD-C,uUp)-h, sl=dot(vo,uUp); float s1=s0+sl*tEnd;
  float below=s0<0.&&s1<0.?1.:(s0>0.&&s1>0.?0.:(s0<0.?s0/(s0-s1):s1/(s1-s0)));
  float path=(tEnd+.30)*below;
  vec3 broth=exp(-path*vec3(.22,1.15,4.2)*(1.+uSoup*.4));
  // --- translucency map: thin on the belly, opaque where pleats double the dough
  float thin=(1.-neck)*mix(.22,.74,ss(1.0,.22,vP.y))*mix(.30,1.,ridge);
  thin*=.65+.35*ndv; thin*=.82+.18*a0; thin=mix(thin,min(.92,thin*1.9+.12*(1.-neck)),uSoup); thin*=uSheer;
  vec3 alb=uDough*(.94+.10*a0); alb=mix(alb,alb*vec3(.84,.66,.42),vCav*.85); alb=mix(alb,alb*vec3(1.0,.95,.86),knot*.7);
  if(uMoon>.5){ vec2 k1=crater(vP+3.,1.9),k2=crater(vP+9.,4.2); float bw=max(k1.x,k2.x*.7)*(1.-knot), rm=max(k1.y,k2.y*.6)*(1.-knot); float mare=smoothstep(.45,.70,n3(vP*1.5+2.)); alb*=mix(1.,.52,bw)*mix(1.,.66,mare); alb+=rm*.16; thin*=.45; }
  alb=mix(alb,alb*vec3(.42,.30,.20),uShag*smoothstep(.60,.74,n3(vP*13.+uSeed))*(1.-knot)*.8); // mushroom dark shows through the skin
  // --- light
  float dk=dot(Nd,Lk); float wrap=clamp((dk+.38)/1.38,0.,1.); wrap*=wrap*.35+.65;
  float cav=mix(1.,.50,vCav*vCav*.6+vCav*.4); float ground=mix(.45,1.,smoothstep(-.05,.34,vD.y));
  vec3 term=mix(vec3(1.),vec3(1.12,.90,.70),ss(.45,.0,wrap)); // warm terminator = flesh, not plaster
  vec3 hemi=mix(vec3(.07,.075,.12),uAmb*1.1+vec3(.17,.14,.11),Nd.y*.5+.5);
  vec3 dough=alb*(key*wrap*wrap*term*.80*cav*ground+hemi*cav*ground);
  // light that entered the far side and comes out through soup
  float back=pow(clamp(dot(vo,normalize(-(Lk*.2+Lr*.8)))*-.5+.5,0.,1.),2.)*.0+pow(clamp(1.-dot(N,Lk),0.,1.),1.5)*.35+.55;
  vec3 through=(key*.66+uAmb*.9+rim*.25)*back*vec3(1.,.84,.60);
  vec3 meat=uFill*(.55+.5*n3(vP*11.+3.));
  vec3 inner=mix(vec3(1.0,.88,.66),meat,hit*soft*.97*exp(-max(tM,0.)*.55))*broth*through*ground;
  float herb=smoothstep(.72,.80,n3(vP*8.5+uSeed*2.))*(1.-neck)*uHerb.x; inner=mix(inner,inner*vec3(.62,.72,.36),herb*.35);
  dough+=alb*vec3(1.,.87,.68)*pow(ndv,1.3)*.20*cav; inner*=1.+.75*pow(ndv,1.2); // bounce off the shirt and cloth in front
  float shade=hit*soft*exp(-max(tM,0.)*.8)*(1.-neck); dough*=mix(vec3(1.),vec3(.62,.44,.33),shade*.85);
  vec3 c=mix(dough,inner,clamp(thin,0.,.92));
  float men=exp(-pow(s0*26.,2.))*(1.-neck); c+=vec3(1.,.66,.25)*men*.30*thin*(.4+uLevel); // meniscus: the line you play against
  // --- wet
  vec3 r=reflect(-V,Nw); float fr=.035+.75*pow(1.-ndv,5.);
  vec3 H=normalize(V+Lk); float sp=pow(max(dot(Nw,H),0.),190.)*1.7+pow(max(dot(Nw,H),0.),22.)*.10; vec3 Hr=normalize(V+Lr); float sr=pow(max(dot(Nw,Hr),0.),60.)*.9;
  float wetm=uWet*mix(1.,.5,knot)*mix(1.,.45,vCav);
  c+=(key*sp+rim*sr)*wetm+envc(r)*fr*wetm;
  c+=rim*pow(1.-ndv,2.6)*max(0.,dot(N,Lr)*.7+.45)*.55; // cold edge light lifts it off the picture
  // --- black pepper, coarse
  float pep=0.; vec3 pc=vec3(0.); for(int k=0;k<2;k++){ float sc=k==0?15.:24.; vec3 pp=vP*sc+uSeed*3.; vec3 ip=floor(pp); float hh=h13(ip); vec3 off=vec3(h13(ip+1.7),h13(ip+4.1),h13(ip+9.2))*.5+.25; float pd=length((fract(pp)-off)*vec3(1.,1.3,.8)); float on=step(1.-uPepper*(k==0?.34:.26),hh); pep=max(pep,on*ss(.30,.20,pd)); }
  pep*=smoothstep(.12,.55,N.y+vP.y*.35)*(1.-knot); c=mix(c,vec3(.018,.012,.010)+key*sp*.05,pep*.93);
  // --- bitten rim: a pale cross-section of dough
  float ed=ss(.085,.03,be); c=mix(c,vec3(.97,.86,.64)*(key*.55*(.6+.4*wrap)+uAmb),ed*.88); c*=1.-.45*ss(.022,.0,be);
  c+=mix(vec3(1.,.50,.12),vec3(.42,.62,1.25),uMoon)*uGlow*(.25+pow(1.-ndv,2.))*.8; c=mix(c,vec3(1.,.93,.78)*1.5,uFlash);
  gl_FragColor=vec4(fogIt(c,vW)*(1.-uDark*.55),1.);
}`;
const MEAT_VERT = /* glsl */`
varying vec3 vP,vD,vN,vW,vVo; varying float vCav; uniform vec3 uCamO; ${DEFORM}${GL_NOISE}
void main(){ vec3 p=position*vec3(1.42,1.02,1.42); float n=n3(position*9.)*.09+n3(position*21.)*.035; p+=normal*(n-.05); p.y+=.42; vP=p; vCav=n*8.; vec3 d=deform(p); vD=d; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(d,1.); vW=w.xyz; vVo=d-uCamO; gl_Position=projectionMatrix*viewMatrix*w; }`;
const MEAT_FRAG = COMMON_FRAG + /* glsl */`
void main(){ if(biteEdge(vP)<0.) discard; vec3 Lk; if(!gl_FrontFacing){ vec3 k2=keyAt(vW,Lk); float m=n3(vP*16.),m2=n3(vP*34.); vec3 a=uFill*(1.25+1.5*m); a=mix(a,vec3(.12,.24,.04),step(.76,m2)*uHerb.x); a=mix(a,vec3(.95,.82,.6),step(.80,n3(vP*27.+4.))*.6); gl_FragColor=vec4(fogIt(a*(k2*.72+uAmb*1.2),vW)*(1.-uDark),1.); return; } vec3 key=keyAt(vW,Lk); vec3 V=normalize(cameraPosition-vW);
  vec3 q=vP*18.; float e=.05,a0=n3(q); vec3 g=vec3(n3(q+vec3(e,0,0))-a0,n3(q+vec3(0,e,0))-a0,n3(q+vec3(0,0,e))-a0)/e; vec3 N=normalize(vN-g*.35);
  vec3 alb=uFill*(.7+.9*a0); float hb=step(.80,n3(vP*15.+uSeed))*uHerb.x; alb=mix(alb,vec3(.10,.22,.03),hb); alb=mix(alb,vec3(.85,.76,.55),step(.83,n3(vP*20.+9.))*.5);
  float h=mix(-.50,.42,uLevel); float wet=ss(.03,-.03,dot(vD-vec3(0.,.44,0.),uUp)-h); alb=mix(alb,alb*vec3(1.1,.72,.34),wet*.6);
  vec3 c=alb*(key*(max(dot(N,Lk),0.)*.55+.20)+uAmb); vec3 H=normalize(V+Lk); c+=key*pow(max(dot(N,H),0.),50.)*.55;
  gl_FragColor=vec4(fogIt(c,vW)*(1.-uDark),1.); }`;

// Fill = colour of what shows through; herb = green flecks; broth = how much soup it holds.
export const KINDS = {
  kalakuri: { name: 'Kalakuri', geo: 'ქალაქური', note: 'City style: meat and herbs', fill: [0.30, 0.125, 0.055], herb: 1, broth: 1, knots: 1, sheer: 1.12, dough: [0.93, 0.78, 0.54] },
  mtiuluri: { name: 'Mtiuluri', geo: 'მთიულური', note: 'Mountain style: plain meat', fill: [0.27, 0.095, 0.045], herb: 0, broth: 1.12, knots: 1, sheer: 1.0, big: 1.12, dough: [0.86, 0.64, 0.37] },
  soko: { name: 'Mushroom', geo: 'სოკო', note: 'Mild, a little juice', fill: [0.10, 0.065, 0.04], herb: 0.2, broth: 0.5, knots: 1, sheer: .8, speck: 1, dough: [0.74, 0.64, 0.50] },
  kveli: { name: 'Cheese', geo: 'ყველი', note: 'No broth. Heavy', fill: [0.95, 0.78, 0.40], herb: 0, broth: 0, knots: 1, sheer: .7, big: .92, dough: [1.0, 0.80, 0.34] },
  kartopili: { name: 'Potato', geo: 'კარტოფილი', note: 'No broth. Safe', fill: [0.80, 0.62, 0.30], herb: 0.2, broth: 0, knots: 1, sheer: .25, big: .96, dough: [1.0, 0.92, 0.76] },
};

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _up = new THREE.Vector3();
export class Khinkali {
  constructor(kind = 'kalakuri', opt = {}) {
    const K = KINDS[kind]; this.kind = kind; this.K = K; this.soup = !!opt.soup; this.mystery = opt.mystery || null; this.size = (opt.size || 1) * (K.big || 1);
    this.brothMax = opt.soup ? 1.5 : K.broth; this.level = this.brothMax > 0 ? 1 : 0; this.temp = 1; this.pepper = opt.pepper || 0; this.torn = false; this.knots = opt.soup ? 3 : K.knots;
    const seed = Math.random() * 50, U = this.u = withLights({
      uSag: { value: 0 }, uSquash: { value: 0 }, uSuck: { value: 0 }, uJig: { value: 0 }, uJigT: { value: 0 }, uBend: { value: new THREE.Vector2() }, uCamO: { value: new THREE.Vector3() },
      uUp: { value: new THREE.Vector3(0, 1, 0) }, uFill: { value: new THREE.Color(...K.fill) }, uHerb: { value: new THREE.Vector3(K.herb, 0, 0) }, uDough: { value: new THREE.Color(...K.dough) },
      uLevel: { value: this.fillLevel() }, uPepper: { value: this.pepper }, uCut: { value: -9 }, uSeed: { value: seed }, uHeat: { value: 1 }, uGlow: { value: 0 }, uFlash: { value: 0 }, uWet: { value: 1 }, uMoon: { value: 0 }, uSheer: { value: K.sheer ?? 1 }, uShag: { value: K.speck ?? 0 }, uSoup: { value: opt.soup ? 1 : 0 },
      uBites: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) },
    });
    this.group = new THREE.Group();
    const geo = GEO[Math.floor(Math.random() * GEO.length)];
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: DOUGH_FRAG, uniforms: U, side: THREE.DoubleSide }));
    this.meat = new THREE.Mesh(MEAT_GEO, new THREE.ShaderMaterial({ vertexShader: MEAT_VERT, fragmentShader: MEAT_FRAG, uniforms: U, side: THREE.DoubleSide })); this.meat.visible = false; this.mesh.frustumCulled = this.meat.frustumCulled = false;
    // Mesh is offset so the group origin is the pinch point on the knot; everything hangs from it.
    this.mesh.position.y = this.meat.position.y = -KNOT_Y; this.group.add(this.mesh, this.meat); this.setScale(1); this.mesh.rotation.y = this.meat.rotation.y = opt.yaw ?? Math.random() * TAU;
    this.squash = new Spring(0, 260, 11); this.bx = new Spring(0, 130, 6.5); this.bz = new Spring(0, 130, 7); this.jig = 0; this.sag = new Spring(0, 120, 9); this.suck = new Spring(0, 160, 16);
    this.sx = new Spring(0, 85, 3.6); this.sz = new Spring(0, 70, 4); // broth slosh
    this.nb = 0; this.lastV = new THREE.Vector3(); this.prev = new THREE.Vector3(); this.held = false;
  }
  fillLevel() { return this.brothMax <= 0 ? 0 : clamp(this.level * (this.soup ? 1 : 0.72 + 0.1 * this.K.broth)); }
  setScale(s) { this.vis = s; this.group.scale.setScalar(K_SCALE * this.size * s); }
  jiggle(a) { this.jig = Math.min(1.6, this.jig + a); }
  // bite position given in world space, converted into rest space
  bite(world, radius) { const l = this.mesh.worldToLocal(_v.copy(world)); const b = this.u.uBites.value[Math.min(3, this.nb++)]; b.set(l.x, l.y, l.z, radius); this.meat.visible = true; return b; }
  cut(y) { this.u.uCut.value = y; }
  slosh(ax, az) { this.sx.kick(ax); this.sz.kick(az || 0); }
  update(dt, camera) {
    const g = this.group, u = this.u; g.updateMatrixWorld();
    // acceleration of the pinch point drives both the dough bag and the soup inside it
    _v.copy(g.position).sub(this.prev); if (dt > 0) _v.divideScalar(dt); if (_v.length() > 60) _v.setScalar(0);
    const ax = _v.x - this.lastV.x, ay = _v.y - this.lastV.y, az = _v.z - this.lastV.z; this.lastV.copy(_v); this.prev.copy(g.position);
    if (this.held) { this.bx.kick(clamp(-ax * 0.16, -2, 2)); this.bz.kick(clamp(-az * 0.10, -1.5, 1.5)); this.sag.kick(clamp(ay * 0.12, -2, 2)); this.sx.kick(clamp(-ax * 0.22, -4, 4)); this.sz.kick(clamp(-az * 0.1, -2, 2)); }
    this.sag.t = this.held ? 1 : 0; this.jig = Math.max(0, this.jig * Math.exp(-3.4 * dt)); u.uJigT.value += dt * 26;
    this.squash.step(dt); this.bx.step(dt); this.bz.step(dt); this.sag.step(dt); this.suck.step(dt); this.sx.step(dt); this.sz.step(dt);
    u.uSquash.value = clamp(this.squash.x, -0.35, 0.5); u.uSag.value = clamp(this.sag.x + (this.soup ? .35 * this.level : 0), -0.3, 1.9); u.uSuck.value = clamp(this.suck.x, 0, 1.2); u.uJig.value = this.jig;
    // bend is in world XZ; bring to mesh space
    this.mesh.getWorldQuaternion(_q).invert(); _v.set(clamp(this.bx.x, -0.5, 0.5), 0, clamp(this.bz.x, -0.4, 0.4)).applyQuaternion(_q); u.uBend.value.set(_v.x, _v.z);
    _up.set(clamp(this.sx.x, -0.9, 0.9), 1, clamp(this.sz.x, -0.6, 0.6)).normalize().applyQuaternion(_q); u.uUp.value.copy(_up);
    u.uLevel.value = this.fillLevel(); u.uPepper.value = this.pepper; u.uHeat.value = this.temp;
    if (camera) { _m.copy(this.mesh.matrixWorld).invert(); u.uCamO.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(_m); }
    u.uFlash.value *= Math.exp(-14 * dt); u.uGlow.value *= Math.exp(-5 * dt);
  }
  get surfaceSlosh() { return this.sx.x; }
  dispose() { this.mesh.material.dispose(); this.meat.material.dispose(); }
}

// ---------------------------------------------------------------- eaten knots (instanced)
export function knotMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: withLights({}),
    vertexShader: /* glsl */`attribute float aCav; varying float vCav; varying vec3 vN,vW,vP; void main(){ vCav=aCav; vP=position; mat4 m=modelMatrix*instanceMatrix; vN=normalize(mat3(m)*normal); vec4 w=m*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`varying float vCav; varying vec3 vN,vW,vP; ${GL_NOISE}${GL_LIGHT}
      void main(){ vec3 Lk,Lr; vec3 key=keyAt(vW,Lk), rim=rimAt(vW,Lr), V=normalize(cameraPosition-vW), N=normalize(vN); float a=n3(vP*9.);
      vec3 alb=vec3(.86,.72,.50)*(.88+.2*a); alb=mix(alb,alb*vec3(.8,.6,.38),vCav*.8); float under=ss(1.16,1.05,vP.y); alb=mix(alb,vec3(.80,.55,.26),under*.6);
      float w=clamp((dot(N,Lk)+.3)/1.3,0.,1.); vec3 c=alb*(key*w*.62*mix(1.,.4,vCav)+uAmb*1.1*mix(1.,.5,vCav)); vec3 H=normalize(V+Lk); c+=key*pow(max(dot(N,H),0.),40.)*.35; c+=rim*pow(1.-max(dot(N,V),0.),3.)*.4;
      gl_FragColor=vec4(c*(1.-uDark*.7),1.); }`,
  });
}
