const CACHE = "oneul-v3"; // 오프라인 화면, 아이콘
const STATIC = "oneul-static-v1"; // 앱 파일·글꼴 (배포할 때마다 새 파일이 생겨서 개수를 제한해요)
const PAGES = "oneul-pages-v2"; // 최근에 본 화면 (오프라인에서 보기)
const PHOTOS = "oneul-photos-v2"; // 사진 (파일 이름이 안 바뀌어서 한 번 받으면 끝)
const KEEP = [CACHE, STATIC, PAGES, PHOTOS];
const PRECACHE = ["/offline.html", "/icons/icon-192.png", "/icons/icon-512.png"];
const MAX_STATIC = 250;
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
      // 앱을 열 때 이 파일이 깨어나기를 기다리지 않고 서버에 먼저 물어봐요
      .then(() => self.registration.navigationPreload?.enable().catch(() => {}))
      .then(() => self.clients.claim()),
  );
});

async function trim(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

/** 화면 받기. 미리 물어본 답이 있으면 그걸 쓰고, 없으면 지금 받아요. */
async function getPage(event) {
  return (await event.preloadResponse) || fetch(event.request);
}

/** 화면이 쓰는 앱 파일 중 이 기기에 아직 없는 것 */
async function missingFiles(html) {
  const files = new Set(html.match(/\/_next\/static\/[\w./~%-]+\.(?:js|css)/g));
  const have = new Set((await (await caches.open(STATIC)).keys()).map((r) => new URL(r.url).pathname));
  return [...files].filter((f) => !have.has(f));
}

/** 받은 화면을 저장해 둬요. 로그인이 풀렸으면 저장해 둔 화면과 사진을 지워요. */
async function savePage(url, res) {
  const finalPath = new URL(res.url || url).pathname;
  // 화면 이동 요청은 어디로 돌려보내졌는지 안 보여요. 홈이 돌려보내는 곳은 로그인 화면뿐이에요.
  const sentAway = res.type === "opaqueredirect" && finalPath === "/";
  if (sentAway || finalPath.startsWith("/login") || finalPath.startsWith("/signup")) {
    await Promise.all([caches.delete(PAGES), caches.delete(PHOTOS)]);
  } else if (res.ok && !res.redirected && res.type === "basic") {
    const home = new URL(url).pathname === "/" ? res.clone().text() : null;
    await (await caches.open(PAGES)).put(url, res);
    await trim(PAGES, MAX_PAGES);
    if (home) {
      // 홈은 다음에 켤 때 바로 보여 주려고, 쓰는 앱 파일도 같이 받아 둬요
      const missing = await missingFiles(await home);
      if (missing.length) {
        await (await caches.open(STATIC)).addAll(missing);
        await trim(STATIC, MAX_STATIC);
      }
    }
  }
}

/**
 * 앱을 막 켰을 때 먼저 보여 줄, 저장해 둔 홈. 없으면 null이라 평소처럼 서버를 기다려요.
 * <html data-saved>를 보고 화면이 스스로 새 내용을 불러와요 (saved-home.tsx).
 */
async function savedHome() {
  // 이미 열린 화면이 있으면 앱을 켠 게 아니라 새로고침이에요. 그때 또 저장본을 주면 새로고침이 되풀이될 수 있어요.
  const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  if (open.length || !self.navigator.onLine) return null;
  const hit = await (await caches.open(PAGES)).match(new URL("/", self.location.origin).href, { ignoreVary: true });
  if (!hit) return null;
  const html = await hit.text();
  // 새로 배포해서 옛 앱 파일이 서버에 없을 수 있어요. 이 기기에 다 있을 때만 보여 줘야 버튼이 눌려요.
  if ((await missingFiles(html)).length) return null;
  return marked(new Response(html, { headers: hit.headers }), "data-saved");
}

/** 저장해 둔 화면에 표시를 달아서, 화면이 스스로 새 내용을 불러올 수 있게 해요 (data-old는 live-refresh.tsx) */
async function marked(res, name) {
  return new Response((await res.text()).replace("<html ", `<html ${name}="1" `), { headers: res.headers });
}

// 진짜 파일만 저장해요. 로그인이 풀려서 로그인 화면으로 돌려보내진 응답이 사진 자리에 저장되면 안 되니까요.
function cacheable(res, onlyImages) {
  if (!res.ok || res.redirected || res.type !== "basic") return false;
  if (onlyImages && !(res.headers.get("content-type") || "").startsWith("image/")) return false;
  return true;
}

function cacheFirst(req, name, max, onlyImages) {
  return caches.open(name).then((cache) =>
    cache.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (cacheable(res, onlyImages)) {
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
    event.respondWith(cacheFirst(req, STATIC, MAX_STATIC));
    return;
  }

  // 사진: 캐시 우선. 오프라인에서도 보여요.
  if (url.pathname.startsWith("/api/photo/")) {
    event.respondWith(cacheFirst(req, PHOTOS, MAX_PHOTOS, true));
    return;
  }

  // 페이지 이동: 네트워크 우선. 받은 화면은 저장해 두고, 끊기면 마지막으로 본 화면을 보여 줘요.
  if (req.mode === "navigate") {
    // 상대방 노트, 월경 달력, 초대 코드, 운영자 화면은 민감해서 이 기기에 화면을 저장해 두지 않아요
    if (["/note", "/cycle", "/connect", "/operator"].some((p) => url.pathname === p || url.pathname.startsWith(`${p}/`))) {
      event.respondWith(getPage(event).catch(() => caches.match("/offline.html")));
      return;
    }
    const page = getPage(event);
    // 다음에 켤 때와 오프라인에서 쓸 화면. 저장본을 먼저 보여 줘도 새로 받아 둬요.
    event.waitUntil(page.then((res) => savePage(req.url, res.clone())).catch(() => {}));
    const network = () =>
      page.catch(() =>
        caches
          .open(PAGES)
          .then((c) => c.match(req.url, { ignoreVary: true }))
          .then((hit) => (hit ? marked(hit, "data-old") : caches.match("/offline.html"))),
      );
    const home = url.pathname === "/" && !url.search;
    event.respondWith(home ? savedHome().catch(() => null).then((saved) => saved || network()) : network());
  }
});

// 로그아웃할 때, 앱을 내릴 때 화면에서 알려 줘요
self.addEventListener("message", (event) => {
  if (event.data === "save-home") {
    // 방금 쓴 것까지 담아 둬요. 다음에 켰을 때 쓰기 전의 홈이 먼저 보이지 않게.
    const url = new URL("/", self.location.origin).href;
    event.waitUntil(fetch(url).then((res) => savePage(url, res)).catch(() => {}));
  }
  if (event.data === "logout") {
    event.waitUntil(Promise.all([caches.delete(PAGES), caches.delete(PHOTOS)]));
  }
});

self.addEventListener("push", (event) => {
  // 내용이 이상해도 알림은 꼭 띄워요 (안 띄우면 아이폰이 알림 구독을 끊을 수 있어요)
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  // icon: 알림 오른쪽 그림. 앱 로고는 휴대폰이 왼쪽에 이미 보여 줘서, 여기에는 알림 종류 그림을 넣어요.
  //       (비워 두면 안드로이드 크롬이 주소 첫 글자로 된 그림을 대신 넣어요)
  // badge: 화면 맨 위에 뜨는 작은 그림. 휴대폰이 투명한 곳만 빼고 한 색으로 칠해서, 앱 아이콘 모양에서 하트 자리를 투명하게 뚫었어요.
  const kind = /^[a-z]+$/.test(data.kind || "") ? data.kind : "etc";
  event.waitUntil(
    self.registration.showNotification(data.title || "오늘의 우리", {
      body: data.body || "",
      icon: `/icons/push-${kind}.png`,
      badge: "/icons/badge-96.png",
      tag: data.tag || undefined,
      // quiet면 같은 알림을 소리·진동 없이 내용만 바꿔요
      renotify: !!data.tag && !data.quiet,
      silent: !!data.quiet,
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
      const c = list.find((w) => "focus" in w);
      if (!c) return clients.openWindow(url);
      // 열려 있는 앱을 앞으로 가져오고 알림이 가리키는 화면으로 옮겨요. 옮기지 못하면 새로 열어요.
      return c
        .focus()
        .then((w) => (w || c).navigate(url))
        .catch(() => clients.openWindow(url));
    }),
  );
});
