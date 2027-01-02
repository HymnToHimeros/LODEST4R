import { useContext, useEffect, useState } from "preact/hooks";
import { Case } from "./Case";
import { About, Coins, Coming, Line, Tiles } from "./Gives";
import { Ground, Nothing } from "./Ground";
import { move } from "./move";
import { Form, Glyph, Head, Sure, Token, useKept, type PageProps } from "./parts";
import { Picture } from "./Picture";
import { ToolsHere } from "./Prints";
import type { EventView, Game, PayView } from "./types";

// What goes on in a game. The makers paint a picture for nearly every event, so those are the page, and how long one still lasts stands on the clock beside them.

/** How wide each picture is for its height. Known from the second look on, so nothing moves once it was seen. */
const shapes = new Map<string, number>();
/** Most of them are about this shape. */
const USUAL = 2.77, WIDTH = 520;

/** Few days are left for it. */
const soon = (x: EventView) => !x.left.startsWith("begins") && (/^(hour|minute)/.test(x.big[1]) || (/^day/.test(x.big[1]) && Number(x.big[0]) <= 3));
/** An amount is exact where nothing else is said. */
const doubt = (x: { sure: string }) => (x.sure === "Exact" ? "" : x.sure);

/** A card is at least so much wider than high. What its maker drew taller is cut there, and whole on its own page. */
const FLAT = 1.6;
/** The maker's picture with its name painted in. Without one, a few of the things it gives lie there. */
function Painted({ game, e, shape }: { game: Game; e: EventView; shape: number }) {
  const { Mark } = game.skin;
  const [wide, set] = useState(() => shapes.get(e.pic ?? "") ?? 0), [lost, lose] = useState(false), things = e.gives.filter((g) => g.pic || g.sign).slice(0, 3);
  return (
    <span class={`painted ${e.pic && !lost ? "" : "laid-out"}`} style={{ "--wide": Math.max(FLAT, wide || shape), "--at": e.gone }}>
      {e.pic && !lost
        ? <Picture of={e.pic} width={WIDTH} height={0} failed={() => lose(true)} ready={async (img) => { const w = img.naturalWidth / Math.max(1, img.naturalHeight); shapes.set(e.pic!, w); set(w); }} />
        : things.length ? things.map((g) => (g.sign ? <Glyph key={g.name} game={game} of={g.sign} size={52} /> : <Picture key={g.name} of={g.pic} width={96} />)) : <i class="pin"><Mark /></i>}
    </span>
  );
}

const Poster = ({ game, e, shape, here, pick }: { game: Game; e: EventView; shape: number; here: boolean; pick: (id: string) => void }) => (
  <li>
    <button type="button" class="poster-of" data-id={e.id} aria-current={here ? "true" : undefined} onClick={() => pick(e.id)}>
      <Painted game={game} e={e} shape={shape} />
      <strong>{e.name}</strong>
      <span class="in-short"><small class={soon(e) ? "soon" : ""}>{e.left}</small>{e.money && <Coins game={game} of={e.gives} />}</span>
      {e.money && doubt(e) && <Sure>{e.sure}</Sure>}
    </button>
  </li>
);

/** What nobody painted a picture of is told in lines. */
const Lined = ({ game, e, here, pick }: { game: Game; e: EventView; here: boolean; pick: (id: string) => void }) => (
  <Line game={game} id={e.id} name={e.name} here={here} pick={pick} mark={Boolean(e.done)} gives={e.money ? e.gives : []} note={<><span class={soon(e) ? "soon" : ""}>{e.left}</span>{e.money && doubt(e) && `, ${e.sure.toLowerCase()}`}</>} />
);

function Shelf({ game, name, side, items, at, pick }: { game: Game; name: string; side?: string; items: EventView[]; at?: string; pick: (id: string) => void }) {
  // A game's pictures mostly have the same shape, so one that isn't there yet keeps the place of the others.
  const known = items.flatMap((x) => shapes.get(x.pic ?? "") ?? []).sort((a, b) => a - b), shape = known[Math.floor(known.length / 2)] ?? USUAL;
  const One = items.some((x) => x.pic) ? Poster : Lined;
  return (
    <section class="event-shelf" aria-label={name}>
      <h2>{name}{side && <small>{side}</small>}</h2>
      <ul class={One === Poster ? "posters-of" : "lines-of"}>{items.map((e) => <One key={e.id} game={game} e={e} shape={shape} here={e.id === at} pick={pick} />)}</ul>
    </section>
  );
}

/** Whom a banner is for. */
const Who = ({ game, of }: { game: Game; of: NonNullable<EventView["who"]> }) => <ul class="who-of">{of.map((w) => <li key={w.name}><Token game={game} of={w.face} size={64} /><span>{w.name}</span></li>)}</ul>;

/** What can be done about an event: say that it is done, put what it gave to the savings, or take out what was typed in. */
function Doing({ game, e }: { game: Game; e: EventView }) {
  const { act } = game;
  return (
    <>
      {e.ticks && act.finish && (e.done === "account" ? <p>Your account says it is done.</p> : <button type="button" class="tick lone" aria-pressed={Boolean(e.done)} onClick={() => act.finish!([e.id], !e.done)}><i style={{ "--at": 0 }} /><span>{e.done ? "Done" : "Done with it?"}</span></button>)}
      {e.adds && act.addEvent && <button type="button" class="link" onClick={() => act.addEvent!(e.id, e.adds === "can")}>{e.adds === "can" ? `Add ${e.money} to my savings` : "Take it out of my savings again"}</button>}
      {e.typed && <button type="button" class="link" onClick={() => act.drop?.("events", e.id)}>Remove</button>}
    </>
  );
}

const Said = ({ game, e, open }: { game: Game; e: EventView; open: () => void }) => (
  <>
    <p class="set-kind">{e.kind}</p>
    <h2>{e.name}</h2>
    {e.days && <p>{e.days}</p>}
    {e.who ? <Who game={game} of={e.who} /> : e.gives.length > 0 ? <Tiles game={game} of={e.gives} sure={e.sure} /> : e.ticks && <p>Nobody says what it gives.</p>}
    <div class="buttons"><Doing game={game} e={e} /><button type="button" class="quiet" onClick={open}>Everything about it</button></div>
  </>
);

/** The days that are left, or the sign of the game where nobody counts them. */
const Left = ({ game, e }: { game: Game; e: EventView }) => { const { Mark } = game.skin; return e.big[0] ? <><b>{e.big[0]}</b><span>{e.big[1]}</span></> : <><i class="pin"><Mark /></i><span>{e.big[1]}</span></>; };

function Whole({ game, e, back }: { game: Game; e: EventView; back: () => void }) {
  const { openPage } = useContext(ToolsHere), long = e.tasks && !e.parts ? game.act.steps?.(e.tasks, "events") : undefined;
  return (
    <About game={game} back={[["Events", back]]} title={e.name} face={<Left game={game} e={e} />} share={e.gone} say={e.money ? `${e.money} to earn` : undefined} facts={[e.kind === "Event" ? "" : `${e.kind}.`, e.days].filter(Boolean).join(" ")}
      picture={e.pic && <Picture of={e.pic} width={1000} height={0} class="painted-large" />} gives={e.gives} how={e.how} needs={e.needs} steps={e.parts ?? long?.parts} asking={long} known={e}
      who={e.who && <section><h2>{e.who.length > 1 ? "Whom it is for" : "For"}</h2><Who game={game} of={e.who} />{e.also && <p class="soft">More often than usual: {e.also}</p>}</section>}>
      <Doing game={game} e={e} />
      {openPage && e.page && <button type="button" class="quiet" onClick={() => openPage(e.page!)}>Open its page</button>}
    </About>
  );
}

/** All the events there ever were, as far as the game's own tables remember them. */
function Earlier({ game, now, at, pick, seen }: { game: Game; /** The names of those that are on the other shelves. */ now: string[]; at: string; pick: (id: string) => void; seen: (all: PayView[]) => void }) {
  const [find, look] = useState(""), [many, more] = useState(40);
  const long = game.act.list?.("events") ?? { state: "none" as const, why: "", parts: [] }, word = find.trim().toLowerCase();
  const all = long.parts.flatMap((p) => p.items.map((x) => ({ x, part: p.name }))).filter(({ x }) => !now.includes(x.name.toLowerCase())), some = word ? all.filter(({ x }) => [x.name, ...x.gives.map((g) => g.name)].join(" ").toLowerCase().includes(word)) : all;
  useEffect(() => seen(all.map((a) => a.x)), [long.parts]);
  return (
    <>
      <Coming game={game} of={long} />
      {all.length > 0 && <div class="tools with-count"><input class="find" type="search" aria-label="Search earlier events" placeholder="A name, or what it gave" value={find} onInput={(e) => { look(e.currentTarget.value); more(40); }} /><small>{some.length === 1 ? "One event" : `${some.length} events`}</small></div>}
      <ul class="lines-of">{some.slice(0, many).map(({ x, part }) => <Line key={x.id} game={game} id={x.id} name={x.name} note={[part, doubt(x)].filter(Boolean).join(", ")} gives={x.gives} here={x.id === at} pick={pick} />)}</ul>
      {word && !some.length && <p class="note">No earlier event has that in its name or gives it.</p>}
      {some.length > many && <div class="buttons"><button type="button" class="quiet" onClick={() => more(many + 60)}>Show more</button></div>}
    </>
  );
}

/** What runs now, what is coming, and what each of them gives. */
export function Events({ game, offer }: PageProps) {
  const { name, events: e } = game.content, { act } = game;
  const [room, enter] = useKept(`${name}/events`, "now");
  const [at, pick] = useKept(`${name}/event`, "");
  const [open, show] = useKept(`${name}/event-open`, "");
  const [past, remember] = useState<PayView[]>([]);
  if (!e) return null;
  const every = [...e.rooms.flatMap((r) => r.shelves.flatMap((s) => s.items)), ...e.done], one = every.find((x) => x.id === open);
  const to = (id: string) => move(() => show(id)), close = () => move(() => show(""));
  if (one) return <><Ground game={game} place="today" quiet={Boolean(one.pic)} /><Whole game={game} e={one} back={close} /></>;
  const gone = open && past.find((x) => x.id === open);
  if (gone) return <><Ground game={game} place="today" /><Former game={game} x={gone} back={close} /></>;

  const typing = act.keep && (
    <details class="by-hand"><summary>Type in an event yourself</summary>
      <p>What you type in always counts, also where the server says something else.</p>
      <Form id="event" button="Add" fields={[{ name: "name", label: "Event" }, { name: "until", label: "Its last day", date: true, free: true }, { name: "amount", label: "What it gives to pull with", max: 99999, free: true }, { name: "note", label: "Note", free: true }]} send={(v) => act.keep!("events", v)} />
    </details>
  );
  const doors = [...e.rooms, ...(e.earlier && act.list ? [{ id: "earlier", name: "Earlier", note: "What each of them gave", shelves: [] }] : [])], here = doors.find((r) => r.id === room) ?? doors[0]!;
  const empty = e.rooms.every((r) => !r.shelves.length) && !e.done.length;
  if (empty && !e.earlier) return <><Ground game={game} quiet /><Head title="Events" />{offer}<Nothing game={game} title="No events yet"><p>{e.read}</p>{typing}</Nothing></>;

  const items = here.shelves.flatMap((s) => s.items), mine = [...items, ...(here.id === "now" ? e.done : [])].find((x) => x.id === at) ?? (here.id === "now" ? items.find((x) => x.money) : undefined) ?? items[0], former = here.id === "earlier" ? past.find((x) => x.id === at) ?? past[0] : undefined;
  const locket = former ? <Given game={game} x={former} open={() => to(former.id)} /> : mine && <Said game={game} e={mine} open={() => to(mine.id)} />;
  return (
    <>
      <Ground game={game} quiet />
      <Case game={game} label="Events" shelves={[]} pick={pick} share={former ? 1 : mine?.gone ?? 0} at={former ?? mine} face={former ? <i class="pin"><game.skin.Mark /></i> : mine && <Left game={game} e={mine} />} locket={locket} head={
        <>
          <Head title="Events" />
          {offer}
          <p class="say">{e.left.money ? <><strong>{e.left.money}</strong> still to earn{e.left.pulls && `, about ${e.left.pulls}`}. <Sure>Estimated</Sure></> : e.rooms[0]?.note === "All done" ? "You are done with everything that runs now." : "Nobody puts a number on what runs now."}</p>
          <div class="doors" role="group" aria-label="Events">{doors.map((r) => <button key={r.id} type="button" aria-pressed={r === here} onClick={() => move(() => enter(r.id))}><strong>{r.name}</strong><small>{r.note}</small></button>)}</div>
        </>
      }>
        <div class="room-of" key={here.id}>
          {here.id === "earlier" ? <Earlier game={game} now={every.map((x) => x.name.toLowerCase())} at={former?.id ?? ""} pick={pick} seen={remember} /> : here.shelves.map((s) => <Shelf key={s.name} game={game} name={s.name} side={s.side} items={s.items} at={mine?.id} pick={pick} />)}
          {here.id === "now" && !here.shelves.length && <p class="note">{e.done.length ? "Nothing is left to do in any of them." : "Nothing runs that anybody knows of."}</p>}
        </div>
        <footer class="shelf-foot">
          {here.id === "now" && e.done.length > 0 && <details class="by-hand"><summary>Done, {e.done.length}</summary><ul class="lines-of">{e.done.map((x) => <Lined key={x.id} game={game} e={x} here={x.id === mine?.id} pick={pick} />)}</ul></details>}
          {typing}
          <p class="note">{e.read} An amount is exact where nothing else stands beside it.</p>
        </footer>
      </Case>
    </>
  );
}

const Given = ({ game, x, open }: { game: Game; x: PayView; open: () => void }) => (
  <><p class="set-kind">Earlier event</p><h2>{x.name}</h2><Tiles game={game} of={x.gives} sure={x.sure} /><div class="buttons"><button type="button" class="quiet" onClick={open}>Everything about it</button></div></>
);
const Former = ({ game, x, back }: { game: Game; x: PayView; back: () => void }) => (
  <About game={game} back={[["Events", back]]} title={x.name} face={<i class="pin"><game.skin.Mark /></i>} share={1} say={x.money ? `It gave ${x.money}` : undefined} facts="An earlier event" gives={x.gives} how={x.how} needs={x.needs} steps={x.parts} known={x} />
);
