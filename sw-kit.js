const SUPABASE_HOST_RE = /(^|\.)supabase\.co$/i;

export function isSupabaseOrAuthRequest(requestUrl) {
  try {
    const url = typeof requestUrl === "string" ? new URL(requestUrl) : requestUrl;
    if (SUPABASE_HOST_RE.test(url.hostname)) return true;
    if (url.pathname.includes("/auth/v1/")) return true;
    if (url.pathname.includes("/rest/v1/")) return true;
    if (url.pathname.includes("/realtime/v1/")) return true;
    return false;
  } catch {
    return true;
  }
}

export function buildCacheName(appId, version, bucket = "static") {
  const cleanApp = String(appId || "id").toLowerCase().replace(/[^a-z0-9-]/g, "");
  const cleanVer = String(version || "1.0.0").replace(/[^a-zA-Z0-9._-]/g, "");
  return `atlant-${cleanApp}-${bucket}-v${cleanVer}`;
}

export function initAtlantServiceWorker({ appId, version, basePath = "/", precacheUrls = [] }) {
  const scopePrefix = `atlant-${String(appId).toLowerCase().replace(/[^a-z0-9-]/g, "")}-`;
  const staticCache = buildCacheName(appId, version, "static");
  const normalizedBase = basePath.endsWith("/") ? basePath : `${basePath}/`;
  const offlineFallbackUrl = `${normalizedBase}index.html`;

  self.addEventListener("install", (event) => {
    event.waitUntil(
      caches.open(staticCache).then((cache) =>
        cache.addAll(precacheUrls.map((url) => new Request(url, { cache: "reload" })))
      )
    );
  });

  self.addEventListener("activate", (event) => {
    event.waitUntil((async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key.startsWith(scopePrefix) && key !== staticCache).map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })());
  });

  self.addEventListener("message", (event) => {
    if (event.data?.type === "ATLANT_SKIP_WAITING") self.skipWaiting();
  });

  self.addEventListener("fetch", (event) => {
    const { request } = event;
    if (request.method !== "GET") return;
    const url = new URL(request.url);

    if (isSupabaseOrAuthRequest(url)) {
      event.respondWith(fetch(request));
      return;
    }

    if (url.origin !== self.location.origin) return;
    if (!url.pathname.startsWith(normalizedBase)) return;

    if (request.mode === "navigate") {
      event.respondWith(
        fetch(request)
          .then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(staticCache).then((cache) => cache.put(offlineFallbackUrl, copy));
            }
            return response;
          })
          .catch(() => caches.match(offlineFallbackUrl))
      );
      return;
    }

    event.respondWith(
      caches.open(staticCache).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === "basic") cache.put(request, response.clone());
            return response;
          })
          .catch(() => null);
        return cached || (await networkPromise) || new Response("Offline", { status: 503 });
      })
    );
  });
}

export async function registerAtlantServiceWorker({ swPath = "sw.js", basePath = "/", updateGuard = null } = {}) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  const normalizedBase = basePath.endsWith("/") ? basePath : `${basePath}/`;
  const scriptUrl = `${normalizedBase}${swPath.replace(/^\/+/, "")}`;

  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading || updateGuard?.isBusy()) return;
    reloading = true;
    window.location.reload();
  });

  const registration = await navigator.serviceWorker.register(scriptUrl, {
    scope: normalizedBase,
    type: "module",
    updateViaCache: "none"
  });

  const attachWaiting = (worker) => {
    if (worker && updateGuard) updateGuard.setWaitingWorker(worker);
  };
  if (registration.waiting) attachWaiting(registration.waiting);

  registration.addEventListener("updatefound", () => {
    const installing = registration.installing;
    if (!installing) return;
    installing.addEventListener("statechange", () => {
      if (installing.state === "installed" && navigator.serviceWorker.controller) attachWaiting(installing);
    });
  });

  return registration;
}
