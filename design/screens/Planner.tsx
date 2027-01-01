
import { useState } from "preact/hooks";
import { coverOf } from "./art";
import { Ground, Hall } from "./Ground";
import { move } from "./move";
import { an, Sure, TypeIn, useKept, type PageProps } from "./parts";
import { Picture } from "./Picture";
import type { Game, NeedView, Planner as Data } from "./types";

/** Whoever something is for: their faces, or their names where there is no picture. */
function For({ who }: { who: NonNullable<NeedView["who"]> }) {
  const faces = who.filter((w) => w.face);
  return <span class="for" title={who.map((w) => w.name).join(", ")} aria-label={`For ${who.map((w) => w.name).join(", ")}`} role="img">{faces.slice(0, 3).map((w) => <Picture key={w.name} of={w.face} width={34} class="round" />)}{who.length > 3 && <small>+{who.length - 3}</small>}</span>;
}

/** Things to farm, each with its picture, where it comes from and how much is still missing. One typed in by hand can be counted down here. */
export function Needs({ game, items }: { game: Game; items: NeedView[] }) {
  const [counting, count] = useState("");
  return (
    <ul class="stuff">
      {items.map((n) => {
        const seen = n.who?.some((w) => w.face);
        const names = !seen && n.who?.length ? `for ${n.who.map((w) => w.name).join(", ")}` : "";
        return (
          <li key={n.id}>
            <i class="token">{n.pic ? <Picture of={n.pic} width={64} /> : <span class="pin"><game.skin.Mark /></span>}</i>
            <p><strong>{n.name}</strong><small>{[n.note, names, n.cost].filter(Boolean).join(", ")}</small></p>
            {seen && <For who={n.who!} />}
            {n.typed ? <button type="button" class="quiet" aria-label={`Got some ${n.name}, ${n.left} left`} onClick={() => count(counting === n.id ? "" : n.id)}>{n.left}</button> : <b>{n.left.toLocaleString("en-GB")}{n.of && <small>of {n.of.toLocaleString("en-GB")}</small>}</b>}
            {n.of && <span class="track" style={{ "--at": 1 - n.left / n.of }} />}
            {counting === n.id && <TypeIn label="How many did you get?" max={99999} set={(x) => game.act.gotNeed(n.id, x)} close={() => count("")} />}
          </li>
        );
      })}
    </ul>
  );
}

/** The week in one row. A day shows what of the needed things is open on it. */
function Week({ game, p }: { game: Game; p: Data }) {
  const week = p.week!;
  const [day, pick] = useState(() => week.find((d) => d.today)?.day ?? week[0]!.day);
  const tied = p.groups.flatMap((g) => g.items).filter((n) => n.on);
  const open = (d: number) => tied.filter((n) => n.on!.includes(d));
  const at = week.find((d) => d.day === day)!;
  return (
    <>
      <div class="days" role="group" aria-label="Pick a day">
        {week.map((d) => { const some = open(d.day); return (
          <button key={d.day} type="button" class={d.today ? "today" : ""} aria-pressed={d.day === day} aria-label={`${d.name}${d.today ? ", today" : ""}, ${some.length} open`} onClick={() => pick(d.day)}>
            <span>{d.name.slice(0, 3)}</span><i class="pearls">{some.map((n) => <i key={n.id} class="on" />)}</i>
          </button>
        ); })}
      </div>
      {open(day).length ? <Needs game={game} items={open(day)} /> : <p class="note">Nothing you need is open on {at.name}.</p>}
    </>
  );
}

function ByHand({ game, p }: { game: Game; p: Data }) {
  return (
    <form class="boxes" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      game.act.addNeed(String(f.get("name")).trim(), Number(f.get("count")), String(f.get("days")));
      e.currentTarget.reset();
    }}>
      <div class="long"><label for="need-name">Material</label><input id="need-name" name="name" required maxLength={60} /></div>
      <div><label for="need-count">How many</label><input id="need-count" name="count" type="number" inputMode="numeric" min="1" max="99999" required /></div>
      <div class="long"><label for="need-days">When</label><select id="need-days" name="days">{p.days.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
      <button type="submit">Add</button>
    </form>
  );
}

type Goal = Data["goals"][number];
const reached = (g: Goal) => (g.steps?.length ? g.steps.reduce((n, s) => n + Math.min(1, s.now / s.to), 0) / g.steps.length : 0);

/** Whoever is being raised stands at the side, with how far they are. What is still needed for everybody follows below. */
export function Planner({ game, go, offer }: PageProps) {
  const { name, planner: p, roster: r } = game.content;
  const [who, pick] = useKept(`${name}/goal`, "");
  if (!p) return null;
  const { act } = game, { Dial } = game.skin;
  const groups = p.week ? p.groups.map((g) => ({ ...g, items: g.items.filter((n) => !n.on) })).filter((g) => g.items.length) : p.groups;
  const at = p.goals.find((g) => g.id === who) ?? p.goals[0], left = at?.steps?.filter((s) => s.now < s.to) ?? [];
  const counted = p.groups.flatMap((g) => g.items).filter((n) => n.of);
  const share = counted.length ? 1 - counted.reduce((n, x) => n + x.left / x.of!, 0) / counted.length : p.goals.length ? p.goals.reduce((n, g) => n + reached(g), 0) / p.goals.length : 0;
  return (
    <>
      <Ground game={game} place="planner" who={at && coverOf(game.content, at.name)} />
      <Hall game={game} title="Planner" share={share} now={p.effort ? p.effort.days : p.goals.length} of={p.effort ? (p.effort.days === 1 ? "day" : "days") : p.goals.length === 1 ? "goal" : "goals"}>
        {p.effort ? <><p class="say">of {p.effort.unit} for all of it, about <strong>{p.effort.amount}</strong></p><p>{p.effort.left} <Sure>Rule of thumb</Sure></p></>
          : p.goals.length > 0 ? <p class="say">{p.goals.length === 1 ? "One goal is" : `${p.goals.length} goals are`} on your list.</p>
          : <><p class="say">Nobody to raise yet</p>{r && <p>Pick {an(r.one)} and say how far you want to take them. What they still need is gathered here.</p>}</>}
        {p.goals.length === 0 && r && <div class="buttons"><button type="button" onClick={() => move(() => go("people"))}>Pick {an(r.one)}</button></div>}
      </Hall>
      {offer}
      {at && (
        <section class="aims" aria-label="Goals">
          <ul>
            {p.goals.map((g) => <li key={g.id}><button type="button" aria-pressed={g === at} title={g.name} style={{ "--tone": g.tone }} onClick={() => pick(g.id)}><Dial share={reached(g)}><Picture of={g.face} width={96} class="round" /></Dial><span>{g.name}</span></button></li>)}
            {r && <li><button type="button" class="add" onClick={() => move(() => go("people"))}><Dial share={0}><i class="pin"><game.skin.Mark /></i></Dial><span>Add a goal</span></button></li>}
          </ul>
          <header><h2>{at.name}</h2><button type="button" class="link" aria-label={`Remove the goal for ${at.name}`} onClick={() => act.setGoal(at.id, null)}>Remove this goal</button></header>
          {left.length > 0 ? <dl>{left.map((s) => <div key={s.name}><dt>{s.name}</dt><dd><b>{s.now}</b><span>of {s.to}</span></dd><i class="track" style={{ "--at": Math.min(1, s.now / s.to) }} /></div>)}</dl> : <p>{at.steps?.length ? "Everything is reached." : at.text}</p>}
        </section>
      )}
      {p.week && p.groups.some((g) => g.items.some((n) => n.on)) && <section class="shelf-of"><h2>Only on certain days</h2><Week game={game} p={p} /></section>}
      {groups.map((g) => <section class="shelf-of" key={g.name}><h2>{g.name}</h2><Needs game={game} items={g.items} /></section>)}
      <details class="by-hand"><summary>Add a material by hand</summary><ByHand game={game} p={p} /></details>
      {p.groups.length > 0 && <p class="note">{p.read ?? "Typed in by hand."}</p>}
    </>
  );
}
