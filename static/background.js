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

// Must not be an async function: newer Chrome versions treat a returned Promise as the
// response, so an async listener would answer messages it doesn't handle with `undefined`.
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === "UPDATE_DNR_RULES") {
    console.log("background script received message:", request);
    updateDNRRules(request.rules).then(sendResponse);
    return true;
  }
  if (request.type === "REMOVE_ALL_DNR_RULES") {
    console.log("background script received message:", request);
    removeAllDNRRules().then(sendResponse);
    return true;
  }
  return false;
});

/**
 * @param {import("$lib/client/app_context.svelte").RequestRule[]} rules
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
    return {
      error,
    };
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
    return {
      error,
    };
  }
}

/**
 * @param {import("$lib/client/app_context.svelte").RequestRule} rule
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
