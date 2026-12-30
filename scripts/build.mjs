import { cp, mkdir, rm } from "node:fs/promises";
import { build } from "esbuild";

const firefox = process.argv.includes("--firefox");
const development = process.env.NODE_ENV === "development";
const outdir = firefox ? "dist-firefox" : "dist";
const manifestSource = firefox ? "public/manifest.firefox.json" : "public/manifest.json";

await rm(outdir, { recursive: true, force: true });
await mkdir(`${outdir}/popup`, { recursive: true });
await mkdir(`${outdir}/options`, { recursive: true });
await mkdir(`${outdir}/icons`, { recursive: true });

await Promise.all([
  ["src/background/service-worker.ts", `${outdir}/service-worker.js`],
  ["src/content/index.ts", `${outdir}/content.js`],
  ["src/content/shadow-bridge.ts", `${outdir}/shadow-bridge.js`],
  ["src/popup/popup.ts", `${outdir}/popup/popup.js`],
  ["src/options/options.ts", `${outdir}/options/options.js`],
].map(([entryPoints, outfile]) => build({
  entryPoints: [entryPoints],
  outfile,
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "chrome120",
  sourcemap: true,
  define: { __DEV__: JSON.stringify(development) },
})));

await Promise.all([
  cp(manifestSource, `${outdir}/manifest.json`),
  cp("public/provider-rules.json", `${outdir}/provider-rules.json`),
  cp("public/provider-blocked.html", `${outdir}/provider-blocked.html`),
  cp("src/popup/popup.html", `${outdir}/popup/popup.html`),
  cp("src/popup/popup.css", `${outdir}/popup/popup.css`),
  cp("src/options/options.html", `${outdir}/options/options.html`),
  cp("src/options/options.css", `${outdir}/options/options.css`),
  cp("public/icons", `${outdir}/icons`, { recursive: true }),
]);
