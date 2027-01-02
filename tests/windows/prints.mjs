// Blueprints and the guide over a stand-in game: a code pasted by hand, a picture of one's own, the panel, the card and the mouse.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export async function checkPrints({ main, over, home, out, desk, args, shot, check, wait, windows }) {
  const until = async (ok, ms) => { const start = Date.now(); while (!(await ok()) && Date.now() - start < ms) await wait(100); return ok(); };
  await main.click(".rail .low");
  await main.click(".parts button:has-text('Games')");
  await main.locator(".shelf .connection", { hasText: "Endfield" }).getByText("Add").click();
  await main.click(".switcher button[title*='Endfield']");
  await main.click(".pages button:has-text('World')");
  await main.click(".places button:has-text('Factory')");
  await main.click(".tabs button:has-text('Blueprints')");

  await main.click("text=Add a blueprint");
  await main.fill("#print-code", "try this one: EFO01check000Code9, it's good");
  await main.fill("#print-by", "A friend");
  await main.fill("#print-parts", "2 Refining Unit\n1 Fitting Unit");
  const drawn = await main.evaluate(() => {
    const c = Object.assign(document.createElement("canvas"), { width: 2400, height: 1500 });
    const g = c.getContext("2d");
    g.fillStyle = "#26352b"; g.fillRect(0, 0, 2400, 1500);
    g.fillStyle = "#d8c84a"; for (let i = 0; i < 8; i++) g.fillRect(150 + i * 270, 300 + (i % 3) * 300, 200, 200);
    return c.toDataURL("image/png").split(",")[1];
  });
  await main.setInputFiles("#print-picture", { name: "mine.png", mimeType: "image/png", buffer: Buffer.from(drawn, "base64") });
  check("a picture of one's own is kept", await until(() => existsSync(join(home, "own-pictures")) && readdirSync(join(home, "own-pictures")).length === 1, 10000));
  await wait(500);
  await main.click(".print-form button[type=submit]");
  check("only the code is taken from a pasted message", (await main.locator(".codes").first().innerText()).includes("EFO01check000Code9") && !(await main.locator(".codes").first().innerText()).includes("try"));
  await main.click(".codes button");
  const held = execFileSync("powershell", ["-NoProfile", "-Command", "Get-Clipboard"], { encoding: "utf8" }).trim();
  check("Copy puts the code on the clipboard", held === "EFO01check000Code9", held);
  await main.click("text=Show it over the game");
  await wait(1000);
  shot("12-blueprint-in-the-window");

  const clicks = join(out, "prints-clicks.txt");
  const clicked = () => (existsSync(clicks) ? readFileSync(clicks, "utf8").trim().split("\n").length : 0);
  const game = spawn("powershell", args("game", "Endfield", clicks), { stdio: "inherit" });
  try {
    await wait(5000);
    const me = () => windows().find((w) => w.title === "LODEST4R overlay");
    const holds = () => (me().ex & 0x20) === 0;
    const inFront = () => windows().some((w) => w.front);
    /** The middle of something on the overlay, in dots of the screen. */
    const spot = async (what) => {
      const b = await over.locator(what).first().boundingBox();
      const dots = await over.evaluate(() => devicePixelRatio), o = me();
      return [o.x + (b.x + b.width / 2) * dots, o.y + (b.y + b.height / 2) * dots].map((n) => String(Math.round(n)));
    };
    check("the blueprint shows over the game", await over.locator(".print-card").isVisible());
    check("the picture of one's own shows there", await over.waitForSelector(".print-card .picture.ready", { timeout: 10000 }).then(() => true, () => false));
    shot("13-blueprint-over-the-game");
    const card = await spot(".print-card");
    desk("click", ...card);
    check("a click on the card reaches the game", await until(() => clicked() === 1, 3000));

    desk("alt", "5");
    await over.waitForSelector(".desk", { timeout: 10000 });
    await wait(1000);
    check("the panel leaves the game in front", !inFront());
    const o = me();
    const beside = [String(o.x + Math.round(o.w * 0.6)), String(o.y + Math.round(o.h * 0.4))];
    desk("move", ...beside);
    check("beside the panel the mouse belongs to the game", await until(() => !holds(), 3000));
    desk("click", ...beside);
    check("a click there reaches the game", await until(() => clicked() === 2, 3000));
    if (await over.locator(".desk .print-tray button").count()) {
      const [x, y] = await spot(".desk .print-tray button");
      desk("move", x, y);
      await until(holds, 3000);
      desk("click", x, y);
      await wait(800);
    }
    const tick = await spot(".desk .tick");
    desk("move", ...tick);
    check("on the panel the mouse belongs to the panel", await until(holds, 3000));
    desk("click", ...tick);
    check("a click ticks one off", await until(async () => (await over.locator(".desk .placing header p").innerText()).includes("2 left"), 3000), await over.locator(".desk .placing header p").innerText());
    check("the game notices nothing of it", clicked() === 2 && !inFront());
    shot("14-panel");
    const guide = await spot(".desk .tabs button:has-text('Guide')");
    desk("move", ...guide);
    await until(holds, 3000);
    desk("click", ...guide);
    await wait(1000);
    shot("15-guide");
    check("the guide opens", (await over.locator(".desk .chips button").count()) > 3);
    desk("alt", "5");
    check("the same keys close the panel", await until(async () => !(await over.locator(".desk").count()) && !holds(), 3000));
  } finally {
    game.kill();
  }
}
