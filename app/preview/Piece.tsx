import type { Reader } from "../core/host";
import type { Word } from "../core/panel";
import type { CollectionDef } from "../core/types";

/** Stands in for a piece of gear that lies open in the game, so that reading one can be tried without a game. */
export function Piece({ col, at = 0 }: { col: CollectionDef; at?: number }) {
  const def = col.panel!, bare = (k: string) => k.replace(/%$/, "").replace(/^\* /, "Fire ");
  const places = Object.keys(def.places), place = places[Math.min(places.length - 1, 3)]!;
  const main = Object.keys(def.mains).find((k) => (at ? k.startsWith("ATK%") : k.startsWith("* ")))!;
  const value = (k: string, n: number) => (k.endsWith("%") ? `${n.toFixed(1)}%` : String(Math.round(n)));
  const [a, b] = col.firstStats as [string, string], rest = Object.keys(col.stats).filter((k) => k !== a && k !== b && k !== main && !k.startsWith("HP")).slice(-2), most = col.rolls?.more === 0 ? 1 : 3;
  const { max } = col.pieceLevels ?? { max: 20 };
  const subs: [string, number][] = at ? [[rest[0]!, 1], [a, 1], [rest[1]!, 1], ["HP", 1]] : [[a, most - 0.3], [b, most === 1 ? 0.8 : 2], [rest[0]!, 0.9], [rest[1]!, 0.8]];
  const bracket = place.startsWith("[");
  return (
    <section class="piece" data-piece aria-label="A made-up piece of gear">
      <h3>{at ? "Quiet Lantern" : "Lantern of the Long Way"}{bracket && ` ${place}`}</h3>
      {!bracket && <p>{place}</p>}
      <p>+{at ? 0 : max}</p>
      <ul>
        <li class="main"><span>{bare(main)}</span><b>{value(main, def.mains[main]! * (at ? def.from : 1))}</b></li>
        {def.second && <li><span>ATK</span><b>150</b></li>}
        {subs.map(([k, n]) => <li key={k}><span>{bare(k)}</span><b>{value(k, col.stats[k]! * n * 0.92)}</b></li>)}
      </ul>
    </section>
  );
}

/** Reads that piece from the page, word by word, the way the Windows side reads the screen. */
export const pageReader: Reader = {
  dots: 1,
  at: () => {},
  watch: (cb) => {
    const read = () => {
      const stage = document.querySelector(".monitor"), piece = stage?.querySelector("[data-piece]");
      if (!stage) return;
      const o = stage.getBoundingClientRect(), words: Word[] = [];
      let n = 0;
      if (piece) for (const el of piece.querySelectorAll("h3, p, span, b")) {
        n++;
        for (const node of el.childNodes) for (const m of (node.textContent ?? "").matchAll(/\S+/g)) {
          const r = document.createRange();
          r.setStart(node, m.index); r.setEnd(node, m.index + m[0].length);
          const b = r.getBoundingClientRect();
          words.push({ t: m[0], x: b.x - o.x, y: b.y - o.y, w: b.width, h: b.height * 0.75, n });
        }
      }
      cb({ words, all: true, width: o.width, height: o.height });
    };
    const t = setInterval(read, 500);
    return () => clearInterval(t);
  },
};
