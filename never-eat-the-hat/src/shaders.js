import * as THREE from 'three';

// One set of light uniforms shared by reference across every material in the game.
export const LU = {
  uTime: { value: 0 },
  uKeyPos: { value: new THREE.Vector3(-2.2, 7.2, 4.2) },
  uKeyCol: { value: new THREE.Color(1, 0.83, 0.60).multiplyScalar(1) },
  uRimPos: { value: new THREE.Vector3(4.5, 5.0, -4.0) },
  uRimCol: { value: new THREE.Color(0.45, 0.6, 1.0) },
  uAmb: { value: new THREE.Color(0.2, 0.17, 0.16) },
  uFog: { value: new THREE.Color(0.03, 0.02, 0.018) },
  uFogD: { value: 0.03 },
  uDark: { value: 0 }, // lamp-out gag: 1 = only the eyes remain
};
export const withLights = u => ({ ...LU, ...u });

export const GL_NOISE = /* glsl */`
float ss(float a,float b,float x){ float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); } // smoothstep that allows a>b
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm2(vec2 p){ return n2(p)*.5+n2(p*2.03+7.1)*.27+n2(p*4.1+3.3)*.15+n2(p*8.3)*.08; }
`;
export const GL_LIGHT = /* glsl */`
uniform float uTime,uFogD,uDark; uniform vec3 uKeyPos,uKeyCol,uRimPos,uRimCol,uAmb,uFog;
vec3 keyAt(vec3 w, out vec3 L){ L=uKeyPos-w; float d=length(L); L/=d; return uKeyCol*(1.9/(1.+d*d*.022)); }
vec3 rimAt(vec3 w, out vec3 L){ L=uRimPos-w; float d=length(L); L/=d; return uRimCol*(1.6/(1.+d*d*.03)); }
vec3 fogIt(vec3 c, vec3 w){ float z=max(0.,-w.z-1.); float f=1.-exp(-z*uFogD*3.); return mix(c,uFog,f); }
`;
