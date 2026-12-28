import { useState } from "preact/hooks";
import { Chips, Panel, Sure, useKept } from "./parts";
import type { Game } from "./types";

const PAGE = 40;

export function Bag({ game }: { game: Game }) {
  const { name, bag: b } = game.content;
  const [slot, choose] = useKept(`${name}/slot`, "");
  const [find, look] = useState("");
  const [many, more] = useState(PAGE);
  if (!b) return null;
  const word = find.trim().toLowerCase();
  const fits = (...text: (string | undefined)[]) => text.join(" ").toLowerCase().includes(word);
  const items = b.items.filter((i) => (!slot || i.slot === slot) && fits(i.set, i.who, i.main));
  const things = b.things.filter((t) => fits(t.name));
  const weapons = b.weapons.filter((w) => fits(w.name, w.note));
  return (
    <div class="roster">
      <input class="find" type="search" aria-label="Search" placeholder="Search your bag" value={find} onInput={(e) => { look(e.currentTarget.value); more(PAGE); }} />
      <Panel title={b.pieces} side={`${items.length}`} wide>
        <p class="note">Pick the extra stats you want. The score says how close a piece comes to the best one possible for them. The main stat is up to you.</p>
        <Chips label="Stats that count" items={b.stats} change={(id, on) => game.act.want("", id, on)} />
        <div class="chips" role="group" aria-label="Slot">{["", ...b.slots].map((s) => <button key={s} type="button" aria-pressed={s === slot} onClick={() => { choose(s); more(PAGE); }}>{s || "All"}</button>)}</div>
        <ul class="rows scored">
          {items.slice(0, many).map((i, n) => (
            <li key={n}><span><b>{i.main}</b>, {i.slot} +{i.level}<small>{[i.set, i.who && `worn by ${i.who}`, i.left].filter(Boolean).join(". ")}</small><small>{i.subs.join(", ")}</small></span><strong>{i.score ?? "–"}</strong></li>
          ))}
        </ul>
        {items.length > many && <button type="button" class="quiet drop" onClick={() => more(many + PAGE)}>Show more</button>}
        {items.length > 0 && <p><Sure>Rule of thumb</Sure></p>}
      </Panel>
      {weapons.length > 0 && <Panel title={`${b.gear}s`} side={`${weapons.length}`} wide><ul class="rows">{weapons.slice(0, 200).map((w, n) => <li key={n}><span>{w.name}</span><small>{w.note}</small></li>)}</ul></Panel>}
      {things.length > 0 && <Panel title="Materials" side={`${things.length}`} wide><ul class="rows across">{things.map((t) => <li key={t.name}><span>{t.name}</span><strong>{t.count.toLocaleString("en-GB")}</strong></li>)}</ul></Panel>}
      {b.read && <p class="note">{b.read}</p>}
    </div>
  );
}
