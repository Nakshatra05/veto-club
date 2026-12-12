// Never persist API responses, room URLs, ballot receipts, or form data.
const version = "veto-shell-v2";
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(version)
      .then((c) => c.addAll(["/", "/mark.svg", "/buddy.svg"]))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("veto-shell-") && k !== version)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (
    req.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/")
  )
    return;
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then(async (r) => {
          if (r.ok && url.pathname === "/")
            await (await caches.open(version)).put("/", r.clone());
          return r;
        })
        .catch(() => caches.match("/")),
    );
  } else if (
    url.pathname.startsWith("/assets/") ||
    ["/mark.svg", "/buddy.svg"].includes(url.pathname)
  ) {
    event.respondWith(
      caches.match(req).then(
        (r) =>
          r ||
          fetch(req).then(async (result) => {
            if (result.ok)
              await (await caches.open(version)).put(req, result.clone());
            return result;
          }),
      ),
    );
  }
});
