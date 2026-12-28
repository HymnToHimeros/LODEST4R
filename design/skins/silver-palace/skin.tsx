import type { ComponentChildren } from "preact";
import type { Skin } from "../../screens/types";
import { Sign } from "./Sign";
import scene from "./scene.svg?url&inline";
import "./skin.css";

/** A keyhole. */
const Mark = () => <svg viewBox="-12 -12 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M0-12A12 12 0 1 1 0 12 12 12 0 1 1 0-12ZM0-10.600A10.600 10.600 0 1 0 0 10.600 10.600 10.600 0 1 0 0-10.600ZM0-6.500A3.800 3.800 0 0 1 1.900.6L3.400 7H-3.400L-1.900.6A3.800 3.800 0 0 1 0-6.500Z" /></svg>;

const MINUTES = Array.from({ length: 60 }, (_, i) => i);
const HOURS = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];

/** A pocket watch. Its one hand goes round once while it fills. */
function Dial({ share, children }: { share: number; children?: ComponentChildren }) {
  return (
    <div class="dial watch" style={{ "--at": share }}>
      <svg viewBox="-104 -104 208 208" aria-hidden="true">
        <path class="crown" d="M-5-103V-109H5V-103M-8-109H8V-115H-8ZM-13-104A13 14 0 0 1 -9-116M13-104A13 14 0 0 0 9-116" />
        <circle class="face" r="100" /><circle class="fine" r="102" /><circle class="fine" r="96" />
        <g class="ticks">{MINUTES.map((i) => <path key={i} class={i / 60 < share ? "on" : ""} d={`M0-94V-${i % 5 ? 90 : 86}`} transform={`rotate(${i * 6})`} />)}</g>
        <g class="hours">{HOURS.map((h, i) => <text key={h} class={i / 12 <= share ? "on" : ""} transform={`rotate(${i * 30}) translate(0 -72)`} text-anchor="middle">{h}</text>)}</g>
        <circle class="arc" r="96" pathLength="1" />
        <path class="hand" d="M0-101Q1.500-90 4.500-86 1.200-83 .7-64H-.7Q-1.200-83-4.500-86-1.500-90 0-101Z" />
      </svg>
      {children && <div class="dial-text">{children}</div>}
    </div>
  );
}

export const skin: Skin = { id: "silver-palace", order: 6, scene, focus: 82, Dial, Mark, Sign };
