import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { useKept } from "./parts";
import { Picture } from "./Picture";
import type { Game } from "./types";

/** One thing in a case. */
export interface Gem {
  id: string;
  name: string;
  pic?: string;
  /** Not there yet, so only its shape is seen. */
  dark?: boolean;
  /** How far it has come, as a fine line round it. */
  at?: number;
  rarity?: number;
  /** Said under its name where things have no pictures. */
  note?: string;
}
export interface Shelf { name: string; side?: string; items: Gem[] }

/** Which one is open in a case, so a page can speak about it too. */
export const usePicked = (id: string, shelves: Shelf[]): [Gem | undefined, (id: string) => void] => {
  const [at, pick] = useKept(`case/${id}`, "");
  const all = shelves.flatMap((s) => s.items);
  return [all.find((g) => g.id === at) ?? all[0], pick];
};

/**
 * Things are shown as things: pictures on shelves, and the one that was picked lies large in the game's own clock beside them.
 * `locket` says what there is to know and do about it, `share` is how far the clock has come.
 */
export function Case({ game, label, shelves, at, pick, share, head, face, locket, children }: {
  game: Game; label: string; /** The top of the page, over the shelves. */ head?: ComponentChildren; shelves: Shelf[]; at?: Gem; pick: (id: string) => void; share: number; /** Stands in the clock instead of a picture. */ face?: ComponentChildren; locket?: ComponentChildren; /** What belongs under the shelves. */ children?: ComponentChildren;
}) {
  const { Dial, Mark } = game.skin;
  // Things nobody has pictures of are told apart by their names.
  const words = !shelves.some((s) => s.items.some((g) => g.pic));
  const box = useRef<HTMLDivElement>(null);
  // Arrow keys go from picture to picture, as in a game's own inventory.
  const step = (e: KeyboardEvent) => {
    const all = [...box.current!.querySelectorAll<HTMLElement>("button.gem")], i = all.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    const row = all.filter((b) => Math.abs(b.getBoundingClientRect().top - all[0]!.getBoundingClientRect().top) < 4).length || 1;
    const to = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: row, ArrowUp: -row }[e.key];
    if (!to || !all[i + to]) return;
    e.preventDefault();
    all[i + to]!.focus();
    pick(all[i + to]!.dataset.id!);
  };
  // Coming back to the page, the one that is open is in sight.
  useLayoutEffect(() => { const open = box.current?.querySelector<HTMLElement>(".gem[aria-current]"), m = box.current?.closest("main"); if (open && m && open.getBoundingClientRect().top > m.clientHeight) open.scrollIntoView({ block: "center" }); }, []);
  return (
    <div class="case">
      <div class="shelves" role="group" aria-label={label} ref={box} onKeyDown={step}>
        {head}
        {shelves.map((s) => (
          <section class="gem-shelf" key={s.name} aria-label={s.name || label}>
            {s.name && <h2>{s.name}{s.side && <small>{s.side}</small>}</h2>}
            <ul class={`gems ${words ? "words" : ""}`}>
              {s.items.map((g) => (
                <li key={g.id}>
                  <button type="button" class={`gem ${g.dark ? "dark" : ""} ${g.rarity ? `r${g.rarity}` : ""}`} data-id={g.id} title={g.name} aria-label={g.dark ? `${g.name}, still missing` : g.name} aria-current={g.id === at?.id ? "true" : undefined} style={g.at === undefined ? undefined : { "--at": g.at }} onClick={() => pick(g.id)}>
                    {g.pic ? <Picture of={g.pic} width={104} /> : <i class="pin"><Mark /></i>}
                    {words && <span>{g.name}{g.note && <small>{g.note}</small>}</span>}
                    {g.at !== undefined && <i class="along-it" />}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {children}
      </div>
      {at && (
        <aside class={`locket ${at.dark ? "dark" : ""} ${at.rarity ? `r${at.rarity}` : ""}`} aria-live="polite">
          <div class="set-in">
            <Dial share={Math.max(0, Math.min(1, share))}>{face ?? (at.pic ? <Picture key={at.pic} of={at.pic} width={220} /> : <i class="pin"><Mark /></i>)}</Dial>
          </div>
          <div class="engraved">{locket}</div>
        </aside>
      )}
    </div>
  );
}
