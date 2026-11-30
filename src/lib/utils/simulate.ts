import type { HeaderOperation, RequestRule, ResourceType } from "#lib/client/app_context.svelte.ts";

import { DEFAULT_RESOURCE_TYPES } from "#lib/utils/rules.ts";
import { matchesUrlFilter } from "#lib/utils/url_filter.ts";

export interface HeaderChange {
  kind: "request" | "response";
  operation: HeaderOperation["operation"];
  header: string;
  value: string;
  rule: RequestRule;
  /** Another rule also changes this header, and Chrome applies only one of them. */
  conflict: boolean;
}

export interface Simulation {
  outcome: "unchanged" | "changed" | "blocked" | "redirected" | "loop";
  /** The rule that blocked the request, or redirected it last. */
  decidedBy?: RequestRule;
  finalUrl: string;
  changes: HeaderChange[];
  matched: RequestRule[];
}

const MAX_REDIRECTS = 10;

function applies(rule: RequestRule, url: string, type: ResourceType) {
  const types = rule.resourceTypes?.length ? rule.resourceTypes : DEFAULT_RESOURCE_TYPES;
  return rule.isActive && types.includes(type) && matchesUrlFilter(rule.urlFilter ?? "", url);
}

function headerChanges(rules: RequestRule[]): HeaderChange[] {
  const changes = rules.flatMap((rule) =>
    (["request", "response"] as const).flatMap((kind) =>
      ((kind === "request" ? rule.requestHeaders : rule.responseHeaders) ?? [])
        .filter((h) => h.isActive !== false && h.header.trim())
        .map((h) => ({
          kind,
          operation: h.operation,
          header: h.header.trim(),
          value: h.operation === "remove" ? "" : (h.value ?? ""),
          rule,
          conflict: false,
        })),
    ),
  );

  for (const change of changes) {
    const others = changes.filter(
      (c) => c !== change && c.kind === change.kind && c.header.toLowerCase() === change.header.toLowerCase(),
    );
    // Appends combine. Anything else on the same header overrides or is overridden.
    change.conflict = others.some((c) => c.operation !== "append" || change.operation !== "append");
  }
  return changes;
}

/**
 * What Chrome does with a request. All rules share one priority, so block wins over redirect, and
 * header changes apply to whatever request is finally sent.
 */
export function simulate(rules: RequestRule[], startUrl: string, type: ResourceType): Simulation {
  const matched = new Map<string, RequestRule>();
  const seen = new Set<string>();
  let url = startUrl;
  let redirectedBy: RequestRule | undefined;

  for (;;) {
    const hits = rules.filter((rule) => applies(rule, url, type));
    hits.forEach((rule) => matched.set(rule.id, rule));

    const result = { finalUrl: url, changes: [], matched: [...matched.values()] };

    const block = hits.find((rule) => rule.type === "block");
    if (block) return { ...result, outcome: "blocked", decidedBy: block };

    const redirect = hits.find((rule) => rule.type === "redirect" && URL.canParse(rule.redirectUrl ?? ""));
    const target = redirect && new URL(redirect.redirectUrl!).href;
    // Redirecting a URL to itself is a no-op in Chrome
    if (redirect && target && target !== url) {
      seen.add(url);
      redirectedBy = redirect;
      if (seen.has(target) || seen.size > MAX_REDIRECTS) return { ...result, outcome: "loop", decidedBy: redirect };
      url = target;
      continue;
    }

    const changes = headerChanges(hits.filter((rule) => rule.type === "modifyHeaders"));
    if (redirectedBy) return { ...result, outcome: "redirected", decidedBy: redirectedBy, changes };
    return { ...result, outcome: changes.length > 0 ? "changed" : "unchanged", changes };
  }
}
