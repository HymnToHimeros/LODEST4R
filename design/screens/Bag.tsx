import { useState, type Dispatch } from "preact/hooks";
import { Case, usePicked, type Gem, type Shelf } from "./Case";
import { Ground, Nothing } from "./Ground";
import { move } from "./move";
import { Chips, Crumbs, Glyph, Head, Sure, useKept, type PageProps } from "./parts";
import { Picture } from "./Picture";
import { TypePiece } from "./TypePiece";
import type { BagView, Game, NeedView } from "./types";

type Item = BagView["items"][number];
type Arm = BagView["weapons"][number];
type Stuff = BagView["things"][number];

const PAGE = 120, REST = "Everything else";
const part = (s?: string) => (parseInt(s ?? "0") || 0) / 100;
const num = (n: number) => n.toLocaleString("en-GB");
const groups = <T,>(all: T[], of: (x: T) => string | undefined) => {
  const found = new Map<string, T[]>();
  for (const x of all) { const k = of(x) ?? REST; found.set(k, [...(found.get(k) ?? []), x]); }
  return found;
};

// Everything in the bag lies in the same case, so its first letter says what it is.
const pieceId = (i: Item) => `p${i.typed ?? [i.slot, i.set, i.level, i.main, i.subs, i.who].join()}`;
const armId = (w: Arm) => `w${w.name}, ${w.note}`;
const thingId = (t: Stuff) => `t${t.name}`;
const pieceGem = (i: Item, worth?: boolean): Gem => ({ id: pieceId(i), name: `${i.slot}, ${i.main}, ${i.set}`, pic: i.pic, rarity: i.stars, tag: `+${i.level}`, under: (worth ? i.likely : i.score) ?? "–" });
const armGem = (w: Arm): Gem => ({ id: armId(w), name: w.name, pic: w.pic, note: w.note });
const thingGem = (t: Stuff): Gem => ({ id: thingId(t), name: t.name, pic: t.pic, under: num(t.count), note: num(t.count) });

/** What is to know about the piece in the clock, with the stats that count standing out. */
const PieceText = ({ game, i }: { game: Game; i: Item }) => (
  <>
    <p class="set-kind">{i.slot}, +{i.level}</p>
    <h2>{i.main}</h2>
    <p>{i.set}</p>
    <ul class="rolled">{i.subs.map((s, n) => <li key={s} class={i.counts?.[n] ? "on" : ""}>{s}</li>)}</ul>
    {i.score && <p class="reckon"><span><b>{i.score}</b> now</span>{i.likely && <span><b>{i.likely}</b> likely when finished</span>}<Sure>Rule of thumb</Sure></p>}
    <p>{[i.who ? `Worn by ${i.who}` : "Nobody wears it", i.suits && `Suits ${i.suits}`, i.left].filter(Boolean).join(". ")}.</p>
    {i.typed && <div class="buttons"><button type="button" class="link" onClick={() => game.act.dropPiece?.(i.typed!)}>Remove</button></div>}
  </>
);

const ArmText = ({ w, kind }: { w: Arm; kind: string }) => <><p class="set-kind">{w.kind ?? kind}</p><h2>{w.name}</h2><p>{w.note}</p></>;

const ThingText = ({ t, need }: { t: Stuff; need?: NeedView }) => (
  <>
    <p class="set-kind">{t.kind ?? "Material"}</p>
    <h2>{t.name}</h2>
    <p class="reckon"><span><b>{num(t.count)}</b> in the bag</span>{need && need.left > 0 && <span><b>{num(need.left)}</b> still missing</span>}</p>
    {need && <p>{need.who?.length ? `For ${need.who.map((w) => w.name).join(", ")}. ` : ""}{need.note}</p>}
  </>
);

/** A drawer shows a few of the things inside it before it is opened. */
export function Drawer({ game, name, count, pics, large, note, open }: { game: Game; name: string; /** How many, or a few words. */ count: number | string; pics: (string | undefined)[]; large?: boolean; note?: string; open: () => void }) {
  // One that can't be had makes room for the next.
  const [gone, lose] = useState<string[]>([]);
  const shown = [...new Set(pics.filter((p) => p !== undefined && !gone.includes(p)))].slice(0, large ? 3 : 1);
  return (
    <button type="button" class={`drawer ${large ? "large" : ""}`} onClick={open}>
      <span class="drawer-text"><strong>{name}</strong><small>{typeof count === "number" ? num(count) : count}{note && `, ${note}`}</small></span>
      <span class="inside" aria-hidden="true">{shown.length ? shown.map((p) => <Picture key={p} of={p} width={large ? 220 : 130} failed={() => lose((g) => [...g, p!])} />) : <Glyph game={game} size={54} />}</span>
    </button>
  );
}

/** One kind of thing in the bag, on its shelves. `row` keeps every shelf to its best ones and lets it be pulled out. */
interface View { title: string; side?: string; back: [string, () => void][]; lede?: string; shelves: Shelf[]; total: number; tabs?: [string, string][]; tab?: string; tune?: boolean; children?: preact.ComponentChildren }

/**
 * The bag opens on its drawers, and each drawer on what is in it. `at` is the way there: "pieces", then "set:…", "slot:…" or a pile,
 * "gear" and "things" with the kind behind the slash.
 */
export function Bag({ game, offer }: PageProps) {
  const { name, bag: b } = game.content;
  const [at, go] = useKept(`${name}/bag`, "");
  const [by, sortBy] = useKept(`${name}/bag-by`, "set");
  const [slot, choose] = useState("");
  const [find, look] = useState("");
  const [many, more] = useState(PAGE);
  if (!b) return null;
  const open = (to: string) => move(() => { go(to); choose(""); look(""); more(PAGE); });
  const cut = at.indexOf("/"), place = cut < 0 ? at : at.slice(0, cut), inside = cut < 0 ? "" : at.slice(cut + 1);
  const arms = `${b.gear}s`, word = find.trim().toLowerCase();
  const fits = (...text: (string | undefined)[]) => text.join(" ").toLowerCase().includes(word);
  const weapons = groups(b.weapons, (w) => w.kind), things = groups(b.things, (t) => t.kind);
  const kinds = [...things.keys()].sort((x, y) => (b.kinds.indexOf(x) + 1 || 99) - (b.kinds.indexOf(y) + 1 || 99));
  const loose = things.size === 1 && things.has(REST);
  const home: [string, () => void] = [b.name, () => open("")];

  const view = (): View | undefined => {
    if (!place) {
      if (!word) return undefined;
      const found: [string, Gem[]][] = [["Materials", b.things.filter((t) => fits(t.name)).map(thingGem)], [arms, b.weapons.filter((w) => fits(w.name, w.note)).map(armGem)], [b.pieces, b.items.filter((i) => fits(i.set, i.who, i.main)).map((i) => pieceGem(i))]];
      return { title: b.name, back: [], total: 0, shelves: found.filter(([, l]) => l.length).map(([k, l]) => ({ name: k, side: num(l.length), items: l.slice(0, many) })) };
    }
    if (place === "things") {
      const list = (things.get(inside) ?? b.things).filter((t) => fits(t.name));
      return { title: loose ? "Materials" : inside || "Materials", back: [home], total: list.length, shelves: [{ name: "", items: list.slice(0, many).map(thingGem) }] };
    }
    if (place === "gear") {
      // All kinds stand below each other, and each can be pulled out.
      const one = weapons.has(inside) && weapons.size > 1;
      const list = (one ? weapons.get(inside)! : b.weapons).filter((w) => fits(w.name, w.note));
      const rows = [...groups(list, (w) => w.kind)].sort(([x], [y]) => Number(x === REST) - Number(y === REST) || x.localeCompare(y));
      return {
        title: one ? inside : arms, side: num(list.length), back: one ? [home, [arms, () => open("gear")]] : [home], total: one || weapons.size < 2 ? list.length : 0,
        shelves: one || weapons.size < 2 ? [{ name: "", items: list.slice(0, many).map(armGem) }] : rows.map(([k, l]) => ({ name: k, side: num(l.length), row: !word, open: () => open(`gear/${k}`), items: l.map(armGem) })),
      };
    }
    const colon = inside.indexOf(":"), key = inside.slice(colon + 1), sort = inside.slice(0, Math.max(0, colon));
    const all = b.items.filter((i) => (!slot || i.slot === slot) && fits(i.set, i.who, i.main, i.suits));
    const some = all.filter((i) => (sort === "set" ? i.set === key : sort === "slot" ? i.slot === key : inside === "worth" ? i.worth : inside === "spare" ? i.spare : true));
    if (inside === "worth") some.sort((x, y) => part(y.likely) - part(x.likely));
    const tabs: [string, string][] = [["set", "By set"], ["slot", "By place"], ["worth", "Worth levelling"], ["spare", "Could go"]];
    const flat = { name: "", items: some.slice(0, many).map((i) => pieceGem(i, inside === "worth")) };
    if (sort) return { title: key, side: num(some.length), back: [home, [b.pieces, () => open("pieces")]], total: some.length, shelves: [flat], tune: true };
    if (inside === "worth" || inside === "spare") return {
      title: b.pieces, side: `${num(some.length)} of ${num(b.items.length)}`, back: [home], tabs, tab: inside, total: some.length, shelves: [flat], tune: true,
      lede: inside === "worth" ? "Nobody wears these yet, and they will probably turn out well. The best chances come first." : "These suit nobody you have, whatever set they wear. Locked and worn ones are never listed. Look twice before you use them up.",
    };
    const sorted = groups(some, (i) => (by === "slot" ? i.slot : i.set));
    return {
      title: b.pieces, side: num(b.items.length), back: [home], tabs, tab: by, total: 0, tune: true,
      shelves: (by === "slot" ? b.slots : b.sets).flatMap((k) => { const l = sorted.get(k); return l ? [{ name: k, side: num(l.length), row: true, open: () => open(`pieces/${by}:${k}`), items: l.map((i) => pieceGem(i)) }] : []; }),
    };
  };
  const v = view();
  const typing = b.type && <TypePiece type={b.type} act={game.act} one={`Type in one of your ${b.pieces.toLowerCase()}`} />;
  const search = <input class="find" type="search" aria-label="Search" placeholder="Search" value={find} onInput={(e) => { look(e.currentTarget.value); more(PAGE); }} />;
  if (v) return <Inside key={place || "found"} {...{ game, v, search, typing, offer, slot, choose, by: (id) => (id === "set" || id === "slot" ? (sortBy(id), open("pieces")) : open(`pieces/${id}`)), rest: () => more(many + PAGE), left: v.total - many }} />;

  const worth = b.items.filter((i) => i.worth).length;
  const empty = !b.items.length && !b.weapons.length && !b.things.length;
  return (
    <>
      <Ground game={game} place="bag" quiet={!empty} />
      <Head title={b.name}>{!empty && search}</Head>
      {offer}
      {empty ? <Nothing game={game} title="Nothing in here yet"><p>Your {b.pieces.toLowerCase()}, weapons and materials appear once a connection has read them{b.type ? ", or you type a piece in below" : ""}.</p>{typing}</Nothing> : <>
        <div class="drawers">
          {b.items.length > 0 && <Drawer game={game} large name={b.pieces} count={b.items.length} note={worth ? `${worth} worth levelling` : undefined} pics={b.sets.map((s) => b.items.find((i) => i.set === s)?.pic)} open={() => open("pieces")} />}
          {b.weapons.length > 0 && <Drawer game={game} large name={arms} count={b.weapons.length} pics={b.weapons.map((w) => w.pic)} open={() => open("gear")} />}
          {loose ? <Drawer game={game} large name="Materials" count={b.things.length} pics={b.things.map((t) => t.pic)} open={() => open(`things/${REST}`)} />
            : kinds.map((k) => <Drawer key={k} game={game} name={k} count={things.get(k)!.length} pics={things.get(k)!.map((t) => t.pic)} open={() => open(`things/${k}`)} />)}
        </div>
        {typing}
        {b.read && <p class="note">{b.read}</p>}
      </>}
    </>
  );
}

/** A drawer pulled out: its things on shelves, and the one that was picked in the clock. */
function Inside({ game, v, search, typing, offer, slot, choose, by, rest, left }: { game: Game; v: View; search: preact.ComponentChildren; typing?: preact.ComponentChildren; offer?: preact.ComponentChildren; slot: string; choose: Dispatch<string>; by: (id: string) => void; rest: () => void; left: number }) {
  const b = game.content.bag!;
  const [at, pick] = usePicked(`${game.content.name}/bag`, v.shelves);
  const piece = b.items.find((i) => pieceId(i) === at?.id), arm = b.weapons.find((w) => armId(w) === at?.id), thing = b.things.find((t) => thingId(t) === at?.id);
  const need = thing && game.content.planner?.groups.flatMap((g) => g.items).find((n) => n.name === thing.name);
  const head = (
    <>
      {v.back.length > 0 && <Crumbs of={v.back} />}
      <Head title={v.title} side={v.side} tabs={v.tabs} at={v.tab} go={by}>
        <div class="tools">{search}{v.tune && !(b.slots.length < 2) && <select class="end" aria-label="Place" value={slot} onChange={(e) => choose(e.currentTarget.value)}><option value="">Every place</option>{b.slots.map((s) => <option key={s} value={s}>{s}</option>)}</select>}</div>
      </Head>
      {offer}
      {v.lede && <p class="lede">{v.lede}</p>}
    </>
  );
  return (
    <>
      <Ground game={game} place="bag" quiet />
      <Case game={game} label={v.title} head={head} shelves={v.shelves} at={at} pick={pick}
        share={piece ? part(piece.score) : arm ? arm.at ?? 1 : need ? thing!.count / Math.max(1, thing!.count + need.left) : 1}
        locket={piece ? <PieceText game={game} i={piece} /> : arm ? <ArmText w={arm} kind={b.gear} /> : thing && <ThingText t={thing} need={need} />}>
        {!at && <p class="note">Nothing in here matches that.</p>}
        {left > 0 && <div class="buttons"><button type="button" class="quiet" onClick={rest}>Show more</button></div>}
        {v.tune && <footer class="shelf-foot">
          <details class="by-hand"><summary>Scored by {b.stats.filter((s) => s.on).map((s) => s.name).join(", ") || "nothing yet"}</summary>
            <p>The number says how close a piece comes to the best one possible for these extra stats. The main stat is up to you.</p>
            <Chips label="Stats that count" items={b.stats} change={(id, on) => game.act.want("", id, on)} />
          </details>
          {typing}
        </footer>}
      </Case>
    </>
  );
}
