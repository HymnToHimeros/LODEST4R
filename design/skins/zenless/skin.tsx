import type { ComponentChildren } from "preact";
import type { Skin } from "../../screens/types";
import scene from "./scene.svg?url&inline";
import { Sign } from "./Sign";
import "./skin.css";

/** A tape reel. */
const Mark = () => <svg viewBox="-12 -12 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M0-11A11 11 0 1 1 0 11 11 11 0 1 1 0-11ZM0-2.8A2.8 2.8 0 1 0 0 2.8 2.8 2.8 0 1 0 0-2.800ZM0-8.5A1.7 1.7 0 1 0 0-5.1 1.7 1.7 0 1 0 0-8.500ZM-5.9 1.7A1.7 1.7 0 1 0-5.9 5.1 1.7 1.7 0 1 0-5.9 1.700ZM5.9 1.7A1.7 1.7 0 1 0 5.9 5.1 1.7 1.7 0 1 0 5.9 1.700Z" /></svg>;

const BARS = Array.from({ length: 41 }, (_, i) => i);

/** A hi-fi level meter, open at the bottom. */
function Dial({ share, children }: { share: number; children?: ComponentChildren }) {
  return (
    <div class="dial meter" style={{ "--at": share }}>
      <svg viewBox="-104 -104 208 208" aria-hidden="true">
        <circle class="plate" r="74" />
        <g class="bars">{BARS.map((i) => <path key={i} class={i / 40 <= share ? "on" : ""} style={{ "--i": i }} d={`M0-${i % 10 ? 98 : 102}V-83`} transform={`rotate(${-132 + i * 6.6})`} />)}</g>
        <path class="needle" d="M-2.500-80h5l-1-14h-3z" />
      </svg>
      {children && <div class="dial-text">{children}</div>}
    </div>
  );
}

export const skin: Skin = { id: "zenless", order: 3, scene, focus: 88, Dial, Mark, Sign, standing: true };
