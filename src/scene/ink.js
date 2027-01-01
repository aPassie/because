// Ink print look: everything is drawn as tone + colour side, then printed with grain, hard tones and ink outlines.
import * as T from "three";
import BLUE from "./blue.png?url";
let seen; export const blueReady = new Promise(r => seen = r);
export const blue = new T.TextureLoader().load(BLUE, seen, undefined, seen); blue.wrapS = blue.wrapT = T.RepeatWrapping; blue.minFilter = blue.magFilter = T.NearestFilter; blue.generateMipmaps = false;
export const OUT = `layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;varying float vz;
void put(float tone,float ivory,float flatness,float id,vec3 n){o0=vec4(clamp(tone,0.,1.),clamp(ivory,0.,1.),flatness,id);o1=vec4(n.xy*.5+.5,vz,1.);}`;
const quad = "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
export function createInk(gl) {
  const mk = (w, h, samples) => { const t = new T.WebGLRenderTarget(w, h, { count: 2, samples, type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); return t; };
  const g = mk(4, 4, 4), light = mk(2048, 2048, 0);
  const U = { a: { value: g.textures[0] }, b: { value: g.textures[1] }, blue: { value: blue }, res: { value: new T.Vector2() }, dpr: { value: 1 }, ink: { value: new T.Color("#031211") }, paper: { value: new T.Color("#e8e4d3") }, glow: { value: new T.Color("#00aebb") }, seed: { value: 0 }, side: { value: 0 }, low: { value: 0 } };
  const m = new T.ShaderMaterial({ uniforms: U, vertexShader: quad, depthTest: false, depthWrite: false, fragmentShader: `uniform sampler2D a,b,blue;uniform vec2 res;uniform vec3 ink,paper,glow;uniform float dpr,seed,side,low;varying vec2 v;
    float bn(vec2 p){return texture2D(blue,(floor(p)+.5)/128.).r;}
    void main(){vec2 fc=gl_FragCoord.xy,px=1./res;float cs=max(1.,floor(dpr+.35));vec2 cell=fc/cs+floor(seed*vec2(37.,61.));
      float n=bn(cell);
      vec4 A=texture2D(a,v),B=texture2D(b,v);float z=B.z;
      // soft contact shade from depth
      float ao=0.;float rad=26.*dpr/max(z*.12,1.);for(int i=0;i<8;i++){float an=float(i)*2.399+n*6.28,r=sqrt((float(i)+.5)/8.)*rad;vec2 o=vec2(cos(an),sin(an))*r*px;float d=z-texture2D(b,v+o).z;ao+=smoothstep(.03,.35,d)*smoothstep(2.6,.5,d);}ao/=8.;
      // thin outline around shapes
      float w=1.15*dpr;vec2 e=px*w;vec4 l=texture2D(b,v-vec2(e.x,0.)),r=texture2D(b,v+vec2(e.x,0.)),u=texture2D(b,v+vec2(0.,e.y)),d=texture2D(b,v-vec2(0.,e.y));
      float dz=abs(l.z+r.z-2.*z)+abs(u.z+d.z-2.*z);
      float ed=smoothstep(.16,.60,dz/(1.+z*.02))*(1.-A.z);
      float t=A.x*(1.-ao*.75*(1.-A.z))*(1.-ed*.8);
      // fine print: a smooth wash of ink with small dots pressed over it
      float g=(n-.5)*(1.-A.z),iv=smoothstep(.34,.66,A.y+g*.45);
      float q0=clamp(t+g*(.10+.30*smoothstep(.0,.30,t)*(1.-.55*smoothstep(.55,1.,t))),0.,1.);
      vec3 ct=mix(ink,glow,smoothstep(.0,1.,pow(q0,.95)*1.12)),cp=mix(ink,paper,smoothstep(.02,.94,q0));
      vec3 c=mix(ct,cp,iv);
      if(A.z>.5){float q=A.x;c=mix(ink,A.y>.5?paper:glow,q);}
      // ink gathers where the words sit, as grain rather than a flat box
      float dk=max(min(side,1.)*smoothstep(.56+.3*max(side-1.,0.),.16+.5*max(side-1.,0.),v.x),min(low,1.)*smoothstep(.42+.20*low,.10+.20*low,v.y));dk=max(dk,.9*smoothstep(150.,40.,v.y*res.y/dpr));c=mix(c,ink,clamp(dk*1.04+(n-.5)*.34*dk*(1.-dk)*4.,0.,1.)*.985*step(.01,dk));
      // edges of the picture fall into ink
      vec2 q=v-.5;float vg=smoothstep(.45,1.05,length(q*vec2(1.25,1.15))*1.25);c=mix(c,ink,clamp(vg*.9+(n-.5)*.3*vg,0.,1.)*(1.-A.z*.6));
            gl_FragColor=vec4(c,1.);}` });
  const q = new T.Mesh(new T.PlaneGeometry(2, 2), m); q.frustumCulled = false; const s = new T.Scene(); s.add(q); const c = new T.Camera();
  const lightCam = new T.OrthographicCamera(-6, 6, 6, -6, 1, 40); lightCam.layers.set(1); const none = new T.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true; let odd = false;
  return { none, U, light, lightCam,
    // build every shader in the background before the first frame, so nothing freezes
    async warm(scene, cam) { gl.setRenderTarget(g); const a = gl.compileAsync(scene, cam); gl.setRenderTarget(null); await Promise.all([a, gl.compileAsync(s, c)]); }, size(w, h, dpr) { g.samples = w * h * dpr * dpr > 1.5e6 ? 2 : 4; g.setSize(Math.round(w * dpr), Math.round(h * dpr)); U.res.value.set(g.width, g.height); U.dpr.value = dpr; },
    render(scene, cam, before) { /* shadows are refreshed every second frame */ if (odd = !odd) { gl.setRenderTarget(light); gl.setClearColor(0, 0); gl.clear(); before(true); gl.render(scene, lightCam); } before(false); gl.setRenderTarget(g); gl.setClearColor(0, 0); gl.clear(); gl.render(scene, cam); gl.setRenderTarget(null); gl.render(s, c); } };
}
