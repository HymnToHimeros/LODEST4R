import type { ComponentChildren } from "preact";
import type { Skin } from "../../screens/types";
import scene from "./scene.svg?url&inline";
import "./skin.css";

/** A slim four-point star. */
const Mark = () => <svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0-12Q.9-.9 12 0 .9.9 0 12-.9.9-12 0-.9-.9 0-12Z" /></svg>;

const TICKS = Array.from({ length: 60 }, (_, i) => i);

/** A fine ring with a star travelling round it. */
function Dial({ share, children }: { share: number; children?: ComponentChildren }) {
  return (
    <div class="dial" style={{ "--at": share }}>
      <svg viewBox="-104 -104 208 208" aria-hidden="true">
        <circle class="halo" r="64" />
        <g class="ticks">{TICKS.map((i) => <path key={i} class={i / 60 < share ? "on" : ""} d={`M0-${i % 15 ? 78 : 81}V-${i % 15 ? 74 : 71}`} transform={`rotate(${i * 6})`} />)}</g>
        <circle class="track" r="88" />
        <circle class="arc" r="88" />
        <path class="mark" d="M0-17Q1.2-1.2 17 0 1.2 1.2 0 17-1.2 1.2-17 0-1.2-1.2 0-17Z" />
      </svg>
      {children && <div class="dial-text">{children}</div>}
    </div>
  );
}

/** For any game that has no skin of its own yet. */
export const skin: Skin = { id: "plain", order: 99, scene, focus: 60, Dial, Mark };
