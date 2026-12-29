// Going from one screen to the next is one movement: what stays (the clock, whoever is in the picture) glides to its new place,
// and the rest fades over. The browser does this from two still pictures, so it costs a moment of work and nothing afterwards.

/** Windows can ask for less movement, and so can the person in Settings. */
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "still";
let deep = 0;

/** The movement that is running, where the press was that began it, and when. */
let now: { skipTransition(): void; finished: Promise<void> } | null = null;
let began = { x: -1, y: -1, at: 0 }, last = { x: -1, y: -1 };

// While the two still pictures are shown, the browser gives every press to the page itself and none to the button under it.
// So a press ends the movement, and is then handed to what is really there. The second half of a double click stays out of it.
if (typeof document !== "undefined") {
  let ended: Promise<void> | null = null;
  document.addEventListener("pointerdown", (e) => {
    last = { x: e.clientX, y: e.clientY };
    ended = null;
    if (!now) return;
    if (Math.hypot(e.clientX - began.x, e.clientY - began.y) < 6 && performance.now() - began.at < 350) return;
    ended = now.finished.catch(() => {});
    now.skipTransition();
  }, true);
  document.addEventListener("click", (e) => {
    const wait = ended;
    ended = null;
    if (!wait || e.target !== document.documentElement) return;
    e.stopPropagation();
    void wait.then(() => {
      const on = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("button, a, input, select, textarea, summary, label, [tabindex]");
      on?.focus({ preventScroll: true });
      on?.click();
    });
  }, true);
}

const clock = () => document.querySelector<HTMLElement>(".app :is(.hall, .halls > .energy:first-child) > .dial");
const hand = (d: HTMLElement | null) => d && `${d.className.replace(" settled", "")} ${d.style.getPropertyValue("--at")}`;
/** The part of a page that changes while the rest of it stays. With two of them nobody can say which one is meant. */
const room = () => { const all = document.querySelectorAll<HTMLElement>(".app main :is(.room-of, .leaf)"); return all.length === 1 ? all[0]! : null; };

/**
 * Makes a change to the screen as one movement. `from` is the small picture that grows into the large one.
 * `kind` names a movement with rules of its own: "page" for another page, and then `way` says on which side it lies (1 or -1).
 */
export function move(change: () => void, from?: Element | null, kind = "", way = 0) {
  if (!document.startViewTransition || document.hidden || calm() || deep) return change();
  const root = document.documentElement, name = kind || "opened";
  root.dataset.move = kind;
  root.style.setProperty("--way", String(way));
  const stood = hand(clock()), was = kind ? null : room();
  let is: HTMLElement | null = null;
  if (was) was.style.viewTransitionName = "room";
  if (from instanceof HTMLElement) { from.style.viewTransitionName = name; from.dataset.opens = ""; }
  const going = document.startViewTransition(async () => {
    deep++;
    change();
    // The new screen is drawn a moment after it was asked for.
    await new Promise((done) => setTimeout(done, 0));
    await new Promise((done) => setTimeout(done, 0));
    // The large pictures have to be there before the new screen is taken, or they jump in afterwards. Nobody waits long for one.
    await Promise.race([Promise.allSettled([...document.querySelectorAll<HTMLImageElement>(".art-at img")].map((i) => i.decode())), new Promise((done) => setTimeout(done, 150))]);
    deep--;
    // The same clock with the same hand simply goes on. It doesn't start from nothing on every page.
    const stands = clock();
    if (stood && hand(stands) === stood) stands!.classList.add("settled");
    if (was) was.style.viewTransitionName = "";
    if (was && (is = room())) is.style.viewTransitionName = "room";
    if (from instanceof HTMLElement) { from.style.viewTransitionName = ""; delete from.dataset.opens; }
  });
  // A press may end it before it has begun.
  going.ready.catch(() => {});
  now = going;
  began = { ...last, at: performance.now() };
  // A next movement may begin before this one is over.
  going.finished.catch(() => {}).then(() => {
    if (now !== going) return;
    now = null;
    if (is) is.style.viewTransitionName = "";
    delete root.dataset.move;
  });
}
