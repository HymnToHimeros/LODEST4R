// The maps of the other games, opened in the real program. Three fetch their pins from the internet, two start empty and take pins of one's own.
import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const FETCHED = ["Endfield", "Star Rail", "Wuthering"];
const OWN = ["Zenless", "Silver Palace"];

export async function checkMaps({ main, over, out, desk, args, shot, check, wait, windows }) {
  await main.click(".rail .low");
  await main.click(".parts button:has-text('Games')");
  for (const game of [...FETCHED, ...OWN]) {
    const add = main.locator(".shelf .connection", { hasText: game }).getByText("Add");
    if (await add.count()) { await add.click(); await wait(500); }
  }
  const open = async (game) => {
    await main.click(`.switcher button[title*='${game}']`);
    await main.waitForSelector(`.whose:has-text('${game}')`);
    // A game with more than a map keeps it behind World.
    if (await main.locator(".pages button:has-text('World')").count()) {
      await main.click(".pages button:has-text('World')");
      await main.click(".places button:has-text('Explore')");
    } else await main.click(".pages button:has-text('Explore')");
    return main.waitForSelector(".map-bar", { timeout: 90000 }).then(() => true, () => false);
  };
  const left = async () => Number((await main.locator(".map-bar p b").first().innerText()).replace(/\D/g, ""));
  const file = (game) => game.toLowerCase().replace(" ", "-");

  for (const game of FETCHED) {
    const there = await open(game);
    await wait(6000);
    shot(`16-map-${file(game)}`);
    check(`the map of ${game} has pins`, there && Number(await main.getAttribute(".map-pins", "data-pins")) > 0, there ? `${await left()} left` : (await main.locator(".map-wait").allInnerTexts()).join(" "));
  }
  for (const game of OWN) {
    const there = await open(game);
    if (there) {
      await main.click(".map-bar button:has-text('Add a pin')");
      const box = await main.locator(".map-frame").boundingBox();
      await main.mouse.click(box.x + box.width / 2, box.y + box.height / 3);
      await main.fill("#pin-name", "Windows check");
      await main.click("text=Save pin");
      await wait(1500);
      // Another page and back again, so it has to come from what was saved.
      await main.click(".pages button:has-text('Today')");
      await open(game);
    }
    await wait(1000);
    shot(`16-map-${file(game)}`);
    check(`a pin of one's own stays on the map of ${game}`, there && (await left()) === 1);
  }
  // Changing maps, first in the window with the keyboard alone, then over a full-screen game with the mouse alone.
  try {
    await open("Star Rail");
    await wait(3000);
    const name = (page) => page.locator(".map-name b").innerText();
    const lay = (page) => page.getAttribute(".map-pins", "data-lay");
    if (!(await main.locator(".map-panel[aria-label=Maps]").count())) { await main.focus(".map-name"); await main.keyboard.press("Enter"); }
    await main.focus("#find-map");
    await main.keyboard.type("storage zone");
    await wait(500);
    shot("17-choose-a-map");
    await main.keyboard.press("Tab");
    await main.keyboard.press("Enter");
    await wait(6000);
    const typed = await name(main);
    check("another map opens with the keyboard", typed.startsWith("Storage Zone") && (await left()) > 0, `${typed}, ${await left()} left`);

    const clicks = join(out, "maps-clicks.txt");
    const game = spawn("powershell", args("game", "Honkai: Star Rail", clicks), { stdio: "inherit" });
    try {
      await wait(5000);
      desk("alt", "4");
      await over.waitForSelector(".map-name", { timeout: 60000 });
      await wait(2000);
      const dots = await over.evaluate(() => devicePixelRatio);
      const press = async (what) => {
        await what.scrollIntoViewIfNeeded();
        const b = await what.boundingBox();
        desk("click", ...[b.x + b.width / 2, b.y + Math.min(20, b.height / 2)].map((n) => String(Math.round(n * dots))));
        await wait(1200);
      };
      check("the map that was open is open over the game too", (await name(over)) === typed, await name(over));
      await press(over.locator(".map-name"));
      const panel = over.locator(".map-panel[aria-label=Maps]");
      check("the mouse opens the list of maps over the game", (await panel.count()) === 1);
      const box = await panel.boundingBox();
      const top = () => panel.evaluate((e) => e.scrollTop);
      const was = await top();
      desk("wheel", ...[box.x + box.width / 2, box.y + box.height / 2].map((n) => String(Math.round(n * dots))), "5");
      await wait(1000);
      check("the wheel moves the list over the game", (await top()) > was, `${was} to ${await top()}`);
      shot("18-maps-over-the-game");
      const world = panel.locator("ul > li > button[aria-expanded=false]").first();
      const called = await world.locator("span").innerText();
      await press(world);
      const wanted = panel.locator("li li button:not([aria-current=true])").first();
      const next = await wanted.locator("span").innerText();
      const before = await lay(over);
      await press(wanted);
      await over.waitForSelector(".map-name", { timeout: 60000 });
      await wait(3000);
      shot("19-another-map-over-the-game");
      writeFileSync(join(out, "19-another-map-pins.png"), await over.screenshot({ omitBackground: true }));
      check("the mouse changes the map over the game", (await name(over)) === next && next !== typed && Boolean(await lay(over)), `${typed} to ${await name(over)} in ${called}. ${before} to ${await lay(over)}`);
      check("none of those clicks reached the game", !existsSync(clicks), existsSync(clicks) ? readFileSync(clicks, "utf8").trim() : "");
      check("choosing a map leaves the game in front", !windows().some((w) => w.front));
      desk("alt", "4");
    } finally { game.kill(); }
    await wait(2500);
    check("the window shows the map chosen over the game", (await name(main)) !== typed, await name(main));
  } catch (e) {
    console.log(e);
    check("changing maps ran to the end", false);
    shot("17-maps-broken");
    writeFileSync(join(out, "17-maps-broken-overlay.png"), await over.screenshot());
  }
}
