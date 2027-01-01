// Turns the exported people (JSON) into small binary files: reordered and meshopt-encoded geometry, gzip, then the photo textures.
// Usage: bun tools/pack-people.ts <folder with arun.json, ben.json ...>
import { MeshoptEncoder as E } from "meshoptimizer";
import { gzipSync } from "node:zlib";
import { readFileSync, writeFileSync } from "node:fs";

await E.ready;
const from = process.argv[2], raw = (s: string) => { const b = Buffer.from(s, "base64"); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
for (const id of ["arun", "ben", "priya", "tom", "mei"]) {
  const d = JSON.parse(readFileSync(`${from}/${id}.json`, "utf8")), geo: Uint8Array[] = [], tex: Uint8Array[] = []; let g = 0, x = 0, skin: Uint32Array | null = null;
  const put = (b: Uint8Array) => { const at = [g, b.length]; geo.push(b); g += b.length; return at; };
  const image = (s?: string) => { if (!s) return undefined; const b = Buffer.from(s.split(",")[1]!, "base64"), at = [x, b.length]; tex.push(b); x += b.length; return at; };
  // meshopt wants each vertex to be a multiple of 4 bytes, so 3-part values get a spare zero
  const attr = <T extends Int16Array | Int8Array | Uint16Array | Uint8Array>(a: T, n: number, order: Uint32Array | null) => {
    const count = a.length / n, bytes = a.BYTES_PER_ELEMENT, stride = Math.ceil((n * bytes) / 4) * 4, o = new (a.constructor as any)((count * stride) / bytes) as T, w = stride / bytes;
    for (let i = 0; i < count; i++) { const to = order ? order[i]! : i; for (let k = 0; k < n; k++) o[to * w + k] = a[i * n + k]!; }
    return { at: put(E.encodeVertexBuffer(new Uint8Array(o.buffer), count, stride)), count, stride };
  };
  const parts = d.parts.map((p: any) => {
    const index = Uint32Array.from(new Uint16Array(raw(p.i))), [remap, unique] = E.reorderMesh(index, true, true), count = new Int16Array(raw(p.p)).length / 3;
    if (unique !== count) { let next = unique; for (let i = 0; i < count; i++) if (remap[i] === 0xffffffff) remap[i] = next++; }
    if (p.name === "skin") skin = remap;
    return { name: p.name, count, index: { at: put(E.encodeIndexBuffer(new Uint8Array(index.buffer), index.length, 4)), count: index.length },
      p: attr(new Int16Array(raw(p.p)), 3, remap), nn: attr(new Int8Array(raw(p.nn)), 3, remap), uv: attr(new Uint16Array(raw(p.uv)), 2, remap), si: attr(new Uint8Array(raw(p.si)), 4, remap), sw: attr(new Uint8Array(raw(p.sw)), 4, remap),
      ...(p.m ? { m: p.m.map((s: string) => attr(new Int16Array(raw(s)), 3, remap)), mn: p.mn.map((s: string) => attr(new Int8Array(raw(s)), 3, remap)), e: attr(new Uint8Array(raw(p.e)), 1, remap) } : {}),
      L: image(p.L), X: image(p.X), Y: image(p.Y), A: image(p.A) };
  });
  let hair;
  if (d.hair) { // neighbouring strands next to each other pack better; the first 10500 are hair, the rest beard
    const h = d.hair, v = Uint16Array.from(new Uint16Array(raw(h.v)), i => skin![i]!), by = [...v.keys()].sort((a, b) => +(a >= 10500) - +(b >= 10500) || v[a]! - v[b]!), order = new Uint32Array(h.n); by.forEach((old, i) => order[old] = i);
    const ls = new Uint8Array(h.n * 4), l = new Uint8Array(raw(h.l)), s = new Uint8Array(raw(h.s)); for (let i = 0; i < h.n; i++) { ls[i * 4] = l[i]!; ls[i * 4 + 1] = s[i]!; ls[i * 4 + 2] = v[i]! & 255; ls[i * 4 + 3] = v[i]! >> 8; }
    hair = { count: h.n, p: attr(new Int16Array(raw(h.p)), 3, order), nn: attr(new Int8Array(raw(h.nn)), 3, order), d: attr(new Int8Array(raw(h.d)), 3, order), ls: attr(ls, 4, order) };
  }
  const packed = gzipSync(Buffer.concat(geo), { level: 9 }), head = Buffer.from(JSON.stringify({ id, bones: d.bones, parts, hair, geo: packed.length })), size = Buffer.alloc(4); size.writeUInt32LE(head.length);
  const out = Buffer.concat([size, head, packed, ...tex]); writeFileSync(`src/people/${id}.bin`, out);
  console.log(id, "geometry", Math.round(packed.length / 1024), "KB, textures", Math.round(x / 1024), "KB, file", Math.round(out.length / 1024), "KB");
}
