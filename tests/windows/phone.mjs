// LODEST4R on a phone, for real: the program's own door on the network, and a browser the size of a phone that opens the address from the code.
import { spawn } from "node:child_process";
import { join } from "node:path";
import { chromium } from "playwright-core";

export async function checkPhone({ main, out, args, shot, check, wait, log }) {
  const invoke = (name, more) => main.evaluate(([n, m]) => window.__TAURI_INTERNALS__.invoke(n, m), [name, more]);
  const state = async () => JSON.parse((await invoke("load_state")).text);
  const reach = (url, more) => fetch(url, more).then(async (r) => [r.status, await r.text()], () => [0, ""]);
  const until = async (ok, ms = 8000) => { for (const start = Date.now(); Date.now() - start < ms; await wait(100)) if (await ok()) return true; return false; };
  check("no phone can connect before the switch is on", (await reach("http://127.0.0.1:47115/"))[0] === 0);
  await main.click(".rail .low");
  await main.click(".parts button:has-text('Your phone')");
  await main.click("#phone-on");
  await main.click("dialog[open] button:has-text('Turn it on')");
  await main.waitForSelector(".phone-code");
  await wait(800);
  shot("16-phone-code");
  const { links } = await invoke("phone_look");
  log("      ", links.map((l) => l.split("#")[0]).join(" "));
  check("the code leads to this computer on its own network", /^http:\/\/(10|172|192)\.[\d.]+:47115\/#[0-9a-f]{32}$/.test(links[0] ?? ""), links.length);
  const [base, key] = links[0].split("#"), mine = { "x-key": key };
  check("without the key there is only the empty page", (await reach(base))[0] === 200 && (await reach(`${base}state`))[0] === 401);
  check("a website gets nothing", (await reach(`${base}state`, { headers: { ...mine, origin: "https://example.com" } }))[0] === 403);
  const took = await reach(`${base}do`, { method: "POST", headers: mine, body: JSON.stringify([{ do: "settings", change: { link: true } }]) });
  check("a phone can't change settings", took[0] === 409 && !(await state()).settings.link, took.join(" "));

  const b = await chromium.launch({ channel: "msedge" });
  let stand;
  try {
    const hand = await (await b.newContext({ viewport: { width: 393, height: 760 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
    const errors = [];
    hand.on("pageerror", (e) => errors.push(String(e)));
    hand.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await hand.goto(links[0]);
    check("the phone shows the games", await hand.waitForSelector(".world", { timeout: 15000 }).then(() => true, () => false));
    check("the PC sees that a phone is there", await until(async () => (await main.locator("dialog[open] h2").innerText()) === "Your phone is connected"));
    await main.click("dialog[open] button:has-text('Done')");
    check("pictures reach the phone", await hand.waitForSelector(".picture.ready", { timeout: 30000 }).then(() => true, () => false));
    await wait(1200);
    await hand.screenshot({ path: join(out, "phone-1-start.png") });

    stand = spawn("powershell", args("game", "Genshin Impact", join(out, "phone-clicks.txt")), { stdio: "inherit" });
    check("it opens the game that comes to the front", await hand.waitForSelector(".whose strong:has-text('Genshin')", { timeout: 20000 }).then(() => true, () => false));
    const id = (await state()).active.genshin, resin = async () => (await state()).data[id].stamina.resin ?? Object.values((await state()).data[id].stamina)[0];
    const what = Object.keys((await state()).data[id].stamina)[0];
    await invoke("save_state", await (async () => { const s = await state(); s.data[id].stamina[what] = { value: 150, at: Date.now(), source: "typed" }; const { rev } = s; return { text: JSON.stringify({ ...s, rev: rev + 1 }), baseRev: rev }; })());
    await main.evaluate(() => location.reload());
    await main.waitForSelector(".rail");
    check("what changes on the PC shows on the phone", await hand.waitForSelector(".dial:has-text('150')", { timeout: 15000 }).then(() => true, () => false));
    await hand.click(".stage button:text-matches('^[-–−]40$')");
    check("what is pressed on the phone happens on the PC", await until(async () => (await resin()).value === 110), JSON.stringify(await resin()));
    await wait(600);
    await hand.screenshot({ path: join(out, "phone-2-game.png") });
    await hand.click(".pages button:has-text('World')");
    await hand.click("main button:has-text('Explore')");
    check("the map with its pictures reaches the phone", await hand.waitForSelector(".map-view", { timeout: 60000 }).then(() => true, () => false));
    await wait(6000);
    await hand.screenshot({ path: join(out, "phone-3-map.png") });

    await main.click(".rail .low");
    await main.click(".parts button:has-text('Your phone')");
    await main.click("button:has-text('New code')");
    check("a new code shuts the phone out", await hand.waitForSelector("text=Scan the code again", { timeout: 8000 }).then(() => true, () => false));
    check("the old key opens nothing", (await reach(`${base}state`, { headers: mine }))[0] === 401);
    const odd = errors.filter((e) => !/401|502|Failed to load/.test(e));
    check("nothing goes wrong on the phone's page", !odd.length, odd.slice(0, 3).join(" | "));
    await main.click("#phone-on");
    check("switching it off closes the door", await until(async () => (await reach(base))[0] === 0, 4000));
  } finally {
    stand?.kill();
    await b.close();
    await wait(1200);
  }
}
