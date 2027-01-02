// The one press that turns everything on, with the real sign-in windows, and the stamina read off a stand-in game's screen.
// The real pictures are fetched for the test and never kept in this repository. Where there is none, the number is drawn at the place it has in the game.
import { spawn } from "node:child_process";
import { existsSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const HOW = "https://static.allthings.how/wp-content/uploads";
const TOPS = [
  // Somebody typed a number in for this one before, so the app may only ask.
  { game: "genshin", title: "Genshin Impact", of: "resin", value: 143, draw: "143/200", at: 1640, typed: 12, says: "143 Original Resin in Genshin" },
  { game: "star-rail", title: "Honkai: Star Rail", of: "power", value: 187, draw: "187/300", at: 1740 },
  { game: "silver-palace", title: "Silver Palace", of: "vitality", value: 300, url: `${HOW}/2027/01/silver-palace-vit-300-of-240.webp` },
  { game: "silver-palace", title: "Silver Palace", of: "vitality", value: 240, url: `${HOW}/2026/12/silver-palace-vit-daily-routine.webp` },
  { game: "silver-palace", title: "Silver Palace", of: "free-time", value: 276, url: "https://cdn.nerdschalk.com/wp-content/uploads/2026/12/silver-palace-free-time-pic-01-a931fb02-wm-br.jpg" },
  { game: "wuthering-waves", title: "Wuthering Waves", of: "waveplates", value: 85, url: "https://guildjen.com/wp-content/uploads/2024/06/waveplates-map.jpg" },
  { game: "zenless", title: "ZenlessZoneZero", of: "battery", value: 71, url: "https://raw.githubusercontent.com/Jaky-gh/zzz-ocr-scanner/d3181bca18e0000ab508e78e78c3e53723a0a877/tests/fixtures/screenshots/disc_inventory_1920x1080_20260606_001555.png" },
  // The only picture that was found is half as big as the game, so it says little if this one can't be read.
  { game: "endfield", title: "Endfield", of: "sanity", value: 150, most: 150, url: "https://www.powerpyx.com/wp-content/uploads/arknights-endfield-building-an-outpost-9.jpg", small: true },
];

const open = async (main, game) => { await main.click(`.switcher button[title*='${game}']`); await main.click(".more button:has-text('Connections')"); await main.click(".parts button:has-text('Everything')"); await main.waitForSelector(".at-once .ring"); };
const head = (main) => main.locator(".at-once h2").first().innerText();
const until = async (ok, ms, wait) => { const start = Date.now(); while (Date.now() - start < ms) { if (await ok()) return Date.now() - start; await wait(150); } return -1; };
const lit = (main) => main.locator(".ring-text b").innerText().then(Number);

/** One press in all games. Every sign-in window really opens, and is left out again, because nobody can sign in here. */
export async function checkPress({ main, home, shot, check, wait, log, connect }) {
  await open(main, "Genshin");
  const all = await main.locator(".ring .light").count(), before = await lit(main), games = await main.locator(".ring .sign").count();
  check("there is a star for every connection of every game", all > 50 && games === (await main.locator(".switcher button").count()), `${all} stars, ${games} games, ${before} on`);
  await main.click(".at-once .buttons button");
  await main.waitForSelector("dialog.turn-on .way-on");
  await wait(600);
  shot("12-before-the-press");
  const warned = await main.locator("dialog.turn-on .way-on").count();
  check("it says beforehand what each way does and what could go wrong", warned >= 6 && (await main.locator("dialog.turn-on .way-on .risk").count()) === warned, `${warned} ways`);
  await main.click("text=I understand, turn it on");
  const asked = [];
  // Each HoYoverse game is asked for by name, in a browser of its own.
  const hoyo = [["Genshin", "genshin"], ["Star Rail", "star-rail"], ["Zenless", "zenless"]].map(([game, id]) => [`HoYoLAB for ${game}`, `${id}-main_hoyolab`, "hoyolab.com"]);
  for (const [site, folder, host] of [...hoyo, ["SKPORT", "endfield-main_skport", "skport.com"]]) {
    const there = await until(async () => (await head(main)).includes(site), 30000, wait);
    const b = await connect(join(home, "logins", folder)), shows = () => b.contexts().flatMap((c) => c.pages()).some((p) => p.url().includes(host));
    // The website itself takes its time on some days.
    await until(shows, 60000, wait);
    await wait(3000);
    asked.push((await head(main)).replace(/\s+/g, " "));
    shot(`12-${site.toLowerCase().replaceAll(" ", "-")}`);
    check(`the press opens ${site}'s own sign-in page`, there >= 0 && shows(), asked.at(-1));
    await main.click(".at-once button:has-text('Skip this one')");
  }
  const form = await main.waitForSelector(".at-once form input[type=password]", { timeout: 20000 }).then(() => true, () => false);
  asked.push((await head(main)).replace(/\s+/g, " "));
  check("what has no page of its own is typed in, one thing after the other", form && asked.every((a, i) => a.endsWith(`${i + 1} of ${asked.length + 1}`)), asked.join(" / "));
  await main.click(".at-once button:has-text('Skip this one')");
  const through = await until(async () => !/Sign in|Windows|Filling/.test(await head(main)), 240_000, wait);
  await wait(1500);
  shot("12-through");
  const on = await lit(main), rows = (await main.locator(".needs-you li").allInnerTexts()).map((t) => t.replace(/\s+/g, " "));
  log("      ", rows.join("\n       "));
  check("everything that needs no sign-in came on", through >= 0 && on === all - 22, `${on} of ${all} after ${Math.round(through / 1000)} s`);
  check("it says honestly what stayed off and why", rows.some((r) => r.includes("The window was closed before you were signed in.")) && rows.some((r) => r.includes("You left it out.")));
  check("a history that no game left yet waits for the person", rows.some((r) => r.startsWith("Open your pull history in the game once")));
  const left = () => readdirSync(join(home, "logins")).filter((f) => /hoyolab|skport|kuro/.test(f));
  await until(() => !left().length, 15000, wait);
  check("a sign-in that was left out leaves nothing behind", !left().length, left().join(" "));
}

/** What the game's own screen shows comes into the app, without any website. */
export async function checkTop({ main, home, out, args, shot, check, wait, log, windows }) {
  const file = join(home, "top.png");
  const show = async (job) => {
    const picture = job.url && Buffer.from(await (await fetch(job.url)).arrayBuffer()).toString("base64");
    const png = await main.evaluate(async ([picture, job]) => {
      const c = Object.assign(document.createElement("canvas"), { width: 1920, height: 1080 }), g = c.getContext("2d");
      const land = g.createLinearGradient(0, 0, 1920, 1080); land.addColorStop(0, "#47604f"); land.addColorStop(1, "#22303c"); g.fillStyle = land; g.fillRect(0, 0, 1920, 1080);
      if (picture) {
        const i = Object.assign(new Image(), { src: `data:image/png;base64,${picture}` });
        await i.decode();
        g.drawImage(i, 0, 0, 1920, 1080);
      } else {
        g.fillStyle = "#fff"; g.textBaseline = "middle"; g.font = '600 24px "Segoe UI"'; g.fillText(job.draw, job.at, 48);
        g.font = '600 16px "Segoe UI"'; g.textAlign = "right"; g.fillText("UID: 700000000", 1890, 1062);
      }
      return c.toDataURL("image/png").split(",")[1];
    }, [picture, job]);
    writeFileSync(`${file}.new`, Buffer.from(png, "base64"));
    for (let tries = 0; ; tries++) try { renameSync(`${file}.new`, file); break; } catch (e) { if (e.code !== "EPERM" || tries === 40) throw e; await wait(25); }
  };
  const saved = async (job) => JSON.parse((await main.evaluate(() => window.__TAURI_INTERNALS__.invoke("load_state"))).text).data[`${job.game}-main`];
  const data = async (job) => (await saved(job))?.stamina?.[job.of];
  // What Windows read, so that a mistake can be looked into later.
  await main.evaluate(() => { const t = window.__TAURI_INTERNALS__; window.tops = []; return t.invoke("plugin:event|listen", { event: "top-words", target: { kind: "Any" }, handler: t.transformCallback((e) => window.tops.push({ ...e.payload, came: Date.now() })) }); });
  // The app looks once in twelve seconds, and the first look can come before the game has drawn anything.
  const LOOKS = 50000;
  let stand, now = "";
  try {
    for (const [i, job] of TOPS.entries()) {
      const what = `${job.title}, ${job.value}: `;
      if (!(await show(job).then(() => true, (e) => (log(`      ${what} the picture isn't there. ${e.message}`), false)))) continue;
      if (job.most) {
        // This one grows with the account, and can't be told apart before it is known.
        await main.click(`.switcher button[title*='${job.title}']`);
        await main.click(".more button:has-text('Connections')");
        await main.click(".parts button:has-text('Everything')");
        check(`${what}the highest one is asked for first`, (await main.locator(".needs-you").allInnerTexts()).join(" ").includes("Your highest Sanity"));
        await main.click(".needs-you button:has-text('Open Today')");
        await main.click("button:has-text('My maximum')");
        await main.fill("#type-in", String(job.most));
        await main.click("form.inline button:text-is('Set')");
        await wait(600);
      }
      if (job.typed) {
        await main.click(`.switcher button[title*='${job.title}']`);
        await main.click(".pages button:has-text('Today')");
        await main.locator("main button", { hasText: /^(Type it in|Change)$/ }).first().click();
        await main.fill("#type-in", String(job.typed));
        await main.click("form.inline button:text-is('Set')");
        await wait(600);
      }
      if (now !== job.title) {
        stand?.kill();
        await wait(1500);
        stand = spawn("powershell", args("game", job.title, join(out, "top-clicks.txt"), file), { stdio: "inherit" });
        now = job.title;
      }
      if (job.typed) {
        const asks = await until(async () => (await saved(job))?.pending?.[job.of]?.value === job.value, LOOKS, wait), kept = await data(job);
        check(`${what}what somebody typed stays until they say otherwise`, asks >= 0 && kept.source === "typed" && kept.value === job.typed, JSON.stringify(kept));
        await open(main, job.title);
        const row = main.locator(".needs-you li", { hasText: "Numbers you typed in yourself" });
        const says = (await row.innerText({ timeout: 5000 })).replace(/\s+/g, " ");
        check(`${what}one button takes the real ones over`, says.includes(job.says), says);
        await row.locator("button").click();
      }
      // The same number may be known from before, so Windows has to have read one now.
      const from = Date.now(), took = await until(async () => (await data(job))?.value === job.value && (await main.evaluate(() => window.tops.length)) > 0, LOOKS, wait), got = await data(job);
      const read = await main.evaluate(() => window.tops.splice(0));
      writeFileSync(join(out, `top-${i}.json`), JSON.stringify(read));
      log(`       ${what} ${JSON.stringify(got)} after ${took} ms, looked after ${read.map((r) => r.came - from).join(", ")} ms, read ${read.flatMap((r) => r.words.map((w) => w.t)).join(" ").slice(0, 160)}`);
      if (took >= 0 || !job.small) check(`${what}the number on the screen comes into the app`, took >= 0 && got.source === "imported", JSON.stringify(got));
      if (i === 2) { shot("13-off-the-screen"); check("the game stays in front while it is read", !windows().some((w) => w.front)); }
    }
  } finally {
    stand?.kill();
    await wait(1500);
  }
}

/** Everything off again, and nothing left of it. */
export async function checkAllOff({ main, home, shot, check, wait, call }) {
  await open(main, "Genshin");
  await main.click("text=Turn everything off…");
  await wait(500);
  await main.click("dialog button.danger");
  const off = await until(async () => (await lit(main)) === 0, 60000, wait);
  await wait(800);
  shot("12-off");
  // The key of the person's own phone is kept there too, and isn't a sign-in.
  const logins = existsSync(join(home, "logins")) ? readdirSync(join(home, "logins")).filter((f) => f !== "phone.bin") : [];
  check("one press turns everything off again", off >= 0 && !logins.length, `${await lit(main)} on, ${logins.join(" ")}`);
  check("Windows took the permission to listen back", (await call("helper_permitted")) === "no", await call("helper_permitted"));
}
