// Going from one screen to the next is one movement: what stays (the clock, whoever is in the picture) glides to its new place,
// and the rest fades over. The browser does this from two still pictures, so it costs a moment of work and nothing afterwards.

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let deep = 0;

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
  // A next movement may begin before this one is over.
  going.finished.catch(() => {}).then(() => { if (root.dataset.move === kind) delete root.dataset.move; });
}
