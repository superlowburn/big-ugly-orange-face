import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFile } from "node:fs/promises";
import { mountOptions, type OptionsChromeApi } from "../../src/options/options";

function chromeApi(initial: Record<string, unknown>): OptionsChromeApi & {
  state: Record<string, unknown>;
} {
  const state = { ...initial };
  return {
    state,
    storage: {
      local: {
        get: async () => ({ ...state }),
        set: async (items) => { Object.assign(state, items); },
      },
    },
  };
}

describe("mountOptions", () => {
  beforeEach(async () => {
    const source = await readFile("src/options/options.html", "utf8");
    document.body.innerHTML = new DOMParser().parseFromString(source, "text/html").body.innerHTML;
  });

  it("contains subject controls and a quiet Automadic cross-promo block", async () => {
    const root = document.querySelector<HTMLElement>("#app")!;
    await mountOptions(root, chromeApi({ "legacy-site-rule": "ignored" }));

    expect(document.title).toBe("Big Ugly Orange Face Settings");
    expect(root.querySelector<HTMLImageElement>(".brand-mark")?.getAttribute("src"))
      .toBe("../icons/icon.svg");
    expect(root.textContent).toContain("Big Ugly Orange Face");
    expect(root.textContent).toContain(
      "Frosts over pictures of the Orange One so you don't see that Big Ugly Orange Face everywhere.",
    );
    expect(root.textContent).toContain("Subjects to frost");
    expect(root.textContent).toContain("More from Automadic");
    expect(root.textContent).toContain("FFS is a feed cleaner for X, Reddit and YouTube.");
    expect(root.textContent).toContain(
      "CANazon highlights Canadian brands and frosts recognized American brands on Amazon.",
    );
    expect(root.textContent).toContain("Published by Automadic.");
    expect(root.textContent).not.toContain("SuperLowBurn");
    expect(root.textContent).not.toContain("Sites showing");
    expect(root.querySelector("#site-rules")).toBeNull();
    expect(root.querySelector("#demo-media")).toBeNull();
    expect(root.querySelector<HTMLAnchorElement>("#more-from-automadic a")?.href).toBe(
      "https://automadic.ai/extensions/?utm_source=buof&utm_medium=extension&utm_campaign=crosspromo",
    );
  });

  it("loads and saves the editable subject preset", async () => {
    const api = chromeApi({
      "blocked-subjects": { enabled: true, keywords: ["Trump", "Donald Trump"] },
    });
    await mountOptions(document.querySelector("#app")!, api);

    const enabled = document.querySelector<HTMLInputElement>("#blocked-subjects-enabled")!;
    const keywords = document.querySelector<HTMLTextAreaElement>("#blocked-subject-keywords")!;
    expect(enabled.checked).toBe(true);
    keywords.value = "Trump\nPresident Trump\nTrump";
    keywords.dispatchEvent(new Event("change", { bubbles: true }));

    await vi.waitFor(() => expect(api.state["blocked-subjects"]).toEqual({
      enabled: true,
      keywords: ["Trump", "President Trump"],
    }));
  });
});
