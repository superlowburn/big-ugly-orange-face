import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const listing = JSON.parse(readFileSync("store/firefox/listing.json", "utf8"));

describe("Firefox extension manifest", () => {
  it("ships a Firefox manifest source file", () => {
    expect(existsSync("public/manifest.firefox.json")).toBe(true);
  });

  it("declares the AMO identity, event-page background, and no data collection", () => {
    const manifest = JSON.parse(readFileSync("public/manifest.firefox.json", "utf8"));

    expect(manifest.manifest_version).toBe(3);
    expect(manifest.name).toBe("Big Ugly Orange Face");
    expect(manifest.version).toBe("0.1.3");
    expect(manifest.background).toEqual({ scripts: ["service-worker.js"] });
    expect(manifest.background.service_worker).toBeUndefined();
    expect(manifest.browser_specific_settings.gecko).toEqual({
      id: "buof@automadic.ai",
      strict_min_version: "152.0",
      data_collection_permissions: { required: ["none"] },
    });
    expect(manifest.permissions.sort()).toEqual([
      "declarativeNetRequestWithHostAccess",
      "storage",
      "webNavigation",
    ].sort());
    expect(manifest.host_permissions).toEqual([
      "https://www.youtube.com/*",
      "https://www.youtube-nocookie.com/*",
      "https://player.vimeo.com/*",
    ]);
    expect(manifest.content_scripts).toEqual([
      expect.objectContaining({
        js: ["shadow-bridge.js"],
        world: "MAIN",
        run_at: "document_start",
        all_frames: true,
      }),
      expect.objectContaining({
        js: ["content.js"],
        run_at: "document_start",
        all_frames: true,
      }),
    ]);
  });

  it("keeps the Chrome manifest free of Firefox-only keys", () => {
    const chromeManifest = JSON.parse(readFileSync("public/manifest.json", "utf8"));
    expect(chromeManifest.browser_specific_settings).toBeUndefined();
    expect(chromeManifest.background).toEqual({ service_worker: "service-worker.js" });
  });

  it("keeps the AMO summary within 250 characters and names Automadic support", () => {
    expect(listing.summary.length).toBeLessThanOrEqual(250);
    expect(listing.author).toBe("Automadic");
    expect(listing.support_url).toBe("https://automadic.ai/extensions/");
    expect(listing.support_email).toBe("hello@automadic.ai");
  });
});
