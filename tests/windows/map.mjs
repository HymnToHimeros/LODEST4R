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
      if (job.photo) {
        const photo = await createImageBitmap(new Blob([await invoke("kept", { name: `check-${job.id}.png`, url: job.photo, days: 1 })]));
        g.drawImage(photo, 0, 0, c.width, c.height);
        if (job.cover) g.drawImage(photo, 0.58 * photo.width, 0.6 * photo.height, 0.24 * photo.width, 0.08 * photo.height, 0.58 * c.width, 0.46 * c.height, 0.24 * c.width, 0.08 * c.height);
      }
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
    // Windows refuses the swap for the moment in which the stand-in game reads the old picture.
    for (let tries = 0; ; tries++) {
      try { renameSync(`${picture}.new`, picture); break; } catch (e) { if (e.code !== "EPERM" || tries === 40) throw e; await wait(25); }
    }
  };
  const flat = { origin: [0, 0], version: "none", lay: { s: 1, x: 1e7, y: 1e7 } };
  await draw({ ...flat, round: [0, 0, 1] });
  const game = spawn("powershell", args("game", "Genshin Impact", clicks, picture), { stdio: "inherit" });
  try {
    await wait(5000);
    desk("alt", "4");
    await over.waitForSelector(".map-first", { timeout: 60000 });
    await wait(1500);
    shot("map-1-first-time");
    const me = () => windows().find((w) => w.title === "LODEST4R overlay");
    const inFront = () => windows().some((w) => w.front);
    const holds = () => (me().ex & 0x20) === 0;
    const until = async (ok, ms) => { const start = Date.now(); while (!(await ok()) && Date.now() - start < ms) await wait(100); return ok(); };
    const clicked = () => (existsSync(clicks) ? readFileSync(clicks, "utf8").trim().split("\n").length : 0);
    check("the first question catches the mouse", holds());
    check("the map leaves the game in front", !inFront());
    await over.click("text=I line them up by hand");
    await wait(4000);
    shot("map-2-lining-up");
    await over.click("text=It fits");
    await wait(500);

    const info = read("picture-2.json").info.detail_v2;
    const world = { origin: info.origin, version: info.map_version };
    const points = read("pins-2.json").point_list;
    const statue = points.find((p) => p.label_id === 2);
    const lay = (s, dx = 0, dy = 0) => ({ s, x: width / 2 + dx - statue.x_pos * s, y: height / 2 + dy - statue.y_pos * s });
    /** Where the program has its pins, in dots of the screen. */
    const now = async () => { const [s, x, y] = (await over.getAttribute(".map-pins", "data-lay")).split(" ").map(Number); return { s: s * dots, x: x * dots, y: y * dots }; };

    // Following. The stand-in shows a map at a size and place the app isn't told.
    const off = async (want) => {
      if (!(await over.locator(".map-state.on").count())) return 9999;
      const l = await now();
      return Math.max(...[0, width].flatMap((x) => [0, height].map((y) => Math.hypot(((x - want.x) / want.s) * l.s + l.x - x, ((y - want.y) / want.s) * l.s + l.y - y))));
    };
    const settles = async (want, ms) => {
      const start = Date.now();
      let last = 9999;
      while (Date.now() - start < ms) { last = await off(want); if (last < 6) break; await wait(40); }
      // Cut off, not rounded: 5.97 is near enough, but written as "6.0" it would count as too far.
      return `${(Math.floor(last * 10) / 10).toFixed(1)} px off after ${((Date.now() - start) / 1000).toFixed(1)} s`;
    };
    const good = (t) => Number(t.split(" ")[0]) < 6;
    const switchOn = async (name) => {
      await over.click(".map-bar >> text=Automatic");
      await over.locator(".map-tick", { hasText: name }).click();
      await over.click("text=Switch on");
      await over.click(".map-bar >> text=Automatic");
    };
    await switchOn("Follow my map");
    check("without a map in sight it says what to do", await until(async () => (await over.locator(".map-state.waiting").count()) === 1, 15000), (await over.locator(".map-state").allTextContents()).join(" "));
    const close = 2.2e-3 * height;
    const try1 = async (what, want, ms) => { await draw({ ...world, lay: want }); const t = await settles(want, ms); check(what, good(t), t); };
    const first = lay(close);
    await try1("following finds a map zoomed in", first, 60000);
    await wait(500);
    shot("map-3-following-hidden-from-pictures");
    writeFileSync(join(out, "map-4-following.png"), await over.screenshot({ omitBackground: true }));
    await try1("following keeps up with a drag", lay(close, 150, -60), 15000);
    await try1("following keeps up with a zoom", lay(close * 1.1, 150, -60), 15000);
    await try1("following finds a map zoomed far out", lay(6e-4 * height), 60000);
    await try1("following comes back to the first map", first, 60000);
    check("following never takes the focus", !inFront());

    // The mouse belongs to the game, except on a pin.
    const at = (p) => [Math.round(p.x_pos * first.s + first.x), Math.round(p.y_pos * first.s + first.y)];
    const inSight = points.map((p) => [p, ...at(p)]).filter(([, x, y]) => x > 0 && y > 0 && x < width && y < height);
    let empty;
    for (let y = height * 0.2; y < height * 0.8 && !empty; y += 40) for (let x = width * 0.3; x < width * 0.8 && !empty; x += 40) if (inSight.every(([, a, b]) => Math.hypot(a - x, b - y) > 45)) empty = [x, y];
    desk("move", ...empty.map((n) => String(Math.round(n))));
    check("beside the pins the mouse belongs to the game", await until(() => !holds(), 3000));
    // Dragged with the mouse: the pins have to go along with it, not jump after it.
    await over.evaluate(() => {
      const el = document.querySelector(".map-pins"), seen = (window.seen = []);
      new MutationObserver(() => seen.push([performance.now(), ...el.dataset.lay.split(" ").map(Number)])).observe(el, { attributes: true, attributeFilter: ["data-lay"] });
    });
    const to = [Math.round(empty[0] + 170), Math.round(empty[1] + 90)];
    desk("drag", ...empty.map((n) => String(Math.round(n))), ...to.map(String));
    const dragged = await settles({ ...first, x: first.x + to[0] - Math.round(empty[0]), y: first.y + to[1] - Math.round(empty[1]) }, 4000);
    check("the pins end where the dragged map does", good(dragged), dragged);
    const way = await over.evaluate(() => window.seen);
    const gaps = way.slice(1).map((w, i) => w[0] - way[i][0]).sort((a, b) => a - b);
    // Where one spot of the map is on the screen. The map itself begins far outside.
    const spot = way.map(([t, s, x, y]) => { const k = first.s / (s * dots); return [t, width / 2 - (width / 2 - x * dots) * k, height / 2 - (height / 2 - y * dots) * k]; });
    const jump = Math.max(0, ...spot.slice(1).map((w, i) => Math.hypot(w[1] - spot[i][1], w[2] - spot[i][2])));
    log("on the way", spot.map((w) => `${Math.round(w[0] - spot[0][0])}:${Math.round(w[1] - spot[0][1])},${Math.round(w[2] - spot[0][2])}`).join(" "));
    check("the pins go along while the map is dragged", way.length > 25 && jump < 45, `${way.length} steps, half of them within ${Math.round(gaps[gaps.length >> 1] ?? 0)} ms, the largest ${Math.round(jump)} px`);
    await try1("following is right again after that", first, 15000);
    desk("move", ...empty.map((n) => String(Math.round(n))));
    await until(() => !holds(), 3000);
    const before = clicked();
    desk("click", ...empty.map((n) => String(Math.round(n))));
    await until(() => clicked() > before, 3000);
    check("a click there reaches the game", clicked() === before + 1);
    const [sx, sy] = at(statue);
    desk("move", String(sx), String(sy));
    check("on a pin the mouse belongs to the map", await until(holds, 3000));
    check("the pin says its name", await over.locator(".map-tip").isVisible(), await over.locator(".map-tip").textContent());
    desk("click", String(sx), String(sy));
    await wait(1500);
    check("a click on a pin opens it and stays out of the game", (await over.locator(".map-card").count()) === 1 && clicked() === before + 1);
    check("the click leaves the game in front", !inFront());
    writeFileSync(join(out, "map-5-a-pin.png"), await over.screenshot({ omitBackground: true }));
    const said = () => main.evaluate(() => window.__TAURI_INTERNALS__.invoke("load_state")).then((l) => Object.assign({}, ...Object.values(JSON.parse(l.text).data).map((d) => d.map?.said)));
    desk("right", String(sx), String(sy));
    check("the other button marks it found", await until(async () => Object.values(await said()).includes("found"), 4000), JSON.stringify(await said()));

    // Marking. Someone stands beside a chest that has no other of its kind near.
    await switchOn("Mark what I open");
    await over.click(".map-bar >> text=Automatic");
    writeFileSync(join(out, "map-6-automatic.png"), await over.screenshot({ omitBackground: true }));
    const chests = points.filter((p) => p.label_id === 17);
    const chest = chests.find((p) => p.area_id === statue.area_id && chests.every((q) => q === p || Math.hypot(q.x_pos - p.x_pos, q.y_pos - p.y_pos) > 80));
    await over.click(".map-bar >> text=Close");
    const s = 5.45e-4 * height;
    const [cx, cy, r] = [0.1565 * height, 0.115 * height, 0.097 * height];
    const beside = (dx) => ({ ...world, round: [cx, cy, r], lay: { s, x: cx - (chest.x_pos + dx) * s, y: cy - (chest.y_pos - 4) * s } });
    const seen = () => main.evaluate(() => window.__TAURI_INTERNALS__.invoke("load_state")).then((l) => Object.values(JSON.parse(l.text).data).flatMap((d) => d.map?.seen ?? []));
    const note = async () => (await over.locator(".map-trouble").allTextContents()).join(" ");
    const name = [["F   Common Chest", 0.62, 0.52]];
    await draw({ ...beside(5), words: name });
    await wait(7000);
    check("standing beside a chest marks nothing", (await seen()).length === 0);
    await draw(beside(30));
    await wait(6000);
    check("walking past a chest marks nothing", (await seen()).length === 0, await note());
    await draw({ ...beside(5), words: name });
    await wait(5000);
    await draw(beside(5));
    await until(async () => (await seen()).length > 0, 6000);
    let got = await seen();
    check("opening it marks that chest", got.length === 1 && got[0] === String(chest.id), `${JSON.stringify(got)}, wanted ${chest.id}. ${await note()}`);
    await draw({ ...flat, round: [0, 0, 1], words: name });
    await wait(4000);
    await draw({ ...flat, round: [0, 0, 1], words: [["Primogem ×2", 0.05, 0.6]] });
    await wait(4000);
    check("without a small map it leaves everything open", (await seen()).length === got.length, await note());

    // Real pictures that players added to these two chests on the official map. The name is covered to play the moment after opening.
    for (const id of [6470, 423]) {
      const url = await main.evaluate(async (id) => {
        const bytes = await window.__TAURI_INTERNALS__.invoke("kept", { name: `pin-2-${id}.json`, url: `https://sg-public-api.hoyolab.com/common/map_user/ys_obc/v1/map/point/info?map_id=2&point_id=${id}&app_sn=ys_obc&lang=en-us`, days: 1 });
        return JSON.parse(new TextDecoder().decode(bytes)).data.info.img;
      }, id);
      got = await seen();
      await draw({ ...flat, photo: url, id });
      await wait(6000);
      await draw({ ...flat, photo: url, id, cover: true });
      await until(async () => (await seen()).length > got.length, 15000);
      const more = (await seen()).filter((x) => !got.includes(x));
      check(`a real picture of a chest marks the right one (${id})`, more.join() === String(id), `${more.join() || "nothing"}. ${await note()}`);
    }
  } catch (e) {
    log(e);
    check("the map check ran to the end", false);
    try { shot("map-broken"); writeFileSync(join(out, "map-broken-overlay.png"), await over.screenshot()); } catch { /* the error above says more */ }
  } finally {
    game.kill();
  }
}
