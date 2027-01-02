// Gear at a glance over a stand-in game that shows real players' pictures of a piece. The pictures are fetched for the test and never kept in this repository.
import { spawn } from "node:child_process";
import { existsSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const RAW = "https://raw.githubusercontent.com";
const WAVES = `${RAW}/threecrn/WuWa_Inventory_Kamera/11cc3a9ce80cc4e99d27879271d49d61b363f384/tests/data`;
const READER = `${RAW}/Kwuasimoto/OpenCollectionReader/7be4dedf8659efebd0433426c78af60059129e87/fixtures`;
/** What a person reads on each picture. The first game has only the piece itself, so it is laid on an empty screen. */
const SEEN = [
  { id: "genshin", name: "Genshin", title: "Genshin Impact", pictures: [
    { url: `${READER}/samples/028.png`, at: [1390, 110], stats: ["CRIT Rate 5.0%", "CRIT DMG 14.3%", "DEF 5.3%", "ATK 3.7%"] },
    { url: `${READER}/samples/076.png`, at: [1390, 110], stats: ["ATK 14", "HP 4.7%", "Elemental Mastery 23", "DEF 16"] },
    { url: `${READER}/samples/371.png`, at: [1390, 110], stats: null }] },
  { id: "star-rail", name: "Star Rail", title: "Honkai: Star Rail", pictures: [{ url: `${RAW}/kel-z/HSR-Scanner/e443960df41d6cd08aee187f9e5779e1e22d9616/example.png`, stats: ["DEF 16", "CRIT Rate 9.3%", "CRIT DMG 17.4%", "Break Effect 5.1%"] }] },
  { id: "zenless", name: "Zenless", title: "ZenlessZoneZero", pictures: [{ url: `${RAW}/Jaky-gh/zzz-ocr-scanner/d3181bca18e0000ab508e78e78c3e53723a0a877/tests/fixtures/screenshots/disc_inventory_1920x1080_20260606_001555.png`, stats: ["CRIT Rate 4.8%", "CRIT DMG 9.6%", "ATK 9.0%", "HP 3.0%"], stamina: 71 }] },
  { id: "wuthering-waves", name: "Wuthering", title: "Wuthering Waves", pictures: [
    { url: `${WAVES}/echo_0001_full.png`, stats: ["ATK 10.9%", "Crit. DMG 13.8%", "HP 360", "Crit. Rate 6.9%", "HP 7.1%"] },
    { url: `${WAVES}/echo_0002_full.png`, stats: ["Resonance Liberation DMG Bonus 9.4%", "Crit. DMG 12.6%", "HP 8.6%", "Basic Attack DMG Bonus 9.4%", "ATK 50"] }] },
];

export async function checkGlance({ main, over, home, out, desk, args, check, wait, log, windows }) {
  const file = join(home, "gear.png");
  const show = async ({ url, at }) => {
    let bytes = Buffer.from(await (await fetch(url)).arrayBuffer());
    if (at) bytes = Buffer.from((await main.evaluate(async ([picture, [x, y]]) => {
      const c = Object.assign(document.createElement("canvas"), { width: 1920, height: 1080 }), g = c.getContext("2d");
      g.fillStyle = "#4a5366"; g.fillRect(0, 0, 1920, 1080);
      const i = Object.assign(new Image(), { src: `data:image/png;base64,${picture}` });
      await i.decode();
      g.drawImage(i, x, y);
      return c.toDataURL("image/png").split(",")[1];
    }, [bytes.toString("base64"), at])), "base64");
    writeFileSync(`${file}.new`, bytes);
    for (let tries = 0; ; tries++) try { renameSync(`${file}.new`, file); break; } catch (e) { if (e.code !== "EPERM" || tries === 40) throw e; await wait(25); }
  };
  // Everything that was read, so that a mistake can be looked into later.
  await over.evaluate(() => {
    const t = window.__TAURI_INTERNALS__;
    window.glanced = [];
    return t.invoke("plugin:event|listen", { event: "glance", target: { kind: "Any" }, handler: t.transformCallback((e) => window.glanced.push(e.payload)) });
  });
  const stats = () => over.locator(".glance .counts span").allInnerTexts();
  const until = async (ok, ms) => { const start = Date.now(); while (!(await ok()) && Date.now() - start < ms) await wait(80); return Date.now() - start; };
  for (const game of SEEN) {
    if (!(await main.locator(`.switcher button[title*='${game.name}']`).count())) {
      await main.click(".rail .low");
      await main.click(".parts button:has-text('Games')");
      await main.locator(".shelf .connection", { hasText: game.name }).getByText("Add").click();
    }
    await show(game.pictures[0]);
    const clicks = join(out, `gear-clicks-${game.id}.txt`);
    const stand = spawn("powershell", args("game", game.title, clicks, file), { stdio: "inherit" });
    try {
      await wait(4500);
      desk("alt", "6");
      for (const [i, picture] of game.pictures.entries()) {
        if (i) await show(picture);
        const want = JSON.stringify(picture.stats ?? []);
        const took = await until(async () => JSON.stringify(await stats()) === want && (picture.stats || (await over.locator(".glance-hint").count()) > 0), 12000);
        const got = await stats();
        check(`${game.name}, picture ${i + 1}: ${picture.stats ? "the piece is read" : "no piece is seen in a weapon"}`, JSON.stringify(got) === want, `${took} ms ${JSON.stringify(got)}`);
        log("      ", (await over.locator(".glance, .glance-hint").allInnerTexts()).join(" / ").replace(/\s+/g, " "));
        writeFileSync(join(out, `gear-${game.id}-${i + 1}.json`), JSON.stringify(await over.evaluate(() => window.glanced.splice(0))));
        await over.screenshot({ path: join(out, `gear-${game.id}-${i + 1}.png`), omitBackground: true });
        if (picture.stamina) {
          const now = await main.evaluate(() => window.__TAURI_INTERNALS__.invoke("load_state")).then((s) => JSON.stringify(JSON.parse(s.text).data["zenless-main"]?.stamina));
          check(`${game.name}: the stamina at the top is read`, now?.includes(`"value":${picture.stamina}`), now);
        }
      }
      const me = windows().find((w) => w.title === "LODEST4R overlay");
      check(`${game.name}: the card leaves the mouse to the game`, (me.ex & 0x20) !== 0 && !windows().some((w) => w.front));
      desk("click", "700", "500");
      await until(() => existsSync(clicks), 3000);
      check(`${game.name}: a click still reaches the game`, existsSync(clicks));
      desk("alt", "6");
      await until(async () => !(await over.locator(".glance, .glance-hint").count()), 3000);
      check(`${game.name}: the same keys put it away`, !(await over.locator(".glance, .glance-hint").count()));
    } finally {
      stand.kill();
      await wait(1200);
    }
  }
}
