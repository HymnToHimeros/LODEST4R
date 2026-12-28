import type { ComponentChildren } from "preact";
import type { Skin } from "../../screens/types";
import { Sign } from "./Sign";
import scene from "./scene.svg?url&inline";
import "./skin.css";

/** A ringed world. */
const Mark = () => <svg viewBox="-12 -12 24 24" aria-hidden="true"><circle r="5.4" /><ellipse rx="11" ry="3" transform="rotate(-24)" fill="none" stroke="currentColor" stroke-width="1.3" /></svg>;

const TIES = Array.from({ length: 90 }, (_, i) => i);

/** A round track: the ties behind the little world are lit, the rest are still to come. */
function Dial({ share, children }: { share: number; children?: ComponentChildren }) {
  return (
    <div class="dial orbit" style={{ "--at": share }}>
      <svg viewBox="-104 -104 208 208" aria-hidden="true">
        <g class="ties">{TIES.map((i) => <path key={i} class={i / 90 < share ? "on" : ""} d="M0-96V-80" transform={`rotate(${i * 4})`} />)}</g>
        <circle class="rail" r="92" /><circle class="rail" r="84" />
        <circle class="arc" r="92" pathLength="1" /><circle class="arc" r="84" pathLength="1" />
        <g class="paths"><ellipse rx="70" ry="22" transform="rotate(-24)" /><ellipse rx="70" ry="30" transform="rotate(-24)" /></g>
        <g class="mark"><circle r="9" /><ellipse rx="17" ry="4.5" transform="rotate(-24)" /></g>
      </svg>
      {children && <div class="dial-text">{children}</div>}
    </div>
  );
}

export const skin: Skin = { id: "star-rail", order: 2, scene, focus: 78, Dial, Mark, Sign };
