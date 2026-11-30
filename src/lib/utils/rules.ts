import type { HeaderOperation, RequestRule } from "#lib/client/app_context.svelte.ts";

import { ResourceType } from "#lib/client/app_context.svelte.ts";
import { isHost, parseScope, toHost, type Scope } from "#lib/utils/url_filter.ts";

export type RuleType = RequestRule["type"];

export const RULE_TYPES: {
  value: RuleType;
  label: string;
  description: string;
  icon: "headers" | "block" | "redirect";
}[] = [
  { value: "modifyHeaders", label: "Change headers", description: "Set, add to, or remove headers", icon: "headers" },
  { value: "block", label: "Block", description: "Stop requests from being sent", icon: "block" },
  { value: "redirect", label: "Redirect", description: "Send requests to another URL", icon: "redirect" },
];

export const RESOURCE_TYPES: { value: ResourceType; label: string }[] = [
  { value: ResourceType.main_frame, label: "Pages" },
  { value: ResourceType.sub_frame, label: "Frames" },
  { value: ResourceType.xmlhttprequest, label: "Fetch / XHR" },
  { value: ResourceType.script, label: "Scripts" },
  { value: ResourceType.stylesheet, label: "Stylesheets" },
  { value: ResourceType.image, label: "Images" },
  { value: ResourceType.font, label: "Fonts" },
  { value: ResourceType.websocket, label: "WebSockets" },
  { value: ResourceType.other, label: "Other" },
];

export const DEFAULT_RESOURCE_TYPES = [ResourceType.main_frame, ResourceType.sub_frame, ResourceType.xmlhttprequest];

export const OPERATIONS: { value: HeaderOperation["operation"]; label: string; sign: string; verb: string }[] = [
  { value: "set", label: "Set", sign: "=", verb: "Set" },
  { value: "append", label: "Append", sign: "+", verb: "Append to" },
  { value: "remove", label: "Remove", sign: "−", verb: "Remove" },
];

export const COMMON_HEADERS = {
  request: [
    "Accept",
    "Accept-Language",
    "Authorization",
    "Cache-Control",
    "Cookie",
    "Origin",
    "Referer",
    "User-Agent",
    "X-Forwarded-For",
    "X-Requested-With",
  ],
  response: [
    "Access-Control-Allow-Credentials",
    "Access-Control-Allow-Headers",
    "Access-Control-Allow-Methods",
    "Access-Control-Allow-Origin",
    "Cache-Control",
    "Content-Security-Policy",
    "Content-Type",
    "Set-Cookie",
    "Strict-Transport-Security",
    "X-Frame-Options",
  ],
};

// Chrome rejects "append" for any other request header.
const APPENDABLE_REQUEST_HEADERS = new Set([
  "accept",
  "accept-encoding",
  "accept-language",
  "access-control-request-headers",
  "cache-control",
  "connection",
  "content-language",
  "cookie",
  "forwarded",
  "if-match",
  "if-none-match",
  "keep-alive",
  "range",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "user-agent",
  "via",
  "want-digest",
  "x-forwarded-for",
]);

export function newHeader(header = "", operation: HeaderOperation["operation"] = "set", value = ""): HeaderOperation {
  return { header, operation, value, isActive: true };
}

export function newRule(overrides: Partial<RequestRule> = {}): RequestRule {
  return {
    id: crypto.randomUUID(),
    dnrId: 0,
    name: "",
    type: "modifyHeaders",
    urlFilter: "",
    requestHeaders: [],
    responseHeaders: [],
    resourceTypes: [...DEFAULT_RESOURCE_TYPES],
    isActive: true,
    ...overrides,
  };
}

/** An independent copy that fills in what older stored rules may lack. */
export function toDraft(rule: RequestRule): RequestRule {
  const copy = structuredClone(rule);
  return {
    ...copy,
    urlFilter: copy.urlFilter ?? "",
    redirectUrl: copy.redirectUrl ?? "",
    requestHeaders: (copy.requestHeaders ?? []).map((h) => ({ ...h, value: h.value ?? "" })),
    responseHeaders: (copy.responseHeaders ?? []).map((h) => ({ ...h, value: h.value ?? "" })),
    resourceTypes: copy.resourceTypes?.length ? copy.resourceTypes : [...DEFAULT_RESOURCE_TYPES],
  };
}

export const TEMPLATES: { id: string; title: string; description: string; rule: () => Partial<RequestRule> }[] = [
  {
    id: "auth",
    title: "Send an auth token",
    description: "Set the Authorization header on calls to one domain.",
    rule: () => ({ requestHeaders: [newHeader("Authorization", "set", "Bearer ")] }),
  },
  {
    id: "cors",
    title: "Allow cross-origin calls",
    description: "Add a permissive CORS header to an API's responses.",
    rule: () => ({ responseHeaders: [newHeader("Access-Control-Allow-Origin", "set", "*")] }),
  },
  {
    id: "block",
    title: "Block a domain",
    description: "Stop a tracker or third-party script from loading.",
    rule: () => ({ type: "block", resourceTypes: RESOURCE_TYPES.map((t) => t.value) }),
  },
  {
    id: "redirect",
    title: "Mock an endpoint",
    description: "Answer an API call with a file from another URL.",
    rule: () => ({ type: "redirect", resourceTypes: [ResourceType.xmlhttprequest] }),
  },
];

export function typeLabel(type: RuleType) {
  return RULE_TYPES.find((t) => t.value === type)?.label ?? type;
}

export function operationInfo(operation: HeaderOperation["operation"]) {
  return OPERATIONS.find((o) => o.value === operation) ?? OPERATIONS[0]!;
}

export function describeScope(urlFilter: string) {
  const scope = parseScope(urlFilter);
  if (scope.mode === "all") return "All sites";
  return scope.value;
}

export function describeResourceTypes(types: ResourceType[] | undefined) {
  const selected = types?.length ? types : DEFAULT_RESOURCE_TYPES;
  if (selected.length === RESOURCE_TYPES.length) return "All request types";
  return RESOURCE_TYPES.filter((t) => selected.includes(t.value))
    .map((t) => t.label)
    .join(", ");
}

/** Name used when the user leaves the field empty. */
export function suggestName(rule: RequestRule, scope: Scope) {
  const value = scope.mode === "domain" ? toHost(scope.value) : scope.value.trim();
  const where = scope.mode === "all" || !value ? "all sites" : value;
  if (rule.type === "block") return `Block ${where}`;
  if (rule.type === "redirect") return `Redirect ${where}`;

  const named = [...rule.requestHeaders, ...rule.responseHeaders].filter((h) => h.header.trim());
  const first = named[0];
  if (!first) return `Change headers on ${where}`;
  const more = named.length > 1 ? ` and ${named.length - 1} more` : "";
  return `${operationInfo(first.operation).verb} ${first.header.trim()}${more} on ${where}`;
}

export function validateHeader(kind: "request" | "response", { header, operation }: HeaderOperation) {
  const name = header.trim();
  if (!name) return "Enter a header name.";
  if (!/^[!#$%&'*+.^_`|~0-9a-z-]+$/i.test(name)) return "Header names can't contain spaces or colons.";
  if (kind === "request" && operation === "append" && !APPENDABLE_REQUEST_HEADERS.has(name.toLowerCase())) {
    return `Chrome can't append to ${name} on requests. Use Set instead.`;
  }
}

export function validateRedirectUrl(url: string | undefined) {
  const target = url?.trim() ?? "";
  if (!target) return "Enter the URL to send requests to.";
  if (!/^https?:\/\//i.test(target) || !URL.canParse(target)) {
    return "Enter a full URL that starts with https:// or http://.";
  }
}

/** Errors keyed by field id. Catches what would make Chrome reject the whole rule set. */
export function validateRule(rule: RequestRule, scope: Scope): Record<string, string> {
  const errors: Record<string, string> = {};
  const value = scope.value.trim();

  if (scope.mode === "domain") {
    if (!value) errors.scope = "Enter a domain, such as api.example.com.";
    else if (!isHost(value)) errors.scope = "Enter only the domain, such as api.example.com.";
  } else if (scope.mode === "pattern") {
    if (!value) errors.scope = "Enter a pattern, or choose All sites.";
    else if (value.startsWith("||*")) errors.scope = "A pattern can't start with ||*. Remove the || or the *.";
    else if (!/^[\x21-\x7e]+$/.test(value)) errors.scope = "Use only ASCII characters, with no spaces.";
  }

  if (rule.type === "redirect") {
    const error = validateRedirectUrl(rule.redirectUrl);
    if (error) errors.redirectUrl = error;
  }

  if (rule.type === "modifyHeaders") {
    if (rule.requestHeaders.length + rule.responseHeaders.length === 0) {
      errors.headers = "Add at least one request or response header.";
    }
    for (const kind of ["request", "response"] as const) {
      const headers = kind === "request" ? rule.requestHeaders : rule.responseHeaders;
      headers.forEach((h, i) => {
        const error = validateHeader(kind, h);
        if (error) errors[`${kind}-${i}`] = error;
      });
    }
  }

  if (rule.resourceTypes.length === 0) errors.resourceTypes = "Choose at least one request type.";

  return errors;
}
