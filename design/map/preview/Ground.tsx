import type { Lay } from "../types";

// An invented map, drawn by sums. It stands in for the game's own map, and for the app's.

export const WIDE = 1600;
export const HIGH = 1000;

/** A soft closed shore around a middle. */
function shore(x: number, y: number, w: number, h: number, seed: number, rough = 1): string {
  const n = 44;
  const p = Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    const r = 1 + rough * (0.1 * Math.sin(3 * t + seed) + 0.07 * Math.sin(5 * t + seed * 2.3) + 0.045 * Math.sin(9 * t + seed * 4.1) + 0.03 * Math.sin(14 * t + seed * 7.7));
    return [x + Math.cos(t) * w * r, y + Math.sin(t) * h * r] as const;
  });
  const mid = (a: readonly [number, number], b: readonly [number, number]) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
  return `M${mid(p[n - 1]!, p[0]!)}${p.map((a, i) => `Q${a[0].toFixed(1)} ${a[1].toFixed(1)} ${mid(a, p[(i + 1) % n]!)}`).join("")}Z`;
}

const LAND = [
  { d: shore(1010, 270, 285, 190, 1.2), hill: [[930, 230, 90, 55], [1130, 300, 70, 44]], tone: "a" },
  { d: shore(1010, 545, 165, 122, 3.1), hill: [[1010, 540, 100, 72]], tone: "b" },
  { d: shore(590, 520, 305, 240, 5.4), hill: [[510, 440, 110, 70], [700, 590, 80, 60]], tone: "c" },
  { d: shore(430, 800, 170, 92, 2.2), hill: [[430, 800, 100, 48]], tone: "d" },
];
const ISLES = [[1330, 560, 44, 30, 1], [1390, 640, 26, 18, 4], [210, 250, 60, 40, 2], [290, 180, 24, 18, 6], [1290, 820, 90, 46, 3], [760, 870, 38, 24, 5], [250, 620, 24, 34, 7], [640, 160, 46, 26, 8]].map((i) => shore(...(i as [number, number, number, number, number])));
const NAMES = [["Mondstadt", 1010, 118], ["Dragonspine", 1010, 658], ["Liyue", 590, 322], ["The Chasm", 430, 882]] as const;
const ALL = [...LAND.map((l) => l.d), ...ISLES].join("");

export function Ground({ lay, own }: { lay: Lay; own?: boolean }) {
  return (
    <svg class={`ground ${own ? "ours" : "theirs"}`} width={WIDE} height={HIGH} viewBox={`0 0 ${WIDE} ${HIGH}`} aria-hidden="true" style={{ transform: `translate(${lay.x}px, ${lay.y}px) scale(${lay.s})` }}>
      <defs>{LAND.map((l) => <clipPath id={`${own ? "o" : "t"}-${l.tone}`} key={l.tone}><path d={l.d} /></clipPath>)}</defs>
      <g class="depth">{[74, 50, 30, 14].map((w) => <path key={w} d={ALL} stroke-width={w} />)}</g>
      <g class="isles">{ISLES.map((d) => <path key={d} d={d} />)}</g>
      {LAND.map((l) => (
        <g key={l.tone} class={`land ${l.tone}`}>
          <path class="body" d={l.d} />
          <g clip-path={`url(#${own ? "o" : "t"}-${l.tone})`}>
            {l.hill.flatMap(([x, y, w, h], i) => [1.7, 1.3, 0.95, 0.62, 0.32].map((k) => <path key={`${i}${k}`} class="hill" d={shore(x!, y!, w! * k, h! * k, i + k + x! / 90, 1.3)} />))}
          </g>
          <path class="edge" d={l.d} />
        </g>
      ))}
      <path class="river" d="M700 380C660 450 600 470 610 540S540 640 560 745M1090 180c-40 50-120 60-110 120s-30 90-40 145" />
      <g class="names">{NAMES.map(([n, x, y]) => <text key={n} x={x} y={y}>{n}</text>)}</g>
    </svg>
  );
}
