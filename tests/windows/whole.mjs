// The pages of all games together: they open, the route runs, the journal takes a note, and a finished picture lands in the Pictures folder.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

export async function checkWhole({ main, check, shot, wait }) {
  await main.click(".rail .home");
  await wait(900);
  shot("6-start");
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
}
