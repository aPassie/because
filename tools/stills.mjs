// Photographs the scene for the pictures shown before the 3D loads, and the card for shared links.
// Usage: node tools/stills.mjs <address of a running build> (needs playwright-core and Chrome)
import { createRequire } from "node:module";
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("playwright-core"), url = process.argv[2];
const b = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist"] });
const shot = async (path, width, height, deviceScaleFactor, hide, wait, type) => {
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor });
  // freeze the scene shortly after it starts, before anyone asks a question
  if (!type) await p.addInitScript(() => { const raf = requestAnimationFrame.bind(window); let n = 0; window.requestAnimationFrame = f => raf(t => { if (!document.documentElement.classList.contains("live") || n++ < 8) f(t); }); });
  await p.goto(url); await p.addStyleTag({ content: `${hide}{visibility:hidden!important}#world{transition:none!important}#top .copy{${type ? "padding-bottom:0!important" : ""}}` });
  await p.waitForSelector(".live", { state: "attached", timeout: 30000 }); await p.waitForTimeout(wait); await p.screenshot({ path, ...(type ? { type, quality: 86 } : {}) }); await p.close(); console.log(path);
};
await shot("src/assets/still-wide.png", 1600, 1000, 1, "main,#train,.poster", 120); await shot("src/assets/still-tall.png", 430, 932, 2, "main,#train,.poster", 120);
await shot("src/assets/card.jpg", 1200, 630, 1, "#train,#motion,#lever,.poster", 1500, "jpeg"); await b.close();
