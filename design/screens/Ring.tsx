import type { ComponentChildren } from "preact";
import { STAR } from "./Orbit";

// Every game is an arc of one ring, and everything that can fill it is a star on that arc. What works is lit.

const R = 156, SIGN = 108, HALF = 176;
/** The room between two games, counted in stars. */
const GAP = 2.4;
const spot = (deg: number, r: number): [number, number] => [r * Math.sin((deg * Math.PI) / 180), -r * Math.cos((deg * Math.PI) / 180)];

/** `at` is "off", "next", "now", "good", "you" or "wrong". */
export interface Light { id: string; name: string; at: string }
export interface Arc { id: string; name: string; skin: string; /** The game's own icon. */ sign: ComponentChildren; lights: Light[]; on: number }

export function Ring({ arcs, label, open, children }: { arcs: Arc[]; label: string; open: (id: string) => void; children: ComponentChildren }) {
  const turn = 360 / arcs.reduce((n, a) => n + a.lights.length + GAP, 0);
  // The first game stands in the middle of the top.
  let at = -((arcs[0]?.lights.length ?? 1) - 1) / 2, n = 0;
  const all = arcs.map((a) => { const from = at; at += a.lights.length + GAP; return { ...a, from: from * turn, to: (from + a.lights.length - 1) * turn }; });
  return (
    <div class="ring">
      <svg viewBox={`${-HALF} ${-HALF} ${HALF * 2} ${HALF * 2}`} role="img" aria-label={label}>
        {all.map((a) => (
          <g key={a.id} class={`skin-${a.skin} ${a.on === a.lights.length ? "whole" : ""}`}>
            <path class="way" d={`M${spot(a.from, R).join(" ")}A${R} ${R} 0 ${a.to - a.from > 180 ? 1 : 0} 1 ${spot(a.to, R).join(" ")}`} />
            {a.lights.map((l, i) => { const [x, y] = spot(a.from + i * turn, R); return <g key={l.id} class={`light is-${l.at}`} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`} style={{ "--i": n++ }}><title>{l.name}</title><path d={STAR} /></g>; })}
          </g>
        ))}
      </svg>
      <div class="ring-text">{children}</div>
      {all.map((a) => { const [x, y] = spot((a.from + a.to) / 2, SIGN); return (
        <button key={a.id} type="button" class={`sign skin-${a.skin} ${a.on ? "" : "asleep"}`} style={{ left: `${50 + (x / HALF) * 50}%`, top: `${50 + (y / HALF) * 50}%` }} aria-label={`${a.name}, ${a.on} of ${a.lights.length} on`} title={`${a.name}, ${a.on} of ${a.lights.length} on`} onClick={() => open(a.id)}>{a.sign}</button>
      ); })}
    </div>
  );
}
