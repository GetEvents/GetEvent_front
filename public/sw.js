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
const OFFLINE_PAGE = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0b0d12">
<title>Pas de connexion | GetEvent</title>
<style>
  * { box-sizing: border-box; margin: 0; }
  html, body { height: 100%; background: #0b0d12; color: #f4f6fa; }
  body {
    display: flex; align-items: center; justify-content: center;
    padding: calc(24px + env(safe-area-inset-top)) 24px calc(24px + env(safe-area-inset-bottom));
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    text-align: center;
  }
  main { width: 100%; max-width: 360px; }
  .icon {
    width: 88px; height: 88px; margin: 0 auto 28px; border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    background: rgba(0, 168, 255, 0.12); color: #00a8ff;
  }
  h1 { font-size: 24px; font-weight: 700; margin-bottom: 12px; }
  p { font-size: 16px; line-height: 1.5; color: #a3abba; margin-bottom: 32px; }
  button {
    width: 100%; padding: 16px; border: 0; border-radius: 999px;
    background: #00a8ff; color: #04121c; font-size: 16px; font-weight: 700;
    cursor: pointer;
  }
  button:active { opacity: 0.85; }
  small { display: block; margin-top: 16px; font-size: 13px; color: #6b7385; }
</style>
</head>
<body>
<main>
  <div class="icon" aria-hidden="true">
    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M2 2l20 20"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M5 12.9a10 10 0 0 1 5.2-2.8"/>
      <path d="M19 12.9a10 10 0 0 0-2.3-1.6"/><path d="M2 8.8a15 15 0 0 1 4.2-2.6"/>
      <path d="M22 8.8a15 15 0 0 0-11.3-3.7"/><path d="M12 20h.01"/>
    </svg>
  </div>
  <h1>Pas de connexion</h1>
  <p>Vérifiez votre connexion internet ou désactivez le mode avion, puis réessayez.</p>
  <button type="button" onclick="location.reload()">Réessayer</button>
  <small>La page se recharge dès que le réseau revient.</small>
</main>
<script>addEventListener("online", function () { location.reload(); });</script>
</body>
</html>`;

const offlineResponse = () =>
  new Response(OFFLINE_PAGE, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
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
