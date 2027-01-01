import { useState } from "preact/hooks";
import { when } from "../core/days";
import { comeIn, enter, type Came } from "../core/sync/account";
import type { Keeper } from "../core/sync/keeper";
import { readCode } from "../core/sync/locks";
import type { AppState } from "../core/types";
import { Door } from "../phone/Pages";
import { Boxes, useJob } from "../ui/Boxes";

const ago = typeof navigator === "undefined" ? "" : navigator.userAgent;
/** On Apple's phones a page on the home screen has a store of its own, and a page that isn't there is forgotten after a week. */
export const apple = /iPhone|iPad|iPod/.test(ago) || (/Macintosh/.test(ago) && navigator.maxTouchPoints > 1);
const onHome = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
/** The code stands behind the # of the address. A browser never sends that part along. */
const given = () => readCode(location.hash.slice(1), "invite");

const Share = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5M8 7l4-4 4 4M7 10.500H5.500V21h13V10.500H17" /></svg>;
const NOT_A_CODE = "That code can't be right. It has 16 letters and numbers.";

type At = "home" | "code" | "type" | "name";

/** Nobody is signed in on this phone yet, or not any more. */
export function ComeIn({ keeper, state, gone }: { keeper: Keeper; state: AppState; /** This phone was signed out. `unsent` says since when something typed here never got away. */ gone: { unsent: number } | null }) {
  const [at, go] = useState<At>(() => (gone || !given() ? "type" : apple && !onHome() ? "home" : "code")), { busy, wrong, tell, run } = useJob(), { way } = keeper.ground;
  const to = (x: At) => { tell(""); go(x); };
  const come = (how: () => Promise<Came>) => void run(async () => {
    await keeper.come(await how(), true);
    // The code is used up, and nobody should send this address on.
    history.replaceState(null, "", location.pathname);
    void navigator.storage?.persist?.().catch(() => false);
    void keeper.turn();
  });
  const word = <button type="button" class="link" disabled={busy} onClick={() => to("type")}>Type a code instead</button>;

  if (at === "home") return (
    <Door state={state} title="First put it on your home screen">
      <ol class="way-in">
        <li><Share /><span>Press Share, the square with the arrow. If you can't see it, press the three dots first.</span></li>
        <li><b>+</b><span>Press Add to Home Screen, then Add.</span></li>
        <li><i class="mark" aria-hidden="true" /><span>Open LODEST4R from your home screen. Your code goes along.</span></li>
      </ol>
      <p class="aside"><button type="button" class="link" onClick={() => to("code")}>Use it here in the browser instead</button><small>The browser forgets it after a week in which you don't open it</small></p>
    </Door>
  );
  if (at === "code") return (
    <Door state={state} title="Your games, on this phone" text="One press, and they are here. What you change on one device is on the other a moment later.">
      {wrong && <p class="wrong" role="alert">{wrong}</p>}
      <div class="buttons"><button type="button" disabled={busy} onClick={() => come(() => comeIn(way, given()!))}>{busy ? "Opening them…" : "Open my games here"}</button></div>
      <p class="aside">{word}</p>
    </Door>
  );
  if (at === "name") return (
    <Door state={state} title="Sign in" text="With the name and the password of your LODEST4R account.">
      <Boxes key="name" id="in" fields={[{ name: "name", label: "Name" }, { name: "password", label: "Password", secret: "old" }]} button="Sign in" wait="Signing in…" busy={busy} wrong={wrong} send={({ name, password }) => come(() => enter(way, name!, password!))} />
      <p class="aside">{word}</p>
    </Door>
  );
  return (
    <Door state={state} title={gone ? "This phone was signed out" : "LODEST4R on your phone"}
      text={gone ? `Your games were erased here and are still in your account.${gone.unsent ? ` What you typed here since ${when(gone.unsent)} never got there, so type it again.` : ""}` : "Open LODEST4R on your computer, then Settings, Your phone. Press Show the code, and type its letters here."}>
      <Boxes key="code" id="in" fields={[{ name: "code", label: gone ? "A new code from your computer" : "The code", code: true }]} button="Open my games here" wait="Opening them…" busy={busy} wrong={wrong} send={({ code }) => come(async () => {
        const is = readCode(code!, "invite");
        if (!is) throw new Error(NOT_A_CODE);
        return comeIn(way, is);
      })} />
      <p class="aside"><button type="button" class="link" disabled={busy} onClick={() => to("name")}>Use my name and password</button></p>
    </Door>
  );
}
