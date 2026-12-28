import type { ComponentChildren } from "preact";
import type { Skin } from "../../screens/types";
import { Sign } from "./Sign";
import scene from "./scene.svg?url&inline";
import "./skin.css";

/** A short sound. */
const Mark = () => <svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M-10.800-2h1.600v4h-1.600ZM-5.800-6h1.600v12h-1.600ZM-.8-11.500H.8v23H-.8ZM4.200-6h1.600v12H4.200ZM9.200-2h1.600v4H9.200Z" /></svg>;

const COUNT = 108;
/** How far a bar reaches: a few soft swells, never the same twice in a row. */
const reach = (i: number) => 5 + 13 * Math.abs(Math.sin(i * 0.29) * Math.sin(i * 0.087 + 0.6)) + 3 * Math.abs(Math.sin(i * 1.7));
const BARS = Array.from({ length: COUNT }, (_, i) => reach(i));

/** A sound bent into a ring: it rings out as it fills. */
function Dial({ share, children }: { share: number; children?: ComponentChildren }) {
  return (
    <div class="dial wave" style={{ "--at": share }}>
      <svg viewBox="-104 -104 208 208" aria-hidden="true">
        <circle class="halo" r="64" />
        <circle class="ripple" r="68" /><circle class="ripple far" r="62" />
        <g class="bars">{BARS.map((h, i) => <path key={i} class={i / COUNT < share ? "on" : ""} d={`M0-${(86 - h * 0.42).toFixed(1)}V-${(86 + h * 0.78).toFixed(1)}`} transform={`rotate(${(i * 360) / COUNT})`} />)}</g>
        <g class="mark"><path d="M0-15V15" /><circle r="4" /></g>
      </svg>
      {children && <div class="dial-text">{children}</div>}
    </div>
  );
}

export const skin: Skin = { id: "wuthering-waves", order: 4, scene, focus: 82, Dial, Mark, Sign };
