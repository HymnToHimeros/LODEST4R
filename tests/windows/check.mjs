// Runs the real program on a real Windows desktop, looks at it, and saves pictures of what a person would see.
// Used by the build on GitHub, through run.ps1.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { dirname, join, resolve } from "node:path";
import { chromium } from "playwright-core";
import { checkAccount, checkHuman } from "./account.mjs";
import { checkGlance } from "./glance.mjs";
import { checkMap } from "./map.mjs";
import { checkMaps } from "./maps.mjs";
import { checkAllOff, checkPress, checkTop } from "./once.mjs";
import { checkPhone } from "./phone.mjs";
import { checkPrints } from "./prints.mjs";
import { checkQuietStart, checkSettings, startLine } from "./settings.mjs";
import { checkGuide, checkStory } from "./stories.mjs";
import { checkWhole } from "./whole.mjs";

const exe = resolve(process.argv[2]);
const out = resolve("windows-pictures");
mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const args = (...a) => ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "tests/windows/desk.ps1", ...a];
const desk = (...a) => execFileSync("powershell", args(...a), { encoding: "utf8" }).trim();
const shot = (name) => desk("shot", join(out, `${name}.png`));
const log = (...a) => console.log(...a);
const problems = [];
const check = (name, ok, more = "") => { log(ok ? "ok  " : "FAIL", name, more); if (!ok) problems.push(name); };

const app = spawn(exe, [], { stdio: "inherit" });
const home = join(process.env.LOCALAPPDATA, "io.github.hymntohimeros.lodest4r");
async function connect(folder) {
  let why = "no port was opened";
  for (let i = 0; i < 120; i++, await wait(500)) {
    const f = join(folder, "EBWebView", "DevToolsActivePort");
    if (!existsSync(f)) continue;
    try { return await chromium.connectOverCDP(`http://127.0.0.1:${readFileSync(f, "utf8").split("\n")[0]}`); } catch (e) { why = e.message; /* not up yet */ }
  }
  log(execFileSync("powershell", ["-NoProfile", "-Command", "Get-CimInstance Win32_Process -Filter \"name='msedgewebview2.exe' or name='lodest4r.exe'\" | % { $_.CommandLine.Substring(0, [Math]::Min(700, $_.CommandLine.Length)) }"], { encoding: "utf8" }));
  log(existsSync(folder) ? readdirSync(folder, { recursive: true }).slice(0, 40) : "no folder");
  throw new Error(`nothing to connect to in ${folder}: ${why}`);
}
/** A character typed in by hand gets its picture, cut to size and kept on this computer. */
async function typedAndPictured(main) {
  await main.click(".pages button:has-text('Characters')");
  await main.fill("#person-name", "Furina");
  await main.click(".by-hand button[type=submit]");
  const there = await main.waitForSelector(".person .picture.ready", { timeout: 60000 }).then(() => true, () => false);
  await wait(1200);
  shot("1-characters");
  check("a character's picture loads", there);
  const copies = () => readdirSync(join(home, "kept")).filter((f) => f.startsWith("picture-") && f.endsWith("-3000x0.png"));
  // The large artwork beside the list comes a moment after the small face. It is kept whole, so it stays sharp on a full screen.
  for (let i = 0; i < 60 && !copies().length; i++) await wait(500);
  check("the large artwork is kept on this computer", copies().some((f) => statSync(join(home, "kept", f)).size > 100_000), copies().join(" "));
  await main.click(".person");
  await main.waitForSelector(".of-one .picture.ready", { timeout: 60000 }).catch(() => {});
  await wait(1200);
  shot("1-character");
  for (const page of ["Wishes", "Planner", "World", "Bag"]) {
    await main.click(`.pages button:has-text('${page}')`);
    await wait(1500);
    shot(`1-${page.toLowerCase()}`);
  }
  await main.click(".pages button:has-text('Today')");
}
const windows = () => JSON.parse(desk("windows", String(app.pid)));
let game;
try {
  const b = await connect(home);
  const pages = () => b.contexts().flatMap((c) => c.pages());
  let main;
  for (let i = 0; i < 40 && !main; i++, await wait(250)) main = pages().find((p) => p.url().endsWith("/index.html") || p.url().endsWith("localhost/"));
  log(pages().map((p) => p.url()));
  await main.click(".pick:has-text('Genshin')");
  shot("1-first-start");
  await main.click(".first footer button");
  await main.waitForSelector(".halls .dial");
  await wait(1500);
  shot("1-app");
  await typedAndPictured(main);
  const call = (name, args) => main.evaluate(([name, args]) => window.__TAURI_INTERNALS__.invoke(name, args), [name, args]);

  const clicks = join(out, "clicks.txt");
  game = spawn("powershell", args("game", "Genshin Impact", clicks), { stdio: "inherit" });
  await wait(7000);
  shot("2-overlay");
  const o = windows().find((w) => w.title === "LODEST4R overlay");
  check("the overlay shows", o?.visible);
  check("the game stays in front", !windows().some((w) => w.front));
  check("no title bar", (o.style & 0xc00000) === 0);
  check("not in the taskbar", (o.ex & 0x40000) === 0 && (o.ex & 0x80) !== 0);
  check("always on top", (o.ex & 0x8) !== 0);
  check("lets clicks through", (o.ex & 0x20) !== 0);
  check("never takes focus", (o.ex & 0x08000000) !== 0);
  desk("click", String(o.x + Math.round(o.w / 2)), String(o.y + 24));
  for (let i = 0; i < 30 && !existsSync(clicks); i++) await wait(100);
  check("a click on the bar reaches the game", existsSync(clicks), existsSync(clicks) ? readFileSync(clicks, "utf8").trim() : "");
  desk("alt", "3"); await wait(1200); shot("3-moving"); desk("alt", "3");
  desk("alt", "1"); await wait(1200); shot("4-full-view"); desk("alt", "1"); await wait(800); shot("5-back");
  game.kill(); game = undefined;
  await wait(2000);
  shot("6-game-closed");
  check("the overlay goes away with the game", !windows().find((w) => w.title === "LODEST4R overlay")?.visible);

  await checkMap({ main, over: pages().find((p) => p.url().includes("overlay")), home, out, desk, args, shot, check, wait, log, windows });
  await wait(1500);

  await main.click(".rail .low");
  await main.click(".parts button:has-text('Over the game')");
  await main.click("#desktop-on");
  await main.evaluate(() => 0);
  await wait(2500);
  shot("7-on-the-desktop");
  check("the overlay shows on the desktop when asked", windows().find((w) => w.title === "LODEST4R overlay")?.visible);
  await main.click("#desktop-on");

  await main.click(".parts button:has-text('Reminders')");
  await main.click("#remind-on");
  await main.click("text=Show me one");
  await wait(1500);
  shot("7b-reminder");
  // The program can't tell whether Windows took the message, so Windows is asked for the ones it holds. It keeps them while it is set to "do not disturb", too.
  const held = execFileSync("powershell", ["-NoProfile", "-Command", "[void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]; [Windows.UI.Notifications.ToastNotificationManager]::History.GetHistory('io.github.hymntohimeros.lodest4r') | % { $_.Content.GetXml() }"], { encoding: "utf8" });
  check("Windows received the reminder", held.includes("This is what a reminder looks like."), held.slice(0, 300));
  await main.click("#remind-on");

  await main.click(".switcher button[title*='Genshin']");
  await main.click(".more button:has-text('Connections')");
  await main.click(".parts button:has-text('HoYoLAB')");
  await main.click("#wire-hoyolab-notes");
  await main.click("text=I understand, turn it on");
  const site = await connect(join(home, "logins", "genshin-main_hoyolab"));
  const sites = () => site.contexts().flatMap((c) => c.pages());
  // A website takes its time on some days, so its page is waited for and not the clock.
  const comes = async (host, ms) => { const start = Date.now(); while (Date.now() - start < ms) { if (sites().some((p) => p.url().includes(host))) return `after ${Date.now() - start} ms`; await wait(200); } return ""; };
  const opened = await comes("hoyolab.com", 60000);
  await wait(3000);
  shot("8-sign-in");
  log(sites().map((p) => p.url().slice(0, 90)), await main.locator(".notice").allTextContents());
  check("the sign-in window opens", opened, opened);
  let form;
  for (let i = 0; i < 60 && !form; i++, await wait(500)) form = sites()[0]?.frames().find((f) => f.url().includes("login-platform"));
  check("it asks to sign in straight away", form);
  if (form) {
    await form.click(".hyv-third-party-button.google");
    const google = await comes("google.com", 30000);
    await wait(3000);
    shot("9-google");
    check("a Google sign-in window opens", google, sites().map((p) => p.url().slice(0, 80)).join(" "));
    for (const p of sites().filter((x) => x.url().includes("google.com"))) { log(await p.title(), (await p.innerText("body")).slice(0, 300)); await p.close(); }
  }
  // A made-up login. HoYoLAB must be asked with it, and it must not count as signed in.
  await sites()[0].context().addCookies(["ltoken_v2", "ltuid_v2", "ltmid_v2"].map((name) => ({ name, value: "1", domain: ".hoyolab.com", path: "/", secure: true, httpOnly: true })));
  await wait(6000);
  const ask = (key, url) => call("login_ask", { key, ask: { method: "GET", url, headers: {} } }).catch((e) => `refused: ${e}`);
  const roles = "https://api-os-takumi.mihoyo.com/binding/api/getUserGameRolesByCookie";
  // Until it is known to be a good one, it is kept under a name of its own.
  const asked = await ask("genshin-main_hoyolab-new", roles);
  check("the login is picked up by itself and HoYoLAB answers", asked.includes("-100"), asked);
  const elsewhere = await ask("genshin-main_hoyolab-new", "https://example.com/");
  check("the login goes nowhere else", elsewhere.startsWith("refused"), elsewhere);
  const share = (key) => call("login_look", { browser: "genshin-main_hoyolab", key, page: "https://www.hoyolab.com/", hosts: ["api-os-takumi.mihoyo.com"], open: [], cookies: [["ltoken_v2", "ltuid_v2", "ltmid_v2"]] }).catch((e) => `refused: ${e}`);
  const other = await share("star-rail-main_hoyolab"), others = await ask("star-rail-main_hoyolab", roles), foreign = await share("endfield-main_skport");
  check("one sign-in serves another game on the same website", other === "new" && others.includes("-100"), `${other} ${others}`);
  check("and no other website gets it", foreign.startsWith("refused"), foreign);
  await call("login_forget", { key: "star-rail-main_hoyolab" });
  check("a login that doesn't work keeps the window open", windows().some((w) => w.title.includes("sign-in") && w.visible));
  await main.evaluate(() => window.__TAURI_INTERNALS__.invoke("login_close"));
  await wait(3500);
  shot("10-closed");
  const said = (await main.locator(".notice").allTextContents()).join(" ");
  check("it says why nothing was switched on", said.includes("closed before"), said);
  const left = () => readdirSync(join(home, "logins")).filter((f) => f.includes("hoyolab"));
  for (let i = 0; i < 30 && left().length; i++) await wait(500);
  check("a login that never worked and its browser are gone by themselves", !left().length, left().join(" "));

  // The wish history: the game's own files are made up here, and so is the link in them. The app has to find it by itself and ask HoYoverse with it.
  const wishes = async () => { await main.click("li.connection:has(#wire-genshin-history) button:has-text('Read my')"); await main.waitForFunction(() => !document.body.textContent.includes("Reading…"), null, { timeout: 60000 }); await wait(800); return (await main.locator(".notice").allTextContents()).join(" "); };
  await main.click(".parts button:has-text('Without signing in')");
  await wait(1000);
  await main.click("#wire-genshin-history");
  await main.click("text=I understand, turn it on");
  await wait(3000);
  const nothing = (await main.locator(".notice").allTextContents()).join(" ");
  check("without the game it says where to begin", nothing.includes("couldn't find where the game is installed"), nothing);
  const data = join(process.env.TEMP, "lodest4r made up", "GenshinImpact_Data"), cache = join(data, "webCaches", "2.40.0.0", "Cache", "Cache_Data"), notes = join(process.env.USERPROFILE, "AppData", "LocalLow", "miHoYo", "Genshin Impact");
  for (const d of [cache, notes]) mkdirSync(d, { recursive: true });
  writeFileSync(join(notes, "output_log.txt"), `Initialize engine\r\nLoading player data from ${data.replaceAll("\\", "/")}/data.unity3d\r\n`);
  writeFileSync(join(cache, "data_2"), `\0\x01 1/0/https://webstatic-sea.hoyoverse.com/genshin/event/e20190909gacha-v3/index.html?win_mode=fullscreen&authkey_ver=1&sign_type=2&auth_appid=webview_gacha&region=os_euro&authkey=bWFkZSB1cA%3d%3d&game_biz=hk4e_global#/log\0\0`);
  const ran = await wishes();
  check("the link the game left is found, and HoYoverse says it has run out", ran.includes("has run out"), ran);
  shot("11-history");
  for (const d of [dirname(data), notes]) rmSync(d, { recursive: true, force: true });
  await main.click("#wire-genshin-history");
  await wait(500);

  // Another app may read what it was granted, and nothing else gets in.
  const read = (headers = {}, method = "GET") => new Promise((done) => {
    const r = request({ host: "127.0.0.1", port: 47114, path: "/v1", method, headers, timeout: 5000 }, (a) => { let t = ""; a.on("data", (d) => (t += d)).on("end", () => done([a.statusCode, t])); });
    r.on("error", (e) => done([0, e.code])).on("timeout", () => r.destroy()).end();
  });
  check("no other app can connect before the switch is on", (await read())[0] === 0);
  await main.click(".rail .low");
  await main.click(".parts button:has-text('Other apps')");
  await main.click("#link-on");
  await main.click("text=Connect an app");
  await main.fill("#app-name", "Windows check");
  await main.click("button[type=submit]:has-text('Connect')");
  const secret = await main.locator(".key").innerText();
  await main.click("dialog button:text-is('Done')");
  await wait(1000);
  const [status, text] = await read({ authorization: `Bearer ${secret}` });
  check("an approved app reads the numbers", status === 200 && text.includes("genshin"), `${status} ${text.slice(0, 200)}`);
  check("a wrong key gets nothing", (await read({ authorization: "Bearer wrong" }))[0] === 401);
  check("a website gets nothing", (await read({ authorization: `Bearer ${secret}`, origin: "https://example.com" }))[0] === 403);
  check("nothing can be changed", (await read({ authorization: `Bearer ${secret}` }, "POST"))[0] === 405);
  shot("11-other-apps");
  await main.click("#link-on");
  await wait(1000);
  check("switching it off closes the address", (await read({ authorization: `Bearer ${secret}` }))[0] === 0);

  // This machine says yes to administrator rights by itself. There is no game, so the helper only gets as far as listening.
  const list = readdirSync(dirname(exe)).filter((f) => f.endsWith(".exe")).sort();
  check("the folder holds only LODEST4R and its uninstaller", list.join(" ") === "lodest4r.exe uninstall.exe", list.join(" "));
  // The one with the window is always there. A second one listens, or its copy that Windows has the permission for.
  const count = (file) => execFileSync("tasklist", ["/FI", `IMAGENAME eq ${file}`, "/NH"], { encoding: "utf8" }).split(file.slice(0, 20)).length - 1;
  const running = () => count("lodest4r.exe") + count("lodest4r-listening.exe") > 1;
  const listens = async (name, quietly) => {
    await call("helper_start", { name, quietly });
    let heard;
    for (let i = 0; i < 180; i++, await wait(500)) { heard = await call("helper_look", { known: 0 }); if (["listening", "failed", "done"].includes(heard.state)) break; }
    return heard;
  };
  const stops = async () => { await call("helper_stop"); for (let i = 0; i < 20 && running(); i++) await wait(500); return !running(); };
  const permitted = () => call("helper_permitted");
  const permit = (on) => call("helper_permit", { on }).then(() => "done", (e) => `refused: ${e}`);
  const names = ["traffic", "trafficstarrail", "trafficzenless"];
  // run.ps1 left behind what version 1.5.1 leaves.
  check("the permission of the version before counts as old", (await permitted()) === "old", await permitted());
  for (const name of names) {
    const first = await listens(name, false);
    check(`${name} listens`, first.state === "listening" && running(), JSON.stringify(first).slice(0, 300));
    await wait(3000);
    const look = await call("helper_look", { known: 0 });
    check(`${name} listens in the way that keeps big pieces`, look.path?.way === "whole", JSON.stringify(look.path));
    check(`${name} keeps listening`, look.state === "listening" && running());
    check(`${name} is gone after stopping`, await stops());
  }
  // The permission: given once for all games, then each starts without Windows asking.
  const place = join(process.env.ProgramFiles, "LODEST4R listening");
  const gave = await permit(true);
  check("the permission is given", gave === "done" && (await permitted()) === "yes", gave);
  check("nothing of the version before is left there", readdirSync(place).sort().join(" ") === "lodest4r-listening.exe version.txt", readdirSync(place).join(" "));
  const inWindows = execFileSync("powershell", ["-NoProfile", "-Command", "(Get-ScheduledTask | ? TaskPath -like '*LODEST4R*').TaskName -join ' '"], { encoding: "utf8" }).trim();
  check("Windows holds one permission for all games", inWindows === "lodest4r-listening", inWindows);
  for (const name of names) {
    const quiet = await listens(name, true);
    check(`${name} starts by itself with the permission`, quiet.state === "listening" && count("lodest4r-listening.exe") === 1, JSON.stringify(quiet).slice(0, 300));
    check(`${name} is gone after stopping again`, await stops());
  }
  // SKPORT ties its login to one address of its own. A made-up one is put there, the way SKPORT does it, and has to be found.
  const plan = { browser: "endfield-check_skport", key: "endfield-check_skport", hosts: ["as.gryphline.com"], open: [], cookies: [["ACCOUNT_TOKEN"]] };
  await call("login_open", { browser: plan.browser, page: "https://game.skport.com/endfield/sign-in" });
  const port = await connect(join(home, "logins", plan.key));
  await wait(6000);
  shot("8-skport");
  await port.contexts()[0].addCookies([{ name: "ACCOUNT_TOKEN", value: "bWFkZSB1cA%3D%3D", domain: ".skport.com", path: "/cookie_store/account_token", secure: true, httpOnly: true, sameSite: "None" }]);
  const seen = (page) => call("login_look", { ...plan, page }).catch((e) => `refused: ${e}`);
  const before = await seen("https://game.skport.com/endfield/sign-in"), now = await seen("https://web-api.skport.com/cookie_store/account_token");
  check("the SKPORT login is found where SKPORT keeps it", before === "waiting" && now === "new", `${before} ${now}`);
  const grant = await call("login_ask", { key: plan.key, ask: { method: "POST", url: "https://as.gryphline.com/user/oauth2/v2/grant", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: "{{cookie:ACCOUNT_TOKEN}}", appCode: "6eb76d4e13aa36e6", type: 0 }) } }).catch((e) => `refused: ${e}`);
  check("Gryphline answers about it", !grant.includes("base64") && /status|error 40/.test(grant), grant);
  await call("login_close");
  await wait(1500);
  await call("login_forget", { key: plan.key });
  await call("browser_forget", { browser: plan.key });
  const took = await permit(false);
  check("the permission is taken back", took === "done" && (await permitted()) === "no" && !existsSync(place), took);
  // Given once more, so that taking the program off has something to take back.
  check("the permission can be given again", (await permit(true)) === "done" && (await permitted()) === "yes");

  await checkPrints({ main, over: pages().find((p) => p.url().includes("overlay")), home, out, desk, args, shot, check, wait, windows });
  await checkMaps({ main, over: pages().find((p) => p.url().includes("overlay")), out, desk, args, shot, check, wait, windows });
  // One that breaks shall not hide how the other went.
  for (const [what, job] of [
    ["gear at a glance", () => checkGlance({ main, over: pages().find((p) => p.url().includes("overlay")), home, out, desk, args, check, wait, log, windows })],
    ["reading aloud", () => checkStory({ main, over: pages().find((p) => p.url().includes("overlay")), home, out, desk, args, shot, check, wait, log, windows })],
    ["looking things up", () => checkGuide({ main, over: pages().find((p) => p.url().includes("overlay")), home, out, desk, args, shot, check, wait, log, windows, connect })],
    ["the phone", () => checkPhone({ main, out, args, shot, check, wait, log })],
    ["the one press", () => checkPress({ main, home, shot, check, wait, log, connect })],
    ["the stamina on the screen", () => checkTop({ main, home, out, args, shot, check, wait, log, windows })],
    ["everything off again", () => checkAllOff({ main, home, shot, check, wait, call })],
    ["the question whether somebody is human", () => checkHuman({ main, home, shot, check, wait, log, windows, connect })],
    ["the account", () => checkAccount({ main, home, shot, check, wait, log })],
  ]) await job().catch((e) => { log(e); problems.push(`the check of ${what} broke`); try { shot("broken"); } catch { /* the error above says more */ } });
  check("the permission can be given after everything was off", (await permit(true)) === "done" && (await permitted()) === "yes");
  await checkWhole({ main, check, shot, wait });
  await checkSettings({ main, desk, windows, check, shot, wait });
} catch (e) {
  log(e);
  problems.push("the check itself broke");
  try { shot("broken"); } catch { /* the error above says more */ };
} finally {
  game?.kill();
  app.kill();
}

await wait(2000);
try { await checkQuietStart({ exe, desk, check, shot, wait }); } catch (e) { log(e); problems.push("the quiet start could not be checked"); }

// Taking the program off this computer takes the permission to listen along.
const folder = join(process.env.ProgramFiles, "LODEST4R listening");
check("the permissions are still there before taking the program off", existsSync(folder) && existsSync(join(process.env.ProgramFiles, "LODEST4R starting")));
await wait(2000);
spawn(join(dirname(exe), "uninstall.exe"), ["/S"]);
const gone = async (what) => { for (let i = 0; i < 90; i++, await wait(500)) if (!what()) return true; return false; };
check("the program can be taken off", await gone(() => existsSync(exe)));
check("Windows no longer starts it", startLine() === "", startLine());
const starting = join(process.env.ProgramFiles, "LODEST4R starting");
check("nothing is left in Program Files", await gone(() => existsSync(folder) || existsSync(starting)), [folder, starting].filter(existsSync).map((f) => readdirSync(f).join(" ")).join(" "));
const tasks = execFileSync("powershell", ["-NoProfile", "-Command", "(Get-ScheduledTask | ? TaskPath -like '*LODEST4R*').TaskName -join ' '"], { encoding: "utf8" }).trim();
check("no permission is left in Windows", !tasks, tasks);

log(problems.length ? `Problems: ${problems.join(", ")}` : "All fine.");
process.exit(problems.length ? 1 : 0);
