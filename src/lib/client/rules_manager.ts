import type { RequestRule } from "#lib/client/app_context.svelte.ts";

export type SyncResult = { status: "applied" } | { status: "error"; message: string } | { status: "unreachable" };

type Message = { type: "UPDATE_DNR_RULES"; rules: RequestRule[] } | { type: "REMOVE_ALL_DNR_RULES" };

const RETRY_EVERY = 500;
const REPLY_TIMEOUT = 3000;

function toResult(response: { success?: boolean; error?: unknown } | undefined): SyncResult {
  if (response?.success) return { status: "applied" };
  if (!response) return { status: "unreachable" };
  return { status: "error", message: typeof response.error === "string" ? response.error : "" };
}

/** On the website the extension's content script relays the message and posts the result back. */
function sendThroughPage(message: Message): Promise<SyncResult> {
  return new Promise((resolve) => {
    const requestId = crypto.randomUUID();
    // The content script may not be listening yet. It ignores repeats of the same id.
    const post = () => window.postMessage({ ...message, requestId }, window.location.origin);
    const retry = setInterval(post, RETRY_EVERY);
    const timeout = setTimeout(() => finish({ status: "unreachable" }), REPLY_TIMEOUT);

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || event.data?.type !== "DNR_RULES_RESULT") return;
      if (event.data.requestId === requestId) finish(toResult(event.data.response));
    };
    const finish = (result: SyncResult) => {
      clearInterval(retry);
      clearTimeout(timeout);
      window.removeEventListener("message", onMessage);
      resolve(result);
    };

    window.addEventListener("message", onMessage);
    post();
  });
}

async function send(message: Message): Promise<SyncResult> {
  // `chrome` doesn't exist outside Chromium, and on web pages `runtime.id` is never set.
  const runtime = globalThis.chrome?.runtime;
  if (!runtime?.id) return sendThroughPage(message);

  try {
    return toResult(await runtime.sendMessage(message));
  } catch (error) {
    return { status: "error", message: error instanceof Error ? error.message : "" };
  }
}

export function updateExtensionDNRRules(rules: RequestRule[]) {
  return send({ type: "UPDATE_DNR_RULES", rules });
}

export function removeAllDNRRules() {
  return send({ type: "REMOVE_ALL_DNR_RULES" });
}
