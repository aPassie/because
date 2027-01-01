// The page: camera per section, buttons, the train menu, and bringing in the 3D scene without holding anything up.
import { SEAT, WALL } from "../scene/layout.js";
import { QA } from "../site";

type World = Awaited<ReturnType<(typeof import("../scene/world.js"))["createWorld"]>>;
type View = { x: number; y: number; z: number; h: number; yaw: number; pitch: number; fx: number; fy: number; side: number; low: number };
type Act = "hero" | "wait" | "asleep" | "ask" | "back" | "skill" | "doc" | "privacy" | "host" | "join";

const $ = <E extends Element = HTMLElement>(s: string) => document.querySelector<E>(s)!, $$ = <E extends Element = HTMLElement>(s: string) => [...document.querySelectorAll<E>(s)];
const calm = matchMedia("(prefers-reduced-motion:reduce)");
let world: World | undefined, still = calm.matches;

/* Where the camera looks in each section. h = how much you see, fx/fy = where that point sits on the screen, side/low = ink behind the words. */
function shots(w: number, h: number): Record<Act, View> {
  const wide = w >= 900, tall = h / w, base = { x: 0, y: -1.9, z: 0, yaw: 0, pitch: 0 }, n = (v: number) => v * tall, which = world?.st.ask ?? 0;
  const S = (o: Partial<View>, m: Partial<View>): View => wide ? { ...base, h: 7.6, fx: 0.7, fy: 0.5, side: 1, low: 0, ...o } : { ...base, yaw: o.yaw ?? 0, h: Math.max(9.5, 5.4 * tall), fx: 0.5, fy: 0.37, side: 0, low: 1, ...m };
  const win = (a: keyof typeof SEAT, b = a) => ({ x: (SEAT[a][0]! + SEAT[b][0]!) / 2, y: SEAT[a][1]! - 0.1, z: WALL });
  return {
    hero: S({ h: 7.9, y: -1.6, fx: 0.7, side: 1.06 }, { h: w > 600 ? 13 : Math.max(11, n(6)), fy: w > 600 ? 0.44 : 0.4 }),
    wait: S({ ...win("ben"), h: 5.9, yaw: 0.22, fx: 0.72, fy: 0.54, side: 1.3 }, { ...win("ben"), h: n(4.4), fy: 0.35 }),
    asleep: S({ y: -1.2, z: 1.2, h: 4.7, yaw: -0.24, fx: 0.7 }, { y: -0.95, z: 1.2, h: n(3.5), fy: 0.36 }),
    ask: S({ h: 9.2, y: -0.9, x: which === 2 ? -2.8 : 0, fx: which === 2 ? 0.68 : 0.72, fy: 0.5, side: which === 2 ? 1.1 : 1.2 }, { x: [-2.3, 2.3, -5][which]!, y: -0.6, h: Math.max(13, n(8.2)), fy: 0.25, low: 1.7 }),
    back: S({ h: 8, y: -1.25, yaw: -0.16, fx: 0.72, side: 1.5 }, {}),
    skill: S({ ...win("priya", "mei"), h: 7.6, yaw: -0.12, fx: 0.66, fy: 0.45, side: 1 }, { ...win("priya", "mei"), h: n(8), fy: 0.3 }),
    doc: S({ ...win("priya"), h: 5.4, yaw: -0.2, fx: 0.71 }, { ...win("priya"), h: n(4.3), fy: 0.34 }),
    privacy: S({ ...win("priya"), h: 5, yaw: 0.16, fx: 0.74 }, { ...win("priya"), h: n(5.4), fy: 0.19, low: 1.8 }),
    host: S({ h: 12.5, y: -0.4, yaw: 0.2, fx: 0.69, fy: 0.5, side: 1.25 }, { h: Math.max(15, n(8)), y: -0.4, fy: h < 780 ? 0.17 : 0.22, low: 1.9 }),
    join: S({ h: 7.2, y: -1.35, yaw: 0.12, fx: 0.71 }, { h: Math.max(10.5, n(5.6)), y: -1.5, fy: 0.3, low: 1.35 })
  };
}

const secs = $$("main section"), copies = secs.map(s => s.querySelector<HTMLElement>(".copy")!);
let W = 0, H = 0, now = 0, last = 0, dirty = true, slow = 0;
function size() { const r = $("#world").getBoundingClientRect(); W = r.width; H = r.height; world!.size(W, H); dirty = true; }

function place(): [Act, View] {
  const vh = innerHeight, m = vh / 2, all = shots(W, H), c = secs.map(s => { const r = s.getBoundingClientRect(); return [r.top, r.bottom] as const; });
  copies.forEach((el, i) => {
    const r = el.getBoundingClientRect(), end = i === secs.length - 1; let o = 1;
    if (r.top < 40 && !end) o = Math.min(1, Math.max(0, r.height > vh * 0.8 ? (r.bottom - 160) / 160 : (r.top + 90) / 130));
    if (r.top > vh * 0.85 && i && !end) o = Math.min(o, Math.max(0, (vh * 1.03 - r.top) / (vh * 0.18)));
    el.style.opacity = `${o}`; el.classList.toggle("off", o < 0.15);
  });
  let i = c.findIndex(([, b]) => b > m); if (i < 0) i = secs.length - 1;
  const name = (k: number) => secs[k]!.dataset.act as Act, act = name(i), A = all[act], zone = vh * 0.34, ease = (t: number) => t * t * (3 - 2 * t);
  const mix = (a: View, b: View, t: number) => Object.fromEntries((Object.keys(a) as (keyof View)[]).map(k => [k, a[k] + (b[k] - a[k]) * t])) as View;
  const [top, bottom] = c[i]!;
  if (i < secs.length - 1 && bottom - m < zone) return [act, mix(A, all[name(i + 1)], ease(0.5 - (bottom - m) / zone / 2))];
  if (i && m - top < zone) return [act, mix(all[name(i - 1)], A, ease(0.5 + (m - top) / zone / 2))];
  return [act, A];
}

function tick(ms: number) {
  requestAnimationFrame(tick); const raw = (ms - last) / 1000; last = ms; if (document.hidden || !world) return; const dt = Math.min(raw, 0.05);
  if (still) { if (!dirty) return; dirty = false; } else now += dt;
  // if this device struggles, draw fewer pixels instead of dropping frames (before drawing: a resize wipes the picture)
  if (!still && raw < 0.2) { slow = slow * 0.95 + (raw > 0.022 ? 0.05 : 0); if (slow > 0.3 && world.dpr > 0.75) { world.dpr = Math.max(0.75, world.dpr * 0.88); size(); slow = 0; } }
  run(dt); const [act, shot] = place(); world.frame(now, dt, shot, act, still); crumble(still ? 0 : world.lost);
}

/* example questions */
const press = (all: HTMLElement[], on: HTMLElement) => all.forEach(b => b.setAttribute("aria-pressed", `${b === on}`));
function ask(i: number) { const { q, a, more } = QA[i]!; const put = (tag: string, text: string) => Object.assign(document.createElement(tag), { textContent: text }); $("#qa").replaceChildren(put("small", q), put("strong", a), put("span", more)); if (world) { world.st.ask = i; world.restart(); } dirty = true; }
let asked = 0; $$("[data-ask]").forEach((b, i, all) => b.onclick = () => { press(all, b); ask(asked = i); });

const lever = $("#lever"), skill = $("#skill"), stop = $("#motion"), on = (e: Element, k: string) => e.getAttribute(k) === "true";
lever.onclick = () => { const v = !on(lever, "aria-checked"); lever.setAttribute("aria-checked", `${v}`); if (world) { world.st.with = v; world.restart(); } dirty = true; };
skill.onclick = () => { const v = !on(skill, "aria-pressed"); skill.setAttribute("aria-pressed", `${v}`); skill.textContent = v ? "Added to Priya’s agent" : "Add Mei’s skill"; if (world) world.st.skill = v; dirty = true; };
$("#copy").onclick = async () => { const b = $("#copy"); try { await navigator.clipboard.writeText($("#rule").textContent!); b.textContent = "Copied"; } catch { b.textContent = "Couldn’t copy"; } setTimeout(() => b.textContent = "Copy the rule", 2200); };
function motion() { stop.textContent = still ? "Start the train" : "Stop the train"; dirty = true; }
stop.onclick = () => { still = !still; motion(); }; calm.onchange = e => { still = e.matches; motion(); };

/* the train at the bottom: every carriage is a link, and it travels as you scroll */
const train = $("#train div"), cars = $$<HTMLAnchorElement>("#train a"), stops = cars.map(a => $(a.getAttribute("href")!)); let tx: number | null = null;
function run(dt: number) {
  const room = innerWidth - train.offsetWidth, max = document.documentElement.scrollHeight - innerHeight, y = scrollY; let i = 0;
  stops.forEach((s, k) => { if (y >= Math.min(max, s.offsetTop) - innerHeight * 0.5) i = k; });
  cars.forEach((c, k) => k === i ? c.setAttribute("aria-current", "true") : c.removeAttribute("aria-current"));
  // wide screens: it crosses the page. Narrow screens: the carriage you are in stays in view.
  const c = cars[i]!, to = room > 0 ? 16 + (room - 32) * (1 - y / Math.max(1, max)) : Math.min(8, Math.max(room - 8, innerWidth / 2 - c.offsetLeft - c.offsetWidth / 2));
  tx = tx === null || still ? to : tx + (to - tx) * (1 - Math.exp(-dt * 6)); train.style.transform = `translate3d(${tx}px,0,0)`;
}

/* the headline crumbles with his thoughts */
const words = $("#thought"), edge = $<SVGElement>("#gone feColorMatrix"); let crumb = -1;
function crumble(v: number) { const q = Math.round(v * 24) / 24; if (q === crumb) return; crumb = q; words.style.filter = q ? "url(#gone)" : ""; edge.setAttribute("values", `0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  9 0 0 0 ${(1.2 - q * 5.2).toFixed(2)}`); }

/* the page works before, and without, the 3D scene */
const plain = () => { if (!world) run(1); };
motion(); plain(); addEventListener("scroll", () => { dirty = true; plain(); }, { passive: true }); addEventListener("resize", () => world ? size() : plain());
const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

if (!saving) try {
  // the scene's code, the people and the lettering download side by side
  const [{ createWorld }, people] = await Promise.all([import("../scene/world.js"), import("../scene/people").then(m => m.loadPeople()), document.fonts.load(`600 40px ${getComputedStyle(document.body).fontFamily}`).catch(() => {})]);
  world = await createWorld($<HTMLCanvasElement>("#world"), people as never);
  Object.assign(world.st, { ask: asked, with: on(lever, "aria-checked"), skill: on(skill, "aria-pressed") }); size();
  if (matchMedia("(hover:hover)").matches) document.addEventListener("pointermove", (e: PointerEvent) => world!.pointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1), { passive: true });
  requestAnimationFrame(t => { last = t; tick(t); document.documentElement.classList.add("live"); });
} catch (err) { console.warn("The 3D scene is not available, showing the still picture.", err); }
