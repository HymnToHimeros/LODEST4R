import { STAR } from "./Orbit";

/** One small clock, the same on both screens. */
const Small = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle class="soft" r={r} /><path class="run" d={`M0-${r}A${r} ${r} 0 1 1 ${(-r * 0.87).toFixed(1)} ${(r * 0.5).toFixed(1)}`} /><path class="star" d={STAR} transform={`translate(${(-r * 0.87).toFixed(1)} ${(r * 0.5).toFixed(1)}) scale(${(r / 62).toFixed(2)})`} />
  </g>
);

/** A computer and a phone, or two computers, that show the same, and the star on its way from one to the other. */
export const Both = ({ phone }: { phone: boolean }) => (
  <svg class="both-devices" viewBox="0 0 460 196" aria-hidden="true">
    <path class="soft" d="M14 190A282 282 0 0 1 446 190" />
    <g class="way"><path class="star" d={STAR} transform="translate(282 94) scale(.62)" /></g>
    <rect class="case" x="66" y="52" width="186" height="116" rx="9" /><path class="line" d="M159 168v16M128 185h62" />
    <path class="soft" d="M88 52v116M73 68h8M73 82h8M73 96h8M178 92h52M178 108h40M178 124h46" /><Small x={133} y={110} r={28} />
    {phone ? <><rect class="case" x="312" y="62" width="62" height="122" rx="12" /><path class="soft" d="M335 72h16M324 146h38M324 158h26" /><Small x={343} y={110} r={19} /></>
      : <><rect class="case" x="296" y="80" width="126" height="84" rx="8" /><path class="line" d="M282 176h154" /><path class="soft" d="M376 108h32M376 121h24M376 134h28" /><Small x={337} y={122} r={21} /></>}
  </svg>
);
