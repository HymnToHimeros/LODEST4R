import type { ComponentChildren } from "preact";
import { STAR } from "./Orbit";
import { useLeaf } from "./parts";

export interface Leaf { id: string; name: string; /** Stands a little apart from the name before it. */ apart?: boolean; /** It brings a title of its own. */ own?: boolean; leaf: () => ComponentChildren }

// A piece of a very large ring, with the same fine marks the clocks have. It runs past the top and the bottom of the window.
const R = 900, HALF = 32, STEP = 0.45, rad = Math.PI / 180;
const spot = (deg: number, r = R) => `${(r * Math.cos(deg * rad) - R).toFixed(1)} ${(r * Math.sin(deg * rad)).toFixed(1)}`;
const edge = (half: number) => `M${spot(-half)}A${R} ${R} 0 0 1 ${spot(half)}`;
const marks = (long: boolean) => Array.from({ length: Math.floor((2 * HALF) / STEP) }, (_, i) => i).filter((i) => (i % 5 === 0) === long).map((i) => `M${spot(i * STEP - HALF, R - 6)}L${spot(i * STEP - HALF, R - (long ? 15 : 10))}`).join("");
const FINE = marks(false), LONG = marks(true);

/** Names along the edge of a great ring, like the one that sets an instrument. The star stands at whichever is open, and glides along the edge to the next. */
export function Wheel({ id, title, pages }: { id: string; title: string; pages: Leaf[] }) {
  const { here, leaf, to } = useLeaf(id, pages);
  if (!here) return null;
  // How far each name is from the middle, in names and in the gaps between them. The style sheet knows how large both are.
  let gaps = 0;
  const at = pages.map((p, i) => ({ i, g: i && p.apart ? ++gaps : gaps })).map(({ i, g }) => ({ "--i": i - (pages.length - 1) / 2, "--g": g - gaps / 2 }));
  return (
    <div class="book wheel">
      <div class="index">
        <h1 style={at[0]}>{title}</h1>
        <nav class="parts" aria-label={title}>
          <svg class="edge" viewBox="-150 -480 162 960" aria-hidden="true"><path class="track" d={edge(HALF)} /><path class="fine" d={FINE} /><path class="long" d={LONG} /></svg>
          <svg class="hand" viewBox="-20 -70 40 140" aria-hidden="true" style={at[pages.indexOf(here)]}><path class="run" d={edge(4.2)} /><path class="star" d={STAR} /></svg>
          {pages.map((p, i) => <button key={p.id} type="button" class={p.apart ? "apart" : ""} style={at[i]} aria-current={p === here ? "true" : undefined} onClick={() => to(p)}>{p.name}</button>)}
        </nav>
      </div>
      <div class="leaf" ref={leaf} key={here.id}>{!here.own && <h2 class="leaf-name">{here.name}</h2>}{here.leaf()}</div>
    </div>
  );
}
