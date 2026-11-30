/** Helpers for Chrome's declarativeNetRequest `urlFilter` syntax. */

export type ScopeMode = "all" | "domain" | "pattern";

export interface Scope {
  mode: ScopeMode;
  value: string;
}

const HOST = /^[a-z0-9_](?:[a-z0-9_.-]*[a-z0-9_])?(?::\d{1,5})?$/i;
const DOMAIN_FILTER = /^\|\|([^/^*|]+)\^$/;

export function isHost(value: string) {
  return HOST.test(value);
}

/** Accepts anything that looks like a domain or a pasted URL and returns the host part. */
export function toHost(input: string) {
  return input
    .trim()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, "")
    .replace(/^\*\./, "")
    .replace(/[/?#].*$/, "")
    .toLowerCase();
}

export function parseScope(urlFilter: string): Scope {
  const filter = urlFilter.trim();
  if (filter === "" || filter === "*") return { mode: "all", value: "" };

  const host = DOMAIN_FILTER.exec(filter)?.[1];
  if (host && isHost(host)) return { mode: "domain", value: host };

  return { mode: "pattern", value: filter };
}

export function buildUrlFilter({ mode, value }: Scope) {
  if (mode === "all") return "";
  if (mode === "domain") return `||${toHost(value)}^`;
  return value.trim();
}

/** Mirrors Chrome's matching: case-insensitive substring with `*`, `^`, `|` and `||` support. */
export function matchesUrlFilter(urlFilter: string, url: string) {
  let filter = urlFilter.trim() || "*";
  let start = "";
  let end = "";

  if (filter.startsWith("||")) {
    start = "^[a-z][a-z0-9+.-]*://(?:[^/?#]*\\.)?";
    filter = filter.slice(2);
  } else if (filter.startsWith("|")) {
    start = "^";
    filter = filter.slice(1);
  }
  if (filter.endsWith("|")) {
    end = "$";
    filter = filter.slice(0, -1);
  }

  const body = filter
    .replace(/[.+?${}()|[\]\\]/g, "\\$&")
    .replace(/\*+/g, ".*")
    .replace(/\^/g, "(?:[^a-z0-9_.%-]|$)");

  return new RegExp(start + body + end, "i").test(url);
}

/** Returns the canonical URL Chrome would match against, or null if it isn't a web address. */
export function normalizeUrl(input: string) {
  const text = input.trim();
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`;
  return text && URL.canParse(candidate) ? new URL(candidate).href : null;
}
