import * as THREE from 'three';
import { GL_NOISE } from './shaders.js';

// HDR scene -> bloom -> filmic grade -> oilcloth. Also owns "painting in / painting out" of scenes.
const FS_VERT = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
export class Post {
  constructor(renderer, { samples = 4 } = {}) {
    this.r = renderer; const HF = THREE.HalfFloatType, o = { type: HF, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: true, samples });
    this.b = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, o));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    this.bright = mk(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.); c+=min(texture2D(t,vUv+o*px).rgb,vec3(6.)); } c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.75,1.7,l),1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.blur = mk(`varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,vUv).rgb*.227; c+=(texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316; c+=(texture2D(t,vUv+d*3.23).rgb+texture2D(t,vUv-d*3.23).rgb)*.0702; gl_FragColor=vec4(c,1.); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.u = {
      t: { value: null }, b0: { value: null }, b1: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uPaint: { value: 1 }, uPaintSeed: { value: 0 }, uFocus: { value: new THREE.Vector2(.5, .5) },
      uVig: { value: 1 }, uSat: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) }, uFlash: { value: 0 }, uSplash: { value: 0 }, uExp: { value: 1 }, uFocusAmt: { value: 0 }, uShame: { value: 0 },
    };
    this.final = mk(/* glsl */`varying vec2 vUv; uniform sampler2D t,b0,b1; uniform vec2 uRes,uFocus; uniform float uTime,uPaint,uPaintSeed,uVig,uSat,uFlash,uExp,uFocusAmt,uShame; uniform vec3 uTint; ${GL_NOISE}
      vec3 film(vec3 x){ x*=.92; return clamp((x*(2.35*x+.06))/(x*(2.12*x+.60)+.14),0.,1.); }
      void main(){
        vec2 asp=vec2(uRes.x/uRes.y,1.), p=vUv*asp;
        vec2 fc=(vUv-uFocus)*asp; float fd=length(fc);
        vec3 c;
        if(uFocusAmt>.01){ vec2 dir=fc*uFocusAmt*.0032*smoothstep(.62,1.15,fd); c=vec3(0.); float j=h12(gl_FragCoord.xy); for(int i=0;i<7;i++) c+=texture2D(t,vUv-dir*(float(i)+j)*.8).rgb; c/=7.; c*=1.-uFocusAmt*.40*smoothstep(.30,1.0,fd); } else c=texture2D(t,vUv).rgb;
        c+=texture2D(b0,vUv).rgb*.42+texture2D(b1,vUv).rgb*.60;
        c*=uExp*uTint; float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,uSat*(1.-uShame*.75)); c*=1.-uShame*.35;
        // unpainted oilcloth creeping in from the edge, in brush-shaped tongues
        vec2 e=abs(vUv-.5)*2.; e.y*=vUv.y<.5?.86:1.;  float ed=max(pow(e.x,1.),pow(e.y,1.)); float br=fbm2(vec2(p.x*3.+p.y*22.,p.y*5.-p.x*9.)*.9);
        float edge=ss(1.02,.80,ed+(br-.5)*.26); float vg=1.-uVig*.62*pow(length((vUv-vec2(.5,.52))*vec2(1.1,1.25)),2.2)*1.9; vg=max(vg,.0);
        c*=mix(1.,vg,1.); vec3 black=vec3(.0065,.0055,.005)*(1.+.7*n2(p*260.));
        c=mix(black,c,mix(1.,edge,uVig*.92));
        // painting in: strokes of different age reveal the picture
        if(uPaint<.999){ vec2 q=p*vec2(1.,1.)+uPaintSeed; float a=.55; mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a)); vec2 s=m*q; float id=floor(s.y*9.+n2(s*1.5)*1.6); float along=s.x*.9+h12(vec2(id,3.))*1.7; float bristle=n2(vec2(s.x*4.,s.y*190.))*.10+n2(vec2(s.x*9.,s.y*60.))*.08;
          float th=fract(sin(id*12.9898)*43758.5)*.45+clamp(along*.28+.12,0.,.55)+bristle-.05; float k=smoothstep(th-.02,th+.03,uPaint*1.12); c=mix(black,c,k); }
        c=c*(1.+uFlash*vec3(1.05,.85,.6))+uFlash*uFlash*vec3(1.,.8,.5)*.035;
        c=film(c); c=pow(c,vec3(1./2.2));
        vec2 w=gl_FragCoord.xy; float weave=(sin(w.x*1.9)*sin(w.y*1.9))*.006+(h12(w+fract(uTime)*61.)-.5)*.022; c+=weave; 
        gl_FragColor=vec4(c,1.);
      }`, this.u);
  }
  resize(w, h) { this.main.setSize(w, h); const q = Math.max(1, w >> 2), z = Math.max(1, h >> 2); this.b[0].setSize(q, z); this.b[1].setSize(q, z); this.b[2].setSize(q >> 2 || 1, z >> 2 || 1); this.b[3].setSize(q >> 2 || 1, z >> 2 || 1); this.u.uRes.value.set(w, h); }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera) {
    const { r, b } = this; r.setRenderTarget(this.main); r.clear(); r.render(scene, camera);
    this.bright.uniforms.t.value = this.main.texture; this.bright.uniforms.px.value.set(1 / this.main.width, 1 / this.main.height); this.pass(this.bright, b[0]);
    const bl = (s, d, x, y) => { this.blur.uniforms.t.value = s.texture; this.blur.uniforms.d.value.set(x / s.width, y / s.height); this.pass(this.blur, d); };
    bl(b[0], b[1], 1, 0); bl(b[1], b[0], 0, 1); bl(b[0], b[3], 1, 0); bl(b[3], b[2], 0, 1.3); bl(b[2], b[3], 1.6, 0); bl(b[3], b[2], 0, 1.6);
    this.u.t.value = this.main.texture; this.u.b0.value = b[0].texture; this.u.b1.value = b[2].texture; this.pass(this.final, null);
  }
}
