// Keeps the page itself on the phone, so that it opens without the internet. It touches nothing else: none of the person's data and no question to any server.
// The lists of files and the mark of this version are filled in when the page is built (vite.web.config.ts).
// What is in the second list is large, and not everybody needs it. It is fetched when it is used for the first time, and stays from then on.
const FILES = ["","assets/index-DOSKZLq-.js","assets/icon-192-D6qyJhzg.png","assets/index-WIATrnS4.css","assets/marcellus-latin-400-normal-D3-Blw1c.woff2","assets/ysabeau-office-latin-wght-normal-nSj1ng7G.woff2","app.webmanifest","icon-192.png","icon-512.png"], LATER = ["assets/advisor.worker-DQynyVpv.js","assets/app-464Yglw-.js","assets/app-BzzAdHRQ.js","assets/app-CVzCZXlh.js","assets/app-DoeUBzoE.js","assets/app-NdnA7mcr.js","assets/app-XmvYG_8J.js","assets/base-B8zb3FUb.js","assets/base-CzdEFio7.js","assets/base-Dw-8ZjdJ.js","assets/base-JgfPLM82.js","assets/base-pSAU1-pI.js","assets/better-CAYP3Aby.js","assets/better-CWjHlEw5.js","assets/better-ClBtD3mY.js","assets/better-D-GbT7zM.js","assets/better-DZdPzJfN.js","assets/better-mbU8LX-P.js","assets/builds-BqFihKiU.js","assets/builds-Cu5X0Jp1.js","assets/builds-DKZWsKjZ.js","assets/builds-DqSaA3qt.js","assets/builds-fKi-ioE5.js","assets/characters-BRJYjiRO.js","assets/characters-Be_zpIiD.js","assets/characters-BzLk4rUS.js","assets/characters-D7Ly9fN2.js","assets/characters-DeTGyzzT.js","assets/characters-YLOV2L5W.js","assets/cones-BUBO-W_-.js","assets/dress-DuxizSH4.js","assets/gear-0tmgU9Kv.js","assets/gear-BEM2hGjo.js","assets/gear-CvKAj1_f.js","assets/gear-Cx_cG1a9.js","assets/gear-D8DfJ1LG.js","assets/gear-DKMV5I0k.js","assets/gear-names-CE6HxA-e.js","assets/gear-names-CMkB7ijV.js","assets/gear-names-CsfAYWy3.js","assets/gear-names-D0oMEf6m.js","assets/gear-names-Di0izJZE.js","assets/kits-B3QWNPim.js","assets/kits-BM3GIWot.js","assets/kits-Busp2LMo.js","assets/kits-DlnCk0nV.js","assets/kits-DvLD4NE4.js","assets/known-B6PQ8Gpy.js","assets/known-BT3sgdUg.js","assets/known-BVU8wbln.js","assets/known-CqqbUCe6.js","assets/known-DLeDE8A8.js","assets/known-DLsao2tt.js","assets/learned-BMoRjrT_.js","assets/learned-CBbUmJTB.js","assets/learned-CZ6xYSwN.js","assets/learned-D3cVmSDK.js","assets/learned-DEr5XeKR.js","assets/learned-bpDb_euu.js","assets/live-Ba9zA3i2.js","assets/moves-5mvLlB41.js","assets/moves-BoJN6vMs.js","assets/moves-qIl5dACd.js","assets/notation-D29bQZcl.js","assets/own-Bw6ATRwI.js","assets/own-CaBZvsHR.js","assets/own-ChGEzI5I.js","assets/own-CpVo-8oP.js","assets/own-DO10vIRB.js","assets/own-DjzugXuD.js","assets/reasons-BUnEAFxk.js","assets/reasons-C05CflDY.js","assets/reasons-CUwf_TAl.js","assets/reasons-DFT8yhVu.js","assets/reasons-DMJkJFad.js","assets/reasons-iPzQYXBU.js","assets/seconds-CVtDJ236.js","assets/steps-CzID38SL.js","assets/strengths-B4cgwjVX.js","assets/strengths-BOsPmU1D.js","assets/strengths-Bl8JGzZg.js","assets/strengths-DShugEDt.js","assets/strengths-Jh7_rGun.js","assets/strengths-wosbXrx_.js","assets/ways-rdR0hvJe.js"], MARK = "67f82d3299303d64";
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
