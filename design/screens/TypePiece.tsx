import type { Actions, PieceForm } from "./types";

/** One worn or stored piece, typed in by hand. `who` is set when it is typed in on somebody's own page. */
export function TypePiece({ type, act, one, who }: { type: PieceForm; act: Actions; one: string; who?: string }) {
  if (!act.addPiece) return null;
  const rows = type.stats.length ? Array.from({ length: type.most }, (_, i) => i) : [];
  return (
    <details class="by-hand wide"><summary>{one}</summary>
      <form class="boxes" onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const get = (k: string) => String(f.get(k) ?? "").trim();
        act.addPiece!({
          who: who ?? get("who"), name: get("name"), slot: get("slot"), level: Number(get("level")) || 0, main: get("main"),
          subs: rows.map((i): [string, string] => [get(`stat${i}`), get(`value${i}`)]).filter(([a, b]) => a && b),
        });
        e.currentTarget.reset();
      }}>
        <div class="long"><label for="piece-name">Name</label><input id="piece-name" name="name" required maxLength={60} autocomplete="off" /></div>
        <div><label for="piece-slot">Place</label><select id="piece-slot" name="slot">{[...new Set(type.slots)].map((s) => <option key={s}>{s}</option>)}</select></div>
        <div><label for="piece-level">Level</label><input id="piece-level" name="level" type="number" inputMode="numeric" min="0" max="99" /></div>
        {who === undefined && <div class="long"><label for="piece-who">Worn by</label><select id="piece-who" name="who"><option value="">Nobody</option>{type.people.map((p) => <option key={p}>{p}</option>)}</select></div>}
        {rows.length > 0 && <div class="long"><label for="piece-main">Main stat</label><input id="piece-main" name="main" maxLength={40} autocomplete="off" /></div>}
        {rows.map((i) => (
          <div key={i} class="long pair-in"><label for={`piece-stat${i}`}>Extra stat {i + 1}</label>
            <span><select id={`piece-stat${i}`} name={`stat${i}`}><option value="">None</option>{type.stats.map((s) => <option key={s}>{s}</option>)}</select>
              <input name={`value${i}`} aria-label={`Value of extra stat ${i + 1}`} inputMode="decimal" maxLength={8} placeholder="0" /></span>
          </div>
        ))}
        <button type="submit">Add</button>
      </form>
    </details>
  );
}
