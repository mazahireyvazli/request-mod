import type { AssetPath } from "$app/types";

import { version } from "$app/env";
import { assets, immutable } from "$app/manifest";
import { asset } from "$app/paths";
import { self } from "$app/service-worker";

const SW_ID = "main-sw";
const CACHE_PREFIX = `cc-${SW_ID}`;

const ASSETS_CACHE = `${CACHE_PREFIX}-assets-${version}`;
// Not resolve(): with hash routing it returns "#/…", which never matches a request
const ASSETS: string[] = [
  ...immutable.map(({ path }) => asset(path as AssetPath)), // the app itself
  ...assets.map(({ path }) => asset(path)), // everything in `static`
];

self.addEventListener("install", (event) => {
  void self.skipWaiting();

  async function addAssetsToCache() {
    const cache = await self.caches.open(ASSETS_CACHE);
    await cache.addAll(ASSETS);
  }

  event.waitUntil(addAssetsToCache());
});

self.addEventListener("activate", (event) => {
  async function deleteOldCaches() {
    const cacheKeys = await self.caches.keys();

    return Promise.all(
      cacheKeys
        .filter((key) => key.startsWith(CACHE_PREFIX) && key !== ASSETS_CACHE)
        .map((key) => self.caches.delete(key)),
    );
  }

  event.waitUntil(Promise.all([deleteOldCaches(), self.clients.claim()]));
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    void self.skipWaiting();
  }
});

const respondAssets = async (event: FetchEvent) => {
  const url = new URL(event.request.url);

  const cache = await self.caches.open(ASSETS_CACHE);
  const response = await cache.match(url.pathname);
  if (response) {
    return response;
  }

  return fetch(event.request);
};

self.addEventListener("fetch", async (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);

  if (ASSETS.includes(url.pathname)) {
    event.respondWith(respondAssets(event));
  }
});
