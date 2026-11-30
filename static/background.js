// Clicking the toolbar icon opens the app in a tab (there is no popup), or focuses it if
// it's already open. Google sign-in needs a tab: a popup closes when the auth window opens.
chrome.action.onClicked.addListener(async () => {
  const [existing] = await chrome.runtime.getContexts({ contextTypes: ["TAB"] });
  if (existing && existing.tabId !== -1) {
    await chrome.tabs.update(existing.tabId, { active: true });
    await chrome.windows.update(existing.windowId, { focused: true });
    return;
  }
  await chrome.tabs.create({ url: chrome.runtime.getURL("index.html") });
});

// Web origins allowed to change rules. Keep in sync with content_scripts.matches in manifest.json.
const APP_ORIGINS = ["https://request-mod.web.app", "https://request-mod.firebaseapp.com"];
const DEV_ORIGIN = "http://localhost:3004";

/**
 * Rules control all of the user's traffic, so only the extension's own pages and the app's own
 * site may change them.
 * @param {chrome.runtime.MessageSender} sender
 */
function isTrustedSender(sender) {
  if (sender.id !== chrome.runtime.id || !sender.origin) return false;
  if (sender.origin === new URL(chrome.runtime.getURL("")).origin) return true;
  if (sender.frameId !== 0) return false;

  // Store installs have an update_url. Only unpacked development builds trust the dev server.
  const isUnpacked = !chrome.runtime.getManifest().update_url;
  return APP_ORIGINS.includes(sender.origin) || (isUnpacked && sender.origin === DEV_ORIGIN);
}

// Updates read the current rules before replacing them, so they must not overlap.
let queue = Promise.resolve();

/** @param {() => Promise<any>} task */
function enqueue(task) {
  const result = queue.then(task);
  queue = result.catch(() => {});
  return result;
}

// Must not be an async function: newer Chrome versions treat a returned Promise as the
// response, so an async listener would answer messages it doesn't handle with `undefined`.
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (!isTrustedSender(sender)) return false;

  if (request.type === "UPDATE_DNR_RULES") {
    console.log("background script received message:", request);
    enqueue(() => updateDNRRules(request.rules)).then(sendResponse);
    return true;
  }
  if (request.type === "REMOVE_ALL_DNR_RULES") {
    console.log("background script received message:", request);
    enqueue(() => removeAllDNRRules()).then(sendResponse);
    return true;
  }
  return false;
});

/**
 * @param {import("../src/lib/client/app_context.svelte.ts").RequestRule[]} rules
 */
async function updateDNRRules(rules) {
  try {
    const existingDnrRules = await chrome.declarativeNetRequest.getDynamicRules();
    const existingIds = existingDnrRules.map((r) => r.id);

    const rulesToRegister = rules.map((r) => convertToDnrRule(r)).filter((r) => r !== null);

    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: existingIds,
      addRules: rulesToRegister,
    });

    return {
      success: true,
      registeredRuleIds: rulesToRegister.map((r) => r.id),
      removedRuleIds: existingIds,
    };
  } catch (error) {
    // Error objects don't survive messaging, so send the text
    return { success: false, error: String(error?.message ?? error) };
  }
}

async function removeAllDNRRules() {
  try {
    const existingDnrRules = await chrome.declarativeNetRequest.getDynamicRules();
    const existingIds = existingDnrRules.map((r) => r.id);

    if (existingIds.length === 0) {
      return { success: true, removedRuleIds: [], addedRuleIds: [] };
    }

    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: existingIds,
      addRules: [],
    });

    return {
      success: true,
      removedRuleIds: existingIds,
      addedRuleIds: [],
    };
  } catch (error) {
    // Error objects don't survive messaging, so send the text
    return { success: false, error: String(error?.message ?? error) };
  }
}

/**
 * @param {import("../src/lib/client/app_context.svelte.ts").RequestRule} rule
 */
function convertToDnrRule(rule) {
  // Convert Proxy arrays / reactive bindings back to a clean array
  const resourceTypes =
    rule.resourceTypes && Array.isArray(rule.resourceTypes)
      ? Array.from(rule.resourceTypes)
      : ["main_frame", "sub_frame", "xmlhttprequest"];

  const dnrRule = {
    id: rule.dnrId,
    priority: 1,
    condition: {
      urlFilter: rule.urlFilter || "*",
      resourceTypes: resourceTypes.length > 0 ? resourceTypes : ["main_frame", "sub_frame", "xmlhttprequest"],
    },
  };

  if (rule.type === "block") {
    dnrRule.action = { type: "block" };
  } else if (rule.type === "redirect") {
    dnrRule.action = {
      type: "redirect",
      redirect: { url: rule.redirectUrl || "" },
    };
  } else if (rule.type === "modifyHeaders") {
    const action = { type: "modifyHeaders" };
    let hasHeaders = false;

    if (rule.requestHeaders && rule.requestHeaders.length > 0) {
      // Clean request headers from proxy wrappers and skip disabled headers
      const cleanRequestHeaders = Array.from(rule.requestHeaders);
      const activeRequestHeaders = cleanRequestHeaders
        .filter((h) => h.isActive !== false)
        .map((h) => ({
          header: h.header,
          operation: h.operation,
          ...(h.operation !== "remove" ? { value: h.value || "" } : {}),
        }));

      if (activeRequestHeaders.length > 0) {
        action.requestHeaders = activeRequestHeaders;
        hasHeaders = true;
      }
    }

    if (rule.responseHeaders && rule.responseHeaders.length > 0) {
      // Clean response headers from proxy wrappers and skip disabled headers
      const cleanResponseHeaders = Array.from(rule.responseHeaders);
      const activeResponseHeaders = cleanResponseHeaders
        .filter((h) => h.isActive !== false)
        .map((h) => ({
          header: h.header,
          operation: h.operation,
          ...(h.operation !== "remove" ? { value: h.value || "" } : {}),
        }));

      if (activeResponseHeaders.length > 0) {
        action.responseHeaders = activeResponseHeaders;
        hasHeaders = true;
      }
    }

    // Chrome DNR rules of type 'modifyHeaders' MUST contain at least one valid/enabled request or response header operation.
    // If all headers are disabled, fall back to registering nothing for this rule's action.
    if (hasHeaders) {
      dnrRule.action = action;
    } else {
      // Return null to signify this rule shouldn't be loaded into Chrome DNR because it is empty
      return null;
    }
  }

  return dnrRule;
}
