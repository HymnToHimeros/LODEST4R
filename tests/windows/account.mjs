// An account in LODEST4R, from the program on Windows to the real server and back, and the window for "are you human?".
// The account is made up, with a name that begins with "check-", and it is erased at the end.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";

/** Everything the program itself saved, without the browsers' own folders. */
const saved = (home) => readdirSync(home, { recursive: true }).map((f) => join(home, f)).filter((f) => !/EBWebView/.test(f) && statSync(f).isFile());

export async function checkAccount({ main, home, shot, check, wait, log }) {
  const press = (t) => main.click(`button:text-is('${t}')`), page = async (t) => { await main.click(".rail .low"); await main.click(`.parts button:has-text('${t}')`); }, name = `check-${randomBytes(6).toString("hex")}`, password = `made up for one check ${randomBytes(6).toString("hex")}`;
  const sees = (what, ms = 30000) => main.waitForSelector(what, { timeout: ms }).then(() => true, () => false);
  await page("Your account");
  await press("Make an account");
  await main.fill("#make-name", name); await main.fill("#make-password", password);
  await press("Make the account");
  await main.waitForSelector(".code-card, .wrong", { timeout: 60000 });
  const no = await main.locator(".wrong").allInnerTexts();
  // The server lets an address make only a few accounts a day, and this machine shares its address with others.
  if (/tried too often|no room/i.test(no.join(" "))) { log("      the server takes no more new accounts from here today, so the rest of this isn't tried:", no.join(" ")); await press("Back"); return; }
  const recovery = (await main.locator(".code-card").innerText()).replace(/\s+/g, "");
  check("an account can be made, and shows its recovery code", recovery.length === 25, no.join(" "));
  shot("20-recovery-code");
  await press("I have written it down");
  check("everything here goes to the account", await sees(".whose-account :text('Everything here is in your account')", 60000), await main.locator(".whose-account").innerText());
  await wait(800);
  shot("21-your-account");
  const open = saved(home).filter((f) => { const text = readFileSync(f); return [password, recovery].some((w) => text.includes(w) || text.includes(Buffer.from(w, "utf16le"))); });
  check("neither the password nor the recovery code lies on this computer", !open.length, open.join(" "));

  await press("Show the code");
  check("a code for a phone is there", await sees("dialog .phone-code", 20000));
  await wait(500);
  shot("22-code-for-a-phone");
  await press("Done");
  await main.evaluate(() => location.reload());
  await main.waitForSelector(".rail");
  await page("Your account");
  check("it is still signed in after the program was opened again", await sees(`.whose-account h2:text-is('${name}')`));

  await press("Sign out");
  await main.click("dialog button:text-is('Sign out')");
  await press("I have one already");
  await main.fill("#enter-name", name.toUpperCase()); await main.fill("#enter-password", `${password}?`);
  await main.click("form button[type=submit]");
  check("a wrong password doesn't open it", await sees(".wrong", 30000), await main.locator(".wrong").allInnerTexts());
  await main.fill("#enter-password", password);
  await main.click("form button[type=submit]");
  check("name and password do", await sees(`.whose-account h2`, 60000), await main.locator(".wrong").allInnerTexts());

  await page("Game logins");
  await wait(600);
  shot("23-game-logins");
  await page("Your account");
  await press("Erase it…");
  await main.fill("dialog input", password);
  await press("Erase everything");
  check("it can be erased", await sees(".notice:has-text('Your account is erased')", 60000), await main.locator("dialog .wrong").allInnerTexts());
  await press("I have one already");
  await main.fill("#enter-name", name); await main.fill("#enter-password", password);
  await main.click("form button[type=submit]");
  check("nobody gets in after that", await sees(".wrong", 30000), await main.locator(".wrong").allInnerTexts());
  await press("Back");
}

/** GeeTest's own public trial stands in for the question a website asks. Nobody answers it here. */
export async function checkHuman({ main, home, shot, check, wait, log, windows, connect }) {
  const browser = "genshin-check_hoyolab", puzzle = { kind: 4, options: { captchaId: "54088bb07d2df3c46b79f80300b0abbe" } };
  const prove = () => main.evaluate(([b, p]) => window.__TAURI_INTERNALS__.invoke("login_prove", { browser: b, puzzle: p }).catch((e) => `refused: ${e}`), [browser, puzzle]);
  const there = () => windows().some((w) => w.title.includes("are you human") && w.visible);
  let said = prove();
  const other = await connect(join(home, "logins", browser)), page = () => other.contexts().flatMap((c) => c.pages())[0];
  // Which puzzle comes differs each time, and parts of the others lie there hidden. So something of it has to be seen, as large as a puzzle is.
  const shown = await page().waitForFunction(() => [...document.querySelectorAll("[class*=geetest_]")].some((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.offsetWidth > 200 && e.offsetHeight > 200), null, { timeout: 30000 }).then(() => true, () => false);
  await wait(2500);
  shot("24-are-you-human");
  check("the question whether somebody is human opens with its puzzle", shown && there(), await page().innerText("body"));
  check("that page can't call the program", await page().evaluate(async () => { const t = window.__TAURI_INTERNALS__; if (!t) return "nothing there"; return t.invoke("load_state").then(() => "it answered", (e) => `refused: ${e}`); }).then((s) => { log("      ", s); return s !== "it answered"; }));
  await page().evaluate(() => { location.href = `done?${encodeURIComponent(JSON.stringify({ made: "up ✓" }))}`; }).catch(() => {});
  const answer = await Promise.race([said, wait(8000).then(() => "nothing came")]);
  for (let i = 0; i < 20 && there(); i++) await wait(200);
  check("what the check says comes back, and its window closes by itself", answer === '{"made":"up ✓"}' && !there(), answer);
  said = prove();
  for (let i = 0; i < 40 && !there(); i++) await wait(250);
  await main.evaluate(() => window.__TAURI_INTERNALS__.invoke("login_close"));
  const left = await Promise.race([said, wait(8000).then(() => "nothing came")]);
  check("closing it is an answer too", left.includes("closed before"), left);
  await main.evaluate((b) => window.__TAURI_INTERNALS__.invoke("browser_forget", { browser: b }).catch(() => {}), browser);
}
