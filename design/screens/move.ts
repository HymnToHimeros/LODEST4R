// Going from one screen to the next is one movement: what stays (the clock, whoever is in the picture) glides to its new place,
// and the rest fades over. The browser does this from two still pictures, so it costs a moment of work and nothing afterwards.

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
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

/** Makes a change to the screen as one movement. `from` is the small picture that grows into the large one. `kind` names a movement with rules of its own. */
export function move(change: () => void, from?: Element | null, kind = "") {
  if (!document.startViewTransition || document.hidden || calm() || deep) return change();
  const root = document.documentElement, name = kind || "opened";
  root.dataset.move = kind;
  if (from instanceof HTMLElement) from.style.viewTransitionName = name;
  const going = document.startViewTransition(async () => {
    deep++;
    change();
    // The new screen is drawn a moment after it was asked for.
    await new Promise((done) => setTimeout(done, 0));
    await new Promise((done) => setTimeout(done, 0));
    // The large pictures have to be there before the new screen is taken, or they jump in afterwards. Nobody waits long for one.
    await Promise.race([Promise.allSettled([...document.querySelectorAll<HTMLImageElement>(".art-at img")].map((i) => i.decode())), new Promise((done) => setTimeout(done, 150))]);
    deep--;
    if (from instanceof HTMLElement) from.style.viewTransitionName = "";
  });
  // A press may end it before it has begun.
  going.ready.catch(() => {});
  now = going;
  began = { ...last, at: performance.now() };
  // A next movement may begin before this one is over.
  going.finished.catch(() => {}).then(() => { if (now === going) now = null; if (root.dataset.move === kind) delete root.dataset.move; });
}
