// Going from one screen to the next is one movement: what stays (the clock, whoever is in the picture) glides to its new place,
// and the rest fades over. The browser does this from two still pictures, so it costs a moment of work and nothing afterwards.

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let deep = 0;

/** Makes a change to the screen as one movement. `from` is the small picture that grows into the large one. */
export function move(change: () => void, from?: Element | null) {
  if (!document.startViewTransition || document.hidden || calm() || deep) return change();
  if (from instanceof HTMLElement) from.style.viewTransitionName = "opened";
  const going = document.startViewTransition(async () => {
    deep++;
    change();
    // The new screen is drawn a moment after it was asked for.
    await new Promise((done) => setTimeout(done, 0));
    await new Promise((done) => setTimeout(done, 0));
    deep--;
    if (from instanceof HTMLElement) from.style.viewTransitionName = "";
  });
  going.finished.catch(() => { /* The next movement began before this one was over. */ });
}
