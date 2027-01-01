// Starts downloading everyone at once: Arun in one background thread, his colleagues in another.
import arun from "../people/arun.bin?url"; import ben from "../people/ben.bin?url"; import priya from "../people/priya.bin?url"; import tom from "../people/tom.bin?url"; import mei from "../people/mei.bin?url";

export function loadPeople(): Promise<Record<string, unknown>> {
  const start = (urls: Record<string, string>) => {
    const w = new Worker(new URL("./people.worker.ts", import.meta.url), { type: "module" }), left = new Set(Object.keys(urls)), got: [string, unknown][] = [];
    return new Promise<[string, unknown][]>((ok, no) => {
      w.onerror = e => no(new Error(e.message || "The background thread could not start"));
      w.onmessage = e => { if (e.data.error) { w.terminate(); return no(new Error(e.data.error)); } got.push([e.data.id, e.data.person]); left.delete(e.data.id); if (!left.size) { w.terminate(); ok(got); } };
      for (const [id, url] of Object.entries(urls)) w.postMessage({ id, url: new URL(url, location.href).href });
    });
  };
  return Promise.all([start({ arun }), start({ ben, priya, tom, mei })]).then(l => Object.fromEntries(l.flat()));
}
