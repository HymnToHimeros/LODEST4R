// Updates LODEST4R on a real Windows, the way a person does it: from the version people have to the very installer this build made.
// The update comes from the LODEST4R server, out of a corner that only this build may write in.
//   node tests/windows/update.mjs <old installer> <new installer> <seal>
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { chromium } from "playwright-core";
import { startLine } from "./settings.mjs";

const [older, newer, seal] = process.argv.slice(2).map((f) => resolve(f));
const exe = join(process.env.LOCALAPPDATA, "LODEST4R", "lodest4r.exe"), home = join(process.env.LOCALAPPDATA, "io.github.hymntohimeros.lodest4r");
const out = resolve("windows-pictures");
mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ps = (line) => execFileSync("powershell", ["-NoProfile", "-Command", line], { encoding: "utf8" }).trim();
const args = (...a) => ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "tests/windows/desk.ps1", ...a];
const desk = (...a) => execFileSync("powershell", args(...a), { encoding: "utf8" }).trim();
const shot = (name) => desk("shot", join(out, `${name}.png`));
const problems = [];
const check = (name, ok, more = "") => { console.log(ok ? "ok  " : "FAIL", name, more); if (!ok) problems.push(name); };
const until = async (what, seconds = 60) => { for (let i = 0; i < seconds * 4; i++, await wait(250)) { const v = await what(); if (v) return v; } return null; };
const release = (...a) => console.log(execFileSync("node", ["server/tools/release.mjs", ...a], { encoding: "utf8" }).trim());
const numberOf = (file) => ps(`(Get-Item '${file}').VersionInfo.ProductVersion`);
const sumOf = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");
const running = () => ps("(Get-Process lodest4r -ErrorAction SilentlyContinue).Id").split(/\s+/).filter(Boolean);
const visible = (pid) => JSON.parse(desk("windows", String(pid))).some((w) => w.visible && w.title === "LODEST4R");
const target = /_(\d+\.\d+\.\d+)_/.exec(basename(newer))[1];

async function open() {
  return until(async () => {
    try {
      const b = await chromium.connectOverCDP(`http://127.0.0.1:${readFileSync(join(home, "EBWebView", "DevToolsActivePort"), "utf8").split("\n")[0]}`, { timeout: 3000 });
      const main = b.contexts().flatMap((c) => c.pages()).find((p) => p.url().endsWith("/index.html") || p.url().endsWith("localhost/"));
      if (main) { await main.waitForSelector("#root > *", { timeout: 20000 }); return main; }
      await b.close();
    } catch { /* not up yet */ }
    return null;
  }, 60);
}
const about = async (main) => { await main.click(".rail .low"); await main.click(".parts button:has-text('About')"); await main.waitForSelector(".own-update"); };
const note = (main) => main.locator(".own-update .note").innerText();
const look = async (main) => { await main.click(".own-update button:has-text('Look for')"); await main.waitForFunction(() => !document.querySelector(".own-update button")?.textContent.includes("Looking"), null, { timeout: 40000 }); await wait(400); };

execFileSync(older, ["/S"]);
await until(() => existsSync(exe));
const old = numberOf(exe);
check("an older one is installed", old !== target, `${old}, and ${target} is to come`);

// Started by Windows into the tray, and then opened by the person. That is how it mostly is.
const app = spawn(exe, ["--tray"], { stdio: "inherit", env: { ...process.env, LODEST4R_TRIAL: process.env.GITHUB_RUN_ID } });
let game;
try {
  let main = await open();
  await wait(4000);
  spawn(exe, [], { stdio: "inherit" });
  check("its window opens", await until(() => visible(app.pid), 20));
  await main.click(".pick:has-text('Genshin')");
  await main.click(".first footer button");
  await main.waitForSelector(".halls .dial");
  await main.click(".pages button:has-text('Characters')");
  await main.fill("#person-name", "Furina");
  await main.click(".by-hand button[type=submit]");
  await main.waitForSelector(".person", { timeout: 20000 });
  const call = (name, a) => main.evaluate(([name, a]) => window.__TAURI_INTERNALS__.invoke(name, a), [name, a]);
  // Something locked away the way logins are, and the line that starts it with Windows.
  await call("account_key", { key: randomBytes(32).toString("base64") });
  await call("start_along", { on: true });
  const locked = () => readdirSync(home, { recursive: true }).map(String).filter((f) => f.endsWith(".bin") && !f.includes("EBWebView")).sort().map((f) => `${f} ${sumOf(join(home, f))}`).join("\n");
  const state = () => JSON.parse(readFileSync(join(home, "state.json"), "utf8"));
  await wait(1500);
  // A sign-in of its own for three games: what is saved, and the browser each of them happened in. The third took a second browser, because its first served another game.
  const site = "hoyolab", three = ["one", "two", "three"].map((g) => `${g}-main_${site}`), browsers = [three[0], three[1], `three-main-2_${site}`];
  for (const k of three) { mkdirSync(join(home, "logins"), { recursive: true }); writeFileSync(join(home, "logins", `${k}.bin`), randomBytes(300)); }
  for (const b of browsers) { mkdirSync(join(home, "logins", b), { recursive: true }); writeFileSync(join(home, "logins", b, "Cookies"), b); }
  const signedIn = () => browsers.filter((b) => { try { return readFileSync(join(home, "logins", b, "Cookies"), "utf8") === b; } catch { return false; } }).length;
  const before = { locked: locked(), line: startLine(), people: JSON.stringify(Object.values(state().data).map((d) => d.about)), exe: sumOf(exe) };
  check("there is something to lose", before.locked && before.line && before.people.includes("Furina"), before.line);

  // One that was changed on the way.
  release("trial", newer, seal, "spoilt");
  await about(main);
  await look(main);
  check("a newer one is found", (await main.innerText(".own-update h2")).includes("is ready"), await note(main));
  await main.click(".own-update button:has-text('Update now')");
  const refused = await until(async () => (await note(main)).includes("isn't a genuine") && (await note(main)), 90);
  shot("u1-refused");
  check("one that was tampered with is thrown away", refused, await note(main));
  check("and nothing has changed", sumOf(exe) === before.exe && app.exitCode === null && !existsSync(join(home, "updating.json")));

  // The real one, but a game is open.
  release("trial", newer, seal);
  game = spawn("powershell", args("game", "Genshin Impact", join(out, "clicks.txt")), { stdio: "inherit" });
  await wait(6000);
  await main.evaluate(() => [...document.querySelectorAll(".own-update button")].find((b) => b.textContent.includes("Update now")).click());
  await until(async () => (await note(main)).includes("is open"), 10);
  check("while a game is open nothing is fetched", (await note(main)).includes("Genshin Impact is open"), await note(main));
  check("and the game stays in front", !JSON.parse(desk("windows", String(app.pid))).some((w) => w.front));
  game.kill(); game = undefined;
  await wait(3000);

  await main.click(".rail .home");
  await main.waitForSelector(".notice.update", { timeout: 20000 });
  await wait(1200);
  shot("u2-offered");
  const began = Date.now();
  // Trying again looks anew first, so the spoilt one is forgotten.
  await main.click(".notice.update .buttons > button >> nth=0");
  await wait(700);
  check("the old one ends", await until(() => app.exitCode !== null, 120));
  await wait(400);
  shot("u3-installing");
  const pid = await until(() => numberOf(exe) === target && running()[0], 120);
  check("the new one is there and runs by itself", pid, `${numberOf(exe)} after ${Math.round((Date.now() - began) / 1000)} s`);
  main = await open();
  check("its window opens, though Windows had started the old one into the tray", await until(() => visible(running()[0]), 20));
  await wait(2500);
  shot("u4-updated");
  const said = (await main.locator(".notice").allTextContents()).join(" ");
  check("it says that it is up to date", said.includes("up to date"), said);
  check("everything typed in is still there", JSON.stringify(Object.values(state().data).map((d) => d.about)) === before.people);
  check("what is locked away is untouched", locked() === before.locked);
  check("all three sign-ins are still there, each with its own browser", three.every((k) => locked().includes(`${k}.bin`)) && signedIn() === 3, `${signedIn()} of 3`);
  check("it still starts with Windows", startLine() === before.line, startLine());
  check("the folder holds only LODEST4R and its uninstaller", readdirSync(dirname(exe)).filter((f) => f.endsWith(".exe")).sort().join(" ") === "lodest4r.exe uninstall.exe");
  const listed = ps("(Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*' | ? DisplayName -eq 'LODEST4R').DisplayVersion");
  check("Windows lists it once, and calls it 1.0", listed === "1.0", listed);
  check("one LODEST4R runs, not two", running().length === 1, running().join(" "));
  await about(main);
  shot("u5-about");
  const colophon = await main.innerText(".colophon"), whole = await main.innerText(".own-update");
  check("it calls itself 1.0 and nothing more", colophon.includes("Version 1.0, by") && !`${colophon} ${whole} ${said}`.match(/\d\.\d\.\d|update \d/), colophon.replace(/\s+/g, " "));
  await look(main);
  check("and says that it is the newest one", (await note(main)).startsWith("You have the newest one."), await note(main));

  // The next update comes over a list entry that only says 1.0. The same installer once more, the way an update calls it.
  for (const id of running()) process.kill(Number(id));
  await wait(2000);
  execFileSync(newer, ["/P", "/UPDATE"]);
  check("another update gets over it just as well", numberOf(exe) === target && locked() === before.locked && JSON.stringify(Object.values(state().data).map((d) => d.about)) === before.people && signedIn() === 3);
  // And by hand, up to the page that asks how.
  const hand = spawn(newer, [], { stdio: "inherit" });
  await wait(4000);
  shot("u6-by-hand");
  ps("$s = New-Object -ComObject WScript.Shell; if ($s.AppActivate('LODEST4R')) { Start-Sleep -Milliseconds 500; $s.SendKeys('{ENTER}') }");
  await wait(2500);
  shot("u7-by-hand-next");
  hand.kill();
} catch (e) { console.log(e); problems.push("the trial broke off"); try { shot("u-broken"); } catch { /* the error above says more */ } }
game?.kill();
for (const id of running()) try { process.kill(Number(id)); } catch { /* gone already */ }
console.log(problems.length ? `\n${problems.length} problems:\n${problems.join("\n")}` : "\nEverything went well.");
process.exit(problems.length ? 1 : 0);
