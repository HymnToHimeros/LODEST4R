import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { Drawer } from "./Bag";
import { Case } from "./Case";
import { About, Coins, Coming, Line, Tiles } from "./Gives";
import { Ground, Nothing } from "./Ground";
import { move } from "./move";
import { Crumbs, Head, keep, Sure, useKept, type PageProps } from "./parts";
import { Picture } from "./Picture";
import type { Game, Gotten, LongListName, PaySource, PayView } from "./types";

// What pays, and how much. What one version gives lies round the clock as a ring of arcs, one for each source,
// and everything there is only once waits in folders, to be ticked off.

const NAMES: Record<LongListName, string> = { achievements: "Achievements", quests: "Quests", shops: "Shops", events: "Events" };
const PAGE = 40;
const num = (n: number) => n.toLocaleString("en-GB");
/** An amount is exact where nothing else is said. */
const often = (p: PayView, where?: string) => [where ?? p.often, p.sure !== "Exact" && (where ?? p.often ? p.sure.toLowerCase() : p.sure)].filter(Boolean).join(", ");

const R = 112, GAP = 3;
const spot = (deg: number, r: number) => [r * Math.sin((deg * Math.PI) / 180), -r * Math.cos((deg * Math.PI) / 180)].map((n) => n.toFixed(2)).join(" ");
/** Every source is an arc as long as its part of the whole. The list beside it says the same in words. */
function Bezel({ of, at, pick }: { of: PaySource[]; at?: string; pick: (id: string) => void }) {
  const all = of.filter((s) => s.share > 0), room = 360 - all.length * GAP;
  let from = GAP / 2;
  return (
    <svg class={`bezel ${at ? "one-of-them" : ""}`} viewBox="-120 -120 240 240" aria-hidden="true">{all.map((s) => {
      const a = from, b = from + Math.max(0.6, s.share * room);
      from += s.share * room + GAP;
      return <path key={s.id} class={s.id === at ? "on" : ""} d={`M${spot(a, R)}A${R} ${R} 0 ${b - a > 180 ? 1 : 0} 1 ${spot(b, R)}`} onClick={() => pick(s.id)}><title>{s.name}</title></path>;
    })}</svg>
  );
}

/** "15 wishes", with the number large. */
const Large = ({ game, of, and }: { game: Game; of: string; and?: string }) => {
  const [, n, unit] = /^([\d,]+) (.*)$/.exec(of) ?? [], { Mark } = game.skin;
  return n ? <><b class={n.length > 4 ? "long" : ""}>{n}</b><span>{unit}{and && ` ${and}`}</span></> : <><i class="pin"><Mark /></i>{of && <span>{of}</span>}</>;
};
/** Its first gift, where there is a picture of it. */
const Shown = ({ game, p }: { game: Game; p: PayView }) => { const g = p.gives.find((x) => x.pic || x.sign), pic = g?.pic ?? game.content.signs?.[g?.sign ?? ""]; return pic ? <Picture key={pic} of={pic} width={160} /> : <Large game={game} of="" />; };

/** What is ticked: the thing by itself, or the part of a long list it stands for. */
const gottenOf = (p: PayView, from?: { list: LongListName; part: string }): Gotten => (p.each ? { ...p.each, pulls: p.pulls } : { id: p.id, ...from, pulls: p.pulls });
function Got({ game, what, name, word }: { game: Game; what: Gotten; name: string; word?: boolean }) {
  const { gotIt, hasGot } = game.act, on = hasGot?.(what) ?? false;
  return gotIt ? <button type="button" class="tick lone" aria-pressed={on} title={on ? "Not done after all" : "Done"} aria-label={`${name}: ${on ? "not done after all" : "done"}`} onClick={() => gotIt(what, !on)}><i style={{ "--at": 0 }} />{word && <span>{on ? "Done" : "Done with it?"}</span>}</button> : null;
}

type From = { list: LongListName; part: string };
/** Lines of things that pay, with a tick for what is there only once. */
function Pays({ game, of, at, pick, from, thing, under }: { /** What the heading above them says already. */ under?: string; game: Game; of: PayView[]; at?: string; pick: (id: string) => void; from?: From; thing?: boolean }) {
  return <ul class="lines-of">{of.map((p) => { const what = gottenOf(p, from); return (
    <Line key={p.id} game={game} id={p.id} name={p.name} note={from ? [p.how, p.sure !== "Exact" && p.sure.toLowerCase()].filter(Boolean).join(". ") : often(p, p.often === under ? "" : undefined)} gives={thing ? p.costs ?? [] : p.gives} thing={thing} pic={p.gives[0]?.pic} here={p.id === at} pick={pick} mark={p.once && game.act.hasGot?.(what)}>
      {p.once && <Got game={game} what={what} name={p.name} />}
    </Line>
  ); })}</ul>;
}

const Shelves = ({ of, ...rest }: { of: { name: string; items: PayView[] }[]; game: Game; at?: string; pick: (id: string) => void }) => <>{of.map((s) => <section class="event-shelf" key={s.name}>{s.name && <h2>{s.name}</h2>}<Pays of={s.items} under={s.items.every((p) => p.often === "Once") ? "Once" : s.name} {...rest} /></section>)}</>;

/** What is said about one of them under the clock. */
function Told({ game, p, source, from, open, each }: { game: Game; p: PayView; source?: PaySource; from?: From; open: () => void; each?: () => void }) {
  return (
    <>
      <p class="set-kind">{from?.part || p.often}</p>
      <h2>{p.name}</h2>
      <Tiles game={game} of={p.gives} sure={p.sure} />
      {p.costs && <p class="for-that">for <Coins game={game} of={p.costs} most={3} /></p>}
      {source && source.money && <p>In one version {source.money}. <Sure>{source.sure}</Sure></p>}
      <div class="buttons">{p.once && <Got game={game} what={gottenOf(p, from)} name={p.name} word />}{each && <button type="button" class="quiet" onClick={each}>One by one</button>}<button type="button" class={each ? "link" : "quiet"} onClick={open}>Everything about it</button></div>
    </>
  );
}

const Given = ({ game, p, back }: { game: Game; p: PayView; back: [string, () => void][] }) => {
  const long = p.steps && !p.parts ? game.act.steps?.(p.id, "steps") : undefined;
  return <><Ground game={game} place="pulls" /><div class="locket-free"><About game={game} back={back} title={p.name} face={<Shown game={game} p={p} />} share={1} say={p.money || p.other} facts={p.often && `${p.often}.`} gives={p.gives} costs={p.costs} how={p.how} needs={p.needs} steps={p.parts ?? long?.parts} asking={long} known={p} /></div></>;
};

/** One of the long lists: first its parts, then everything in one of them. */
function Long({ game, name, part, go, back, show }: { game: Game; name: LongListName; part?: string; go: (part?: string) => void; back: [string, () => void][]; show: (p: PayView) => void }) {
  const [at, pick] = useState(""), [find, look] = useState(""), [many, more] = useState(PAGE);
  const list = game.act.list?.(name) ?? { state: "none" as const, why: "", parts: [] }, word = find.trim().toLowerCase(), shop = name === "shops";
  const here = part === undefined ? (list.parts.length === 1 ? list.parts[0] : undefined) : list.parts.find((p) => p.name === part);
  const fits = (p: PayView) => [p.name, ...p.gives.map((g) => g.name)].join(" ").toLowerCase().includes(word);
  const items = (word ? (here ? [here] : list.parts) : here ? [here] : []).flatMap((p) => p.items.filter((x) => !word || fits(x)).map((x) => ({ x, from: { list: name, part: p.name } })));
  const one = items.find((i) => i.x.id === at) ?? items[0], all: Gotten | undefined = here && !shop ? { list: name, part: here.name, pulls: here.pulls } : undefined;
  const total = list.parts.reduce((n, p) => n + p.items.length, 0), title = here?.name || NAMES[name], up: [string, () => void][] = here && list.parts.length > 1 ? [...back, [NAMES[name], () => go(undefined)]] : back;
  return (
    <>
      <Ground game={game} quiet />
      <Case game={game} label={title} shelves={[]} at={one?.x ?? (list.parts.length ? { id: "", name: NAMES[name] } : undefined)} pick={pick} share={1} face={one ? <Shown game={game} p={one.x} /> : <><b class="long">{num(total)}</b><span>{shop ? "offers" : "in all"}</span></>}
        locket={!one ? <p>{shop ? "Every shop, with what each thing costs." : `Every one of them, in ${list.parts.length} parts.`}</p> : <Told game={game} p={one.x} from={one.from} open={() => show(one.x)} />} head={
          <>
            <Crumbs of={up} />
            <Head title={title} side={here ? num(here.items.length) : undefined}><div class="tools at-side"><input class="find" type="search" aria-label="Search" placeholder="Search" value={find} onInput={(e) => { look(e.currentTarget.value); more(PAGE); }} /></div></Head>
            {here?.money && <p class="say"><strong>{here.money}</strong> in all. <Sure>Estimated</Sure></p>}
          </>
        }>
        <Coming game={game} of={list} />
        {all && <div class="whole-part"><Got game={game} what={all} name={title} /><p>All of these are done</p></div>}
        {!here && !word
          ? <ul class="lines-of">{list.parts.map((p) => <li key={p.name}><button type="button" class="line-of" onClick={() => move(() => go(p.name))}><span class="what"><strong>{p.name || "Everything else"}</strong><small>{num(p.items.length)} {shop ? (p.items.length === 1 ? "offer" : "offers") : p.items.length === 1 ? "entry" : "entries"}{game.act.hasGot?.({ list: name, part: p.name, pulls: 0 }) ? ", all done" : ""}</small></span>{p.money && <span class="sum">{p.money}</span>}</button></li>)}</ul>
          : <ul class="lines-of">{items.slice(0, many).map(({ x, from }) => { const what = gottenOf(x, from); return <Line key={`${from.part}/${x.id}`} game={game} id={x.id} name={x.name} note={[word && !here ? from.part : "", !shop && x.how, x.sure !== "Exact" && x.sure].filter(Boolean).join(". ")} gives={shop ? x.costs ?? [] : x.gives} thing={shop} pic={x.gives[0]?.pic} here={one?.x.id === x.id} pick={pick} mark={x.once && game.act.hasGot?.(what)}>{x.once && <Got game={game} what={what} name={x.name} />}</Line>; })}</ul>}
        {word && !items.length && list.state === "here" && <p class="note">Nothing in here has that in its name or gives it.</p>}
        {items.length > many && <div class="buttons"><button type="button" class="quiet" onClick={() => more(many + 60)}>Show more</button></div>}
      </Case>
    </>
  );
}

interface Room { id: string; name: string; note: string; of: () => ComponentChildren; items: PayView[] }

/**
 * What the game gives, and for what. `at` is the way into it: "" for the page itself, "once/story" for a folder,
 * "list/quests" for a long list, and "list/quests/World Quests" for a part of one.
 */
export function Rewards({ game, go, offer }: PageProps) {
  const { name, rewards: r } = game.content, { act } = game;
  const [at, to] = useKept(`${name}/rewards`, "");
  const [room, enter] = useKept(`${name}/rewards-room`, "again");
  const [one, pick] = useKept(`${name}/reward`, "");
  const [find, look] = useState("");
  const [about, tell] = useState<PayView | undefined>();
  if (!r) return null;
  const open = (path: string) => move(() => { to(path); pick(""); }), show = (p?: PayView) => move(() => tell(p)), home: [string, () => void] = ["Rewards", () => open("")];
  const [kind, which, ...rest] = at.split("/"), part = rest.length ? rest.join("/") : undefined, folder = kind === "once" ? r.once.find((f) => f.id === which) : undefined;
  const around: [string, () => void][] = folder ? [home, [folder.name, () => undefined]] : [home];
  if (about) return <Given game={game} p={about} back={[[around.at(-1)![0], () => show()]]} />;
  if (kind === "list" && which && act.list) return <Long key={at} game={game} name={which as LongListName} part={part} go={(p) => open(`list/${which}${p === undefined ? "" : `/${p}`}`)} back={[home]} show={show} />;
  const eachOf = (p: PayView) => (p.each && act.list ? () => open(`list/${p.each!.list}${p.each!.part === undefined ? "" : `/${p.each!.part}`}`) : undefined);

  if (folder) {
    const items = folder.shelves.flatMap((s) => s.items), p = items.find((x) => x.id === one) ?? items[0];
    return (
      <>
        <Ground game={game} quiet />
        <Case game={game} label={folder.name} shelves={[]} at={p} pick={pick} share={folder.got} face={p && <Shown game={game} p={p} />} locket={p && <Told game={game} p={p} open={() => show(p)} each={eachOf(p)} />} head={
          <><Crumbs of={[home]} /><Head title={folder.name} />{folder.pulls && <p class="say"><strong>{folder.money}</strong>, about {folder.pulls}. <Sure>Estimated</Sure></p>}{folder.has && <p class="lede">{folder.has}.</p>}</>
        }><Shelves game={game} of={folder.shelves} at={p?.id} pick={pick} /></Case>
      </>
    );
  }

  const v = r.version, shelved = (of: { items: PayView[] }[]) => of.flatMap((s) => s.items), events = v.sources.find((s) => s.page === "events");
  const rooms: Room[] = [
    ...(r.again.length ? [{ id: "again", name: "Again and again", note: v.pulls ? `${v.pulls} a version` : "", items: shelved(r.again), of: () => <>
      {events && <section class="event-shelf"><h2>Events</h2><ul class="lines-of"><li><button type="button" class="line-of" data-id="events" aria-current={one === "events" ? "true" : undefined} onClick={() => pick("events")}><span class="what"><strong>In this version so far</strong><small>{events.sure}</small></span><span class="sum">{events.money}</span></button></li></ul></section>}
      <Shelves game={game} of={r.again} at={one} pick={(id) => pick(id === one ? "" : id)} />
    </> }] : []),
    ...(r.once.length ? [{ id: "once", name: "Only once", note: r.whole.pulls ? `${r.whole.pulls} in all` : "", items: [], of: () => <div class="drawers">{r.once.map((f) => <Drawer key={f.id} game={game} name={f.name} count={f.pulls || f.money} note={/^\d/.test(f.note) ? f.note : undefined} pics={f.pics} open={() => open(`once/${f.id}`)} />)}</div> }] : []),
    ...(r.stamina.length ? [{ id: "stamina", name: `For ${game.content.energies[0]?.name ?? "stamina"}`, note: "What a run gives", items: shelved(r.stamina), of: () => <Shelves game={game} of={r.stamina} at={one} pick={pick} /> }] : []),
    ...(r.passes.length ? [{ id: "passes", name: "Paid", note: "Passes and packs", items: shelved(r.passes), of: () => <Shelves game={game} of={r.passes} at={one} pick={pick} /> }] : []),
  ];
  if (!rooms.length) return <><Ground game={game} quiet /><Head title="Rewards" />{offer}<Nothing game={game} title="Nothing here yet"><p>{r.read}</p></Nothing></>;

  const word = find.trim(), found = word.length > 1 ? act.whatGives?.(word) : undefined, here = rooms.find((x) => x.id === room) ?? rooms[0]!;
  const p = found ? found.items.find((f) => f.pay.id === one)?.pay ?? found.items[0]?.pay : here.items.find((x) => x.id === one) ?? (here.id === "passes" || here.id === "stamina" ? here.items[0] : undefined), source = found || here.id !== "again" ? undefined : v.sources.find((s) => s.id === one);
  const ring = !found && here.id === "again", once = !found && here.id === "once";
  const face = source ? <Large game={game} of={source.pulls} /> : p ? <Shown game={game} p={p} /> : once ? <><b>{Math.round(r.whole.got * 100)}%</b><span>ticked off</span></> : <Large game={game} of={v.pulls} />;
  const locket = source?.page ? <><p class="set-kind">{v.name && `Version ${v.name}`}</p><h2>{source.name}</h2><p>{source.money}. <Sure>{source.sure}</Sure></p><div class="buttons"><button type="button" class="quiet" onClick={() => { keep(`${name}/event-open`, ""); move(() => go("events")); }}>See the events</button></div></>
    : p ? <Told game={game} p={found ? { ...p, once: false } : p} source={source} open={() => show(p)} each={eachOf(p)} />
      : once ? <><h2>{r.whole.pulls} in all</h2><Sure>Estimated</Sure><p>{r.whole.has ? `${r.whole.has}.` : "Tick off what you have done, and the clock fills up."}</p></>
        : <><h2>{v.name ? `Version ${v.name}` : "One version"}</h2><p>This is what its {v.days} give to everybody who does everything that comes round, without paying.</p><Sure>{v.sure}</Sure></>;
  return (
    <>
      <Ground game={game} quiet />
      <Case game={game} label="Rewards" shelves={[]} at={{ id: p?.id ?? source?.id ?? here.id, name: p?.name ?? here.name }} pick={pick} share={once ? r.whole.got : source ? source.share : 1} face={face} round={ring && <Bezel of={v.sources} at={source?.id} pick={(id) => pick(id === one ? "" : id)} />} locket={locket} head={
        <>
          <Head title="Rewards">{act.whatGives && <div class="tools at-side"><input class="find" type="search" aria-label="What gives something" placeholder="What gives …" value={find} onInput={(e) => look(e.currentTarget.value)} /></div>}</Head>
          {offer}
          {!found && <div class="doors" role="group" aria-label="Rewards">{[...rooms.slice(0, 2), ...(r.shops !== undefined && act.list ? [undefined] : []), ...rooms.slice(2)].map((x) => x ? <button key={x.id} type="button" aria-pressed={x === here} onClick={() => move(() => { enter(x.id); pick(""); })}><strong>{x.name}</strong><small>{x.note}</small></button> : <button key="shops" type="button" aria-pressed={false} onClick={() => open("list/shops")}><strong>Shops</strong><small>{num(r.shops!)} offers</small></button>)}</div>}
        </>
      }>
        {found ? (
          <div class="room-of">
            {found.items.length > 0 ? <p class="lede">{found.total === 1 ? "One thing" : `${num(found.total)} things`}{found.total > found.items.length && `, the first ${found.items.length} of them`}.</p> : <p class="note">{found.asking ? "Looking through the long lists." : "Nothing has that in its name or gives it."}</p>}
            <ul class="lines-of">{found.items.map((f) => <Line key={`${f.where}/${f.pay.id}`} game={game} id={f.pay.id} name={f.pay.name} note={often(f.pay, f.where)} gives={f.gives ? [f.gives] : f.pay.gives} here={p?.id === f.pay.id} pick={pick} />)}</ul>
          </div>
        ) : <div class="room-of" key={here.id}>{here.of()}</div>}
        <footer class="shelf-foot"><p class="note">{r.read} An amount is exact where nothing else stands beside it.</p></footer>
      </Case>
    </>
  );
}
