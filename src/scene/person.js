// A rigged person: loads the parts, poses arms, head, eyes and face, and shades photo detail for the ink print.
import * as T from "three";
import { OUT, blue } from "./ink.js";
const V3 = T.Vector3, Q = T.Quaternion;
const LOOK = { skin: 1, cloth: 1, hair: 1, glass: 0.1, strand: 1 };
// brightness, surface direction and cut-out arrive as grey pictures and are joined into one texture
const grey = new T.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); grey.needsUpdate = true;
export const SHADOW = `float lit(vec3 N){vec2 uv=ls.xy*.5+.5;if(any(lessThan(uv,vec2(.01)))||any(greaterThan(uv,vec2(.99))))return 1.;float z=ls.z,s=0.,a=6.283*texture2D(blue,(floor(gl_FragCoord.xy)+.5)/128.).r;for(int i=0;i<12;i++){float r=sqrt((float(i)+.5)/12.)*SOFT/2048.*2.,q=a+float(i)*2.4;float d=texture2D(shadow,uv+vec2(cos(q),sin(q))*r).z;s+=d<.01||z<d+.085?1.:0.;}return s/12.;}`;
function texture({ size, data }) { const t = new T.DataTexture(data, size, size, T.RGBAFormat); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.needsUpdate = true; return { value: t }; }
export function inkMaterial(L, { kind = "skin", map = { value: grey }, skinned = false, id = 0.3, gain = 1, face = null } = {}) {
  return new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, uniforms: { ...L, map, blue: { value: blue }, face: face || { value: new V3() }, gain: { value: LOOK[kind] * gain }, id: { value: id } },
    defines: { HAIR: +(kind === "hair"), STRAND: +(kind === "strand"), SKINTONE: +(kind === "skin"), CLOTH: +(kind === "cloth"), GLASS: +(kind === "glass"), ...(skinned ? { RIG: 1 } : {}), ...(face ? { FACE: 1 } : {}) },
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      #ifdef FACE
      attribute vec3 d0,d1,d2,n0,n1,n2;attribute float eye;uniform vec3 face;
      #endif
      #if STRAND==1
      attribute vec3 along;varying vec3 wt;
      #endif
      uniform mat4 lightM;varying vec2 vu;varying vec3 wn,wp,ls;varying float vz,ve;
      void main(){vu=uv;ve=0.;vec3 transformed=position;vec3 objectNormal=normal;
      #if HAIR==1
      objectNormal=normalize(mix(normal,normalize(position-vec3(0.,-1.15,.35)),1.)); // strands shade as one rounded shape
      #endif
      #ifdef FACE
      transformed+=d0*face.x+d1*face.y+d2*face.z;objectNormal=normalize(objectNormal+n0*face.x+n1*face.y+n2*face.z);ve=eye;
      #endif
      #ifdef RIG
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <skinning_vertex>
      #endif
      vec4 W=modelMatrix*vec4(transformed,1.);wp=W.xyz;
      #if STRAND==1
      wt=normalize(mat3(modelMatrix)*along);
      #endif
      wn=normalize(mat3(modelMatrix)*objectNormal);vec4 m=viewMatrix*W;vz=-m.z;ls=(lightM*W).xyz;gl_Position=projectionMatrix*m;
      #if HAIR==1
      vec4 near=projectionMatrix*vec4(m.xy,m.z+.14,1.);gl_Position.z=near.z/near.w*gl_Position.w; // the scalp never pokes through the hair
      #endif
      }`,
    fragmentShader: `${OUT}
      uniform sampler2D map,blue,shadow;uniform vec3 keyDir,rimDir;uniform float gain,id,pass,keyAmt,rimAmt,fill;varying vec2 vu;varying vec3 wn,wp,ls;varying float ve;
      #if STRAND==1
      varying vec3 wt;
      #endif
      #define SOFT 3.4
      ${SHADOW}
      void main(){vec3 N=normalize(wn);if(!gl_FrontFacing&&HAIR==0&&STRAND==0)N=-N;vec3 G=N,V=normalize(cameraPosition-wp);vec4 t=texture2D(map,vu);
      #if HAIR==1
        if(t.a<.30+.35*texture2D(blue,(floor(gl_FragCoord.xy)+.5)/128.).r)discard;
      #endif
      if(pass>.5){put(0.,0.,0.,0.,N);return;}
      #if HAIR==0 && GLASS==0 && STRAND==0
        // skin, cloth weave and folds from the photo scan
        vec3 q0=dFdx(wp),q1=dFdy(wp);vec2 s0=dFdx(vu),s1=dFdy(vu);vec3 c1=cross(q1,N),c0=cross(N,q0),tx=c1*s0.x+c0*s1.x,ty=c1*s0.y+c0*s1.y;float iv=inversesqrt(max(max(dot(tx,tx),dot(ty,ty)),1e-20));vec2 nm=(t.gb*2.-1.)*(1.-ve);N=normalize(tx*iv*nm.x+ty*iv*nm.y*-1.+N*sqrt(max(.05,1.-dot(nm,nm))));
      #endif
      float Lm=t.r;
      #if SKINTONE==1
        Lm=pow(Lm,1.25)*1.75;
      #elif CLOTH==1
        Lm=.30+1.15*Lm;
      #elif HAIR==1
        Lm=.20+1.1*Lm;
      #else
        Lm=.35;
      #endif
      float sh=HAIR==1?1.:lit(G),kd=dot(N,keyDir),k=smoothstep(-.12,1.,kd)*max(0.,kd*.8+.2)*sh*keyAmt,r=pow(max(dot(N,rimDir),0.),1.1)*rimAmt,fr=pow(1.-max(dot(G,V),0.),2.5);
      #if STRAND==1
        // each strand: vu.x = how grey it is, vu.y = root to tip
        vec3 T=normalize(wt),hh=normalize(keyDir+V);float th=dot(T,hh),st=pow(max(0.,1.-th*th),18.);Lm=vu.x*mix(.30,1.15,smoothstep(0.,.55,vu.y));k=k*.75+st*sh*.35*max(0.,kd*.6+.4)*keyAmt;
      #endif
      vec3 Hv=normalize(keyDir+V);float sp=pow(max(dot(N,Hv),0.),SKINTONE==1?mix(26.,160.,ve):GLASS==1?60.:14.)*sh*keyAmt;
      float amb=fill*(.62+.38*N.y),tone=Lm*gain*(k*1.05+amb);
      #if SKINTONE==1
        tone+=sp*mix(.16,1.1,ve);
      #elif GLASS==1
        tone+=sp*.8+fr*.25;
      #elif STRAND==1
        tone+=0.;
      #elif HAIR==1
        tone+=sp*.5*t.r;
      #endif
      float rim=(r*.85+fr*.22*rimAmt)*mix(.45,1.,clamp(Lm,0.,1.));
      #if SKINTONE==1
        rim*=smoothstep(.02,.45,Lm)*mix(1.,mix(.12,1.,sh),smoothstep(-.05,.18,kd)); // no edge light under a fringe, inside the mouth or on cropped hair
      #endif
      float open_=SKINTONE==1?smoothstep(-.12,1.,kd)*max(0.,kd*.8+.2)*keyAmt:k;float ivory=smoothstep(-.05,.10,(open_*1.05+sp*.5)*Lm*gain-rim*.62-amb*.10); // on skin a cast shadow darkens, it does not change the ink
      #if HAIR==1
        ivory=smoothstep(-.10,.25,kd*.9-r*1.1);
      #elif STRAND==1
        ivory=smoothstep(-.05,.22,kd*.9+.12-r*1.1);
      #endif
      #if CLOTH==1
        ivory*=.0;tone*=.82;
      #endif
      put(tone+rim,ivory,0.,id,normalize(mat3(viewMatrix)*G));}` });
}
export function loadPerson(data, L, gains = {}) {
  const face = { value: new V3() }; // how much of each expression: frown or ask, calm or talk, blink
  const group = new T.Group(), rig = !!data.bones, bones = [], rest = {};
  if (rig) { data.bones.forEach((b, i) => { const o = new T.Bone(); o.name = b.n; const p = b.p < 0 ? null : data.bones[b.p]; o.position.set(...b.h.map((x, k) => x - (p ? p.h[k] : 0))); if (p) bones[b.p].add(o); else group.add(o); bones.push(o); rest[b.n] = { o, h: new V3(...b.h), t: new V3(...b.t) }; }); group.updateMatrixWorld(true); }
  const skeleton = rig ? new T.Skeleton(bones) : null, meshes = {};
  const at = (a, n, norm = false) => new T.BufferAttribute(a, n, norm);
  data.parts.forEach((p, n) => {
    const g = new T.BufferGeometry(); g.setAttribute("position", at(p.position, 3)); g.setAttribute("normal", at(p.normal, 3)); g.setAttribute("uv", at(p.uv, 2, true)); g.setIndex(at(p.index, 1));
    if (p.d) { p.d.forEach((d, k) => { g.setAttribute("d" + k, at(d, 3)); g.setAttribute("n" + k, at(p.n[k], 3)); }); g.setAttribute("eye", at(p.eye, 1)); }
    g.setAttribute("skinIndex", at(p.skinIndex, 4)); g.setAttribute("skinWeight", at(p.skinWeight, 4, true));
    const mat = inkMaterial(L, { kind: p.name, map: texture(p.map), skinned: rig, id: 0.2 + n * 0.08, gain: (gains[p.name] || 1), face: p.d ? face : null }), m = rig ? new T.SkinnedMesh(g, mat) : new T.Mesh(g, mat);
    if (rig) m.bind(skeleton, new T.Matrix4()); m.frustumCulled = false; m.layers.enable(1); group.add(m); meshes[p.name] = m;
  });
  // hair and beard ribbons, grown in the background thread
  if (data.strand) { const h = data.strand, g = new T.BufferGeometry(), zero = at(new Float32Array(h.position.length), 3);
    g.setAttribute("position", at(h.position, 3)); g.setAttribute("normal", at(h.normal, 3)); g.setAttribute("uv", at(h.uv, 2)); g.setAttribute("along", at(h.along, 3)); h.d.forEach((d, j) => { g.setAttribute("d" + j, at(d, 3)); g.setAttribute("n" + j, zero); }); g.setAttribute("eye", at(new Float32Array(h.position.length / 3), 1)); g.setIndex(at(h.index, 1));
    const m = new T.Mesh(g, inkMaterial(L, { kind: "strand", id: 0.5, face })), H = rest.head; m.position.copy(H.h).negate(); m.frustumCulled = false; m.layers.enable(1); H.o.add(m); meshes.strand = m; }
  const api = { group, meshes, rest, face: face.value, bone: n => rest[n].o };
  if (!rig) return api;
  /* ---- posing ---- */
  const B = n => rest[n].o, wp = o => o.getWorldPosition(new V3()), inv = new Q(), GQ = new Q();
  const setWorld = (o, q) => { o.parent.getWorldQuaternion(inv).invert(); o.quaternion.copy(inv.multiply(q)); o.updateMatrixWorld(true); };
  const basis = (f, n) => { const y = f.clone().normalize(), z = n.clone().addScaledVector(y, -n.dot(y)).normalize(), x = new V3().crossVectors(y, z); return new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); };
  const S = { L: 1, R: -1 }, hand = {};
  for (const s of ["L", "R"]) { const w = rest["wrist." + s].h, f = rest["finger3-1." + s].h.clone().sub(w), side = rest["finger2-1." + s].h.clone().sub(rest["finger5-1." + s].h), n = new V3().crossVectors(f, side).multiplyScalar(S[s]).normalize(); hand[s] = { q: basis(f, n).invert(), curl: new V3().crossVectors(f, n).normalize() }; }
  const e = (x, y, z) => new Q().setFromEuler(new T.Euler(x, y, z, "YXZ"));
  // pose: lean/neck/head are angles; hands are given relative to the head ("h") or the body ("b")
  api.pose = (p, sway = 0) => {
    group.getWorldQuaternion(GQ);
    for (const n of ["spine04", "spine03", "spine01"]) B(n).quaternion.copy(e(p.lean / 3, p.twist / 3, 0));
    B("neck01").quaternion.copy(e(p.neck, 0, 0));
    B("head").quaternion.copy(e(p.head + sway * 0.02, p.turn + sway * 0.05, p.tilt + sway * 0.03));
    for (const s of ["L", "R"]) B("eye." + s).quaternion.copy(e(p.eyeY || 0, p.eyeX || 0, 0));
    for (const s of ["L", "R"]) { B("clavicle." + s).quaternion.copy(e(0, 0, S[s] * p.shrug)); }
    group.updateMatrixWorld(true); const H = B("head"), hq = H.getWorldQuaternion(new Q());
    for (const s of ["L", "R"]) { const P = p[s] || p.both, m = S[s], flip = a => new V3(a[0] * m, a[1], a[2]);
      const mix = (k) => { const w = P.w; const hp = H.localToWorld(flip(P[k]).sub(rest.head.h)); return hp; };
      const body = a => group.localToWorld(flip(a));
      const tgt = mix("h").lerp(body(P.b), p.down), fd = flip(P.hf).applyQuaternion(hq).lerp(flip(P.bf).applyQuaternion(GQ), p.down), fn = flip(P.hn).applyQuaternion(hq).lerp(flip(P.bn).applyQuaternion(GQ), p.down), pole = body(P.pole);
      const u = B("upperarm01." + s), sh = wp(u), l1 = rest["lowerarm01." + s].h.distanceTo(rest["upperarm01." + s].h), l2 = rest["wrist." + s].h.distanceTo(rest["lowerarm01." + s].h);
      const d = tgt.clone().sub(sh), D = Math.min(d.length(), (l1 + l2) * 0.995); d.normalize(); const ca = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), h = l1 * Math.sqrt(Math.max(0, 1 - ca * ca)), up = pole.sub(sh); up.addScaledVector(d, -up.dot(d)).normalize();
      const el = sh.clone().addScaledVector(d, l1 * ca).addScaledVector(up, h), wr = sh.clone().addScaledVector(d, D);
      const aim = (o, a, b, dir) => { const r = b.clone().sub(a).normalize(); setWorld(o, new Q().setFromUnitVectors(r.applyQuaternion(GQ), dir.clone().normalize()).multiply(GQ)); };
      aim(u, rest["upperarm01." + s].h, rest["lowerarm01." + s].h, el.clone().sub(sh)); aim(B("lowerarm01." + s), rest["lowerarm01." + s].h, rest["wrist." + s].h, wr.clone().sub(el));
      const want = basis(fd, fn).multiply(hand[s].q), w = B("wrist." + s), la = B("lowerarm02." + s); la.quaternion.identity(); la.updateMatrixWorld(true);
      // share the turn of the hand with the forearm
      const ax = rest["wrist." + s].h.clone().sub(rest["lowerarm01." + s].h).normalize(), rel = la.getWorldQuaternion(new Q()).invert().multiply(want), pr = ax.clone().multiplyScalar(new V3(rel.x, rel.y, rel.z).dot(ax)), tw = new Q(pr.x, pr.y, pr.z, rel.w).normalize(); if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w);
      la.quaternion.slerpQuaternions(new Q(), tw, 0.6); la.updateMatrixWorld(true); setWorld(w, want);
      for (let f = 1; f <= 5; f++) for (let j = 1; j <= 3; j++) { const b = rest[`finger${f}-${j}.${s}`]; if (!b) continue; const c = f === 1 ? P.thumb * 0.5 : P.curl * (0.8 + 0.1 * f) * (j === 1 ? P.knuckle ?? 0.7 : 1), dir = b.t.clone().sub(b.h).normalize(), axis = f === 1 ? new V3().crossVectors(dir, hand[s].curl).normalize() : hand[s].curl; b.o.quaternion.setFromAxisAngle(axis, c); if (j === 1 && f > 1) b.o.quaternion.multiply(new Q().setFromAxisAngle(new V3().crossVectors(hand[s].curl, dir).normalize(), (f - 3.4) * (P.spread || 0) * m)); }
    }
    group.updateMatrixWorld(true);
  };
  return api;
}
