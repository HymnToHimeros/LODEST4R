// Opens the program's real screens in a browser, with the pictures and lists the websites have today and with an account
// full of awkward things: banners without a name, weapons only, somebody no list knows, codes nobody has described.
// Then it goes through every page of every game and tells what looks broken.
//
//   node tests/screens.mjs [sizes] [games]        e.g.  node tests/screens.mjs 1080x740,1475x915 genshin,star-rail
//
// It needs a browser that Playwright can drive: `npm i --no-save playwright-core`, and CHROME=path if none is found.
// It writes pictures and found.txt to screens-out/, which is never committed. It ends with an error if anything was found.

import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { createServer } from "vite";

const root = join(import.meta.dirname, "..");
const need = createRequire(import.meta.url);
let chromium;
for (const name of ["playwright-core", "playwright"]) try { ({ chromium } = need(name)); break; } catch { /* The other one may be there. */ }
if (!chromium) throw new Error("Playwright is missing. Run: npm i --no-save playwright-core");

const IDS = ["genshin", "star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"];
const SOURCE = { genshin: "enka", "star-rail": "star-rail", zenless: "nanoka", "wuthering-waves": "wuthering", endfield: "akedata", "silver-palace": "silver-palace" };
const sizes = (process.argv[2] ?? "1080x740,1475x915").split(",").map((s) => s.split("x").map(Number));
const games = process.argv[3]?.split(",") ?? IDS;
const out = join(root, "screens-out");

/** The preview has no Windows side. Here the lists really come from the web, and pictures arrive late, cut loose from their address and never by way of a redirect, as in the program. */
const live = {
  name: "live", enforce: "pre",
  transform(code, id) {
    const file = id.split("?")[0].replaceAll("\\", "/");
    const swap = (...pairs) => pairs.reduce((c, [a, b]) => { const n = c.replace(a, b); if (n === c) throw new Error(`${file} changed, so tests/screens.mjs must follow it: ${a}`); return n; }, code);
    if (file.endsWith("app/preview/main.tsx")) return swap(["const store = new Store(host);", "const store = new Store(host); (window as any).store = store;"], ['kept: async () => { throw new Error("This only works in the Windows app."); },', 'kept: async (name: string) => { const text = localStorage.getItem(`made-up/${name}`); if (!text) throw new Error("Not there."); return text; },']);
    if (file.endsWith("app/ui/pictures.ts")) return swap(["if (!inside()) return Promise.resolve(url);", ""], [/invoke<ArrayBuffer>\("picture", [^)]*\)/, 'new Promise((g) => setTimeout(g, 90)).then(() => fetch(url, { redirect: "error" })).then((r) => { if (!r.ok) throw new Error("no picture"); return r.arrayBuffer(); })']);
  },
};
const server = await createServer({ configFile: false, root: join(root, "app/preview"), publicDir: false, plugins: [live], logLevel: "error", server: { port: 0, hmr: false, fs: { allow: [root] } } });
await server.listen();
const home = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ["--disable-web-security"], ...(process.env.CHROME && { executablePath: process.env.CHROME }) });

/** Runs inside the page, before the program is looked at: writes the awkward account. */
async function fill([sources, dir]) {
  const from = (p) => import(/* @vite-ignore */ `/@fs/${dir}/${p}`.replace("/@fs//", "/@fs/"));
  const { store } = window, now = Date.now(), DAY = 86_400_000, s = structuredClone(store.state), who = {};
  const { emptyData } = await from("app/core/state.ts"), { mergeLive } = await from("app/core/live.ts"), { answer, madeUp } = await from("tests/made-up.ts");
  s.settings.server = true;
  for (const a of s.accounts) {
    const look = await (await from(`connections/${sources[a.packId]}/pictures.ts`)).default.load(async (_, url) => (await fetch(url)).text());
    const all = look.everyone.map((name) => ({ name, ...look.person(name) })), top = all.filter((p) => p.rarity === Math.max(...all.map((x) => x.rarity ?? 0)));
    // The widest artwork is the hardest to place.
    const shape = (url) => new Promise((done) => { const i = new Image(); i.onload = () => done(i.naturalWidth / i.naturalHeight); i.onerror = () => done(0); i.src = url; });
    who[a.packId] = top.at(-1).name;
    for (const p of top.slice(-4)) if ((await shape(p.art)) > (await shape(all.find((x) => x.name === who[a.packId]).art)) + 0.1) who[a.packId] = p.name;
    // Events and rewards come from the server. Here they are made up, and only two of them have a picture.
    const pack = s.packs[a.packId].pack, made = madeUp(pack, now, top.slice(0, 2).map((p) => p.art));
    localStorage.setItem(`lodest4r-live-${a.packId}`, JSON.stringify(mergeLive(undefined, answer(a.packId, now, made.short), now)));
    for (const [name, items] of Object.entries(made.lists)) localStorage.setItem(`made-up/list-${a.packId}-${name}.json`, JSON.stringify(items));
    const d = (s.data[a.id] ??= emptyData()), banner = s.packs[a.packId].pack.banners[0].id;
    const arms = { genshin: "Mistsplitter Reforged", "star-rail": "In the Night", zenless: "Steel Cushion", "wuthering-waves": "Verdant Summit" }[a.packId];
    d.about = {
      ...d.about,
      owned: all.map((p, i) => ({ id: `x${i}`, name: p.name, rarity: p.rarity ?? 5, level: [90, 80, 1][i % 3], rank: i % 7, element: p.element, kind: p.kind })),
      running: [{ name: "", ends: now + 15 * DAY, prizes: [who[a.packId]] }, ...(arms ? [{ name: "", ends: now + 15 * DAY, prizes: [arms] }] : []), { name: "", ends: now + 20 * DAY, prizes: ["Somebody Brandnew"] }, { name: "Only a name", ends: now + 5 * DAY, prizes: [] }],
      codes: [{ code: "NOBODYSAIDWHAT", gives: [] }, { code: "SOMETHING", gives: ["Mora, 20,000"] }],
      events: [{ name: "An event", ends: now + 3 * DAY, done: false }],
    };
    d.pulls[banner] = top.slice(-8).map((p, i) => [String(10 ** 15 + i), now - (9 - i) * 9 * DAY, p.name, p.rarity]);
  }
  localStorage.setItem("lodest4r-app", JSON.stringify(s));
  return who;
}

/** Runs inside the page: everything that looks broken right now. */
async function check() {
  const found = [], say = (what, e) => found.push(`${what}: ${(e.closest("li, button, article, section, p")?.textContent ?? e.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 70) || e.className}`);
  const root = document.querySelector("main") ?? document.body, box = (e) => e.getBoundingClientRect();
  const seen = (e) => { const b = box(e); return b.width > 2 && b.height > 2 && b.bottom > 0 && b.top < innerHeight && getComputedStyle(e).visibility !== "hidden"; };
  for (const e of root.querySelectorAll("*:not(svg *, script, style, option)")) {
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()), text = (e.textContent ?? "").trim();
    if (own && seen(e) && /^[,;:·)\]]|\s,|,\s*,|\(\s*\)|,$|undefined|\bNaN\b|\bnull\b|\[object|Infinity/.test(text)) say("Stray words", e);
    if (/^(STRONG|SMALL|H1|H2|H3|DT|DD|LABEL|BUTTON)$/.test(e.tagName) && !text && !e.children.length && !e.getAttribute("aria-label") && seen(e)) say(`Empty ${e.tagName.toLowerCase()}`, e);
  }
  // Nobody can have a picture of the invented character, but the drawn sign in its place is fine everywhere except on a banner card.
  for (const e of root.querySelectorAll(".picture:not(.ready)")) if (seen(e) && box(e).width > 24 && !e.closest("li, button")?.textContent.includes("Somebody Brandnew")) say("Picture missing", e);
  // A picture that is larger than its frame only shows a corner of itself, which is only meant that way for artworks. The games' icons beside the page count too.
  for (const e of document.querySelectorAll(".picture.ready:not(.art) > img")) { const f = e.parentElement; if (seen(f) && (e.offsetWidth > f.clientWidth * 1.3 || e.offsetHeight > f.clientHeight * 1.3)) say("Only a corner of a picture shows", f); }
  // A banner card may have its own way of standing in, but it is never just a coloured box.
  for (const e of root.querySelectorAll("ul.running > li")) if (seen(e) && box(e).top < innerHeight - 40 && !e.querySelector(".ready, [data-stand-in]")) say("Banner without a picture", e);
  // In a window of the usual size every door of a page is in sight. Smaller ones may fade the row out at its edge.
  for (const e of root.querySelectorAll(".doors")) if (innerWidth >= 1000 && seen(e) && e.scrollWidth > e.clientWidth + 1) say(`Doors that don't fit (${e.scrollWidth - e.clientWidth} too many)`, e.lastElementChild);
  // What a field says while it is empty has to fit into it. A search keeps room for the cross that empties it.
  for (const e of root.querySelectorAll("input[placeholder]")) if (seen(e) && !e.value) {
    const c = getComputedStyle(e), pen = document.createElement("canvas").getContext("2d"); pen.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
    if (pen.measureText(e.placeholder).width > e.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) - (e.type === "search" ? 20 : 0)) found.push(`Words cut off in a field: ${e.placeholder}`);
  }
  const tiles = [...root.querySelectorAll(".person .bust .picture.ready img")].filter(seen), round = [];
  for (const e of tiles) {
    // Only the part of the picture that the tile shows counts: many portraits are taller than their tile.
    const css = getComputedStyle(e), [w, h] = [e.naturalWidth, e.naturalHeight], i = box(e), t = box(e.closest(".bust"));
    const k = css.objectFit === "contain" ? Math.min(i.width / w, i.height / h) : Math.max(i.width / w, i.height / h), at = css.objectPosition.split(" ").map((x) => parseFloat(x) / 100);
    const left = i.left + (i.width - w * k) * at[0], top = i.top + (i.height - h * k) * at[1];
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const pen = c.getContext("2d", { willReadFrequently: true }); pen.drawImage(e, (left - t.left) * (64 / t.width), (top - t.top) * (64 / t.height), w * k * (64 / t.width), h * k * (64 / t.height));
    const clear = (x, y) => pen.getImageData(x, y, 1, 1).data[3] < 60;
    // Shoulders reach into the two lower corners of a square portrait. A round one has nothing there.
    if ([[2, 61], [61, 61]].every(([x, y]) => clear(x, y))) round.push(e);
  }
  // Now and then somebody is drawn narrow. A game with round portraits has nothing else.
  if (tiles.length > 2 && round.length > tiles.length * 0.75 && getComputedStyle(tiles[0].closest(".bust")).borderRadius !== "50%") say("Round pictures on square tiles", round[0]);
  const worlds = [...root.querySelectorAll(".world")];
  if (worlds.length > 1) {
    const level = (sel) => { const y = worlds.map((w) => w.querySelector(sel)).filter(Boolean).map((e) => box(e).bottom); return y.length && Math.max(...y) - Math.min(...y) > 3; };
    if (level(".world-name")) found.push("The names on the posters don't stand at one height");
    for (const w of worlds) {
      const img = w.querySelector(".art img"); if (!img?.naturalWidth) continue;
      const b = box(img), k = getComputedStyle(img).objectFit === "contain" ? Math.min(b.width / img.naturalWidth, b.height / img.naturalHeight) : b.height / img.naturalHeight;
      if ((img.naturalHeight * k) / box(w).height < 0.72) say("Artwork is too small on its poster", w);
    }
  }
  if (root.scrollWidth - root.clientWidth > 1) found.push("The page is wider than the window");
  return [...new Set(found)];
}

mkdirSync(out, { recursive: true });
const found = [];
for (const [width, height] of sizes) {
  const page = await (await browser.newContext({ viewport: { width, height } })).newPage();
  page.on("pageerror", (e) => found.push(`${width}x${height} | program | ${e.message}`));
  const bare = () => page.addStyleTag({ content: ".preview>header{display:none!important}.preview{height:100vh!important;grid-template-rows:100%!important}" });
  const look = async (name) => {
    // Pictures get time to arrive, but a missing one doesn't hold everything up.
    await page.waitForFunction(() => ![...document.querySelectorAll("main .picture:not(.ready)")].some((e) => { const b = e.getBoundingClientRect(); return b.width > 24 && b.top < innerHeight && b.bottom > 0; }), null, { timeout: 7000 }).catch(() => {});
    for (const f of await page.evaluate(check)) found.push(`${width}x${height} | ${name} | ${f}`);
    await page.screenshot({ path: join(out, `${width}-${name.replace(/[^\w]+/g, "-")}.jpg`), type: "jpeg", quality: 75 });
  };
  await page.goto(home); await page.waitForFunction(() => window.store);
  const who = await page.evaluate(fill, [SOURCE, root.replaceAll("\\", "/")]);
  await page.reload(); await page.waitForFunction(() => window.store); await bare(); await page.waitForTimeout(4000);
  await look("start, as it comes");
  for (const id of games) {
    const name = await page.evaluate((g) => window.store.state.packs[g].pack.name, id);
    await page.click(`.switcher button[aria-label="${name}"]`); await page.waitForTimeout(900);
    for (const tab of await page.locator("nav.pages > button").allTextContents()) {
      await page.locator("nav.pages > button", { hasText: tab }).first().click(); await page.waitForTimeout(900); await look(`${id} ${tab}`);
      const doors = await page.locator("main .doors button strong, main .doors button b, main .doors button span:first-child").evaluateAll((x) => [...new Set(x.map((e) => e.textContent))]).catch(() => []);
      for (const door of doors) {
        const b = page.locator("main .doors button", { hasText: door }).first();
        // In this preview the teams are worked out in the page itself, which hears nothing for some seconds. In the program that happens beside the window.
        if (await b.isVisible().catch(() => false)) { await b.click({ timeout: 15000 }).catch(() => found.push(`${width}x${height} | ${id} ${tab} | Can't be pressed: ${door}`)); await page.waitForTimeout(700); await look(`${id} ${tab} ${door}`);
          // Some doors lead to a page of their own. Back from there, the next one can be tried.
          if (!(await page.locator("main .doors").count())) { await page.locator("main .crumbs button").first().click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(600); } }
      }
    }
    await page.locator(".more button", { hasText: "Connections" }).click(); await page.waitForTimeout(900);
    for (const [i, leaf] of (await page.locator("main .book .parts button").allTextContents()).entries()) {
      await page.locator("main .book .parts button").nth(i).click(); await page.waitForTimeout(700); await look(`${id} Connections ${leaf}`);
    }
    // Chosen by hand, through the program's own picker, the way a person does it.
    await page.locator("nav.pages > button").first().click(); await page.waitForTimeout(900);
    await page.locator("button.change-art").first().click();
    await page.locator(".art-picker ul.who button", { hasText: who[id] }).first().click();
    await page.waitForFunction(() => !document.querySelector(".art-picker footer .buttons button").disabled, null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(600); await page.locator(".art-picker footer .buttons button").first().click(); await page.waitForTimeout(900);
    await look(`${id} with somebody chosen`);
  }
  await page.reload(); await page.waitForFunction(() => window.store); await bare(); await page.waitForTimeout(5000);
  await look("start, with everybody chosen by hand");
  await page.context().close();
}
await browser.close(); await server.close();
writeFileSync(join(out, "found.txt"), found.join("\n"));
console.log(found.length ? `${found.join("\n")}\n\n${found.length} things look broken. Pictures: ${out}` : "Nothing looks broken.");
process.exit(found.length ? 1 : 0);
