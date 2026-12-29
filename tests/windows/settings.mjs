// What Settings changes on this computer itself: the start with Windows, a backup as a file, the size of the window's contents.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const ps = (line) => execFileSync("powershell", ["-NoProfile", "-Command", line], { encoding: "utf8" }).trim();
/** The line in Windows' own list of what it starts, or nothing. */
export const startLine = () => ps("(Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' -Name LODEST4R -ErrorAction SilentlyContinue).LODEST4R");

export async function checkSettings({ main, check, shot, wait }) {
  await main.click(".rail .low");
  await main.click(".parts button:has-text('Look')");
  await wait(1200);
  shot("20-settings-look");
  const wide = () => main.evaluate(() => innerWidth);
  const before = await wide();
  await main.click(".one-of-few button:text-is('Large')");
  await wait(1200);
  check("everything in the window grows", (await wide()) < before * 0.95, `${before} ${await wide()}`);
  await main.click(".one-of-few button:text-is('Usual')");
  await wait(1200);
  check("and goes back to its usual size", Math.abs((await wide()) - before) <= 2, `${before} ${await wide()}`);

  await main.click(".parts button:has-text('Shortcuts')");
  await main.click(".press >> nth=0");
  await main.keyboard.press("Alt+2");
  await wait(400);
  shot("21-settings-keys");
  check("a shortcut that is taken is refused", (await main.innerText(".leaf")).includes("already opens"));
  await main.keyboard.press("Escape");

  const folder = join(ps("[Environment]::GetFolderPath('MyDocuments')"), "LODEST4R");
  await main.click(".parts button:has-text('Your data')");
  await main.click("button:text-is('Save a backup')");
  await wait(2000);
  const saved = existsSync(folder) ? readdirSync(folder).filter((f) => f.endsWith(".json")) : [];
  check("a backup is saved as a file", saved.length === 1 && JSON.parse(readFileSync(join(folder, saved[0]), "utf8")).schema === 1, saved.join(" "));
  shot("22-settings-data");
  rmSync(folder, { recursive: true, force: true });

  check("Windows doesn't start it before the person asks for it", startLine() === "");
  await main.click(".parts button:has-text('Starting up')");
  await wait(600);
  await main.click("#along-on");
  await wait(1200);
  check("Windows starts it once that is switched on", startLine().endsWith('lodest4r.exe" --tray'), startLine());
  shot("23-settings-start");
}

/** Started the way Windows does it: no window opens. The line stays, so that taking the program off has something to take back. */
export async function checkQuietStart({ exe, desk, check, shot, wait }) {
  const app = spawn(exe, ["--tray"], { stdio: "inherit" });
  await wait(9000);
  const open = JSON.parse(desk("windows", String(app.pid))).filter((w) => w.visible);
  check("a start with Windows opens no window", app.exitCode === null && !open.some((w) => w.title === "LODEST4R"), JSON.stringify(open));
  shot("24-quiet-start");
  app.kill();
}
