import type { ComponentChildren } from "preact";

// The one shape LODEST4R is known by: an orbit, and a star that travels along it as something fills up.

const STAR = "M0-17Q1.2-1.2 17 0 1.2 1.2 0 17-1.2 1.2-17 0-1.2-1.2 0-17Z";
const TICKS = Array.from({ length: 60 }, (_, i) => i);
export const Star = () => <svg class="star" viewBox="-17 -17 34 34" aria-hidden="true"><path d={STAR} /></svg>;

/** The whole orbit, for small places. */
export function Dial({ share, children }: { share: number; children?: ComponentChildren }) {
  return (
    <div class="dial" style={{ "--at": Math.min(1, share) }}>
      <svg viewBox="-104 -104 208 208" aria-hidden="true">
        <g class="ticks">{TICKS.map((i) => <path key={i} class={i / 60 < share ? "on" : ""} d={`M0-${i % 15 ? 78 : 81}V-${i % 15 ? 74 : 71}`} transform={`rotate(${i * 6})`} />)}</g>
        <circle class="track" r="88" /><circle class="arc" r="88" pathLength="1" />
        <path class="mark" d={STAR} />
      </svg>
      {children && <div class="dial-text">{children}</div>}
    </div>
  );
}

/** The part of a far larger orbit that crosses a stage. It fills from the bottom to the top. */
const R = 470, HALF = 33, X = -96;
const at = (deg: number, r = R): [number, number] => [X + r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)];
const arc = (r: number, from = HALF, to = -HALF) => `M${at(from, r).map((n) => n.toFixed(2)).join(" ")}A${r} ${r} 0 0 0 ${at(to, r).map((n) => n.toFixed(2)).join(" ")}`;
export function Limb({ share, soft, steps = 8 }: { share: number; /** From here on it gets easier. */ soft?: number; steps?: number }) {
  return (
    <svg class="limb" viewBox="0 -260 460 520" style={{ "--at": Math.max(0, Math.min(1, share)), "--half": `${HALF}deg` }} aria-hidden="true">
      <path class="far" d={arc(R + 26, 40, -40)} />
      {soft !== undefined && <path class="soft" d={arc(R + 14, HALF - soft * 2 * HALF, -HALF)} />}
      <path class="rail" d={arc(R)} pathLength="1" /><path class="run" d={arc(R)} pathLength="1" />
      <g class="ticks">{Array.from({ length: steps * 5 + 1 }, (_, i) => {
        const deg = HALF - (i / (steps * 5)) * 2 * HALF, [a, b] = [at(deg, R + 9), at(deg, R + (i % 5 ? 14 : 20))];
        return <path key={i} class={i / (steps * 5) <= share ? "on" : ""} d={`M${a[0].toFixed(2)} ${a[1].toFixed(2)}L${b[0].toFixed(2)} ${b[1].toFixed(2)}`} />;
      })}</g>
      <g class="traveller" style={{ transformOrigin: `${X}px 0px` }}><path d={STAR} transform={`translate(${X + R} 0) scale(1.250)`} /></g>
    </svg>
  );
}

/** Things standing in order along a low, wide orbit. The star is now, at its beginning. */
export function Path({ children }: { children: ComponentChildren[] }) {
  const n = children.length;
  // Height of the curve over its lowest point, 0 to 1.
  const y = (x: number) => 1 - (2 * x - 1) ** 2;
  const place = (x: number) => ({ left: `${(x * 100).toFixed(2)}%`, "--lift": y(x).toFixed(3) });
  return (
    <div class="path">
      <svg viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60Q500-60 1000 60" /></svg>
      <span class="now" style={place(0.012)}><Star /></span>
      <ol>{children.map((c, i) => <li key={i} style={place((i + 1) / (n + 0.55))}>{c}</li>)}</ol>
    </div>
  );
}
