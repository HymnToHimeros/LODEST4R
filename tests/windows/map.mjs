// The exploration map over a stand-in game, whose picture is put together here from the map website's own squares.
// Nothing from the website is stored in this repository.
import { spawn } from "node:child_process";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export async function checkMap({ main, over, home, out, desk, args, shot, check, wait, log, windows }) {
  const [width, height, dots] = await over.evaluate(() => [Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio), devicePixelRatio]);
  log("screen", width, height, dots);
  const picture = join(home, "game.png");
  const clicks = join(out, "map-clicks.txt");
  const read = (name) => JSON.parse(readFileSync(join(home, "kept", name), "utf8")).data;
  /** Draws a piece of the real map, and whatever else the game would show. */
  const draw = async (job) => {
    const url = await main.evaluate(async (job) => {
      const { invoke } = window.__TAURI_INTERNALS__;
      const c = Object.assign(document.createElement("canvas"), { width: job.width, height: job.height });
      const g = c.getContext("2d");
      g.fillStyle = "#7fb2e5";
      g.fillRect(0, 0, c.width, c.height);
      const { s, x, y } = job.lay;
      const side = 256 * 2 * s;
      if (job.round) { g.save(); g.beginPath(); g.arc(...job.round, 0, 7); g.clip(); }
      const [ox, oy] = [x - job.origin[0] * s, y - job.origin[1] * s];
      const box = job.round ? [job.round[0] - job.round[2], job.round[1] - job.round[2], job.round[0] + job.round[2], job.round[1] + job.round[2]] : [0, 0, c.width, c.height];
      for (let row = Math.floor((box[1] - oy) / side); row * side + oy < box[3]; row++) for (let column = Math.floor((box[0] - ox) / side); column * side + ox < box[2]; column++) {
        const bytes = await invoke("kept", { name: `check-${column}-${row}.webp`, url: `https://act-webstatic.hoyoverse.com/map_manage/map/2/${job.version}/${column}_${row}_N1.webp`, days: 1 }).catch(() => null);
        if (bytes) g.drawImage(await createImageBitmap(new Blob([bytes])), ox + column * side, oy + row * side, side + 0.5, side + 0.5);
      }
      if (job.round) g.restore();
      g.font = `600 ${Math.round(job.height / 40)}px "Segoe UI"`;
      for (const [text, tx, ty] of job.words ?? []) {
        g.fillStyle = "rgba(30,34,44,.8)";
        g.fillRect(tx * c.width - 12, ty * c.height - job.height / 34, g.measureText(text).width + 24, job.height / 23);
        g.fillStyle = "#fff";
        g.fillText(text, tx * c.width, ty * c.height);
      }
      return c.toDataURL("image/png");
    }, { width, height, ...job });
    writeFileSync(`${picture}.new`, Buffer.from(url.split(",")[1], "base64"));
    renameSync(`${picture}.new`, picture);
  };
  const flat = { origin: [0, 0], version: "none", lay: { s: 1, x: 1e7, y: 1e7 } };
  await draw({ ...flat, round: [0, 0, 1] });
  const game = spawn("powershell", args("game", "Genshin Impact", clicks, picture), { stdio: "inherit" });
  try {
    await wait(5000);
    desk("alt", "4");
    await over.waitForSelector(".map-view", { timeout: 60000 });
    await wait(4000);
    shot("map-1-lining-up");
    const me = () => windows().find((w) => w.title === "LODEST4R overlay");
    const inFront = () => windows().some((w) => w.front);
    check("Alt+4 opens the map with real pins", (await over.locator(".map-pin").count()) > 0);
    check("the map catches the mouse", (me().ex & 0x20) === 0);
    check("the map leaves the game in front", !inFront());
    await over.click("text=It fits");
    await over.click("text=Move my map");
    await wait(700);
    check("moving the map hands the mouse to the game", (me().ex & 0x20) !== 0);
    desk("click", String(Math.round(width / 2)), String(Math.round(height / 2)));
    await wait(500);
    check("a click then reaches the game", existsSync(clicks));
    desk("alt", "4");
    await wait(700);
    check("the shortcut takes the mouse back to line up", (me().ex & 0x20) === 0 && (await over.locator("text=It fits").count()) === 1);
    await over.click("text=It fits");

    // Following. The stand-in shows Mondstadt at a size and place the app isn't told.
    const info = read("picture-2.json").info.detail_v2;
    const world = { origin: info.origin, version: info.map_version };
    const points = read("pins-2.json").point_list;
    const statue = points.find((p) => p.label_id === 2);
    const lay = (s, dx = 0, dy = 0) => ({ s, x: width / 2 + dx - statue.x_pos * s, y: height / 2 + dy - statue.y_pos * s });
    const now = () => over.evaluate(() => {
      const [px, py] = (document.querySelector(".map-pins")?.style.transform.match(/-?[\d.]+(?:e[-+]?\d+)?/g) ?? []).map(Number);
      const pins = [...document.querySelectorAll(".map-pin:not(.many)")].slice(0, 400).map((e) => { const [x, y] = e.style.transform.match(/-?[\d.]+(?:e[-+]?\d+)?/g).map(Number); return { id: e.dataset.pin, x: x + px, y: y + py }; });
      return pins;
    });
    /** How far the furthest visible pin is from where the drawn map has it, in dots of the screen. */
    const off = async (want) => {
      const byId = new Map(points.map((p) => [String(p.id), p]));
      const far = (await now()).filter((p) => byId.has(p.id)).map((p) => { const q = byId.get(p.id); return Math.hypot(p.x * dots - (q.x_pos * want.s + want.x), p.y * dots - (q.y_pos * want.s + want.y)); });
      return far.length ? Math.max(...far) : 9999;
    };
    const settles = async (want, ms) => {
      const start = Date.now();
      let last = 9999;
      while (Date.now() - start < ms) { last = await off(want); if (last < 6) break; await wait(60); }
      return `${last.toFixed(1)} px off after ${((Date.now() - start) / 1000).toFixed(1)} s`;
    };
    const good = (t) => Number(t.split(" ")[0]) < 6;
    const switchOn = async (name) => {
      await over.click("text=Automatic");
      await over.locator(".map-tick", { hasText: name }).click();
      await over.click("text=Switch on");
      await over.click(".map-bar >> text=Automatic");
    };
    const first = lay(0.55);
    await draw({ ...world, lay: first });
    await wait(500);
    await switchOn("Follow my map");
    const found = await settles(first, 60000);
    check("following finds the map by itself", good(found), found);
    await wait(500);
    shot("map-2-following-hidden-from-pictures");
    writeFileSync(join(out, "map-3-following.png"), await over.screenshot({ omitBackground: true }));
    const next = lay(0.55, 150, -60);
    await draw({ ...world, lay: next });
    const dragged = await settles(next, 15000);
    check("following keeps up with a drag", good(dragged), dragged);
    const zoomed = lay(0.61, 150, -60);
    await draw({ ...world, lay: zoomed });
    const grown = await settles(zoomed, 15000);
    check("following keeps up with a zoom", good(grown), grown);
    check("following never takes the focus", !inFront());

    // Marking. Someone stands beside a chest that has no other of its kind near.
    await switchOn("Mark what I open");
    const chests = points.filter((p) => p.label_id === 17);
    const chest = chests.find((p) => p.area_id === statue.area_id && chests.every((q) => q === p || Math.hypot(q.x_pos - p.x_pos, q.y_pos - p.y_pos) > 80));
    await over.click("text=Close map");
    const s = 5.45e-4 * height;
    const [cx, cy, r] = [0.1565 * height, 0.115 * height, 0.097 * height];
    const play = { ...world, round: [cx, cy, r], lay: { s, x: cx - (chest.x_pos + 5) * s, y: cy - (chest.y_pos - 4) * s } };
    const seen = () => main.evaluate(() => window.__TAURI_INTERNALS__.invoke("load_state")).then((l) => Object.values(JSON.parse(l.text).data).flatMap((d) => d.map?.seen ?? []));
    await draw({ ...play, words: [["F   Common Chest", 0.62, 0.52]] });
    await wait(9000);
    shot("map-4-beside-a-chest");
    check("standing beside a chest marks nothing", (await seen()).length === 0);
    await draw({ ...play, words: [["Primogem ×2", 0.05, 0.6], ["Adventure EXP ×10", 0.05, 0.66]] });
    await wait(4000);
    const got = await seen();
    check("opening it marks that chest", got.length === 1 && got[0] === String(chest.id), `${JSON.stringify(got)}, wanted ${chest.id}. ${(await over.locator(".map-trouble").allTextContents()).join(" ")}`);
    await draw({ ...flat, round: [0, 0, 1], words: [["Common Chest", 0.62, 0.52]] });
    await wait(4000);
    await draw({ ...flat, round: [0, 0, 1], words: [["Primogem ×2", 0.05, 0.6]] });
    await wait(4000);
    check("without a small map it leaves everything open", (await seen()).length === got.length);
  } catch (e) {
    log(e);
    check("the map check ran to the end", false);
    try { shot("map-broken"); writeFileSync(join(out, "map-broken-overlay.png"), await over.screenshot()); } catch { /* the error above says more */ }
  } finally {
    game.kill();
  }
}
