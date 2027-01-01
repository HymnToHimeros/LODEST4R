import type { ComponentChildren } from "preact";
import { Case, usePicked, type Shelf } from "./Case";
import { Ground, Nothing } from "./Ground";
import { Amount, Form, Head, Sure, useKept, type PageProps } from "./parts";
import { Picture } from "./Picture";
import type { Game, WorkshopView } from "./types";

interface Room { game: Game; w: WorkshopView; head: ComponentChildren }
type Piece = WorkshopView["make"][number];

const ready = (m: Piece) => m.needs.every((n) => n.have >= n.need);
/** How much of what a piece takes is there. */
const gathered = (m: Piece) => (m.needs.length ? m.needs.reduce((s, n) => s + Math.min(1, n.have / Math.max(1, n.need)), 0) / m.needs.length : 0);
const num = (n: number) => n.toLocaleString("en-GB");

/** What is left to make. The one that was picked shows what it takes. */
function Make({ game, w, head }: Room) {
  const { act } = game;
  const gem = (m: Piece) => ({ id: m.id, name: m.name, pic: m.pic, at: gathered(m), note: m.note });
  const now = w.make.filter(ready), later = w.make.filter((m) => !ready(m));
  const shelves: Shelf[] = [...(now.length ? [{ name: "Ready now", side: `${now.length}`, items: now.map(gem) }] : []), ...(later.length ? [{ name: "Short of something", side: `${later.length}`, items: later.map(gem) }] : [])];
  const [at, pick] = usePicked(`${game.content.name}/make`, shelves), m = w.make.find((x) => x.id === at?.id);
  const below = (
    <>
      {w.stock.length > 0 && <details class="by-hand"><summary>What you have</summary><div class="wallet">{w.stock.map((s) => <Amount key={s.name} id={`stock-${s.name}`} label={s.name} value={s.have} set={(n) => act.own?.("stock", s.name, n)} />)}</div></details>}
      <details class="by-hand" open={!w.make.length}><summary>Add a piece to make</summary>
        <Form id="make" button="Add" fields={[
          { name: "name", label: "Piece", hints: w.known }, { name: "who", label: "For", free: true, hints: w.people },
          ...(w.known.length ? [] : [1, 2, 3].flatMap((i) => [{ name: `need${i}`, label: i === 1 ? "Takes" : "And", free: true as const }, { name: `count${i}`, label: "How many", max: 99999, free: true as const }])),
        ]} send={(v) => act.keep?.("makes", v)} />
        {w.known.length > 0 && <p class="note">What each piece takes is known, so its name is enough.</p>}
      </details>
    </>
  );
  if (!m) return <>{head}<Nothing game={game} title="Nothing to make yet"><p>Add a piece and it lies here with everything it still takes.</p>{below}</Nothing></>;
  return (
    <Case game={game} label={w.name} head={head} shelves={shelves} at={at} pick={pick} share={gathered(m)} locket={
      <>
        <p class="set-kind">{ready(m) ? "Ready now" : "Short of something"}</p>
        <h2>{m.name}</h2>
        <p>{m.note}</p>
        <ul class="needed">{m.needs.map((n) => <li key={n.name} class={n.have < n.need ? "short" : ""}><Picture of={n.pic} width={40} class="tile" /><span>{n.name}</span><b>{num(n.have)}<small>of {num(n.need)}</small></b></li>)}</ul>
        <div class="buttons"><button type="button" class={ready(m) ? "" : "quiet"} onClick={() => act.own?.("workshop", m.id, 1)}>Made it</button>{act.drop && <button type="button" class="link" aria-label={`Take ${m.name} off the list`} onClick={() => act.drop!("makes", m.id)}>Remove</button>}</div>
      </>
    }>
      <div class="shelf-foot">{w.short && <p>{w.short}</p>}{below}</div>
    </Case>
  );
}

/** What is being raised, step by step. */
function Raise({ game, w, head }: Room) {
  const { act } = game;
  const gem = (r: WorkshopView["raise"][number]) => ({ id: r.id, name: r.name, pic: r.pic, at: r.step / r.of, note: r.stat });
  const work = w.raise.filter((r) => r.step < r.of), top = w.raise.filter((r) => r.step >= r.of);
  const shelves: Shelf[] = [...(work.length ? [{ name: "On the way", side: `${work.length}`, items: work.map(gem) }] : []), ...(top.length ? [{ name: "As high as it goes", side: `${top.length}`, items: top.map(gem) }] : [])];
  const [at, pick] = usePicked(`${game.content.name}/raise`, shelves), r = w.raise.find((x) => x.id === at?.id);
  const add = (
    <details class="by-hand" open={!w.raise.length}><summary>Add a piece you are raising</summary>
      <Form id="raise" button="Add" fields={[{ name: "name", label: "Piece", hints: w.known }, { name: "stat", label: "Stat" }, { name: "kind", label: "Kind of stat", of: w.kinds.map((k) => [k, k]) }, { name: "who", label: "For", free: true, hints: w.people }]} send={(v) => act.keep?.("raises", v)} />
    </details>
  );
  if (!r) return <>{head}<Nothing game={game} title="Nothing on the way yet"><p>Add a piece you are raising, and every try is kept here.</p>{add}</Nothing></>;
  return (
    <Case game={game} label="To raise" head={head} shelves={shelves} at={at} pick={pick} share={r.step / r.of} locket={
      <>
        <p class="set-kind">{r.stat}</p>
        <h2>{r.name}</h2>
        <p>{r.note}</p>
        <div class="notches" role="img" aria-label={`${r.step} of ${r.of}`}>{Array.from({ length: r.of }, (_, i) => <i key={i} class={i < r.step ? "on" : ""} />)}</div>
        <p>{r.next}</p>
        {act.drop && <div class="buttons">
          {r.step < r.of && <><button type="button" onClick={() => act.own?.("raise", r.id, 1)}>It worked</button><button type="button" class="quiet" onClick={() => act.own?.("raise", r.id, 0)}>It failed</button></>}
          <button type="button" class="link" aria-label={`Remove ${r.name}`} onClick={() => act.drop!("raises", r.id)}>Remove</button>
        </div>}
      </>
    }>
      <div class="shelf-foot"><p>A failed try brings the next step closer. <Sure>{w.raiseSure}</Sure></p>{add}</div>
    </Case>
  );
}

/** What fits what: every weapon with its wishes, ticked as they come true. */
function Match({ game, w, head }: Room) {
  const { act } = game, all = w.matches!;
  const met = (m: (typeof all.items)[number]) => m.wants.filter((x) => x.have).length / Math.max(1, m.wants.length);
  const gem = (m: (typeof all.items)[number]) => ({ id: m.name, name: m.name, pic: m.pic, at: met(m), note: m.who });
  const open = all.items.filter((m) => met(m) < 1), done = all.items.filter((m) => met(m) >= 1);
  const shelves: Shelf[] = [...(open.length ? [{ name: "Still looking", side: `${open.length}`, items: open.map(gem) }] : []), ...(done.length ? [{ name: "Matched", side: `${done.length}`, items: done.map(gem) }] : [])];
  const [at, pick] = usePicked(`${game.content.name}/match`, shelves), m = all.items.find((x) => x.name === at?.id);
  const add = (
    <details class="by-hand" open={!all.items.length}><summary>Add a weapon by hand</summary>
      <Form id="weapon" button="Add" fields={[{ name: "name", label: "Weapon", hints: all.known }, { name: "who", label: "For", free: true, hints: w.people }, ...(all.known.length ? [] : [1, 2, 3].map((i) => ({ name: `want${i}`, label: i === 1 ? "Wants" : "And", free: true as const })))]} send={(v) => act.keep?.("weapons", v)} />
    </details>
  );
  if (!m) return <>{head}<Nothing game={game} title="No weapon here yet"><p>{all.note}</p>{add}</Nothing></>;
  return (
    <Case game={game} label={all.name} head={head} shelves={shelves} at={at} pick={pick} share={met(m)} locket={
      <>
        <p class="set-kind">{m.who}</p>
        <h2>{m.name}</h2>
        <p>{m.where}</p>
        <ul class="hopes">{m.wants.map((x) => <li key={x.name}><button type="button" class="tick" aria-pressed={x.have} onClick={() => act.own?.("trait", `${m.name}/${x.name}`, x.have ? 0 : 1)}><i style={{ "--at": x.have ? 1 : 0 }} /><span>{x.name}</span></button></li>)}</ul>
        {m.typed && <div class="buttons"><button type="button" class="link" onClick={() => act.drop?.("weapons", m.id!)}>Remove</button></div>}
      </>
    }>
      <div class="shelf-foot"><p>{all.note} <Sure>{all.sure}</Sure></p>{add}</div>
    </Case>
  );
}

/** Gear that is made, not found: what is left to make, what is left to raise, and what fits. */
export function Workshop({ game, offer }: PageProps) {
  const { name, workshop: w } = game.content;
  const [view, show] = useKept(`${name}/workshop`, "make");
  if (!w) return null;
  const Here = view === "raise" ? Raise : view === "match" && w.matches ? Match : Make;
  return (
    <>
      <Ground game={game} place="workshop" quiet />
      <Here key={view} game={game} w={w} head={<><Head title={w.name} tabs={[["make", "To make"], ["raise", "To raise"], ...(w.matches ? [["match", w.matches.name] as [string, string]] : [])]} at={view} go={show} />{offer}</>} />
    </>
  );
}
