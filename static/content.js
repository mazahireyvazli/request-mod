// Relays rule updates from the page to the extension's service worker, then posts the result back.
window.addEventListener("message", async (event) => {
  // Only this page's own messages. background.js also checks the page's origin.
  if (event.source !== window) return;

  const { type, rules, requestId } = event.data ?? {};
  if (type !== "UPDATE_DNR_RULES" && type !== "REMOVE_ALL_DNR_RULES") return;

  let response;
  try {
    response = await chrome.runtime.sendMessage({ type, rules });
  } catch (error) {
    // Happens when the extension was reloaded or updated after this page loaded
    response = { success: false, error: String(error?.message ?? error) };
  }

  window.postMessage({ type: "DNR_RULES_RESULT", requestId, response }, window.location.origin);
});
