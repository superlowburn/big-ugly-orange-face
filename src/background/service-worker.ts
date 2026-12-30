import type { ExtensionMessage } from "../shared/media-types";
import { ProviderRequestGate } from "./provider-request-gate";
import { weekKey, weekStart, weeklyCount } from "../shared/protection-state";

type Tab = { id?: number | undefined; url?: string | undefined };

type MessageSender = { tab?: Tab };

type WorkerDependencies = {
  openOptionsPage?: () => Promise<void>;
  providerGate?: Pick<ProviderRequestGate, "authorize" | "revoke">;
};

interface ProviderLifecycleGate {
  sweep(): Promise<void>;
  revokeTab(tabId: number): Promise<void>;
}

interface TabLifecycleEvents {
  onRemoved: { addListener(listener: (tabId: number) => void): void };
}

interface NavigationLifecycleEvents {
  onBeforeNavigate: {
    addListener(listener: (details: {
      tabId: number;
      frameId: number;
    }) => void): void;
  };
}

export const WELCOME_PAGE_URL =
  "https://automadic.ai/extensions/buof/welcome/?utm_source=buof&utm_medium=extension&utm_campaign=welcome";
export const UNINSTALL_PAGE_URL =
  "https://automadic.ai/extensions/buof/bye/?utm_source=buof&utm_medium=extension&utm_campaign=bye";

interface FirstRunRuntime {
  onInstalled: {
    addListener(listener: (details: { reason: string }) => void): void;
  };
  setUninstallURL(url: string): Promise<void> | void;
  openWelcomePage(): Promise<void>;
}

type WorkerResponse = { grantId: number; source: string } | { opened: true } | { revoked: true } | {
  error: "unsupported-page" | "invalid-message";
};

function isExtensionMessage(message: unknown): message is ExtensionMessage {
  if (!message || typeof message !== "object" || !("type" in message)) return false;

  switch (message.type) {
    case "options:open":
      return true;
    case "provider:authorize":
      return "source" in message && typeof message.source === "string" &&
        "disableAutoplay" in message && typeof message.disableAutoplay === "boolean";
    case "provider:revoke":
      return "grantId" in message && typeof message.grantId === "number";
    default:
      return false;
  }
}

function originFor(tab?: Tab): string | undefined {
  if (!tab?.url) return undefined;

  try {
    const url = new URL(tab.url);
    return url.protocol === "http:" || url.protocol === "https:" ? url.origin : undefined;
  } catch {
    return undefined;
  }
}

export async function handleExtensionMessage(
  message: unknown,
  sender: MessageSender,
  deps: WorkerDependencies,
): Promise<WorkerResponse> {
  if (!isExtensionMessage(message)) return { error: "invalid-message" };

  switch (message.type) {
    case "options:open":
      await (deps.openOptionsPage ?? (() => chrome.runtime.openOptionsPage()))();
      return { opened: true };
    case "provider:authorize": {
      const tabId = sender.tab?.id;
      if (typeof tabId !== "number" || !originFor(sender.tab)) {
        return { error: "unsupported-page" };
      }
      if (!deps.providerGate) await productionProviderReady;
      return providerGate(deps).authorize(
        tabId,
        message.source,
        message.disableAutoplay,
      );
    }
    case "provider:revoke": {
      const tabId = sender.tab?.id;
      if (typeof tabId !== "number" || !originFor(sender.tab)) {
        return { error: "unsupported-page" };
      }
      await providerGate(deps).revoke(tabId, message.grantId);
      return { revoked: true };
    }
  }
}

const productionProviderGate = new ProviderRequestGate({
  updateSessionRules: (options) => chrome.declarativeNetRequest.updateSessionRules(options),
  getSessionRules: (filter) => chrome.declarativeNetRequest.getSessionRules(filter),
});

export async function installProviderGateLifecycle(
  gate: ProviderLifecycleGate,
  tabs: TabLifecycleEvents,
  navigation: NavigationLifecycleEvents,
): Promise<void> {
  tabs.onRemoved.addListener((tabId) => void gate.revokeTab(tabId));
  navigation.onBeforeNavigate.addListener(({ tabId, frameId }) => {
    if (frameId === 0) void gate.revokeTab(tabId);
  });
  await gate.sweep();
}

export function installFirstRun(runtime: FirstRunRuntime): void {
  void Promise.resolve(runtime.setUninstallURL(UNINSTALL_PAGE_URL)).catch(() => undefined);
  runtime.onInstalled.addListener(({ reason }) => {
    if (reason === "install") void runtime.openWelcomePage();
  });
}

const productionProviderReady = installProviderGateLifecycle(
  productionProviderGate,
  chrome.tabs,
  chrome.webNavigation,
);

function providerGate(
  deps: WorkerDependencies,
): Pick<ProviderRequestGate, "authorize" | "revoke"> {
  return deps.providerGate ?? productionProviderGate;
}

let countWrites = Promise.resolve();
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "media:hidden" && sender.tab) {
    const start = weekStart();
    countWrites = countWrites.then(async () => {
      const stored = await chrome.storage.local.get(weekKey);
      const count = weeklyCount(stored[weekKey], start) + 1;
      await chrome.storage.local.set({ [weekKey]: { start, count } });
    }).catch(() => undefined);
    void countWrites.then(() => sendResponse(true));
    return true;
  }
  void handleExtensionMessage(message, sender, {
    openOptionsPage: () => chrome.runtime.openOptionsPage(),
  }).then(sendResponse);
  return true;
});

if (chrome.runtime.onInstalled) {
  installFirstRun({
    onInstalled: chrome.runtime.onInstalled,
    setUninstallURL: (url) => chrome.runtime.setUninstallURL(url),
    openWelcomePage: async () => {
      await chrome.tabs.create({ url: WELCOME_PAGE_URL });
    },
  });
}
