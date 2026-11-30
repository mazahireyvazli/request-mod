// Relays messages from the app's page to the extension's service worker, then posts the result back.
const RELAYED = new Set(["UPDATE_DNR_RULES", "REMOVE_ALL_DNR_RULES"]);

// The page repeats a message until it gets an answer, in case this script wasn't listening yet.
// A repeat must not run again: it could undo a newer message.
const seen = new Set();

window.addEventListener("message", async (event) => {
  // Only this page's own messages. background.js also checks the page's origin.
  if (event.source !== window) return;

  const { type, rules, requestId } = event.data ?? {};
  if (!RELAYED.has(type) || seen.has(requestId)) return;
  seen.add(requestId);

  let response;
  try {
    response = await chrome.runtime.sendMessage({ type, rules });
  } catch {
    // The extension was reloaded, updated or turned off after this page loaded. There's nothing
    // left to talk to, which the page treats the same as no extension.
  }

  window.postMessage({ type: "DNR_RULES_RESULT", requestId, response }, window.location.origin);
});
