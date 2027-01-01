import { defineConfig, fontProviders } from "astro/config";

// On Vercel the real address is known at build time; share cards (Discord, Slack) need it.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;

export default defineConfig({
  site: host ? `https://${host}` : "http://localhost:4321",
  build: { inlineStylesheets: "always" },
  devToolbar: { enabled: false },
  fonts: [
    { provider: fontProviders.fontsource(), name: "Limelight", cssVariable: "--font-deco", weights: [400], styles: ["normal"], subsets: ["latin"], fallbacks: ["serif"] },
    { provider: fontProviders.fontsource(), name: "Barlow", cssVariable: "--font-text", weights: [400, 500, 600, 700], styles: ["normal"], subsets: ["latin"], fallbacks: ["sans-serif"] },
  ],
});
