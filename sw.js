// Bump this number whenever you change any cached file so phones pick up the update.
const CACHE_NAME = "dylan-log-v17";

// Keep in sync with MENU_ICON_EXT in app.js
const MENU_ICON_EXT = "webp";
const MENU_ICONS = ["home", "trends", "history", "more"].flatMap(name => [
  `./icons/menu/${name}-light.${MENU_ICON_EXT}`,
  `./icons/menu/${name}-dark.${MENU_ICON_EXT}`
]);

// The app cannot start without these. If one is missing, install fails.
const CORE_FILES = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./manifest.json"
];

// Nice to have. A missing file here will not break the install.
const OPTIONAL_FILES = [
  "./Dylan_logo.webp",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  ...MENU_ICONS
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await cache.addAll(CORE_FILES);
      await Promise.allSettled(OPTIONAL_FILES.map(file => cache.add(file)));
    })
  );

  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    )
  );

  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Do not cache external APIs or Google Sheets requests.
  if (url.origin !== self.location.origin) return;

  // Opening the app: try the network first so updates arrive, fall back to cache offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          const copy = response.clone();
          caches.open(CACHE_NAME)
            .then(cache => cache.put("./index.html", copy));
          return response;
        })
        .catch(async () => {
          return await caches.match(request) ||
                 await caches.match("./index.html");
        })
    );
    return;
  }

  // CSS, JS and images: network first (so GitHub updates show up), cache when offline.
  event.respondWith(
    fetch(request)
      .then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});
