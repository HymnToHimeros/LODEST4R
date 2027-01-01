// Keeps the page itself on the phone, so that it opens without the internet. It touches nothing else: none of the person's data and no question to any server.
// The list of files and the mark of this version are filled in when the page is built (vite.web.config.ts).
const FILES = [], MARK = "";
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
  if (method !== "GET" || !url.startsWith(HOME) || !FILES.includes(name)) return;
  e.respondWith((async () => (await (await caches.open(SHELF)).match(HOME + name)) ?? fetch(e.request))());
});
