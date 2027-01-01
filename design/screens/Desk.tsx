import { useEffect, useRef } from "preact/hooks";
import { forPrint, Notes } from "./Guide";
import { Art, useKept } from "./parts";
import { PrintPage, PrintTray } from "./Prints";
import type { Game } from "./types";

type Spot = { x: number; y: number };

/** Blueprints and the guide beside the running game. There is no keyboard here, so everything is a tap. */
export function Desk({ game, close, shortcut, mouse, hold }: {
  game: Game; close: () => void; shortcut: string;
  /** Tells where the mouse is, also while the game has it, and takes it from the game or gives it back. */
  mouse?: (cb: (at: Spot) => void) => () => void; hold?: (on: boolean) => void;
}) {
  const { works: w, guide: g, name } = game.content;
  const [view, show] = useKept(`${name}/desk`, w?.sharing ? "prints" : "guide");
  const [at, open] = useKept(`${name}/desk-print`, w?.pinned?.id ?? "");
  const [topic, pick] = useKept(`${name}/desk-topic`, g?.topics[0]?.id ?? "");
  const root = useRef<HTMLElement>(null);

  // The mouse belongs to the game, except while it is on the panel or still drags something there.
  useEffect(() => {
    if (!mouse || !hold) return;
    let has = false, drags = false;
    hold(false);
    const press = () => { drags = true; }, release = () => { drags = false; };
    const off = mouse(({ x, y }) => {
      const r = root.current?.getBoundingClientRect();
      const on = drags || (!!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
      if (on !== has) hold(has = on);
    });
    const el = root.current;
    el?.addEventListener("pointerdown", press);
    for (const e of ["pointerup", "pointercancel"]) addEventListener(e, release);
    return () => { off(); hold(false); el?.removeEventListener("pointerdown", press); for (const e of ["pointerup", "pointercancel"]) removeEventListener(e, release); };
  }, [mouse, hold]);

  const print = w?.prints.find((p) => p.id === at);
  const fits = g ? forPrint(g, game) : [];
  const topics = [...(fits.length ? [{ id: "print", name: "For this blueprint", notes: fits }] : []), ...(g?.topics ?? [])];
  const now = topics.find((t) => t.id === topic) ?? topics[0];
  const who = game.content.covers?.[view === "prints" ? "works" : "guide"] ?? game.content.cover;
  return (
    <aside class={`desk ${who?.art ? "has-one" : ""}`} ref={root} aria-label="Guide and blueprints" style={{ "--tone": who?.tone }}>
      <header>
        {who?.art && <span class="desk-one" aria-hidden="true"><Art of={who.art} face={who.face} at={who.at} /></span>}
        <button type="button" class="quiet small" onClick={close}>Close<kbd>{shortcut}</kbd></button>
        <div class="tabs" role="group" aria-label="What to show">
          {w?.sharing && <button type="button" aria-pressed={view === "prints"} onClick={() => show("prints")}>Blueprints</button>}
          {g && <button type="button" aria-pressed={view === "guide"} onClick={() => show("guide")}>{g.name}</button>}
        </div>
      </header>
      {view === "prints" && w ? (
        <div class="desk-page" key={`print-${print?.id}`}>
          {print ? <PrintPage game={game} works={w} print={print} back={() => open("")} /> : w.prints.length ? <PrintTray game={game} list={w.prints} open={open} /> : <p class="note">No blueprints yet. Add them in the LODEST4R window, under {w.name}, and they are here.</p>}
        </div>
      ) : g && now && (
        <div class="desk-page">
          <div class="chips" role="group" aria-label="Topic">{topics.map((t) => <button key={t.id} type="button" aria-pressed={t === now} onClick={() => pick(t.id)}>{t.name}</button>)}</div>
          <Notes key={now.id} list={now.notes} first />
        </div>
      )}
    </aside>
  );
}
