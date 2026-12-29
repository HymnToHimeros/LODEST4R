// The pages of all games together: they open, the route runs, the journal takes a note, and a finished picture lands in the Pictures folder.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

export async function checkWhole({ main, check, shot, wait }) {
  await main.click(".rail .home");
  await wait(900);
  shot("6-start");
  await main.click(".first-line");
  await wait(900);
  shot("6-first");
  // One that is done in one go. "0 of 15" only counts up.
  const task = main.locator(".firsts li:has(button.tick:has-text('Done?'))").first();
  if (await task.count()) {
    await task.locator("button.tick").click();
    check("a task can be done from the start page and stays in its place", await main.waitForSelector(".firsts li.is-done", { timeout: 8000 }).then(() => true, () => false));
    await main.click(".firsts li.is-done button.tick");
    check("and a slip can be taken back", await main.waitForSelector(".firsts li.is-done", { state: "detached", timeout: 8000 }).then(() => true, () => false));
  }
  await main.evaluate(() => document.querySelector("main").scrollTo(0, 0));
  check("the start page has a poster for each game", (await main.locator(".worlds .world").count()) === (await main.locator(".switcher button").count()));
  await main.click(".worlds .world");
  check("one press opens the game's own clock", await main.waitForSelector(".stage.lobby .hall > .dial", { timeout: 8000 }).then(() => true, () => false));
  await wait(2200);
  shot("6-rundown");
  await main.click(".back-home");
  await main.waitForSelector(".wall", { timeout: 8000 }).catch(() => {});
  await wait(900);
  for (const [name, inside] of [["Calendar", ".calendar-page"], ["Savings", ".savings-page"], ["Journal", ".journal-page"], ["Sky", ".sky-page"]]) {
    await main.click(`.top.whole button:has-text('${name}')`);
    const there = await main.waitForSelector(inside, { timeout: 8000 }).then(() => true, () => false);
    await wait(1200);
    shot(`6-${name.toLowerCase()}`);
    check(`the page ${name} opens`, there);
  }
  await main.click(".sky-page button:has-text('Keep it')");
  await main.click(".sky-save button:has-text('Make it my wallpaper')");
  await main.waitForSelector(".sky-save [role=status]:has-text('desktop')", { timeout: 20000 }).catch(() => {});
  const behind = execFileSync("powershell", ["-NoProfile", "-Command", "(Get-ItemProperty 'HKCU:\\Control Panel\\Desktop').WallPaper"], { encoding: "utf8" }).trim();
  check("the sky becomes the wallpaper", behind.endsWith("wallpaper.png"), behind || await main.textContent(".sky-save").catch(() => ""));
  await main.keyboard.press("Control+k");
  await main.fill(".finder input", "furina");
  await wait(400);
  shot("6-search");
  await main.keyboard.press("Enter");
  check("the search goes to a character", await main.waitForSelector(".sheet h1:has-text('Furina')", { timeout: 8000 }).then(() => true, () => false));
  await wait(1500);
  await main.click(".foot button:has-text('Make a card')");
  await wait(4000);
  shot("6-card");
  await main.click(".card-maker button:has-text('Save')");
  await main.waitForSelector(".card-maker [role=status]:has-text('Saved as')", { timeout: 15000 }).catch(() => {});
  const pictures = join(execFileSync("powershell", ["-NoProfile", "-Command", "[Environment]::GetFolderPath('MyPictures')"], { encoding: "utf8" }).trim(), "LODEST4R");
  check("the card is saved with the person's pictures", existsSync(pictures) && readdirSync(pictures).some((f) => f.startsWith("Furina card")), await main.textContent(".card-maker [role=status]").catch(() => ""));
  await main.click(".card-maker button:has-text('Copy')");
  await wait(2500);
  check("the card can be copied", (await main.textContent(".card-maker [role=status]")).startsWith("Copied"), await main.textContent(".card-maker [role=status]"));
  await main.click(".card-maker button:has-text('Close')");
  // Somebody else looks after the account, and the savings say so.
  await main.click('.switcher button[aria-label="Genshin Impact"]');
  await main.click(".top button:has-text('Account manager')");
  await main.waitForSelector(".helper", { timeout: 8000 });
  await main.fill("#helper-until", "2030-01-31");
  await main.click("#helper-on");
  check("an account manager can be turned on until a day", await main.waitForSelector(".helper .service-time:has-text('days left'):has-text('31 January 2030')", { timeout: 8000 }).then(() => true, () => false));
  await main.click(".jobs button:has-text('Abyss')");
  check("what they do can be chosen", await main.waitForSelector(".jobs button[aria-pressed=true]:has-text('Abyss')", { timeout: 8000 }).then(() => true, () => false));
  await wait(900);
  shot("6-manager");
  check("the report on them stands there with a list to send", await main.locator(".report .letter").count() === 1);
  await main.click(".letter summary");
  await main.click(".letter button:has-text('Copy it')");
  check("the list can be copied", await main.waitForSelector(".letter button:has-text('Copied')", { timeout: 8000 }).then(() => true, () => false));
  await main.click("#helper-on");
  await main.click(".pages button:has-text('Today')");
  await main.click(".doors button:has-text('Gift codes')");
  check("redeeming codes is offered and off", await main.waitForSelector("text=LODEST4R can redeem these for you", { timeout: 8000 }).then(() => true, () => false));
  shot("6-codes");
  // Somebody to save for.
  await main.click(".pages button:has-text('Wishes')");
  await main.click(".doors button:has-text('Saving')");
  await main.fill("#aim", "Furina");
  await main.press("#aim", "Enter");
  check("somebody can be saved for", await main.waitForSelector(".way-to h2", { timeout: 8000 }).then(() => true, () => false));
  await wait(900);
  shot("6-way");
  // The start button finds the made-up game run.ps1 has put there, starts it once, and notices that it runs.
  const running = () => execFileSync("tasklist", ["/fi", "imagename eq GenshinImpact.exe", "/fo", "csv", "/nh"], { encoding: "utf8" }).split("GenshinImpact.exe").length - 1;
  await main.click(".rail .home");
  const start = main.locator(".worlds .world:has-text('Genshin') .launch");
  check("the start button finds a game in its usual place", await start.waitFor({ timeout: 15000 }).then(() => true, () => false));
  await wait(900);
  shot("6-launch");
  // The way a hand does it: onto the poster, where the button shows its word, and then onto the button.
  await main.hover(".worlds .world:has-text('Genshin') .world-text");
  await wait(900);
  await start.click({ timeout: 8000 }).catch((e) => console.log(e.message.slice(0, 600)));
  check("and sees that it runs", await main.waitForSelector(".worlds .world:has-text('Genshin') .launch.is-open", { timeout: 30000 }).then(() => true, () => false));
  await wait(1500);
  check("one press starts the game once", running() === 1, `${running()} running`);
  shot("6-launched");
  if (running()) execFileSync("taskkill", ["/im", "GenshinImpact.exe", "/f"], { stdio: "ignore" });
  check("and can start it again once it is closed", await main.waitForSelector(".worlds .world:has-text('Genshin') .launch:is(.is-ready, .is-update)", { timeout: 30000 }).then(() => true, () => false));
}
