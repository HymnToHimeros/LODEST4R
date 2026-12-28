import { memo } from "preact/compat";
import { useEffect, useState } from "preact/hooks";
import type { Lay } from "../../design/map/types";
import { getPicture } from "./fetch";
import type { Picture } from "./source";

const Square = memo(function Square({ url, x, y, size }: { url: string; x: number; y: number; size: number }) {
  const [src, set] = useState("");
  useEffect(() => {
    let here = true;
    void getPicture(url).then((s) => here && set(s), () => {});
    return () => { here = false; };
  }, [url]);
  // A hair wider than it is, so no seam shows between two squares.
  return src ? <img src={src} alt="" draggable={false} style={{ transform: `translate(${x}px, ${y}px)`, width: `${size + 0.6}px`, height: `${size + 0.6}px` }} /> : null;
});

/** The map picture under the pins. Fetches only the squares in sight, in the sharpness that is needed. */
export function Ground({ picture: p, lay, width, height, faint }: { picture: Picture; lay: Lay; width: number; height: number; faint?: boolean }) {
  const halved = Math.min(p.halvings, Math.max(0, Math.floor(Math.log2(1 / (lay.s * devicePixelRatio)) + 0.35)));
  const layer = (h: number) => {
    const span = p.tile * 2 ** h;
    const size = span * lay.s;
    const left = p.x * lay.s + lay.x;
    const top = p.y * lay.s + lay.y;
    const from = (start: number) => Math.max(0, Math.floor(-start / size));
    const to = (start: number, screen: number, whole: number) => Math.min(Math.ceil(whole / span) - 1, Math.floor((screen - start) / size));
    const all = [];
    for (let row = from(top); row <= to(top, height, p.height); row++)
      for (let column = from(left); column <= to(left, width, p.width); column++)
        all.push(<Square key={`${h} ${column} ${row}`} url={p.at(h, column, row)} x={p.x * lay.s + column * size} y={p.y * lay.s + row * size} size={size} />);
    return all;
  };
  return (
    <div class={`map-ground ${faint ? "faint" : ""}`} aria-hidden="true">
      <div style={{ transform: `translate(${lay.x}px, ${lay.y}px)` }}>
        {/* The coarse picture stays underneath while the sharp squares arrive. */}
        {halved < p.halvings && layer(p.halvings)}
        {layer(halved)}
      </div>
    </div>
  );
}
