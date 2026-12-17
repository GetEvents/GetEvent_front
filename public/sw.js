// v2 : purge les pages privées mises en cache par la v1.
const CACHE_NAME = "getevent-pwa-v2";

// En développement (localhost), les fichiers JS gardent le même nom alors
// que leur contenu change : on ne met rien en cache, on garde seulement les
// notifications push.
const IS_DEV_HOST = ["localhost", "127.0.0.1", "[::1]"].includes(
  self.location.hostname,
);

// Pages propres à l'utilisateur connecté : jamais mises en cache (appareil
// partagé) et jamais remplacées par une copie d'un autre compte.
const PRIVATE_PATHS = [
  "/dashboard",
  "/tickets",
  "/settings",
  "/messages",
  "/favorites",
  "/auth",
];

// Réponse de secours quand le réseau échoue et que rien n'est en cache :
// respondWith() exige toujours une Response (sinon « Failed to convert
// value to 'Response' » et la page tombe en erreur réseau).
const offlineResponse = () =>
  new Response(
    "<!doctype html><meta charset=utf-8><title>Hors connexion</title>" +
      '<p style="font-family:sans-serif;padding:2rem">Vous êtes hors connexion. ' +
      "Vérifiez votre réseau puis rechargez la page.</p>",
    {
      status: 503,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    },
  );
const STATIC_ASSETS = ["/", "/manifest.webmanifest", "/flashicon.png"];

// 1. Installation : mise en cache immédiate des assets de démarrage
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

// 2. Activation : nettoyage des anciens caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (IS_DEV_HOST || key !== CACHE_NAME) {
              return caches.delete(key);
            }
          }),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// 3. Gestion des requêtes réseau (Fetch)
self.addEventListener("fetch", (event) => {
  if (IS_DEV_HOST) return;
  const { request } = event;

  // Ignorer les requêtes non-GET et les appels API / Socket
  if (
    request.method !== "GET" ||
    request.url.includes("/api/") ||
    request.url.includes("/socket.io/") ||
    request.url.startsWith("chrome-extension")
  ) {
    return;
  }

  const url = new URL(request.url);

  // Autres domaines (Cloudinary, Google Maps, backend…) : le navigateur les
  // gère lui-même, sans passer par notre cache.
  if (url.origin !== self.location.origin) return;

  // A. Assets statiques (JS, CSS, images, polices) : Cache-First avec rafraîchissement en tâche de fond (Stale-While-Revalidate)
  const isStaticAsset =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/images/") ||
    url.pathname.match(/\.(png|jpg|jpeg|svg|webp|ico|woff|woff2|css|js)$/);

  if (isStaticAsset) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const fetchPromise = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const responseToCache = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(request, responseToCache);
              });
            }
            return networkResponse;
          })
          .catch(() => cachedResponse || Response.error());

        return cachedResponse || fetchPromise;
      }),
    );
    return;
  }

  // B. Pages HTML / Navigations : Network-First avec fallback cache
  if (request.mode === "navigate") {
    const isPrivate = PRIVATE_PATHS.some(
      (path) => url.pathname === path || url.pathname.startsWith(`${path}/`),
    );
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (
            !isPrivate &&
            networkResponse &&
            networkResponse.status === 200 &&
            !networkResponse.redirected
          ) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseToCache);
            });
          }
          return networkResponse;
        })
        .catch(async () => {
          if (isPrivate) return offlineResponse();
          return (
            (await caches.match(request)) ||
            (await caches.match("/")) ||
            offlineResponse()
          );
        }),
    );
    return;
  }

  // C. Autres requêtes : réseau direct avec fallback cache
  event.respondWith(
    fetch(request).catch(async () => {
      return (await caches.match(request)) || Response.error();
    }),
  );
});

// 4. Écoute des notifications Push
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "GetEvent", message: event.data ? event.data.text() : "" };
  }

  const title = data.title || "GetEvent";
  const message = data.message || "Nouvelle notification";
  const url = data.url || "/";
  const unreadCount = data.unreadCount;

  if ("setAppBadge" in self.navigator) {
    if (typeof unreadCount === "number" && unreadCount > 0) {
      self.navigator.setAppBadge(unreadCount).catch(() => {});
    } else if (unreadCount === 0) {
      self.navigator.clearAppBadge().catch(() => {});
    }
    // Sans nombre (push d'un message de discussion) : la pastille garde le
    // nombre de notifications non lues au lieu d'être remplacée par un point.
  }

  const options = {
    body: message,
    icon: "/flashicon.png",
    badge: "/flashicon.png",
    vibrate: [100, 50, 100],
    data: {
      url: url,
      unreadCount: unreadCount,
    },
    // Messages de discussion : une notification par conversation, remplacée
    // (avec son et vibration) à chaque nouveau message.
    ...(data.tag ? { tag: data.tag, renotify: Boolean(data.renotify) } : {}),
    actions: [
      {
        action: "open",
        title: "Ouvrir",
      },
    ],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// 5. Clic sur la notification
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawUrl = event.notification.data?.url || "/";
  const fullUrl = new URL(rawUrl, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && "focus" in client) {
            client.navigate(fullUrl);
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(fullUrl);
        }
      }),
  );
});
