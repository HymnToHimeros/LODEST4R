// The story read aloud, and looking something up in a window over the game, over a stand-in game that shows pictures of dialogue.
// The real pictures are fetched for the test and never kept in this repository. For games without one, a talk is drawn at the places measured there.
import { spawn } from "node:child_process";
import { existsSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SCENES = "https://raw.githubusercontent.com/wojciechowskiapp/Kaption/2d67947a6beaf8012371e584ae070fdf6baff3d1";
const WORDS = "https://raw.githubusercontent.com/qew21/Genshin-Subtitles/ec8961038b14926b3ed09d41fca460e6f77fa471/GI-Test";
/** `to` is where the picture goes on a screen of 1920 by 1080, `over` hides somebody else's subtitles in it. */
const REAL = [
  { id: "genshin", title: "Genshin Impact", url: `${SCENES}/GI-Test/Fixtures/scenes/en-pl-npc-dialog.jpg`, to: [0, -114, 1920, 1194], over: [320, 640, 1300, 160], who: "Tiantian", starts: "Commissions?", ends: "Right?" },
  { id: "star-rail", title: "Honkai: Star Rail", url: `${SCENES}/GI-Test/Fixtures/scenes/honkai.jpg`, to: [0, 53, 1920, 1027], over: [480, 750, 960, 95], who: "Seele", starts: "I bet old Oleg", ends: "wounded to you." },
  { id: "star-rail", title: "Honkai: Star Rail", url: `${WORDS}/Images/star.jpg`, to: [210, 780, 1500, 194], who: "Sampo", starts: "…Look! The title", ends: "miniature body…" },
];
const TALK = "Having breakfast together like this every morning makes even the daily round feel a little more special, don't you think?";
/** Name and text: where the middle or the left edge is, the height of the letters, and where the lines stand. */
const DRAWN = [
  { id: "zenless", title: "ZenlessZoneZero", who: "Teo", name: [960, 795, "center", 34], lines: [473, 855, "left", 34, 40], width: 950 },
  { id: "wuthering-waves", title: "Wuthering Waves", who: "Mira", name: [960, 745, "center", 32], lines: [960, 800, "center", 30, 42], width: 900 },
  { id: "endfield", title: "Endfield", who: "Ines", name: [960, 815, "center", 32], lines: [960, 875, "center", 30, 42], width: 1050 },
  { id: "silver-palace", title: "Silver Palace", who: "Karo", name: null, lines: [440, 880, "left", 30, 42], width: 1000 },
];

/** Shows a picture in the stand-in game. */
async function show(main, file, wait, what) {
  const picture = what.url && Buffer.from(await (await fetch(what.url)).arrayBuffer()).toString("base64");
  const png = await main.evaluate(async ([picture, w]) => {
    const c = Object.assign(document.createElement("canvas"), { width: 1920, height: 1080 }), g = c.getContext("2d");
    const sky = g.createLinearGradient(0, 0, 0, 1080); sky.addColorStop(0, "#40516b"); sky.addColorStop(1, "#1b202b"); g.fillStyle = sky; g.fillRect(0, 0, 1920, 1080);
    if (picture) {
      const i = Object.assign(new Image(), { src: `data:image/jpeg;base64,${picture}` });
      await i.decode();
      g.drawImage(i, ...w.to);
      if (w.over) { g.fillStyle = "#2c3340"; g.fillRect(...w.over); }
    } else {
      const put = (text, x, y, align, size, color) => { g.font = `600 ${size}px "Segoe UI"`; g.textAlign = align; g.textBaseline = "middle"; g.fillStyle = color; g.fillText(text, x, y); };
      if (w.name) put(w.who, w.name[0], w.name[1], w.name[2], w.name[3], "#ffd479");
      const [x, y, align, size, step] = w.lines, lines = [];
      g.font = `600 ${size}px "Segoe UI"`;
      for (const t of ((w.name ? "" : `${w.who}: `) + w.text).split(" ")) { const l = lines.at(-1); if (l && g.measureText(`${l} ${t}`).width < w.width) lines[lines.length - 1] = `${l} ${t}`; else lines.push(t); }
      lines.forEach((l, i) => put(l, x, y + i * step, align, size, "#fff"));
      put("UID: 700000000", 1890, 1060, "right", 16, "#ddd");
    }
    return c.toDataURL("image/png").split(",")[1];
  }, [picture, what]);
  writeFileSync(`${file}.new`, Buffer.from(png, "base64"));
  for (let tries = 0; ; tries++) try { renameSync(`${file}.new`, file); break; } catch (e) { if (e.code !== "EPERM" || tries === 40) throw e; await wait(25); }
}

const until = async (ok, ms, wait) => { const start = Date.now(); while (Date.now() - start < ms) { if (await ok()) return Date.now() - start; await wait(100); } return -1; };
const names = { genshin: "Genshin", "star-rail": "Star Rail", zenless: "Zenless", "wuthering-waves": "Wuthering", endfield: "Endfield", "silver-palace": "Silver Palace" };
async function add(main, id) {
  if (await main.locator(`.switcher button[title*='${names[id]}']`).count()) return;
  await main.click(".rail .low");
  await main.click(".parts button:has-text('Games')");
  await main.locator(".shelf .connection", { hasText: names[id] }).getByText("Add").first().click();
}

export async function checkStory({ main, over, home, out, desk, args, shot, check, wait, log, windows }) {
  const call = (cmd, a) => main.evaluate(([c, a]) => window.__TAURI_INTERNALS__.invoke(c, a).catch((e) => `refused: ${e}`), [cmd, a]);
  const voices = await call("voices", {});
  log("       voices:", JSON.stringify(voices).slice(0, 600));
  check("Windows names its voices", Array.isArray(voices) && voices.some((v) => v.language.startsWith("en")));
  const how = { voice: voices[0]?.id ?? null, pitch: 1, speed: 1, volume: 0.5 };
  const [short, long] = [await call("say", { text: "Hello.", how }), await call("say", { text: TALK, how })];
  check("a line becomes sound, a longer one more of it", short > 5000 && long > short * 2, `${short} and ${long} bytes`);
  await call("hush", {});
  await over.evaluate(() => { const t = window.__TAURI_INTERNALS__; window.stories = []; return t.invoke("plugin:event|listen", { event: "story-words", target: { kind: "Any" }, handler: t.transformCallback((e) => window.stories.push(e.payload)) }); });
  const file = join(home, "talk.png");
  const jobs = [...REAL, ...DRAWN.map((d) => ({ ...d, text: TALK, starts: "Having breakfast", ends: "don't you think?" }))];
  for (const [n, job] of jobs.entries()) {
    await add(main, job.id);
    await show(main, file, wait, job);
    const before = ((await call("story_read", { game: job.id }))[0]?.lines ?? []).length;
    const stand = spawn("powershell", args("game", job.title, join(out, "story-clicks.txt"), file), { stdio: "inherit" });
    try {
      await wait(3500);
      desk("alt", "0");
      const lines = async () => ((await call("story_read", { game: job.id }))[0]?.lines ?? []).slice(before);
      const took = await until(async () => (await lines()).length > 0, 9000, wait);
      const got = await lines(), name = `${names[job.id]}${job.url ? "" : ", drawn"}`;
      check(`${name}: the line is read, with who says it`, got[0]?.who === job.who && got[0].text.startsWith(job.starts) && got[0].text.endsWith(job.ends), `${took} ms ${JSON.stringify(got)}`);
      writeFileSync(join(out, `story-${n + 1}-${job.id}.json`), JSON.stringify(await over.evaluate(() => window.stories.splice(0))));
      shot(`story-${n + 1}-${job.id}`);
      if (n === 0) {
        await wait(2500);
        check("the same line is said only once", (await lines()).length === 1, JSON.stringify(await lines()));
        const me = windows().find((w) => w.title === "LODEST4R overlay");
        check("the mouse stays with the game while it is read", (me.ex & 0x20) !== 0 && !windows().some((w) => w.front));
        await show(main, file, wait, { ...DRAWN[1], text: "And this is what comes after it, as soon as somebody goes on.", who: "Tiantian" });
        await until(async () => (await lines()).length > 1, 6000, wait);
        check("the next line follows by itself", (await lines())[1]?.text.startsWith("And this is what comes after"), JSON.stringify(await lines()));
      }
      desk("alt", "0");
      await wait(1200);
      const seen = await over.evaluate(() => window.stories.length);
      await wait(1800);
      check(`${name}: the same keys end it`, (await over.evaluate(() => window.stories.length)) === seen);
    } finally {
      stand.kill();
      await wait(1000);
    }
  }
  await main.locator('.rail button').first().click();
  await main.locator("nav button:has-text('Journal')").first().click();
  await main.locator(".journal-page .tabs button:has-text('Story')").click();
  await main.waitForSelector(".story dl", { timeout: 8000 }).catch(() => {});
  await wait(600);
  shot("story-journal");
  await main.fill(".story-find input", "special").catch(() => {});
  await main.locator(".story .which button").nth(2).click().catch(() => {});
  await wait(600);
  check("the story can be searched", (await main.locator(".story dd").allInnerTexts()).some((t) => t.includes("special")), JSON.stringify(await main.locator(".story dd").allInnerTexts()));
}

export async function checkGuide({ main, over, home, out, desk, args, shot, check, wait, log, windows, connect }) {
  const file = join(home, "talk.png"), clicks = join(out, "guide-clicks.txt");
  await show(main, file, wait, REAL[1]);
  rmSync(clicks, { force: true });
  const stand = spawn("powershell", args("game", "Honkai: Star Rail", clicks, file), { stdio: "inherit" });
  const it = () => windows().find((w) => w.title === "LODEST4R guide"), mine = () => windows().find((w) => w.title === "LODEST4R overlay");
  const press = async (where) => { const b = await where.boundingBox(), o = mine(); desk("click", String(Math.round(o.x + b.x + b.width / 2)), String(Math.round(o.y + b.y + b.height / 2))); };
  try {
    await wait(3500);
    desk("alt", "7");
    const took = await until(async () => (await over.locator(".finding .word").count()) > 0, 9000, wait);
    const words = await over.locator(".finding .word").evaluateAll((l) => l.map((b) => b.title));
    check("the words on the screen can be pressed", words.some((w) => w.includes("Seele")) && words.some((w) => w.includes("\"Svarog\"")), `${took} ms ${words.join(" ")}`);
    shot("guide-1-words");
    // Typed instead, after a press on the field. Only then may the keyboard leave the game.
    check("the keyboard stays with the game until then", !windows().some((w) => w.front));
    await press(over.locator(".find-bar input"));
    await wait(700);
    check("a press on the field takes the keyboard", mine()?.front);
    desk("type", "Svarog boss");
    await wait(500);
    check("what is typed arrives", (await over.locator(".find-bar input").inputValue()) === "Svarog boss", await over.locator(".find-bar input").inputValue());
    desk("type", "{ENTER}");
    const open = await until(() => it()?.visible, 15000, wait);
    check("the small window opens over the game", open >= 0, `${open} ms`);
    await wait(700);
    check("the game has the keyboard again", !windows().some((w) => w.front));
    const g = it();
    check("it has no title bar and no place in the taskbar, and is always on top", (g.style & 0xc00000) === 0 && (g.ex & 0x40000) === 0 && (g.ex & 0x88) === 0x88, `${g.style} ${g.ex}`);
    const b = await connect(join(home, "guide"));
    const page = () => b.contexts().flatMap((c) => c.pages()).find((p) => /^https/.test(p.url()));
    await until(() => page()?.url().includes("youtube"), 20000, wait);
    await wait(5000);
    log("       it shows:", page()?.url(), await page()?.title());
    check("videos about it are looked for", /youtube\.com/.test(page()?.url() ?? "") && decodeURIComponent(page().url()).includes("Svarog"));
    shot("guide-2-videos");
    check("no website there can call the program", await page().evaluate(async () => { const t = window.__TAURI_INTERNALS__; if (!t) return "nothing there"; return t.invoke("load_state").then(() => "it answered", (e) => `refused: ${e}`); }).then((s) => { log("      ", s); return s !== "it answered"; }));
    // Consent pages differ by country, so the video itself is tried but not demanded.
    const videos = await page().locator("a#video-title").count();
    if (videos) {
      await page().locator("a#video-title").first().click().catch(() => {});
      await wait(9000);
      log("       a video of the results:", page().url(), await page().evaluate(() => JSON.stringify(window.__guide?.now())));
      shot("guide-3-youtube");
      desk("alt", "7"); await wait(1500); shot("guide-4-youtube-playing"); desk("alt", "7"); await wait(900);
    } else log("       no results were shown here:", (await page().locator("body").innerText()).slice(0, 300));
    // The wiki, by pressing words.
    await over.locator(".find-bar [role=radio]:has-text('Wiki')").click();
    await press(over.locator(".finding .word[title*='Seele']").first());
    // Wait for the pressed word's own page to land, not just any wiki URL: clicking the Wiki tab first
    // loads the find-bar text ("Svarog boss"), and that intermediate page also matches /wiki/.
    await until(() => /fandom\.com\/wiki\/(Special:Search\?search=)?Seele/i.test(page()?.url() ?? ""), 20000, wait);
    await wait(2000);
    log("       the wiki:", page()?.url(), await page()?.title());
    check("the wiki is asked for the words that were pressed", /fandom\.com\/wiki\/(Special:Search\?search=)?Seele/.test(page()?.url() ?? ""), page()?.url());
    shot("guide-5-wiki");
    // A video that is there for everybody.
    await over.fill(".find-bar input", "https://www.w3.org/2010/05/video/mediaevents.html");
    await over.click(".find-bar form > button");
    await until(() => page()?.url().includes("mediaevents"), 20000, wait);
    const now = () => page().evaluate(() => window.__guide.now()).catch(() => ({}));
    await page().locator("video").first().waitFor({ timeout: 15000 }).catch(() => {});
    // The website itself takes the keyboard when it is pressed, and only while something is looked up.
    await page().evaluate(() => { window.__pressed = 0; addEventListener("mousedown", () => window.__pressed++, true); });
    desk("click", String(it().x + it().w - 60), String(it().y + 14));
    await wait(700);
    check("a press in the small window reaches the website", (await page().evaluate(() => window.__pressed)) === 1);
    check("a press in the small window takes the keyboard", it()?.front, JSON.stringify(windows().map((w) => [w.title, w.visible, w.front])));
    await page().evaluate(() => { const v = document.querySelector("video"); v.muted = true; v.preload = "auto"; return v.play().catch((e) => String(e)); });
    await until(async () => (await now()).at > 2, 25000, wait);
    log("       the film:", JSON.stringify(await now()));
    desk("alt", "7");
    await wait(1500);
    shot("guide-6-playing");
    const alone = it();
    check("back in the game, the game has the keyboard", !windows().some((w) => w.front), JSON.stringify(windows().map((w) => [w.title, w.visible, w.front])));
    log("       the video:", await page().evaluate(() => JSON.stringify([document.documentElement.className, innerWidth, innerHeight, [...document.querySelectorAll("video")].map((v) => [v.className, v.getBoundingClientRect()])])));
    check("while playing only the video is left, with the mouse for the game", (alone.ex & 0x20) !== 0 && Math.abs(alone.w * 9 / 16 - alone.h) < 3 && (await page().evaluate(() => { const v = document.querySelector("video.lodest-it"), r = v?.getBoundingClientRect(); return !!r && Math.abs(r.x) < 1 && Math.abs(r.y) < 1 && Math.abs(r.width - innerWidth) < 2 && Math.abs(r.height - innerHeight) < 2; })), JSON.stringify(alone));
    desk("click", String(alone.x + Math.round(alone.w / 2)), String(alone.y + Math.round(alone.h / 2)));
    await until(() => existsSync(clicks), 3000, wait);
    check("a click on it reaches the game", existsSync(clicks));
    const was = await now();
    desk("alt", "8"); await wait(700);
    const paused = await now();
    desk("alt", "8"); await wait(900);
    check("the keys pause it and go on", was.plays && !paused.plays && (await now()).plays, JSON.stringify([was, paused, await now()]));
    await page().evaluate(() => { document.querySelector("video").currentTime = 30; });
    await wait(800);
    desk("alt", "9"); await wait(700);
    const back = await now();
    check("the keys go back ten seconds", back.at >= 19 && back.at <= 24, JSON.stringify(back));
    await wait(1500);
    const kept = JSON.parse((await main.evaluate(() => window.__TAURI_INTERNALS__.invoke("load_state"))).text);
    check("the page is kept with the place in its video", kept.finds?.some((f) => f.url.includes("mediaevents") && f.at > 0), JSON.stringify(kept.finds));
    // Moved by its upper edge, for good.
    desk("alt", "7"); await wait(1200);
    const head = await over.locator(".guide-frame header strong").boundingBox(), from = it();
    desk("drag", String(Math.round(head.x + 60)), String(Math.round(head.y + 8)), String(Math.round(head.x - 240)), String(Math.round(head.y + 128)));
    await wait(900);
    const moved = it();
    check("it can be put elsewhere", Math.abs(from.x - 300 - moved.x) < 12 && Math.abs(from.y + 120 - moved.y) < 12, JSON.stringify([from, moved]));
    shot("guide-7-moved");
    desk("alt", "7"); await wait(600);
  } finally {
    stand.kill();
  }
  const left = await until(() => !it()?.visible, 6000, wait);
  check("it goes with the game", left >= 0);
  const forgot = await main.evaluate(() => window.__TAURI_INTERNALS__.invoke("guide_forget").then(() => "done", String));
  check("the websites there can be forgotten", forgot === "done" && !existsSync(join(home, "guide")), forgot);
}
