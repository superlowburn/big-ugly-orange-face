import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const manifest = JSON.parse(await readFile("dist-firefox/manifest.json", "utf8"));
const version = manifest.version;
const addonZip = `big-ugly-orange-face-${version}-firefox.zip`;
const sourceZip = `big-ugly-orange-face-${version}-firefox-source.zip`;

function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, stdio: "inherit" });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed`);
  }
}

await rm(addonZip, { force: true });
await rm(sourceZip, { force: true });

run("zip", ["-qr", join(process.cwd(), addonZip), "."], "dist-firefox");

const sourceRoot = await mkdtemp(join(tmpdir(), "buof-firefox-source-"));
const sourceDir = join(sourceRoot, `big-ugly-orange-face-${version}-firefox-source`);
await mkdir(sourceDir, { recursive: true });

const sourceEntries = [
  "src",
  "public",
  "scripts",
  "store/firefox",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "LICENSE",
  "README.md",
  "PRIVACY.md",
  "FIREFOX.md",
];

for (const entry of sourceEntries) {
  await cp(entry, join(sourceDir, entry), { recursive: true });
}

await writeFile(
  join(sourceDir, "AMO_SOURCE_README.md"),
  await readFile("FIREFOX.md"),
);

run("zip", ["-qr", join(process.cwd(), sourceZip), `big-ugly-orange-face-${version}-firefox-source`], sourceRoot);
await rm(sourceRoot, { recursive: true, force: true });

run("unzip", ["-t", addonZip], process.cwd());
run("unzip", ["-t", sourceZip], process.cwd());

const listing = spawnSync("unzip", ["-l", addonZip], { encoding: "utf8" });
if (!listing.stdout.includes("manifest.json")) {
  throw new Error("Firefox add-on zip is missing manifest.json at the root");
}

console.log(`Wrote ${addonZip}`);
console.log(`Wrote ${sourceZip}`);
