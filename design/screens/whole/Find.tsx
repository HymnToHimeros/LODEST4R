import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { Icon } from "../Icons";
import { Glyph } from "../parts";
import { Picture } from "../Picture";
import type { Game } from "../types";
import { everything, search, type Found } from "./index-of";

/** One line to type in, and everything in every game answers. */
export function Find({ games, own, open, close }: { games: Game[]; own: Parameters<typeof everything>[1]; open: (f: Found) => void; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), list = useRef<HTMLUListElement>(null);
  const [text, type] = useState("");
  const [at, point] = useState(0);
  // Read once when it opens, so typing stays quick.
  const all = useMemo(() => everything(games, own), []);
  const hits = useMemo(() => search(all, text), [all, text]);
  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => { list.current?.children[at]?.scrollIntoView({ block: "nearest" }); }, [at]);
  const go = (f?: Found) => { if (f) { dialog.current?.close(); open(f); } };
  const shown = text.trim() ? hits : all.filter((f) => !f.game || f.what === "Game");
  return (
    <dialog class="finder" ref={dialog} aria-label="Search everything" onClose={close} onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
      <div class="finder-line"><Icon of="find" /><input type="text" role="combobox" aria-expanded="true" aria-controls="finder-list" aria-activedescendant={shown[at] ? `found-${at}` : undefined} aria-label="Search everything" placeholder="A character, a material, a page, anything" autocomplete="off" spellcheck={false} value={text}
        onInput={(e) => { type(e.currentTarget.value); point(0); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); point((at + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % Math.max(1, shown.length)); }
          if (e.key === "Enter") { e.preventDefault(); go(shown[at]); }
        }} /><kbd>Esc</kbd></div>
      <ul id="finder-list" role="listbox" aria-label="Found" ref={list}>
        {shown.map((f, i) => (
          <li key={`${f.game?.content.id} ${f.page} ${f.name} ${f.what}`} id={`found-${i}`} role="option" aria-selected={i === at} class={f.game ? `skin-${f.game.skin.id}` : ""} onPointerMove={() => at !== i && point(i)} onClick={() => go(f)}>
            {f.pic ? <Picture of={f.pic} width={48} class="tile" /> : f.game && f.icon === "game" ? <Glyph game={f.game} of="game" size={48} /> : <span class="tile"><Icon of={f.icon ?? "on"} /></span>}
            <p><strong>{f.name}</strong><small>{f.what}</small></p>
            {f.game && f.icon !== "game" && <Glyph game={f.game} of="game" size={30} label={f.game.content.name} />}
          </li>
        ))}
      </ul>
      {!shown.length && <p class="note" role="status">Nothing is called that in any of your games.</p>}
    </dialog>
  );
}
