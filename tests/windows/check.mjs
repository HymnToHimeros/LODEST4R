// Runs the real program on a real Windows desktop, looks at it, and saves pictures of what a person would see.
// Used by the build on GitHub. By hand: node tests/windows/check.mjs <path to lodest4r.exe>
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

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

const app = spawn(exe, [], { env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=0" }, stdio: "inherit" });
const home = join(process.env.LOCALAPPDATA, "io.github.hymntohimeros.lodest4r");
async function connect(folder) {
  for (let i = 0; i < 60; i++, await wait(500)) {
    const f = join(folder, "EBWebView", "DevToolsActivePort");
    if (!existsSync(f)) continue;
    try { return await chromium.connectOverCDP(`http://127.0.0.1:${readFileSync(f, "utf8").split("\n")[0]}`); } catch { /* not up yet */ }
  }
  throw new Error(`nothing to connect to in ${folder}`);
}
const windows = () => JSON.parse(desk("windows", String(app.pid)));
let game;
try {
  const b = await connect(home);
  const pages = () => b.contexts().flatMap((c) => c.pages());
  let main;
  for (let i = 0; i < 40 && !main; i++, await wait(250)) main = pages().find((p) => p.url().endsWith("/index.html") || p.url().endsWith("localhost/"));
  log(pages().map((p) => p.url()));
  await main.click("text=My games");
  await main.locator(".shelf .connection", { hasText: "Genshin" }).getByText("Add").click();
  await wait(500);
  shot("1-app");

  const clicks = join(out, "clicks.txt");
  game = spawn("powershell", args("game", "Genshin Impact", clicks), { stdio: "inherit" });
  await wait(7000);
  shot("2-overlay");
  log(windows());
  const o = windows().find((w) => w.title === "LODEST4R overlay");
  check("the overlay shows", o?.visible);
  check("the game stays in front", !windows().some((w) => w.front));
  check("no title bar", (o.style & 0xc00000) === 0);
  check("not in the taskbar", (o.ex & 0x40000) === 0 && (o.ex & 0x80) !== 0);
  check("always on top", (o.ex & 0x8) !== 0);
  check("lets clicks through", (o.ex & 0x20) !== 0);
  check("never takes focus", (o.ex & 0x08000000) !== 0);
  desk("click", String(o.x + Math.round(o.w / 2)), String(o.y + 24));
  await wait(500);
  check("a click on the bar reaches the game", existsSync(clicks), existsSync(clicks) ? readFileSync(clicks, "utf8").trim() : "");
  desk("alt", "3"); await wait(1200); shot("3-moving"); desk("alt", "3");
  desk("alt", "1"); await wait(1200); shot("4-full-view"); desk("alt", "1"); await wait(800); shot("5-back");
  game.kill(); game = undefined;
  await wait(2000);
  shot("6-game-closed");
  check("the overlay goes away with the game", !windows().find((w) => w.title === "LODEST4R overlay")?.visible);

  await main.locator(".connection", { hasText: "Live Resin" }).getByText("Turn on…").click();
  await main.click("text=I understand, turn it on");
  await wait(12000);
  shot("7-sign-in");
  log(windows().filter((w) => w.visible), await main.locator(".notice").allTextContents());
  const site = pages().find((p) => p.url().includes("hoyolab"));
  log("sign-in page:", site?.url());
  if (site) {
    await site.context().addCookies(["ltoken_v2", "ltuid_v2", "ltmid_v2"].map((name) => ({ name, value: "1", domain: ".hoyolab.com", path: "/", secure: true, httpOnly: true })));
    await wait(8000);
    shot("8-after-sign-in");
    log(await main.locator(".notice").allTextContents(), windows().filter((w) => w.visible));
  }
} catch (e) {
  log(e);
  problems.push("the check itself broke");
  shot("9-broken");
} finally {
  game?.kill();
  app.kill();
}
log(problems.length ? `Problems: ${problems.join(", ")}` : "All fine.");
process.exit(problems.length ? 1 : 0);
