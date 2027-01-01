// Runs off the main thread: downloads one person, unpacks the geometry, and joins the photo pictures into ready-to-upload pixels.
import { MeshoptDecoder } from "meshoptimizer/decoder";

type At = [offset: number, length: number];
type Attr = { at: At; count: number; stride: number };
type Part = { name: string; count: number; index: { at: At; count: number }; p: Attr; nn: Attr; uv: Attr; si: Attr; sw: Attr; m?: Attr[]; mn?: Attr[]; e?: Attr; L: At; X?: At; Y?: At; A?: At };
type Head = { id: string; bones: unknown[]; parts: Part[]; hair?: { count: number; p: Attr; nn: Attr; d: Attr; ls: Attr }; geo: number };
const post = postMessage as (m: unknown, t?: Transferable[]) => void;

async function load(url: string) {
  const [res] = await Promise.all([fetch(url), MeshoptDecoder.ready]); if (!res.ok) throw new Error(`${res.status} for ${url}`);
  const buf = await res.arrayBuffer(), n = new DataView(buf).getUint32(0, true), head: Head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), start = 4 + n;
  const geo = new Uint8Array(await new Response(new Blob([new Uint8Array(buf, start, head.geo)]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const bytes = (a: Attr) => { const o = new Uint8Array(a.count * a.stride); MeshoptDecoder.decodeVertexBuffer(o, a.count, a.stride, geo.subarray(a.at[0], a.at[0] + a.at[1])); return o; };
  // small whole numbers back to real values, dropping the padding
  const real = (a: Attr, kind: typeof Int16Array | typeof Int8Array, n: number, k: number) => { const s = new kind(bytes(a).buffer), w = s.length / a.count, o = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let j = 0; j < n; j++) o[i * n + j] = s[i * w + j]! / k; return o; };
  const first = (b: Uint8Array) => Float32Array.from({ length: b.length / 4 }, (_, i) => b[i * 4]!);
  const picture = async (at?: At) => at && createImageBitmap(new Blob([new Uint8Array(buf, start + head.geo + at[0], at[1])], { type: "image/webp" }));
  // brightness, surface direction and cut-out arrive as grey pictures and become one texture, flipped for WebGL
  const pixels = async (p: Part) => {
    const all = await Promise.all([p.L, p.X, p.Y, p.A].map(picture)), size = all[0]!.width, c = new OffscreenCanvas(size, size), g = c.getContext("2d", { willReadFrequently: true })!, o = new Uint8Array(size * size * 4);
    g.imageSmoothingQuality = "high";
    all.forEach((im, ch) => { if (!im) { const v = ch === 3 ? 255 : 128; for (let i = ch; i < o.length; i += 4) o[i] = v; return; }
      g.drawImage(im, 0, 0, size, size); im.close(); const s = g.getImageData(0, 0, size, size).data; for (let r = 0; r < size; r++) { let a = r * size * 4, b = (size - 1 - r) * size * 4 + ch; for (let x = 0; x < size; x++, a += 4, b += 4) o[b] = s[a]!; } });
    return { size, data: o };
  };
  const parts = await Promise.all(head.parts.map(async p => {
    const index = new Uint32Array(p.index.count); MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer), p.index.count, 4, geo.subarray(p.index.at[0], p.index.at[0] + p.index.at[1]));
    return { name: p.name, index: p.count < 65536 ? new Uint16Array(index) : index, position: real(p.p, Int16Array, 3, 3000), normal: real(p.nn, Int8Array, 3, 127), uv: new Uint16Array(bytes(p.uv).buffer), skinIndex: bytes(p.si), skinWeight: bytes(p.sw),
      d: p.m?.map(a => real(a, Int16Array, 3, 3000)), n: p.mn?.map(a => real(a, Int8Array, 3, 63)), eye: p.e && first(bytes(p.e)), map: await pixels(p) };
  }));
  const skin = parts.find(p => p.name === "skin")!;
  return { id: head.id, bones: head.bones, parts, strand: head.hair && grow(head.hair, real, bytes, skin.d!) };
}

// hair and beard: thin ribbons rooted on the skin, moving with the face
function grow(h: NonNullable<Head["hair"]>, real: (a: Attr, kind: any, n: number, k: number) => Float32Array, bytes: (a: Attr) => Uint8Array, morph: Float32Array[]) {
  const K = 3, n = h.count, R = real(h.p, Int16Array, 3, 3000), N = real(h.nn, Int8Array, 3, 127), D = real(h.d, Int8Array, 3, 127), ls = bytes(h.ls), V = n * (K + 1) * 2;
  const position = new Float32Array(V * 3), normal = new Float32Array(V * 3), along = new Float32Array(V * 3), uv = new Float32Array(V * 2), d = morph.map(() => new Float32Array(V * 3)), index = new Uint32Array(n * K * 6); let v = 0, e = 0;
  for (let i = 0; i < n; i++) {
    const a = i * 3, nx = N[a]!, ny = N[a + 1]!, nz = N[a + 2]!, dx = D[a]!, dy = D[a + 1]!, dz = D[a + 2]!, head = i < 10500, len = ls[i * 4]! / 500, root = ls[i * 4 + 2]! | (ls[i * 4 + 3]! << 8), tw = (((i * 37) % 11) - 5) * 0.02, base = v;
    let wx = dy * nz - dz * ny, wy = dz * nx - dx * nz, wz = dx * ny - dy * nx; const l = Math.hypot(wx, wy, wz) || 1; wx /= l; wy /= l; wz /= l;
    for (let k = 0; k <= K; k++) {
      const t = k / K, fall = -len * (head ? 0.42 : 0.3) * t * t, side = len * tw * t * t, hw = (head ? 0.0085 : 0.0065) * (1 - t * 0.8);
      const x = R[a]! + dx * len * t + nx * fall + wx * side, y = R[a + 1]! + dy * len * t + ny * fall + wy * side, z = R[a + 2]! + dz * len * t + nz * fall + wz * side - (head && ny > 0.1 ? len * 0.5 * t * t : 0);
      for (const s of [-1, 1]) {
        position.set([x + wx * hw * s, y + wy * hw * s, z + wz * hw * s], v * 3); normal.set([nx, ny, nz], v * 3); along.set([dx, dy, dz], v * 3); uv[v * 2] = ls[i * 4 + 1]! / 255; uv[v * 2 + 1] = t;
        d.forEach((o, j) => { const m = morph[j]!; o[v * 3] = m[root * 3]!; o[v * 3 + 1] = m[root * 3 + 1]!; o[v * 3 + 2] = m[root * 3 + 2]!; }); v++;
      }
      if (k) { const q = base + k * 2; index.set([q - 2, q - 1, q, q - 1, q + 1, q], e); e += 6; }
    }
  }
  return { position, normal, along, uv, d, index };
}

const buffers = (o: unknown, out = new Set<ArrayBuffer>()): Set<ArrayBuffer> => { if (ArrayBuffer.isView(o)) out.add(o.buffer as ArrayBuffer); else if (o && typeof o === "object") Object.values(o).forEach(x => buffers(x, out)); return out; };
addEventListener("message", async (e: MessageEvent<{ id: string; url: string }>) => {
  try { const person = await load(e.data.url); post({ id: e.data.id, person }, [...buffers(person)]); }
  catch (err) { post({ id: e.data.id, error: String(err) }); }
});
