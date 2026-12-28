import { useState } from "preact/hooks";
import { Chips, Crumbs, Glyph, Head, Sure, useKept, type PageProps } from "./parts";
import { move } from "./move";
import { Picture } from "./Picture";
import { TypePiece } from "./TypePiece";
import type { BagView, Game } from "./types";

type Item = BagView["items"][number];
const share = (s?: string) => (parseInt(s ?? "0") || 0) / 100;

const PAGE = 48;

/** The piece that was picked: everything about it, with the stats that count standing out. */
function Chosen({ game, i }: { game: Game; i: Item }) {
  return (
    <aside class="chosen" aria-live="polite">
      <header>
        <Picture of={i.pic} width={96} class={`tile r${i.stars}`} />
        <div><small>{i.slot}, +{i.level}</small><h2>{i.main}</h2></div>
      </header>
      <p class="set">{i.set}</p>
      <ul class="subs">{i.subs.map((s, n) => <li key={s} class={i.counts?.[n] ? "on" : ""}>{s}</li>)}</ul>
      {i.score && (
        <div class="reach">
          <p><b>{i.score}</b>{i.likely && <span>likely <strong>{i.likely}</strong> at its highest level</span>}</p>
          <span class="track" style={{ "--at": share(i.score), "--then": share(i.likely) }} />
        </div>
      )}
      <p class="note">{[i.who ? `Worn by ${i.who}` : "Nobody wears it", i.suits && `Suits ${i.suits}`, i.left].filter(Boolean).join(". ")}. <Sure>Rule of thumb</Sure></p>
      {i.typed && <button type="button" class="link" onClick={() => game.act.dropPiece?.(i.typed!)}>Remove</button>}
    </aside>
  );
}

/** A folder shows a few of the things inside it before it is opened. */
function Folder({ game, name, count, pics, large, note, open }: { game: Game; name: string; count: number; pics: (string | undefined)[]; large?: boolean; note?: string; open: () => void }) {
  // One that can't be had makes room for the next.
  const [gone, lose] = useState<string[]>([]);
  const shown = [...new Set(pics.filter((p) => p !== undefined && !gone.includes(p)))].slice(0, large ? 3 : 1);
  return (
    <button type="button" class={`folder ${large ? "large" : ""}`} onClick={open}>
      <span class="fan">{shown.length ? shown.map((p) => <Picture key={p} of={p} width={110} failed={() => lose((g) => [...g, p!])} />) : <Glyph game={game} size={54} />}</span>
      <span class="folder-text"><strong>{name}</strong><small>{count.toLocaleString("en-GB")}{note && `, ${note}`}</small></span>
    </button>
  );
}

const REST = "Everything else";
const groups = <T,>(all: T[], of: (x: T) => string | undefined) => {
  const found = new Map<string, T[]>();
  for (const x of all) { const k = of(x) ?? REST; found.set(k, [...(found.get(k) ?? []), x]); }
  return found;
};

/**
 * The bag opens on its folders, and each folder on what is in it. `at` is the way there: "pieces", then "set:…", "slot:…" or a pile,
 * "gear" and "things" with the kind behind the slash.
 */
export function Bag({ game, offer }: PageProps) {
  const { name, bag: b } = game.content;
  const [at, go] = useKept(`${name}/bag`, "");
  const [by, sortBy] = useKept(`${name}/bag-by`, "set");
  const [slot, choose] = useState("");
  const [find, look] = useState("");
  const [many, more] = useState(PAGE);
  const [tuning, tune] = useState(false);
  const [picked, take] = useState<string>("");
  if (!b) return null;
  const open = (to: string) => move(() => { go(to); choose(""); look(""); more(PAGE); take(""); });
  const cut = at.indexOf("/"), place = cut < 0 ? at : at.slice(0, cut), inside = cut < 0 ? "" : at.slice(cut + 1);
  const arms = `${b.gear}s`;
  const word = find.trim().toLowerCase();
  const fits = (...text: (string | undefined)[]) => text.join(" ").toLowerCase().includes(word);
  const count = { worth: b.items.filter((i) => i.worth).length, spare: b.items.filter((i) => i.spare).length };
  const weapons = groups(b.weapons, (w) => w.kind), things = groups(b.things, (t) => t.kind);
  const shelves = [...things.keys()].sort((x, y) => (b.kinds.indexOf(x) + 1 || 99) - (b.kinds.indexOf(y) + 1 || 99));
  const loose = things.size === 1 && things.has(REST);
  const search = <input class="find" type="search" aria-label="Search" placeholder="Search" value={find} onInput={(e) => { look(e.currentTarget.value); more(PAGE); }} />;
  const later = (total: number, step = PAGE) => total > many && <div class="buttons drop"><button type="button" class="quiet" onClick={() => more(many + step)}>Show more</button></div>;
  const armsOf = (list: BagView["weapons"]) => <ul class="stock wide-names">{list.slice(0, many).map((w, n) => <li key={n}><Picture of={w.pic} width={92} class="tile" /><strong>{w.name}</strong><small>{w.note}</small></li>)}</ul>;
  const stockOf = (list: BagView["things"]) => <ul class="stock">{list.slice(0, many).map((t) => <li key={t.name}><span class="held"><Picture of={t.pic} width={120} class="tile" /><i>{t.count.toLocaleString("en-GB")}</i></span><small>{t.name}</small></li>)}</ul>;

  const pieces = (some: Item[], spread: boolean) => {
    const items = some.filter((i) => (!slot || i.slot === slot) && fits(i.set, i.who, i.main, i.suits));
    if (inside === "worth") items.sort((x, y) => parseInt(y.likely ?? "0") - parseInt(x.likely ?? "0"));
    const idOf = (i: Item) => i.typed ?? [i.slot, i.set, i.level, i.main, i.subs, i.who].join();
    const chosen = items.find((i) => idOf(i) === picked) ?? items[0];
    return (
      <>
        {spread && b.slots.length > 1 && <div class="chips" role="group" aria-label="Place">{["", ...b.slots].map((x) => <button key={x} type="button" aria-pressed={slot === x} onClick={() => { choose(x); more(PAGE); }}>{x || "Every place"}</button>)}</div>}
        {inside === "worth" && <p class="lede">Nobody wears these yet, and they will probably turn out well. The best chances come first.</p>}
        {inside === "spare" && <p class="lede">These suit nobody you have, whatever set they wear. Locked and worn ones are never listed. Look twice before you use them up.</p>}
        {chosen ? (
          <div class="shelf-and-one">
            <div>
              <ul class="tray">
                {items.slice(0, many).map((i, n) => (
                  <li key={n}>
                    <button type="button" class="piece" aria-pressed={i === chosen} aria-label={`${i.slot}, ${i.main}, ${i.set}${i.score ? `, ${i.score}` : ""}`} onClick={() => take(idOf(i))}>
                      <span class="held"><Picture of={i.pic} width={132} class={`tile r${i.stars}`} />{!i.pic && <span class="slot">{i.slot}</span>}<i>+{i.level}</i></span>
                      <b>{(inside === "worth" ? i.likely : i.score) ?? "–"}</b>
                    </button>
                  </li>
                ))}
              </ul>
              {later(items.length)}
              <p class="verdict">Sorted by {b.stats.filter((s) => s.on).map((s) => s.name).join(", ") || "nothing yet"}{inside === "worth" && ", by what they will probably reach"}. <Sure>Rule of thumb</Sure> <button type="button" class="link" aria-expanded={tuning} onClick={() => tune(!tuning)}>{tuning ? "Done" : "Choose the stats"}</button></p>
              {tuning && <><p class="note">The score says how close a piece comes to the best one possible for these extra stats. The main stat is up to you.</p><Chips label="Stats that count" items={b.stats} change={(id, on) => game.act.want("", id, on)} /></>}
            </div>
            <Chosen game={game} i={chosen} />
          </div>
        ) : <p class="note">No piece matches that.</p>}
      </>
    );
  };

  // On the first level the search looks into every folder at once.
  if (!place || !(place === "pieces" ? b.items : place === "gear" ? b.weapons : b.things).length) {
    const empty = !b.items.length && !b.weapons.length && !b.things.length;
    const foundThings = b.things.filter((t) => fits(t.name)), foundArms = b.weapons.filter((w) => fits(w.name, w.note)), foundPieces = b.items.filter((i) => fits(i.set, i.who, i.main));
    return (
      <>
        <Head title={b.name}>{!empty && search}</Head>
        {offer}
        {empty && <section class="start"><h2>Nothing in here yet</h2><p>Your {b.pieces.toLowerCase()}, weapons and materials appear once a connection has read them{b.type ? ", or you type a piece in below" : ""}.</p></section>}
        {word ? (
          <div class="found">
            {foundThings.length > 0 && <section aria-label="Materials"><h2>Materials</h2>{stockOf(foundThings)}</section>}
            {foundArms.length > 0 && <section aria-label={arms}><h2>{arms}</h2>{armsOf(foundArms)}</section>}
            {foundPieces.length > 0 && <section aria-label={b.pieces}><h2>{b.pieces}</h2>{pieces(foundPieces, false)}</section>}
            {foundThings.length + foundArms.length + foundPieces.length === 0 && <p class="note">Nothing in here is called that.</p>}
          </div>
        ) : (
          <>
            <div class={`folders first ${loose || !shelves.length ? "alone" : ""}`}>
              {b.items.length > 0 && <Folder game={game} large name={b.pieces} count={b.items.length} note={count.worth ? `${count.worth} worth levelling` : undefined} pics={b.sets.map((s) => b.items.find((i) => i.set === s)?.pic)} open={() => open("pieces")} />}
              {b.weapons.length > 0 && <Folder game={game} large name={arms} count={b.weapons.length} pics={b.weapons.map((w) => w.pic)} open={() => open("gear")} />}
              {loose && <Folder game={game} large name="Materials" count={b.things.length} pics={b.things.map((t) => t.pic)} open={() => open(`things/${REST}`)} />}
            </div>
            {!loose && shelves.length > 0 && <div class="folders">{shelves.map((k) => <Folder key={k} game={game} name={k} count={things.get(k)!.length} pics={things.get(k)!.map((t) => t.pic)} open={() => open(`things/${k}`)} />)}</div>}
          </>
        )}
        {b.type && <TypePiece type={b.type} act={game.act} one={`Type in one of your ${b.pieces.toLowerCase()}`} />}
        {b.read && <p class="note">{b.read}</p>}
      </>
    );
  }

  const home: [string, () => void] = [b.name, () => open("")];
  if (place === "things") {
    const list = (things.get(inside) ?? b.things).filter((t) => fits(t.name));
    return <><Crumbs of={[home]} /><Head title={loose ? "Materials" : inside || "Materials"}>{search}</Head>{list.length ? stockOf(list) : <p class="note">Nothing in here is called that.</p>}{later(list.length, PAGE * 2)}</>;
  }
  if (place === "gear") {
    // One kind alone needs no folders.
    if (!inside && weapons.size > 1) return <><Crumbs of={[home]} /><Head title={arms} side={`${b.weapons.length}`} /><div class="folders"><Folder game={game} name="All of them" count={b.weapons.length} pics={b.weapons.slice(0, 1).map((w) => w.pic)} open={() => open("gear/all")} />{[...weapons].sort(([x], [y]) => Number(x === REST) - Number(y === REST) || x.localeCompare(y)).map(([k, l]) => <Folder key={k} game={game} name={k} count={l.length} pics={l.map((w) => w.pic)} open={() => open(`gear/${k}`)} />)}</div></>;
    const list = (weapons.get(inside) ?? b.weapons).filter((w) => fits(w.name, w.note));
    return <><Crumbs of={weapons.size > 1 ? [home, [arms, () => open("gear")]] : [home]} /><Head title={weapons.has(inside) && weapons.size > 1 ? inside : arms}>{search}</Head>{list.length ? armsOf(list) : <p class="note">Nothing in here is called that.</p>}{later(list.length)}</>;
  }
  if (!inside) {
    const sorted = groups(b.items, (i) => (by === "slot" ? i.slot : i.set));
    const names = by === "slot" ? b.slots : b.sets;
    return (
      <>
        <Crumbs of={[home]} />
        <Head title={b.pieces} side={`${b.items.length}`} tabs={[["set", "By set"], ["slot", "By place"]]} at={by} go={sortBy} />
        <ul class="piles">
          {([["all", "All of them", b.items.length, "Best first"], ["worth", "Worth levelling", count.worth, "Free, and likely to turn out well"], ["spare", "Could go", count.spare, "They suit nobody you have"]] as const).map(([id, title, n, why]) => n > 0 && <li key={id}><button type="button" onClick={() => open(`pieces/${id}`)}><b>{n}</b><span><strong>{title}</strong><small>{why}</small></span></button></li>)}
        </ul>
        <div class="folders">{names.map((k) => { const l = sorted.get(k) ?? []; const best = l[0]?.score; return <Folder key={k} game={game} name={k} count={l.length} note={best && `best ${best}`} pics={l.map((i) => i.pic)} open={() => open(`pieces/${by}:${k}`)} />; })}</div>
      </>
    );
  }
  const colon = inside.indexOf(":"), key = inside.slice(colon + 1), kind = inside.slice(0, Math.max(0, colon));
  const some = b.items.filter((i) => (kind === "set" ? i.set === key : kind === "slot" ? i.slot === key : inside === "worth" ? i.worth : inside === "spare" ? i.spare : true));
  const title = kind ? key : { worth: "Worth levelling", spare: "Could go" }[inside] ?? "All of them";
  return <><Crumbs of={[home, [b.pieces, () => open("pieces")]]} /><Head title={title} side={`${some.length}`}>{search}</Head>{pieces(some, kind !== "slot")}</>;
}
