import { useEffect, useState } from "preact/hooks";
import { calm } from "./move";
import { Star } from "./Orbit";
import { Glyph } from "./parts";
import type { Game } from "./types";

// Shown once with every start, while the pictures load behind it. Any press or key ends it, and presses go through to the page.
let shown = false;
const LASTS = 2900;
const AGAIN = "lodest4r-opening";
export const showOpening = () => void dispatchEvent(new Event(AGAIN));

/** The star draws its orbit, the games light up on it, and then the orbit opens onto the page. */
export function Opening({ games, wanted }: { games: Game[]; wanted: boolean }) {
  const [on, set] = useState(() => wanted && !shown && !calm());
  // Settings can show it once more.
  useEffect(() => { const again = () => set(true); addEventListener(AGAIN, again); return () => removeEventListener(AGAIN, again); }, []);
  useEffect(() => {
    shown = true;
    if (!on) return;
    const end = () => set(false);
    const t = setTimeout(end, LASTS);
    addEventListener("pointerdown", end);
    addEventListener("keydown", end);
    return () => { clearTimeout(t); removeEventListener("pointerdown", end); removeEventListener("keydown", end); };
  }, [on]);
  if (!on) return null;
  return (
    <div class="opening" aria-hidden="true">
      <div class="orbit">
        <svg viewBox="-100 -100 200 200"><circle class="thin" r="97" /><circle class="draw" r="88" pathLength="1" transform="rotate(-90)" /></svg>
        <span class="runner"><Star /></span>
        {games.map((g, i) => <span key={g.content.id} class={`moon skin-${g.skin.id}`} style={{ "--i": i, "--turn": `${((i + 0.5) / games.length) * 360}deg` }}><span><Glyph game={g} of="game" size={52} /></span></span>)}
      </div>
      <p>{[..."LODEST4R"].map((c, i) => <span key={i} style={{ "--i": i }}>{c}</span>)}</p>
    </div>
  );
}
