const CACHE = "oneul-v2"; // 앱 파일, 오프라인 화면
const PAGES = "oneul-pages-v1"; // 최근에 본 화면 (오프라인에서 보기)
const PHOTOS = "oneul-photos-v1"; // 사진 (파일 이름이 안 바뀌어서 한 번 받으면 끝)
const KEEP = [CACHE, PAGES, PHOTOS];
const PRECACHE = ["/offline.html", "/icons/icon-192.png", "/icons/icon-512.png"];
const MAX_PAGES = 40;
const MAX_PHOTOS = 300;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function trim(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

function cacheFirst(req, name, max) {
  return caches.open(name).then((cache) =>
    cache.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            cache.put(req, res.clone()).then(() => max && trim(name, max));
          }
          return res;
        }),
    ),
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 정적 파일: 캐시 우선 (빠른 화면)
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/fonts/")) {
    event.respondWith(cacheFirst(req, CACHE));
    return;
  }

  // 사진: 캐시 우선. 오프라인에서도 보여요.
  if (url.pathname.startsWith("/api/photo/")) {
    event.respondWith(cacheFirst(req, PHOTOS, MAX_PHOTOS));
    return;
  }

  // 페이지 이동: 네트워크 우선. 받은 화면은 저장해 두고, 끊기면 마지막으로 본 화면을 보여 줘요.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const finalPath = new URL(res.url || req.url).pathname;
          if (finalPath.startsWith("/login") || finalPath.startsWith("/signup")) {
            // 로그아웃 상태면 저장해 둔 화면과 사진을 지워요
            event.waitUntil(Promise.all([caches.delete(PAGES), caches.delete(PHOTOS)]));
          } else if (res.ok && !res.redirected && res.type === "basic") {
            const copy = res.clone();
            event.waitUntil(
              caches
                .open(PAGES)
                .then((c) => c.put(req.url, copy))
                .then(() => trim(PAGES, MAX_PAGES)),
            );
          }
          return res;
        })
        .catch(() =>
          caches
            .open(PAGES)
            .then((c) => c.match(req.url, { ignoreVary: true }))
            .then((hit) => hit || caches.match("/offline.html")),
        ),
    );
  }
});

// 로그아웃할 때 화면에서 알려 줘요
self.addEventListener("message", (event) => {
  if (event.data === "logout") {
    event.waitUntil(Promise.all([caches.delete(PAGES), caches.delete(PHOTOS)]));
  }
});

self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(data.title || "오늘의 우리", {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: data.tag || undefined,
      renotify: !!data.tag,
      data: { url: data.url || "/" },
    }),
  );
});

// 휴대폰이 알림 구독을 새로 바꾸면 서버에도 알려 줘요 (알림이 조용히 끊기지 않게)
self.addEventListener("pushsubscriptionchange", (event) => {
  const old = event.oldSubscription;
  event.waitUntil(
    (event.newSubscription
      ? Promise.resolve(event.newSubscription)
      : self.registration.pushManager.subscribe(
          old ? old.options : { userVisibleOnly: true },
        )
    ).then((sub) =>
      fetch("/api/push", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oldEndpoint: old ? old.endpoint : null, subscription: sub.toJSON() }),
      }),
    ),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) {
          c.navigate(url);
          return c.focus();
        }
      }
      return clients.openWindow(url);
    }),
  );
});
