import { useState } from "preact/hooks";
import { Chips, Head, Sure, useKept, type PageProps } from "./parts";
import { Picture } from "./Picture";
import { TypePiece } from "./TypePiece";

const PAGE = 40;

export function Bag({ game, offer }: PageProps) {
  const { name, bag: b } = game.content;
  const [view, show] = useKept(`${name}/bag`, "pieces");
  const [slot, choose] = useKept(`${name}/slot`, "");
  const [set, wear] = useKept(`${name}/set`, "");
  const [sort, pile] = useKept(`${name}/pile`, "");
  const [find, look] = useState("");
  const [many, more] = useState(PAGE);
  const [tuning, tune] = useState(false);
  if (!b) return null;
  const word = find.trim().toLowerCase();
  const fits = (...text: (string | undefined)[]) => text.join(" ").toLowerCase().includes(word);
  const items = b.items.filter((i) => (!slot || i.slot === slot) && (!set || i.set === set) && (sort === "worth" ? i.worth : sort === "spare" ? i.spare : true) && fits(i.set, i.who, i.main, i.suits));
  if (sort === "worth") items.sort((x, y) => parseInt(y.likely ?? "0") - parseInt(x.likely ?? "0"));
  const count = { worth: b.items.filter((i) => i.worth).length, spare: b.items.filter((i) => i.spare).length };
  const things = b.things.filter((t) => fits(t.name));
  const weapons = b.weapons.filter((w) => fits(w.name, w.note));
  const views: [string, string][] = [["pieces", b.pieces], ...(b.weapons.length ? [["gear", `${b.gear}s`] as [string, string]] : []), ...(b.things.length ? [["things", "Materials"] as [string, string]] : [])];
  const at = views.some(([id]) => id === view) ? view : "pieces";
  const total = { pieces: items.length, gear: weapons.length, things: things.length }[at]!;
  const empty = !b.items.length && !b.weapons.length && !b.things.length;
  return (
    <>
      <Head title={b.name} tabs={views.length > 1 ? views : undefined} at={at} go={(v) => { show(v); more(PAGE); }}>
        {!empty && <div class="tools"><input class="find" type="search" aria-label="Search" placeholder="Search" value={find} onInput={(e) => { look(e.currentTarget.value); more(PAGE); }} />
          {at === "pieces" && b.slots.length > 1 && <select aria-label="Slot" value={slot} onChange={(e) => { choose(e.currentTarget.value); more(PAGE); }}><option value="">Every slot</option>{b.slots.map((s) => <option key={s}>{s}</option>)}</select>}
          {at === "pieces" && b.sets.length > 1 && <select aria-label="Set" value={set} onChange={(e) => { wear(e.currentTarget.value); more(PAGE); }}><option value="">Every set</option>{b.sets.map((s) => <option key={s}>{s}</option>)}</select>}
        </div>}
      </Head>
      {offer}
      {empty && <p class="note">Nothing here yet. Your {b.pieces.toLowerCase()}, weapons and materials appear once a connection has read them or you typed them in.</p>}
      {at === "pieces" && !empty && (
        <>
          {count.worth + count.spare > 0 && <div class="chips" role="group" aria-label="Show">{([["", "All"], ["worth", `Worth levelling, ${count.worth}`], ["spare", `Could go, ${count.spare}`]] as const).map(([id, text]) => <button key={id} type="button" aria-pressed={sort === id} onClick={() => { pile(id); more(PAGE); }}>{text}</button>)}</div>}
          {sort === "worth" && <p class="note">Nobody wears these yet, and they will probably turn out well. The best chances come first.</p>}
          {sort === "spare" && <p class="note">These suit nobody you have, whatever set they wear. Locked and worn ones are never listed. Look twice before you use them up.</p>}
          <p class="verdict">Sorted by {b.stats.filter((s) => s.on).map((s) => s.name).join(", ") || "nothing yet"}{sort === "worth" && ", by what they will probably reach"}. <Sure>Rule of thumb</Sure> <button type="button" class="link" aria-expanded={tuning} onClick={() => tune(!tuning)}>{tuning ? "Done" : "Choose the stats"}</button></p>
          {tuning && <><p class="note">The score says how close a piece comes to the best one possible for these extra stats. The main stat is up to you.</p><Chips label="Stats that count" items={b.stats} change={(id, on) => game.act.want("", id, on)} /></>}
          <ul class="pieces two">
            {items.slice(0, many).map((i, n) => (
              <li key={n}>
                <Picture of={i.pic} width={64} class="tile" />
                <div><small>{i.slot}, +{i.level}</small><strong>{i.main}</strong><small>{[i.set, i.who ? `Worn by ${i.who}` : i.suits && `Suits ${i.suits}`, i.left].filter(Boolean).join(". ")}</small></div>
                <ul>{i.subs.map((s) => <li key={s}>{s}</li>)}</ul>
                <b class="score">{sort === "worth" ? i.likely : i.score ?? "–"}{sort === "worth" ? <small>likely</small> : i.likely && !i.who && <small>likely {i.likely}</small>}</b>
                {i.typed && <button type="button" class="link" onClick={() => game.act.dropPiece?.(i.typed!)}>Remove</button>}
              </li>
            ))}
          </ul>
        </>
      )}
      {at === "gear" && <ul class="stock wide-names">{weapons.slice(0, many).map((w, n) => <li key={n}><Picture of={w.pic} width={64} class="tile" /><strong>{w.name}</strong><small>{w.note}</small></li>)}</ul>}
      {at === "things" && <ul class="stock">{things.slice(0, many * 3).map((t) => <li key={t.name}><Picture of={t.pic} width={64} class="tile" /><strong>{t.count.toLocaleString("en-GB")}</strong><small>{t.name}</small></li>)}</ul>}
      {total > (at === "things" ? many * 3 : many) && <button type="button" class="quiet drop" onClick={() => more(many + PAGE)}>Show more</button>}
      {at === "pieces" && b.type && <TypePiece type={b.type} act={game.act} one={`Type in one of your ${b.pieces.toLowerCase()}`} />}
      {b.read && <p class="note">{b.read}</p>}
    </>
  );
}
