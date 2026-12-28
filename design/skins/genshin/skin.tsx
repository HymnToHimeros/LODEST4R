import type { ComponentChildren } from "preact";
import type { Skin } from "../../screens/types";
import { Sign } from "./Sign";
import scene from "./scene.svg?url&inline";
import "./skin.css";

/** A slim compass star. */
const Mark = () => <svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0-12Q.9-.9 12 0 .9.9 0 12-.9.9-12 0-.9-.9 0-12Z" /></svg>;

const MARKS = Array.from({ length: 72 }, (_, i) => i);
const CONSTELLATION = [[-46, 6], [-28, -20], [-8, -12], [12, -30], [34, -14], [46, 10]] as const;

/** An astrolabe: one fixed ring, and one that turns as it fills. */
function Dial({ share, children }: { share: number; children?: ComponentChildren }) {
  return (
    <div class="dial astrolabe" style={{ "--at": share }}>
      <svg viewBox="-104 -104 208 208" aria-hidden="true">
        <circle class="fine" r="101" />
        <g class="ticks">{MARKS.map((i) => <path key={i} class={i / 72 < share ? "on" : ""} d={`M0-${i % 6 ? 97 : 100}V-${i % 18 ? 93 : 86}`} transform={`rotate(${i * 5})`} />)}</g>
        <circle class="track" r="88" />
        <circle class="arc" r="88" pathLength="1" />
        <g class="inner">
          <circle class="fine" r="58" cy="-20" />
          <path class="fine" d={`M${CONSTELLATION.map((p) => p.join(" ")).join("L")}`} transform="translate(0 -44)" />
          {CONSTELLATION.map(([x, y]) => <circle key={x} class="dot" r="1.6" cx={x} cy={y - 44} />)}
        </g>
        <path class="mark" d="M0-17Q1.2-1.2 17 0 1.2 1.2 0 17-1.2 1.2-17 0-1.2-1.2 0-17Z" />
      </svg>
      {children && <div class="dial-text">{children}</div>}
    </div>
  );
}

export const skin: Skin = { id: "genshin", order: 1, scene, focus: 72, Dial, Mark, Sign };
