// The carriage: Arun in his seat, colleagues in the windows behind him, and the trains of thought that run out of his head.
import * as T from "three";
import { createInk, OUT, blue, blueReady } from "./ink.js";
import { loadPerson, SHADOW } from "./person.js";
import { SEAT, WALL } from "./layout.js";
T.ColorManagement.enabled = false;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ss = (t, a, b) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const FONT = getComputedStyle(document.body).fontFamily, V3 = T.Vector3;
const WIN = 3.1, SC = 1.02, TOP = -5.02; // window size, how big colleagues are, table height
const THOUGHTS = ["Failed refund", "Rotate the key", "Two tests left", "Rollback plan", "Reply to Lena", "Sale at 6 am", "Cache bug", "Review PR", "Friday demo", "Ask the bank", "Fix the alert", "Staging is red"];

const both = { h: [1.1, -1.25, 0.75], hf: [-0.3, 0.95, -0.1], hn: [-1, -0.1, -0.05], b: [1.15, TOP + 0.3, 3.1], bf: [-0.75, -0.02, 0.62], bn: [0, -1, 0], pole: [2.3, -9, 5], curl: 0.45, thumb: 0.1, knuckle: 0.35, spread: 0.14 };
const GRIP = { lean: 0.45, twist: 0, neck: 0, head: -0.15, turn: -0.05, tilt: 0.06, shrug: 0.14, down: 0 }, CALM = { lean: 0.14, twist: 0, neck: 0, head: 0.02, turn: -0.16, tilt: 0.02, shrug: 0, down: 1 };

// hand the page back between heavy steps, so scrolling and taps stay smooth while this loads
const pause = () => globalThis.scheduler?.yield?.() ?? new Promise(r => setTimeout(r));

export async function createWorld(canvas, { arun, ben, priya, tom, mei }) {
  const gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" }); gl.outputColorSpace = T.LinearSRGBColorSpace;
  const ink = createInk(gl), scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 1, 90);
  const L = { shadow: { value: ink.none }, lightM: { value: new T.Matrix4() }, keyDir: { value: new V3(-0.55, 0.55, 0.65).normalize() }, rimDir: { value: new V3(0.8, 0.25, -0.5).normalize() }, keyAmt: { value: 1 }, rimAmt: { value: 1 }, fill: { value: 0.16 }, pass: { value: 0 }, calm: { value: 0 } };
  const lc = ink.lightCam, mid = new V3(0, -2.6, 1.2); lc.position.copy(L.keyDir.value).multiplyScalar(18).add(mid); lc.lookAt(mid); lc.updateMatrixWorld(); L.lightM.value.makeScale(1 / 6, 1 / 6, -1).multiply(lc.matrixWorldInverse);

  /* ---- surfaces: every shader gives a tone and a colour side ---- */
  const VS = "varying vec3 wp,wn;varying vec2 vu;varying float vz;uniform mat4 lightM;varying vec3 ls;void main(){vu=uv;vec4 W=modelMatrix*vec4(position,1.);wp=W.xyz;ls=(lightM*W).xyz;wn=normalize(mat3(modelMatrix)*normal);vec4 m=viewMatrix*W;vz=-m.z;gl_Position=projectionMatrix*m;}";
  const H = "float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}vec2 h2(vec2 p){float n=h1(p);return vec2(n,h1(p+n));}vec2 vor(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=vec2(x,y),q=o+.5+.36*(h2(i+o)-.5)*2.-f;float d=length(q);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b-a);}";
  const surf = (uniforms, body, o = {}) => new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, uniforms: { ...L, blue: { value: blue }, ...uniforms }, vertexShader: VS, fragmentShader: `${OUT}uniform vec3 keyDir,rimDir;uniform float pass;uniform sampler2D blue,shadow;varying vec3 wp,wn,ls;varying vec2 vu;\n#define SOFT 9.\n${SHADOW}\n${H}${body}`, ...o });
  const N = "vec3 n=normalize(wn);if(!gl_FrontFacing)n=-n;vec3 vn=normalize(mat3(viewMatrix)*n);";
  const add = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.frustumCulled = false; scene.add(o); return o; };
  const rr = (w, h, r, S = T.Shape) => { const s = new S(), a = -w / 2, b = -h / 2; s.moveTo(a + r, b); s.lineTo(-a - r, b); s.absarc(-a - r, b + r, r, -Math.PI / 2, 0); s.lineTo(-a, -b - r); s.absarc(-a - r, -b - r, r, 0, Math.PI / 2); s.lineTo(a + r, -b); s.absarc(a + r, -b - r, r, Math.PI / 2, Math.PI); s.lineTo(a, b + r); s.absarc(a + r, b + r, r, Math.PI, Math.PI * 1.5); return s; };
  const tm = { value: 0 }, lits = { value: new Float32Array(4).fill(1) }, xs = { value: Object.values(SEAT).map(p => new T.Vector2(...p)) };

  // quilted wall with four windows
  const wall = new T.Shape([[-26, -9], [26, -9], [26, 9], [-26, 9]].map(p => new T.Vector2(...p)));
  for (const [x, y] of Object.values(SEAT)) { const h = rr(WIN, WIN, 0.75, T.Path); const pts = h.getPoints(10).map(p => new T.Vector2(p.x + x, p.y + y)); wall.holes.push(new T.Path(pts)); }
  add(new T.ExtrudeGeometry(wall, { depth: 0.4, bevelEnabled: false }), surf({ lits, xs }, `uniform float lits[4];uniform vec2 xs[4];float bx(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
    float pad(vec2 p){vec2 q=vec2(p.x/1.25+p.y/1.5,p.x/1.25-p.y/1.5),f=abs(fract(q)-.5)*2.;vec2 g=1.-f*f*f;float h=pow(g.x*g.y,.42);return h;}
    void main(){${N}vec2 p=wp.xy;float t=0.,iv=0.,glowL=0.,rim=9.;vec2 rc=vec2(0.);for(int i=0;i<4;i++){vec2 o=p-xs[i];float d=bx(o,vec2(${WIN / 2}),.75);if(d<rim){rim=d;rc=o;}glowL+=lits[i]*exp(-max(d-.3,0.)*.95);}
      float e=.02,h=pad(p);vec3 pn=normalize(vec3((pad(p-vec2(e,0.))-pad(p+vec2(e,0.)))/e*.30,(pad(p-vec2(0.,e))-pad(p+vec2(0.,e)))/e*.30,1.));
      vec2 q=vec2(p.x/1.25+p.y/1.5,p.x/1.25-p.y/1.5),c=abs(fract(q)-.5);vec2 bq=(fract(q+.5)-.5);vec2 bd=vec2((bq.x+bq.y)*.625,(bq.x-bq.y)*.75);float bt=length(bd);
      if(bt<.085){vec2 k=bd/.085;pn=normalize(vec3(k*.9,sqrt(max(0.,1.-dot(k,k)*.8))));h=1.;}else h*=smoothstep(.07,.20,bt)*.6+.4;
      float fall=smoothstep(9.5,.5,abs(p.y+.4)),df=max(dot(pn,normalize(vec3(-.45,.75,.5))),0.),sp=pow(max(dot(pn,normalize(vec3(-.3,.5,.9))),0.),24.);
      t=(.035+(.25*df+.16*sp)*(.35*fall+1.15*glowL))*mix(.25,1.,h);
      // moulded rails under and over the windows
      for(int j=0;j<2;j++){float y=(p.y-(j==0?-1.55:3.75))/.13;if(abs(y)<1.){float m=sqrt(1.-y*y);t=.05+.42*max(0.,y*.75+m*.45)*(.5+.6*glowL)+.35*pow(max(0.,y*.5+m*.84),30.);}else if(abs(y)<1.5)t*=.25;}
      // window frame: rubber, metal, a fine bright lip
      if(rim<.46){float u=rim/.46;vec2 g=normalize(rc+1e-4);float a=u<.16?1.:u<.30?0.:1.;if(u<.13){t=.92;iv=1.;}else if(u<.24)t=.015;else{float m=(u-.24)/.76*2.-1.;vec2 dir=normalize(max(abs(rc)-vec2(${WIN / 2 - 0.75}),0.)*sign(rc)+1e-4);vec3 fn=normalize(vec3(dir*m,sqrt(max(.02,1.-m*m))));t=.10+.55*max(dot(fn,normalize(vec3(-.5,.75,.5))),0.)+.5*pow(max(dot(fn,normalize(vec3(-.3,.5,.85))),0.),26.);}}
      else if(rim<.60)t*=mix(.2,1.,(rim-.46)/.14);
      put(t,iv,0.,.1,vn);}`), 0, 0, WALL - 0.4);

  // the view behind each colleague
  const people = {}, pal = { tom, ben, priya, mei };
  for (const [i, [id, d]] of Object.entries(pal).entries()) { await pause(); const [x, y] = SEAT[id], p = loadPerson(d, { ...L, shadow: { value: ink.none }, keyAmt: { value: 1 }, rimAmt: { value: 1 }, fill: { value: 0.16 } }, { ben: { skin: 1.35 }, priya: { skin: 0.8 }, mei: { skin: 0.72 }, tom: { skin: 0.9 } }[id]);
    const small = id === 'priya' || id === 'mei'; p.group.scale.setScalar(SC * (small ? 1.12 : 1)); p.group.position.set(x, y + (small ? 1.86 : 1.22), WALL - 1.8); Object.values(p.meshes).forEach(m => m.layers.disable(1)); scene.add(p.group);
    const lit = { value: 1 }, pane = add(new T.PlaneGeometry(7.4, 5.6), surf({ lamp: lit, tm }, `uniform float lamp,tm;void main(){vec2 p=vu-.5;float r=length(p*vec2(1.,1.1)-vec2(0.,.08)),a=atan(p.y-.08,p.x);float pole=smoothstep(.06,.0,abs(fract(vu.x*.7-tm*.55)-.5))*.16;put(mix(.05,.16+.34*smoothstep(.62,.05,r)+pole,lamp),0.,0.,.05,vec3(0.,0.,1.));}`), x, y, WALL - 3.4);
    const blind = add(new T.ShapeGeometry(rr(WIN + 0.02, WIN + 0.02, 0.75), 10), surf({}, `void main(){float s=fract(wp.y*3.2);float m=s*2.-1.;put(.12+.62*max(0.,m*.6+sqrt(max(0.,1.-m*m))*.55),1.,0.,.5,vec3(0.,0.,1.));}`), x, y, WALL + 0.02);
    const mats = Object.values(p.meshes).map(m => m.material.uniforms); people[id] = { ...p, id, i, x, y, lit, pane, blind, shade: 0, mats, yaw: 0, tg: {} }; }
  await pause();

  // leather seat and table
  add(new T.ExtrudeGeometry(rr(5.7, 7.6, 1.5), { depth: 0.7, bevelEnabled: true, bevelSize: 0.45, bevelThickness: 0.45, bevelSegments: 8, curveSegments: 20 }), surf({}, `void main(){${N}vec3 m=n;float front=smoothstep(.6,.95,n.z);float u=wp.x/.62,f=(fract(u)-.5)*2.;float seam=smoothstep(.80,1.,abs(f))*front;
    float top=smoothstep(-2.35,-2.55,wp.y);if(top>.5)m=normalize(n+vec3(f*abs(f)*.55*front,0.,0.));float band=exp(-pow((wp.y+2.45)/.05,2.))*front;
    float piping=smoothstep(.09,.0,abs(length(n.xy)-.72))*step(.3,n.z);float gr=h1(floor(wp.xy*60.))*.04;
    float k=max(dot(m,keyDir),0.)*lit(n),r=max(dot(m,rimDir),0.),s=pow(max(dot(m,normalize(vec3(-.35,.45,.85))),0.),18.)*lit(n);
    float t=(.045+.34*k+.20*s+gr)*(1.-.75*seam*top)*(1.-.7*band)+r*.55;t*=mix(.35,1.,smoothstep(-7.,-2.,wp.y));put(t+piping*.10,0.,0.,.2,vn);}`), 0, -5.35, -2.5);
  add(new T.BoxGeometry(40, 0.3, 5.4), surf({}, `void main(){${N}vec2 p=wp.xz;float g=sin(p.y*9.+sin(p.x*.6+p.y)*1.6)*.5+.5;g=mix(g,h1(vec2(floor(p.y*40.),floor(p.x*.5))),.35);float d=length((p-vec2(-.6,3.4))*vec2(.20,.55));float sh=lit(vec3(0.,1.,0.));
    float t=n.y>.5?(.05+.30*exp(-d*d)*(.35+.65*sh)+.05*g*exp(-d))+.10*exp(-d*1.4)*smoothstep(1.2,.0,abs(p.x+1.1)):.02;if(n.z>.5)t=.03+.30*smoothstep(.10,.15,wp.y-(${TOP})+.15)*exp(-abs(p.x)*.22);put(t,0.,0.,.9,vn);}`), 0, TOP - 0.15, 4.1);
  // paper cup
  let cup; { const c = new T.LatheGeometry([[0, 0], [0.34, 0], [0.36, 0.03], [0.46, 1.0], [0.5, 1.02], [0.5, 1.1], [0.44, 1.12], [0.42, 1.2], [0, 1.2]].map(p => new T.Vector2(...p)), 48); cup = add(c, surf({}, `void main(){${N}float y=wp.y-(${TOP});bool lid=y>1.0,sleeve=y>.30&&y<.78;float k=max(dot(n,keyDir),0.),r=max(dot(n,rimDir),0.);float t=(sleeve?.20:.95)*(.10+.95*k)+r*(sleeve?.3:.6);put(t,sleeve?0.:step(.12,k-r*.6),0.,.95,vn);}`), -2.75, TOP, 3.4); cup.layers.enable(1); }

  /* ---- lettering ---- */
  const K = 128, pen = document.createElement("canvas").getContext("2d"), width = (s, size) => { pen.font = `600 100px ${FONT}`; return pen.measureText(s).width / 100 * size; };
  const sign = (w, h, draw, k = K) => { const c = document.createElement("canvas"); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); const x = c.getContext("2d"); x.scale(k, k); draw(x); const t = new T.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = T.NoColorSpace; return t; };
  const write = (x, s, size, px, py, color, align = "center") => { x.save(); x.scale(0.01, 0.01); x.font = `600 ${size * 100}px ${FONT}`; x.textAlign = align; x.textBaseline = "middle"; x.fillStyle = color; x.fillText(s, px * 100, py * 100); x.restore(); };
  const ROW = 12, atlas = sign(4, ROW, x => { x.fillStyle = "#fff"; x.fillRect(0, 0, 4, ROW); THOUGHTS.forEach((t, i) => { const w = width(t, 0.56); write(x, t, Math.min(0.56, 0.56 * 3.5 / w), 2, i + 0.53, "#000"); }); }, 128);

  /* ---- trains of thought ---- */
  const eye = new V3(-3, -1.6, 17), trains = [];
  function train(pts, w0, w1, flip, phase) {
    const curve = new T.CatmullRomCurve3(pts.map(p => new V3(...p)), false, "centripetal"), M = 220, pos = [], uv = [], nor = [], idx = []; let run = 0, prev = null, up0 = new V3(0, 1, 0);
    for (let i = 0; i <= M; i++) { const t = i / M, p = curve.getPointAt(t), d = curve.getTangentAt(t), w = lerp(w0, w1, ss(t, 0, 0.55)), to = eye.clone().sub(p).normalize(), up = new V3().crossVectors(to, d).normalize(); if (up.dot(up0) < 0) up.negate(); up0 = up.clone(); const f = new V3().crossVectors(d, up).normalize(); if (f.dot(to) < 0) f.negate(); if (prev) run += p.distanceTo(prev) / w; prev = p;
      for (const [a, b] of [[-0.5, -0.1], [-0.5, 0.1], [0.5, 0.1], [0.5, -0.1]]) { const q = p.clone().addScaledVector(up, a * w).addScaledVector(f, b * w); pos.push(q.x, q.y, q.z); uv.push(run, a + 0.5); const n = f.clone().addScaledVector(up, a * 1.2).normalize(); nor.push(n.x, n.y, n.z); }
      if (i < M) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; idx.push(a, b, a + 4, b, b + 4, a + 4); } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    const u = { atlas: { value: atlas }, move: { value: 0 }, off: { value: 0 }, jolt: { value: 0 }, time: { value: 0 }, flip: { value: flip }, phase: { value: phase }, len: { value: run }, glowing: { value: 0 }, cut: { value: 99 } };
    const m = surf(u, `uniform sampler2D atlas;uniform float move,off,flip,phase,len,glowing,cut;void main(){if(vu.x>cut)discard;${N}
      float CELL=2.55,s=vu.x+move,i=floor(s/CELL),f=s/CELL-i;vec2 q=vec2((f-.5)*CELL,vu.y-.5);vec2 b=abs(q)-vec2(1.13,.33)+.22;float d=length(max(b,0.))+min(max(b.x,b.y),0.)-.22;
      float here=(i+.5)*CELL-move;float on=smoothstep(off-.3,off+.3,here);
      float k=.35+.5*max(dot(n,keyDir),0.)+.25*n.y;
      if(d<0.){vec2 t=vec2(flip>0.?f:1.-f,1.-vu.y);t.x=(t.x-.5)*CELL/2.26+.5;t.y=(t.y-.5)/.66*.98+.5;float row=mod(i*5.+phase,${ROW}.);float ink=textureGrad(atlas,vec2(clamp(t.x,.0,1.),1.-(row+clamp(t.y,.02,.98))/${ROW}.),dFdx(vec2(vu.x*.39,vu.y/8.)),dFdy(vec2(vu.x*.39,vu.y/8.))).r;
        float dark=.045+.10*(1.-ink)*.0+.10*smoothstep(-.2,-.33,d)*0.;if(on>.5)put(ink,1.-glowing,1.,.6,vn);else put(mix(.10,.28,1.-ink)+.10*smoothstep(-.05,-.0,d),0.,0.,.6,vn);}
      else if(d<.045)put(.02,0.,0.,.7,vn);
      else{float e=smoothstep(.42,.5,abs(vu.y-.5));float t=mix(.30,.78,k)*mix(.55,1.,on);float y=vu.y-.5;t*=.55+.75*smoothstep(-.5,.45,y*-1.*1.)+.0;float gap=smoothstep(.045,.02,abs(f)-.0)+smoothstep(.955,.98,f);t*=1.-.85*clamp(gap,0.,1.);t=mix(t,.95*mix(.45,1.,on),e*(1.-clamp(gap,0.,1.)));put(t,step(.5,e)*on,0.,.7,vn);}}`,
      { vertexShader: `uniform float jolt,time;` + VS.replace("vec4 W=", "vec3 P=position;float j=jolt*smoothstep(.5,4.,uv.x);P.y+=j*(.34*sin(uv.x*.9-time*11.)+.14*sin(uv.x*2.3+time*17.));P.y+=.07*sin(uv.x*.35-time*.9)*smoothstep(0.,6.,uv.x);vec4 W=").replace("vec4(position,1.)", "vec4(P,1.)") });
    add(g, m); const o = { u, run }; trains.push(o); return o; }
  train([[-0.05, -0.15, 0.9], [-0.5, 1.15, 0.7], [-2.2, 1.35, 0.2], [-4.4, -0.35, 0.2], [-7, -1.2, 1], [-10, 0.3, 1.5], [-13, 0.6, 1]], 0.34, 1.15, -1, 0);
  train([[0.1, -0.15, 0.9], [0.9, 1.2, 0.5], [2.7, 1.5, 0.2], [4, -0.3, 1.2], [4.8, -2.5, 2.6], [7.4, -3.6, 3.6], [10, -2.4, 4]], 0.34, 1.35, 1, 4);
  train([[0, -0.1, 0.6], [0.05, 1.5, 0], [-1.2, 2.75, -1], [-4, 3.15, -2.4], [-8, 4.2, -2.5], [-13, 3.2, -3]], 0.3, 0.95, -1, 7);
  train([[0.1, -0.1, 0.5], [0.35, 1.6, -0.1], [1.9, 2.9, -1], [5, 3, -2], [8.5, 4, -2.5], [13, 3, -3]], 0.3, 0.95, 1, 2);

  /* ---- Arun ---- */
  await pause(); const man = loadPerson(arun, L); scene.add(man.group); await pause();

  /* ---- cards, loose thoughts, document ---- */
  const cards = new Map();
  const cardMat = (map, ivory = 1) => surf({ map: { value: map }, iv: { value: ivory }, show: { value: 1 } }, `uniform sampler2D map;uniform float iv,show;void main(){vec4 t=texture2D(map,vu);if(t.a<.5||pass>.5||show<texture2D(blue,(floor(gl_FragCoord.xy*.5)+.5)/128.).r)discard;put(t.r,iv,1.,1.,vec3(0.,0.,1.));}`, { depthTest: true });
  function card(text, kind) { const id = kind + text; if (cards.has(id)) return cards.get(id); const w = width(text, 0.42) + 0.8, h = 0.95;
    const map = sign(w, h + 0.32, x => { x.fillStyle = "#000"; const sh = g => { x.beginPath(); x.roundRect(g, g, w - 2 * g, h - 2 * g, 0.16 - g); x.fill(); x.beginPath(); x.moveTo(w / 2 - 0.26 + g, h - 0.08); x.lineTo(w / 2 + 0.24 - g, h - 0.08); x.lineTo(w / 2 - 0.1, h + 0.3 - g * 2); x.fill(); }; sh(0); x.fillStyle = "#fff"; sh(0.05); write(x, text, 0.42, w / 2, h / 2 + 0.02, "#000"); });
    const m = add(new T.PlaneGeometry(w, h + 0.32), cardMat(map, kind === "a" ? 0 : 1)); m.visible = false; const c = { m, w }; cards.set(id, c); return c; }
  const say = (text, kind, x, y, z, s = 1, o = 1) => { const { m } = card(text, kind); m.visible = s > 0.02 && o > 0.02; m.position.set(x, y, z); /* slide towards the camera so no train covers the words */ const k = z < 1.5 ? (1.5 - z) / (cam.position.z - z) : 0; m.position.lerp(cam.position, k); m.scale.setScalar(s * (1 - k)); m.material.uniforms.show.value = o; };
  function slab(text, glow) { const w = width(text, 0.5) + 0.7, h = 0.95; const map = sign(w, h, x => { x.fillStyle = "#000"; x.beginPath(); x.roundRect(0, 0, w, h, 0.10); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.roundRect(0.05, 0.05, w - 0.1, h - 0.1, 0.06); x.fill(); write(x, text, 0.5, w / 2, h / 2 + 0.02, "#000"); }); const m = add(new T.PlaneGeometry(w, h), cardMat(map, glow ? 0 : 1)); m.visible = false; return { m, w }; }
  const reason = slab("The sale opens at 6 am"), skill = slab("Deploy to staging", true), decision = slab("Moved to Friday");
  const docMap = sign(4.4, 5, x => { x.fillStyle = "#000"; x.fillRect(0, 0, 4.4, 5); x.fillStyle = "#fff"; x.fillRect(0.05, 0.05, 4.3, 4.9); write(x, "New payments provider", 0.32, 0.4, 0.75, "#000", "left"); x.fillStyle = "#000"; x.fillRect(0.4, 1.15, 3.6, 0.04); [["What", "Use a new bank partner"], ["Who", "Priya"], ["Why", "Refunds took five days"], ["When", "Friday"]].forEach(([a, b], i) => { write(x, a, 0.25, 0.4, 1.72 + i * 0.82, "#000", "left"); write(x, b, 0.24, 1.3, 1.72 + i * 0.82, "#000", "left"); }); }, 180), page = add(new T.PlaneGeometry(4.4, 5), cardMat(docMap));
  const spark = add(new T.SphereGeometry(0.13, 12, 8), surf({}, "void main(){put(1.,1.,1.,1.,vec3(0.,0.,1.));}"));
  const names = Object.fromEntries(Object.entries({ tom: "Tom", ben: "Ben", priya: "Priya", mei: "Mei" }).map(([id, n]) => { const w = width(n, 0.34) + 0.1, m = add(new T.PlaneGeometry(w, 0.5), cardMat(sign(w, 0.5, x => write(x, n, 0.34, w / 2, 0.26, "#fff")))); m.position.set(SEAT[id][0], SEAT[id][1] - WIN / 2 - 0.55, WALL + 0.05); return [id, m]; }));

  /* ---- what happens in each section ---- */
  const P = people, A = { grip: 1, off: 0, jolt: 0, cut: 1, tcut: 1 }, st = { with: false, ask: 0, skill: false, skillT: 0, doc: 0, loose: 0, glow: 0 }, ZF = WALL + 1.1;
  const above = id => [SEAT[id][0], SEAT[id][1] + 1.1];
  const shout = (text, id, t, a, hold = 1.5) => { const [x, y] = above(id), sd = x < 0 ? 1 : -1, k = ss(t, a + hold, a + hold + 0.55), e = k * k; if (t < a || t > a + hold + 0.55) return 0; if (t < a + 1.1) P[id].tg.talk = 1; say(text, "q", lerp(x + sd * { tom: 2, ben: 0.9, priya: 1.7, mei: 3 }[id], sd * -0.9, e), lerp(y, -0.2, e), lerp(ZF, 2.6, e), (1 + 0.25 * Math.max(0, 1 - Math.abs(t - a - 0.12) * 7)) * ss(t, a, a + 0.16) * lerp(1.15, 0.6, e), 1 - ss(k, 0.8, 1)); return 1; };
  const reply = (q, a, id, t) => { const [x0, y] = above(id), x = x0 - Math.sign(x0) * 0.7; t %= 8; if (t > 0.3 && t < 2.6) say(q, "q", x, y, ZF, ss(t, 0.3, 0.5) * api.big * (1 - ss(t, 2.35, 2.6)));
    const k = ss(t, 2.0, 3.0); spark.visible = t > 2 && t < 3; spark.position.set(lerp(Math.sign(x) * 2.6, x, k), lerp(1.4, y - 0.4, k) + Math.sin(k * 3.14) * 0.9, lerp(0.4, ZF, k)); if (t > 3 && t < 7.7) say(a, "a", x, y, ZF, ss(t, 3, 3.25) * api.big * (1 - ss(t, 7.5, 7.7))); P[id].tg.lit = 1; if (t > 0.3 && t < 1.6) P[id].tg.talk = 1; };
  const reset = () => { for (const p of Object.values(P)) p.tg = { lit: 0.85, shade: 0 }; A.tgrip = 0; A.toff = 0; A.tjolt = 0; st.tDoc = st.tLoose = st.tSkill = 0; A.tcut = 1; spark.visible = false; cards.forEach(c => c.m.visible = false); };
  const ACTS = {
    hero(t) { if (st.with) { reply("Why 6 pods?", "The sale opens at 6 am", "ben", t); return; }
      t %= 12; A.tgrip = 1; shout("Why 6 pods?", "ben", t, 0.5); shout("Got a minute?", "priya", t, 1.9); shout("Is export live?", "tom", t, 3.1); shout("Who changed this?", "mei", t, 4.2);
      for (const h of [2.5, 3.9, 5.1, 6.2]) A.tjolt += Math.max(0, 1 - Math.abs(t - h - 0.25) * 2.6); A.toff = t > 2.5 && t < 11 ? lerp(3, 30, ss(t, 2.5, 6.6)) : 0; if (t > 7.4 && t < 10.9) say("Where was I?", "q", -0.75, 0.72, 2.4, ss(t, 7.4, 7.65) * (1 - ss(t, 10.6, 10.9))); },
    wait(t) { A.tgrip = 1; A.toff = 30; A.tcut = 0; for (const k in P) P[k].tg.lit = k === "ben" ? 1 : 0.25; const [x, y] = above("ben"), n = Math.floor(t * 1.6) % 4; P.ben.tg.talk = t % 5 < 1.2 ? 1 : 0; say("Why 6 pods?", "q", x + 0.5, y + 0.35, ZF, 0.8); if (n) say("· · ·".slice(0, n * 2 - 1).padEnd(5, " "), "q", x - 1.2, y - 2.1, ZF, 0.7); },
    asleep(t) { A.tgrip = 1; A.toff = 30; for (const k in P) P[k].tg.lit = 0.2; st.tLoose = 1; },
    ask(t) { const s = [["Why 6 pods?", "The sale opens at 6 am", "ben"], ["Did the date move?", "Yes, to Friday", "priya"], ["Is export live?", "For 20% so far", "tom"]][st.ask]; for (const k in P) P[k].tg.lit = k === s[2] ? 1 : 0.5; reply(...s, t); },
    back(t) { t %= 9; A.tgrip = 1 - ss(t, 1.8, 3.4); A.toff = t > 8.4 ? 30 : lerp(30, 0, ss(t, 1.6, 6)); if (t > 0.2 && t < 2) say("Where was I?", "q", -0.75, 0.72, 2.4, ss(t, 0.2, 0.45) * (1 - ss(t, 1.8, 2))); },
    skill() { A.tcut = 0; st.tSkill = 1; for (const k in P) P[k].tg.lit = k === "mei" || (k === "priya" && st.skill) ? 1 : 0.62; },
    doc(t) { A.tcut = 0; st.tDoc = ss(t, 0.3, 1.3); }, privacy() { A.tcut = 0; P.priya.tg.shade = 1; st.tLoose = 1; }, host() {}, join() {}
  };

  /* ---- camera ---- */
  const view = { x: 0, y: -1.9, z: 0, h: 7.6, yaw: 0, pitch: 0, fx: 0.5, fy: 0.5, side: 0, low: 0 }, KEYS = Object.keys(view); let W = 1, Hh = 1, snap = true, act = "", t0 = null, px = 0, py = 0, sx = 0, sy = 0;
  const api = { view, st, lost: 0, big: 1.1, narrow: false, dpr: Math.min(devicePixelRatio || 1, 1.5), size(w, h) { W = w; Hh = h; api.dpr = Math.min(api.dpr, Math.max(1, Math.sqrt(2.3e6 / (w * h)))); api.narrow = w < 900; api.big = w < 900 ? 0.82 : 1.05; gl.setPixelRatio(api.dpr); gl.setSize(w, h, false); ink.size(w, h, api.dpr); }, restart() { t0 = null; }, pointer(x, y) { px = x; py = y; },
    frame(now, dt, shot, name, still) {
      if (name !== act || t0 === null) { act = name; t0 = now; } const t = still ? { hero: st.with ? 5 : 9, back: 6, ask: 5, doc: 3 }[name] ?? 2 : now - t0, E = r => still || snap ? 1 : 1 - Math.exp(-dt * r);
      for (const k of KEYS) view[k] += (shot[k] - view[k]) * E(4.5); sx += (px - sx) * E(3); sy += (py - sy) * E(3);
      reset(); ACTS[name](t);
      A.grip += (A.tgrip - A.grip) * E(4.2); A.jolt += (A.tjolt - A.jolt) * E(12); A.off += (A.toff - A.off) * E(name === "hero" && !A.toff ? 2 : 7);
      const g = ss(A.grip, 0, 1), p = { both }; for (const k in GRIP) p[k] = lerp(CALM[k], GRIP[k], g); p.both = { ...both, pole: [lerp(3.6, 3.2, g), -7, 4] }; p.head += A.jolt * 0.05; p.lean += still ? 0 : Math.sin(now * 1.5) * 0.008 * (1 + g); p.tilt += sx * -0.02;
      tm.value = still ? 0 : now;
      // faces: a frown that deepens when a question lands, eyes that follow the visitor, blinks
      const bl = (o, per) => { const u = (now + o) % per; return still ? 0 : Math.max(0, 1 - Math.abs(u - 0.09) / 0.09); };
      man.face.set(g * (0.72 + 0.28 * clamp(A.jolt)), 1 - g, bl(0, 4.3)); p.eyeX = clamp(sx * 0.35 - p.turn * 0.8, -0.45, 0.45); p.eyeY = clamp(sy * 0.16 - p.head * 0.5 - p.lean * 0.45, -0.32, 0.2);
      man.pose(p, still ? 0 : g * (Math.sin(now * 2.3) * 0.5 + Math.sin(now * 23) * 0.10 * A.jolt) + (1 - g) * Math.sin(now * 0.8) * 0.6); L.calm.value = 1 - g;
      A.cut += (A.tcut - A.cut) * E(3.5);
      for (const [i, r] of trains.entries()) { r.u.cut.value = A.cut > 0.985 ? 99 : A.cut * r.run; if (!still) r.u.move.value -= dt * lerp(0.62, 0.12, clamp(A.off / 20)) * (i < 2 ? 1 : 0.8); r.u.time.value = still ? 0 : now; r.u.jolt.value = A.jolt; r.u.off.value = A.off - 0.5; }
      for (const q of Object.values(P)) { const d = q.tg; q.lit.value += (d.lit - q.lit.value) * E(6); q.shade += (d.shade - q.shade) * E(4); lits.value[q.i] = q.lit.value; q.mats.forEach(u => { u.keyAmt.value = 0.12 + 0.95 * q.lit.value; u.rimAmt.value = 0.2 + 0.8 * q.lit.value; u.fill.value = 0.05 + 0.12 * q.lit.value; }); q.talk = (q.talk || 0) + ((d.talk || 0) - (q.talk || 0)) * E(9); q.face.set(0.25 + 0.75 * clamp(q.talk + 0.3), still ? q.talk * 0.6 : q.talk * (0.45 + 0.45 * Math.sin(now * 13 + q.i) * Math.sin(now * 5.3)), bl(q.i * 1.3 + 0.8, 3.7 + q.i * 0.4)); q.group.rotation.y = (q.x < 0 ? 0.42 : -0.42) + (still ? 0 : Math.sin(now * 0.9 + q.i * 2) * 0.05); q.blind.visible = q.shade > 0.01; q.blind.scale.y = Math.max(0.001, q.shade); q.blind.position.y = q.y + WIN / 2 * (1 - q.shade); }
      st.loose += (st.tLoose - st.loose) * E(4); if (st.tLoose) st.lk = name; const pr = st.lk === "privacy"; for (const [o, on] of [[reason, !pr], [decision, pr]]) { o.m.visible = on && st.loose > 0.02; o.m.material.uniforms.show.value = st.loose * 1.02; }
      reason.m.position.set(0.02, 0.5 + (still ? 0 : Math.sin(now * 1.3) * 0.04), 1.6); reason.m.scale.setScalar(0.42); decision.m.position.set(SEAT.priya[0], SEAT.priya[1], WALL + 1); decision.m.scale.setScalar(0.8);
      st.skillT += ((st.skill ? 1 : 0) - st.skillT) * E(3); st.sk = (st.sk ?? 0) + (st.tSkill - (st.sk ?? 0)) * E(5); skill.m.visible = st.sk > 0.02; skill.m.material.uniforms.show.value = st.sk * 1.02; skill.m.position.set(lerp(SEAT.mei[0], SEAT.priya[0] + 0.5, st.skillT), SEAT.mei[1] + 1.55 + Math.sin(st.skillT * 3.14) * 0.5, WALL + 1); skill.m.scale.setScalar(0.72);
      st.doc += (st.tDoc - st.doc) * E(5); page.visible = st.doc > 0.02;  page.position.set(SEAT.priya[0], lerp(-4, 1, st.doc), WALL + 1.2); page.rotation.z = (1 - st.doc) * 0.4 - 0.03; page.scale.setScalar(0.72);
      const dist = view.h / 2 / Math.tan(cam.fov * Math.PI / 360), ya = view.yaw + sx * 0.075, pi = view.pitch - sy * 0.035, bob = still ? 0 : Math.sin(now * 1.9) * 0.02 + Math.sin(now * 3.7) * 0.008; snap = false; for (const k in names) names[k].visible = !api.narrow && (name === "wait" || name === "skill" || name === "privacy" || (name === "doc" && st.doc < 0.5)); cup.visible = !api.narrow || name === "host"; api.lost = name === "hero" && !st.with ? clamp((A.off - 3) / 20) : 0;
      cam.aspect = W / Hh; cam.position.set(view.x + Math.sin(ya) * Math.cos(pi) * dist, view.y + Math.sin(pi) * dist + bob, view.z + Math.cos(ya) * Math.cos(pi) * dist); cam.lookAt(view.x, view.y + bob, view.z); cam.setViewOffset(W, Hh, (0.5 - view.fx) * W, (0.5 - view.fy) * Hh, W, Hh);
      ink.U.side.value = view.side; ink.U.low.value = view.low; if (!still) ink.U.seed.value = Math.floor(now * 7) % 8;
      ink.render(scene, cam, s => { L.pass.value = s ? 1 : 0; L.shadow.value = s ? ink.none : ink.light.textures[1]; });
    } };
  await blueReady; await ink.warm(scene, cam);
  const maps = new Set(); scene.traverse(o => { for (const u of Object.values(o.material?.uniforms ?? {})) if (u.value?.isTexture && !u.value.isRenderTargetTexture && u.value.image) maps.add(u.value); });
  for (const t of maps) { await pause(); gl.initTexture(t); }
  await pause();
  return api;
}
