// Opens the page a phone gets from the internet (app/web), as it is published, in a browser the size of a phone.
// A made-up PC and a made-up LODEST4R server stand on the other side, so nobody's account is touched. Everything a person does there is done once:
// coming in with a code, typing, being offline, a second tab, two answers, and being signed out.
//
//   node tests/web.mjs [parts]        e.g.  node tests/web.mjs camera,password
//   node tests/web.mjs maps           opens the map of every game with the real websites, so it isn't among the others
//
// It writes pictures to screens-out/web-*.png, and ends with an error if something is wrong.
//
// It needs a browser that Playwright can drive, see tests/screens.mjs.

import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { createServer as serve } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { build, createServer } from "vite";

const root = join(import.meta.dirname, ".."), out = join(root, "screens-out"), made = join(tmpdir(), `lodest4r-web-${process.pid}`);
const need = createRequire(import.meta.url);
let playwright;
for (const name of ["playwright-core", "playwright"]) try { playwright = need(name); break; } catch { /* The other one may be there. */ }
if (!playwright) throw new Error("Playwright is missing. Run: npm i --no-save playwright-core");
const { chromium, devices } = playwright;
mkdirSync(out, { recursive: true });

await build({ configFile: join(root, "vite.web.config.ts"), logLevel: "error", build: { outDir: made } });
// The page lies in a folder of a website, as it will later.
const KINDS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const site = serve((q, a) => {
  const path = q.url.split("?")[0], file = path.startsWith("/LODEST4R/") && join(made, path.slice(10) || "index.html");
  if (!file || !existsSync(file)) { a.writeHead(404).end(); return; }
  a.writeHead(200, { "content-type": KINDS[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
});
await new Promise((go) => site.listen(0, go));
const PAGE = `http://localhost:${site.address().port}/LODEST4R/`;

// The same parts the program is made of, for the other side.
const parts = await createServer({ configFile: false, root, logLevel: "error", server: { middlewareMode: true, hmr: false }, appType: "custom", optimizeDeps: { noDiscovery: true } });
const load = (f) => parts.ssrLoadModule(`/${f}`);
const [{ accountServer }, { Store }, { Keeper }, { make, invite }, { available, homeServer }, { shelf }] = await Promise.all(["tests/account-server.ts", "app/core/host.ts", "app/core/sync/keeper.ts", "app/core/sync/account.ts", "app/ui/catalog.ts", "app/ui/account.ts"].map(load));
const PASSWORD = "four words in a row";
/** A server of its own, and a PC that is signed in there. */
async function world() {
  const server = accountServer(), notes = {};
  let kept = null;
  const pc = new Store({ load: async () => ({ text: null, previous: null }), save: async () => true, onOtherSave: () => {} });
  for (const pack of available.filter((p) => !p.madeUp)) await pc.do({ do: "addPack", pack, server: homeServer(pack) });
  const keeper = new Keeper(pc, { way: server.way, keep: async (it) => { kept = it; }, kept: async () => kept, note: async (of, t) => { if (t === null) delete notes[of]; else notes[of] = t; }, notes: async () => notes }, shelf);
  for (const a of pc.state.accounts) { const { stamina, currencies } = pc.state.packs[a.packId].pack; await pc.do({ do: "typeStamina", accountId: a.id, staminaId: stamina[0].id, value: Math.round(stamina[0].cap * 0.6) }, { do: "setWallet", accountId: a.id, currency: currencies[0].id, amount: 4321 }); }
  await keeper.come(await make(server.way, "Himeros", PASSWORD));
  await keeper.turn();
  const first = pc.state.accounts[0];
  return { server, pc, keeper, first, energy: pc.state.packs[first.packId].pack.stamina[0].id, code: async () => (await invite(keeper.line, keeper.name, keeper.data)).code };
}

const wrong = [], check = (what, ok) => { console.log(`${ok ? "ok " : "NO "} ${what}`); if (!ok) wrong.push(what); };
const browser = await chromium.launch({ ...(process.env.CHROME && { executablePath: process.env.CHROME }) });
const OPEN = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type", "access-control-allow-methods": "POST, GET" };
async function phone(kind, server) {
  const context = await browser.newContext({ ...devices[kind], serviceWorkers: "allow" });
  await context.route("https://hydvptmlrpbrufzwyxss.supabase.co/**", async (r) => {
    const q = r.request(), url = new URL(q.url());
    if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: OPEN });
    // What everybody may read about the games isn't part of this.
    if (q.method() === "GET") return r.fulfill({ status: 503, headers: OPEN, body: "{}" });
    try { const { status, text } = await server.way(url.pathname + url.search, q.postDataJSON(), q.headers()); await r.fulfill({ status, body: text, headers: { ...OPEN, "content-type": "application/json" } }); } catch { await r.abort(); }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  page.on("pageerror", (e) => wrong.push(`${kind}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|ERR_|CORS policy/.test(m.text())) wrong.push(`${kind}: ${m.text()}`); });
  return { context, page, shot: (n) => page.screenshot({ path: join(out, `web-${n}.png`) }) };
}
const held = (page) => page.evaluate(() => new Promise((done) => { const r = indexedDB.open("lodest4r"); r.onsuccess = () => { const db = r.result, q = db.transaction("all").objectStore("all").getAllKeys(); q.onsuccess = () => { db.close(); done(q.result); }; }; }));
const state = (page) => page.evaluate(() => new Promise((done) => { const r = indexedDB.open("lodest4r"); r.onsuccess = () => { const db = r.result, q = db.transaction("all").objectStore("all").get("state"); q.onsuccess = () => { db.close(); done(q.result && JSON.parse(q.result.text)); }; }; }));
const until = async (what, ask, most = 15_000) => { for (const end = Date.now() + most; Date.now() < end; await new Promise((go) => setTimeout(go, 150))) if (await ask()) return check(what, true); check(what, false); };
const button = (page, name) => page.getByRole("button", { name, exact: true });

const look = (page) => page.evaluate(() => dispatchEvent(new Event("focus")));
const games = (page) => page.locator(".rail .switcher button");

/** An iPhone, from the camera to the games, then both ways, without a connection, and two answers. */
async function camera() {
  const { server, pc, keeper, first, energy, code } = await world(), { context, page, shot } = await phone("iPhone 15", server), typed = () => pc.state.data[first.id].stamina[energy].value;
  await page.goto(`${PAGE}#${await code()}`);
  await page.getByText("First put it on your home screen").waitFor();
  await page.waitForTimeout(300); await shot("1-home-screen");
  check("it offers no manifest there, because that would lose the code", (await page.locator("link[rel=manifest]").count()) === 0);
  await button(page, "Use it here in the browser instead").click();
  await page.waitForTimeout(200); await shot("2-code");
  check("the code is only used once somebody presses", server.invites.size === 1);
  await button(page, "Open my games here").click();
  await page.locator(".rail").waitFor({ timeout: 20_000 });
  check("the games are there", (await games(page).count()) === pc.state.accounts.length);
  check("the code is gone from the address", !page.url().includes("#"));
  check("nobody can read the key out of the phone again", await page.evaluate(() => new Promise((done) => { const r = indexedDB.open("lodest4r"); r.onsuccess = () => { const db = r.result, q = db.transaction("all").objectStore("all").get("kept"); q.onsuccess = async () => { db.close(); const { keys, data } = q.result; done(!data && !keys.paper.extractable && !keys.name.extractable && await crypto.subtle.exportKey("raw", keys.paper).then(() => false, () => true)); }; }; })));
  await pc.do({ do: "typeStamina", accountId: first.id, staminaId: energy, value: 33 }); await keeper.turn();
  await page.waitForTimeout(3200); await shot("3-start"); await look(page);
  await until("what is typed on the PC is on the phone", async () => (await state(page))?.data[first.id].stamina[energy].value === 33);
  await games(page).first().click(); await page.waitForTimeout(1500); await shot("4-game");

  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === "activated");
  await context.setOffline(true); server.away = true;
  await page.reload(); await page.locator(".rail").waitFor({ timeout: 10_000 });
  check("it opens without the internet, with the games in it", (await games(page).count()) === pc.state.accounts.length);
  await until("it says so", () => page.locator(".lost").isVisible());
  await shot("5-offline");
  await page.locator(".rail .low").click(); await page.waitForTimeout(500); await shot("6-account-offline");
  await context.setOffline(false); server.away = false;
  await until("it finds its way back by itself", async () => !(await page.locator(".lost").isVisible()));

  await pc.join((s) => ({ ...s, rev: s.rev + 1, clashes: [{ id: "x", of: `now:${first.id}`, key: `stamina/${energy}`, at: Date.now(), other: { now: { value: 99, at: Date.now() - 3e6, source: "typed" } }, when: Date.now() - 3e6 }] })); await keeper.turn();
  await page.waitForTimeout(3100); await look(page);
  await page.getByText("Two answers").waitFor({ timeout: 15_000 }); await page.waitForTimeout(400); await shot("7-two-answers");
  await page.locator(".both-said button").nth(1).click();
  await until("the other answer counts on the PC too", async () => { await keeper.turn(); return typed() === 99 && !pc.state.clashes?.length; });
  await page.evaluate(() => document.querySelector("main").scrollTo(0, 9999)); await page.waitForTimeout(300); await shot("8-account");
}

/** A second tab, signed out from the PC, and in again with a code that is typed. */
async function twice() {
  const { server, code } = await world(), { context, page, shot } = await phone("Pixel 7", server);
  await page.goto(`${PAGE}#${await code()}`); await button(page, "Open my games here").click(); await page.locator(".rail").waitFor({ timeout: 20_000 });
  const b = await context.newPage();
  await b.goto(PAGE); await b.getByText("LODEST4R is open already").waitFor(); await b.waitForTimeout(200); await b.screenshot({ path: join(out, "web-9-twice.png") });
  await button(b, "Use it here").click(); await b.locator(".rail").waitFor();
  await page.getByText("LODEST4R is open already").waitFor({ timeout: 5000 });
  check("only one tab is at work", true);
  await b.close();
  await button(page, "Use it here").click(); await page.locator(".rail").waitFor();

  await page.waitForTimeout(3100);
  server.sessions.delete([...server.sessions.entries()].find(([, s]) => !s.password)[0]);
  await look(page);
  await page.getByText("This phone was signed out").waitFor({ timeout: 15_000 }); await page.waitForTimeout(500); await shot("10-signed-out");
  await until("nothing is left on the phone", async () => (await held(page)).filter((k) => k !== "state").length === 0 && !((await state(page))?.accounts.length));
  await page.reload(); await page.getByText("LODEST4R on your phone").waitFor(); await shot("11-type");
  await page.fill("#in-code", "abcd"); await button(page, "Open my games here").click(); await page.locator(".wrong").waitFor(); await page.waitForTimeout(200); await shot("12-wrong");
  await page.fill("#in-code", (await code()).toLowerCase().match(/.{4}/g).join(" ")); await button(page, "Open my games here").click(); await page.locator(".rail").waitFor({ timeout: 20_000 });
  check("a code that is typed works too", true);
}

/** Name and password, and signing out on the phone. */
async function password() {
  const { server, pc, keeper, first, energy } = await world(), { page, shot } = await phone("Galaxy S9+", server), before = pc.state.data[first.id].stamina[energy].value;
  await page.goto(PAGE); await button(page, "Use my name and password").click(); await page.waitForTimeout(300); await shot("13-name");
  await page.fill("#in-name", "himeros"); await page.fill("#in-password", "not the right one"); await button(page, "Sign in").click(); await page.locator(".wrong").waitFor({ timeout: 20_000 });
  await page.fill("#in-password", PASSWORD); await button(page, "Sign in").click(); await page.locator(".rail").waitFor({ timeout: 20_000 });
  check("name and password work too", true);
  await page.waitForTimeout(2500); await shot("14-small");
  const bar = await page.evaluate(() => [...document.querySelectorAll(".rail button")].map((b) => b.getBoundingClientRect()).map(({ left, right }) => [left, right]));
  check("nothing in the bar lies on top of something else", bar.every(([l], i) => i === 0 || l >= bar[i - 1][1] - 0.5) && bar.at(-1)[1] <= page.viewportSize().width);
  await page.locator(".rail .low").click(); await page.locator("li", { hasText: "Sign out here" }).getByRole("button").click(); await page.waitForTimeout(300); await shot("15-out");
  // Without a connection it says what would be lost, and with one it sends that first.
  await page.evaluate(() => document.querySelector("dialog .quiet").click()); await page.locator(".rail").getByRole("button", { name: pc.state.packs[first.packId].pack.name, exact: true }).click(); server.away = true;
  const spend = page.locator("main button").filter({ hasText: /^\D\d+$/ }).first(), by = Number((await spend.innerText({ timeout: 8000 })).replace(/\D/g, ""));
  await spend.click(); await page.locator(".rail .low").click();
  const leave = page.locator("dialog").getByRole("button", { name: "Sign out", exact: true }), ask = page.locator("li", { hasText: "Sign out here" }).getByRole("button");
  await ask.click(); await leave.click(); await page.getByText("Sign out anyway").waitFor({ timeout: 10_000 }); await shot("16-stuck");
  await page.getByRole("button", { name: "Stay signed in" }).click(); server.away = false;
  await ask.click(); await leave.click(); await page.getByText("LODEST4R on your phone").waitFor();
  await keeper.turn();
  check("what was typed right before signing out is in the account", pc.state.data[first.id].stamina[energy].value === before - by);
  await until("signing out leaves nothing behind", async () => (await held(page)).filter((k) => k !== "state").length === 0);
}

/** Teams, worked out on the phone itself. What that takes is large, so it only comes once somebody opens that page, and then it stays. */
async function teams() {
  const { server, pc, keeper, first, code } = await world(), { context, page, shot } = await phone("iPhone 15", server);
  const kept = () => page.evaluate(async () => { const out = []; for (const k of await caches.keys()) if (k.startsWith("lodest4r-page-")) for (const r of await (await caches.open(k)).keys()) out.push(r.url); return out; });
  const answer = () => page.evaluate((id) => JSON.parse(localStorage.getItem(`lodest4r-teams-${id}`) ?? "null"), first.id);
  const open = async () => { await button(page.locator(".rail"), pc.state.packs[first.packId].pack.name).click(); await button(page, "Team").click(); }, add = page.locator(".to-add button"), more = page.getByText("Add somebody you have");
  await page.goto(`${PAGE}#${await code()}`); await button(page, "Use it here in the browser instead").click(); await button(page, "Open my games here").click(); await page.locator(".rail").waitFor({ timeout: 20_000 });
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === "activated");
  check("what works the teams out isn't fetched before somebody wants it", !(await kept()).some((u) => /advisor/.test(u)));
  await open(); await add.first().waitFor({ timeout: 30_000 }); await page.waitForTimeout(400); await shot("17-who");
  await add.first().click(); await more.click();
  for (let i = 0; i < 7; i++) await add.nth(i * 2).click();
  await until("teams are worked out on the phone", async () => (await page.locator(".lineup:not(.to-come) > li").count()) > 1 && (await answer())?.said.told.teams.length > 0, 25_000);
  await page.evaluate(() => document.querySelector("main").scrollTo(0, 0)); await page.waitForTimeout(1500); await shot("18-team");
  await page.waitForTimeout(3100); await look(page);
  await until("who was ticked there counts on the PC too", async () => { await keeper.turn(); return Object.keys(pc.state.data[first.id].own).filter((k) => k.startsWith("team/")).length === 8; });
  check("what it took stays on the phone", (await kept()).some((u) => /advisor/.test(u)));

  const { of } = await answer();
  await context.setOffline(true); server.away = true;
  await page.reload(); await page.locator(".rail").waitFor({ timeout: 10_000 }); await open(); await more.click(); await add.first().click();
  await until("it works without the internet then", async () => { const a = await answer(); return a && a.of !== of && a.said.told.teams.length > 0; }, 25_000);
  await context.setOffline(false); server.away = false;
  await page.locator(".rail .low").click(); await page.locator("li", { hasText: "Sign out here" }).getByRole("button").click(); await page.locator("dialog").getByRole("button", { name: "Sign out", exact: true }).click(); await page.getByText("LODEST4R on your phone").waitFor({ timeout: 20_000 });
  await until("no team stays behind after signing out", async () => (await answer()) === null, 5000);
}

/** Somebody else's page around it. */
async function around() {
  const { page } = await phone("Pixel 7", accountServer());
  await page.route("**/around", (r) => r.fulfill({ contentType: "text/html", body: `<iframe src="${PAGE}" style="width:400px;height:700px"></iframe>` }));
  await page.goto(`${new URL(PAGE).origin}/around`); await page.waitForTimeout(1500);
  check("it doesn't draw inside another page", (await page.frames()[1].locator("button").count()) === 0);
}

/** The map of every game, as the real websites have it today. Two of them come through our server's own program, which runs here. */
async function maps() {
  const passOn = await (await load("tests/maps-function.ts")).mapsFunction({ sessions: new Map([["pass", { who: "me" }]]) }, fetch), { server, pc, code } = await world();
  const { page, shot, context } = await phone("Pixel 7", server);
  await context.route("https://hydvptmlrpbrufzwyxss.supabase.co/functions/v1/maps", async (r) => {
    const q = r.request();
    if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: OPEN });
    const a = await passOn(new Request("https://server.invalid/functions/v1/maps", { method: "POST", headers: { authorization: server.sessions.has(q.headers().authorization?.slice(7)) ? "Bearer pass" : "" }, body: q.postData() }));
    await r.fulfill({ status: a.status, body: await a.text(), headers: Object.fromEntries(a.headers) });
  });
  await page.goto(`${PAGE}#${await code()}`); await button(page, "Open my games here").click(); await page.locator(".rail").waitFor({ timeout: 20_000 });
  for (const a of pc.state.accounts) {
    const { name } = pc.state.packs[a.packId].pack;
    await page.locator(".rail").getByRole("button", { name, exact: true }).click();
    const world = page.locator(".pages button", { hasText: "World" });
    if (await world.count()) await world.click();
    await page.getByRole("button", { name: /Explore/ }).first().click();
    const there = await page.locator(".map-bar").waitFor({ timeout: 40_000 }).then(() => true, () => false);
    await page.waitForTimeout(2500); await shot(`map-${a.packId}`);
    const pins = there ? Number(await page.getAttribute(".map-pins", "data-pins")) : 0;
    console.log(`${name}: ${pins} pins drawn. ${there ? (await page.locator(".map-bar").innerText()).replace(/\s+/g, " ").slice(0, 120) : (await page.locator("main").innerText()).replace(/\s+/g, " ").slice(0, 200)}`);
    check(`the map of ${name} opens`, there);
  }
}

const all = { camera, twice, password, teams, around }, wanted = process.argv[2]?.split(",") ?? Object.keys(all);
for (const r of await Promise.allSettled(wanted.map((w) => ({ ...all, maps })[w]()))) if (r.status === "rejected") wrong.push(String(r.reason));
await browser.close(); await parts.close(); site.close(); rmSync(made, { recursive: true, force: true });
console.log(wrong.length ? `\n${wrong.length} wrong:\n${wrong.join("\n")}` : "\nNothing wrong.");
process.exit(wrong.length ? 1 : 0);
