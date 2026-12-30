import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Builder, By, until } from "selenium-webdriver";
import firefox from "selenium-webdriver/firefox.js";

const firefoxBinary = process.env.FIREFOX_BIN ?? `${process.env.HOME}/firefox-browser/firefox/firefox`;
const extensionPath = resolve("dist-firefox");
const artifactDir = process.env.FIREFOX_QA_ARTIFACTS ?? "/opt/cursor/artifacts";
const fixtureOrigin = "http://127.0.0.1:4173";

const liveSites = [
  ["CNN", "https://www.cnn.com/"],
  ["Fox News", "https://www.foxnews.com/"],
  ["The New York Times", "https://www.nytimes.com/"],
  ["The Washington Post", "https://www.washingtonpost.com/"],
  ["The Wall Street Journal", "https://www.wsj.com/"],
  ["Reddit", "https://www.reddit.com/"],
];

async function ensureFixtureServer() {
  const reachable = await fetch(`${fixtureOrigin}/blocked-subjects.html`).then((response) => response.ok).catch(() => false);
  if (reachable) return undefined;
  const { spawn } = await import("node:child_process");
  const child = spawn(process.execPath, ["tests/e2e/server.mjs"], { stdio: "ignore" });
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const ok = await fetch(`${fixtureOrigin}/blocked-subjects.html`).then((response) => response.ok).catch(() => false);
    if (ok) return child;
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 100));
  }
  child.kill();
  throw new Error("Fixture server did not start");
}

async function screenshot(driver, name) {
  const png = await driver.takeScreenshot();
  const path = `${artifactDir}/${name}.png`;
  await writeFile(path, png, "base64");
  return path;
}

async function frostState(driver) {
  return driver.executeScript(`
    const blocked = document.querySelector("#blocked");
    const ordinary = document.querySelector("#ordinary");
    const hosts = [...document.querySelectorAll("[data-buof-root]")];
    const frostCount = hosts.filter((host) => host.shadowRoot?.querySelector(".buof-frost")).length;
    return {
      blocked: blocked?.getAttribute("data-buof-protected") ?? null,
      ordinary: ordinary?.getAttribute("data-buof-protected") ?? null,
      frostCount,
      rootCount: hosts.length,
    };
  `);
}

async function clickShadow(driver, selector) {
  const host = await driver.findElement(By.css("[data-buof-root]"));
  const shadow = await host.getShadowRoot();
  const target = await shadow.findElement(By.css(selector));
  await target.click();
}

async function extensionUuid(driver) {
  const profile = await driver.getCapabilities().then((caps) => caps.get("moz:profile"));
  if (!profile) throw new Error("Firefox profile path unavailable");
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      const prefs = await readFile(`${profile}/prefs.js`, "utf8");
      const match = prefs.match(/buof@automadic\.ai\\":\\"([^\\"]+)/);
      if (match?.[1]) return match[1];
    } catch {
      // Profile prefs may not be flushed yet.
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 150));
  }
  throw new Error("Could not read the temporary add-on UUID");
}

async function liveMediaState(driver) {
  return driver.executeScript(`
    const hosts = [...document.querySelectorAll("[data-buof-root]")];
    return {
      media: document.querySelectorAll("img, video, iframe").length,
      protectedCount: document.querySelectorAll("[data-buof-protected]").length,
      layers: hosts.filter((host) => host.shadowRoot?.querySelector(".buof-frost")).length,
      title: document.title,
    };
  `);
}

async function main() {
  await mkdir(artifactDir, { recursive: true });
  const server = await ensureFixtureServer();
  const options = new firefox.Options();
  options.setBinary(firefoxBinary);
  options.addArguments("-headless");
  options.setPreference("extensions.originControls.grantByDefault", true);
  options.setPreference("xpinstall.signatures.required", false);
  options.setPreference("extensions.autoDisableScopes", 0);
  options.setPreference("extensions.enabledScopes", 15);
  options.setPreference("browser.shell.checkDefaultBrowser", false);

  const driver = await new Builder()
    .forBrowser("firefox")
    .setFirefoxOptions(options)
    .setFirefoxService(new firefox.ServiceBuilder().addArguments("--allow-system-access"))
    .build();
  const report = { firefox: firefoxBinary, checks: [] };

  try {
    await driver.manage().setTimeouts({ implicit: 0, pageLoad: 30000, script: 15000 });
    await driver.installAddon(extensionPath, true);
    await driver.sleep(1500);

    const handles = await driver.getAllWindowHandles();
    for (const handle of handles.slice(1)) {
      await driver.switchTo().window(handle);
      await driver.close();
    }
    await driver.switchTo().window(handles[0]);

    await driver.get(`${fixtureOrigin}/blocked-subjects.html`);
    await driver.wait(async () => {
      const state = await frostState(driver);
      return state.frostCount === 1 && state.blocked === "image" && state.ordinary !== "image";
    }, 10000);
    report.checks.push({ name: "fixture-frost", ok: true, state: await frostState(driver) });
    report.checks.push({ name: "fixture-frost-screenshot", path: await screenshot(driver, "firefox_fixture_frost") });

    await clickShadow(driver, ".buof-reveal-surface");
    await driver.wait(async () => (await frostState(driver)).blocked !== "image", 5000);
    report.checks.push({ name: "fixture-reveal", ok: true });
    report.checks.push({ name: "fixture-reveal-screenshot", path: await screenshot(driver, "firefox_fixture_reveal") });

    await clickShadow(driver, ".buof-reprotect");
    await driver.wait(async () => (await frostState(driver)).blocked === "image", 5000);
    report.checks.push({ name: "fixture-refrost", ok: true });

    const uuid = await extensionUuid(driver);
    report.uuid = uuid;

    await driver.get(`moz-extension://${uuid}/popup/popup.html`);
    await driver.wait(until.elementLocated(By.css(".popup-title")), 5000);
    const popupTitle = await driver.findElement(By.css(".popup-title")).getText();
    if (popupTitle !== "Big Ugly Orange Face") throw new Error(`Unexpected popup title: ${popupTitle}`);
    report.checks.push({ name: "popup", ok: true, title: popupTitle });
    report.checks.push({ name: "popup-screenshot", path: await screenshot(driver, "firefox_popup") });

    await driver.get(`moz-extension://${uuid}/options/options.html`);
    await driver.wait(until.elementLocated(By.css("#more-from-automadic")), 5000);
    await driver.wait(async () => {
      const enabled = await driver.findElement(By.css("#blocked-subjects-enabled"));
      return enabled.isSelected();
    }, 5000);
    const settingsHeading = await driver.findElement(By.css("h1")).getText();
    const more = await driver.findElement(By.css("#more-from-automadic-heading")).getText();
    if (settingsHeading !== "Settings" || more !== "More from Automadic") {
      throw new Error("Settings page missing expected headings");
    }
    report.checks.push({ name: "settings", ok: true, heading: settingsHeading, more, enabled: true });
    report.checks.push({ name: "settings-screenshot", path: await screenshot(driver, "firefox_settings") });
    await driver.executeScript(`document.querySelector("#more-from-automadic")?.scrollIntoView({ block: "center" })`);
    report.checks.push({
      name: "settings-more-screenshot",
      path: await screenshot(driver, "firefox_settings_more_from_automadic"),
    });

    await driver.get(`${fixtureOrigin}/subject-videos.html`);
    await driver.wait(async () => driver.executeScript(`
      const nativeVideo = document.querySelector("#matched-native");
      const matchedProvider = document.querySelector("#matched-provider");
      const ordinaryProvider = document.querySelector("#ordinary-provider");
      return nativeVideo?.getAttribute("data-buof-protected") === "video" &&
        matchedProvider?.getAttribute("data-buof-protected") === "video" &&
        ordinaryProvider?.getAttribute("data-buof-protected") !== "video";
    `), 10000);
    report.checks.push({ name: "fixture-videos", ok: true });
    report.checks.push({ name: "fixture-videos-screenshot", path: await screenshot(driver, "firefox_fixture_videos") });

    for (const [name, url] of liveSites) {
      const slug = name.toLowerCase().replace(/\W+/gu, "-");
      try {
        await driver.get(url);
        await driver.sleep(5000);
        await driver.executeScript(`
          const agree = [...document.querySelectorAll("button")].find((button) =>
            /^(agree|accept|accept all|i agree)$/i.test((button.textContent ?? "").trim())
          );
          agree?.click();
        `).catch(() => undefined);
        await driver.sleep(1500);
        await driver.executeScript(`
          document.querySelector("[data-buof-protected]")?.scrollIntoView({ block: "center" });
        `);
        await driver.sleep(500);
        const title = await driver.getTitle();
        const media = await liveMediaState(driver);
        const path = await screenshot(driver, `firefox_live_${slug}`);
        const blocked = /captcha|access denied|verify you are human|just a moment/iu.test(title);
        report.checks.push({
          name: `live-${slug}`,
          url,
          title,
          blocked,
          ...media,
          path,
          aligned: media.layers === media.protectedCount,
        });
      } catch (error) {
        report.checks.push({
          name: `live-${slug}`,
          url,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error);
    try {
      report.failureScreenshot = await screenshot(driver, "firefox_qa_failure");
    } catch {
      // Ignore screenshot failures after a driver crash.
    }
    throw error;
  } finally {
    await writeFile(`${artifactDir}/firefox_qa_report.json`, JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
    await driver.quit();
    server?.kill();
  }
}

await main();
