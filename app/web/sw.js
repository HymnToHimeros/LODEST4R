// Keeps the page itself on the phone, so that it opens without the internet. It touches nothing else: none of the person's data and no question to any server.
// The lists of files and the mark of this version are filled in when the page is built (vite.web.config.ts).
// What is in the second list is large, and not everybody needs it. It is fetched when it is used for the first time, and stays from then on.
const FILES = [], LATER = [], MARK = "";
const SHELF = `lodest4r-page-${MARK}`, HOME = new URL("./", self.location).href;

// All files of a version arrive together or not at all, so an old page never gets half of a new one.
self.addEventListener("install", (e) => e.waitUntil((async () => {
  const shelf = await caches.open(SHELF);
  await shelf.addAll(FILES.map((f) => new Request(HOME + f, { cache: "reload" })));
  await self.skipWaiting();
})()));
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith("lodest4r-page-") && name !== SHELF) await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener("fetch", (e) => {
  const { method, url } = e.request, name = url.split(/[?#]/)[0].slice(HOME.length);
  const later = LATER.includes(name);
  if (method !== "GET" || !url.startsWith(HOME) || !(later || FILES.includes(name))) return;
  e.respondWith((async () => {
    const shelf = await caches.open(SHELF), had = await shelf.match(HOME + name);
    if (had) return had;
    const got = await fetch(e.request);
    // No room for it only means that it is fetched again next time.
    if (later && got.ok) e.waitUntil(shelf.put(HOME + name, got.clone()).catch(() => {}));
    return got;
  })());
});
