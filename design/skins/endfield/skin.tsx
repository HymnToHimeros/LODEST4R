import type { ComponentChildren } from "preact";
import type { Skin } from "../../screens/types";
import { Sign } from "./Sign";
import scene from "./scene.svg?url&inline";
import "./skin.css";

/** A surveyor's mark. */
const Mark = () => <svg viewBox="-12 -12 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M0-11.500 11.500 0 0 11.500-11.500 0ZM0-6.500-6.500 0 0 6.500 6.500 0ZM0-2.600 2.600 0 0 2.600-2.600 0Z" /></svg>;

const EDGE = "M0-90H58L90-58V58L58 90H-58L-90 58V-58L-58-90Z";

/** A cut plate with a line running round its edge, like a drawing of a machine part. */
function Dial({ share, children }: { share: number; children?: ComponentChildren }) {
  return (
    <div class="dial plate-dial" style={{ "--at": share }}>
      <svg viewBox="-104 -104 208 208" aria-hidden="true">
        <path class="face" d="M0-78H51L78-51V51L51 78H-51L-78 51V-51L-51-78Z" />
        <path class="rest" d={EDGE} pathLength="1" />
        <path class="run" d={EDGE} pathLength="1" />
        <g class="corners"><path d="M72-101H101V-72M101 72V101H72M-72 101H-101V72M-101-72V-101H-72" /><path d="M0-104V-97M104 0H97M0 104V97M-104 0H-97" /></g>
        <path class="mark" d="M0-8 8 0 0 8-8 0Z" />
      </svg>
      {children && <div class="dial-text">{children}</div>}
    </div>
  );
}

export const skin: Skin = { id: "endfield", order: 5, scene, focus: 84, Dial, Mark, Sign };
