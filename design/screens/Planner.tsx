import "./own.css";
import { useState } from "preact/hooks";
import { Head, Sure, TypeIn, type PageProps } from "./parts";
import { Picture } from "./Picture";
import type { Game, Planner as Data } from "./types";

type Group = Data["groups"][number];

/** Things to farm. One typed in by hand can be counted down here. */
export function Needs({ game, group }: { game: Game; group: Group }) {
  const [counting, count] = useState("");
  return (
    <ul class="needs">
      {group.items.map((n) => (
        <li key={n.id}>
          {n.pic ? <Picture of={n.pic} width={52} class="tile" /> : <span class="picture tile plain"><game.skin.Mark /></span>}
          <p><strong>{n.name}</strong><small>{[n.note, n.cost].filter(Boolean).join(", ")}</small></p>
          {n.typed ? <button type="button" class="quiet small" aria-label={`Got some ${n.name}, ${n.left} left`} onClick={() => count(counting === n.id ? "" : n.id)}>{n.left}</button> : <b>{n.left.toLocaleString("en-GB")}</b>}
          {counting === n.id && <TypeIn label="How many did you get?" max={99999} set={(x) => game.act.gotNeed(n.id, x)} close={() => count("")} />}
        </li>
      ))}
    </ul>
  );
}

export function Planner({ game, go, offer }: PageProps) {
  const { planner: p, roster: r } = game.content;
  if (!p) return null;
  const { act } = game;
  return (
    <>
      <Head title="Planner" side={p.goals.length ? "What your goals still need" : undefined} />
      {offer}
      <ul class="goals">
        {p.goals.map((g) => (
          <li key={g.id} style={{ "--tone": g.tone }}>
            <Picture of={g.face} width={72} class="round" />
            <p><strong>{g.name}</strong><small>{g.text}</small></p>
            <button type="button" class="quiet small" aria-label={`Remove the goal for ${g.name}`} onClick={() => act.setGoal(g.id, null)}>×</button>
          </li>
        ))}
        {r && <li class="more"><button type="button" class="quiet" onClick={() => go("people")}>{p.goals.length ? "Add a goal" : `Pick a ${r.one.toLowerCase()} to raise`}</button></li>}
      </ul>
      {p.effort && (
        <section class="effort">
          <p class="huge">{p.effort.days}<span>{p.effort.days === 1 ? "day" : "days"} of {p.effort.unit} for all of it</span></p>
          <p>About <strong>{p.effort.amount} {p.effort.unit}</strong>. You get {p.effort.daily} a day. {p.effort.left} <Sure>Rule of thumb</Sure></p>
        </section>
      )}
      {p.groups.map((g) => <section key={g.name} class="part"><h2>{g.name}</h2><Needs game={game} group={g} /></section>)}
      <details class="by-hand"><summary>Add a material by hand</summary>
        <form class="boxes" onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          act.addNeed(String(f.get("name")).trim(), Number(f.get("count")), String(f.get("days")));
          e.currentTarget.reset();
        }}>
          <div class="long"><label for="need-name">Material</label><input id="need-name" name="name" required maxLength={60} /></div>
          <div><label for="need-count">How many</label><input id="need-count" name="count" type="number" inputMode="numeric" min="1" max="99999" required /></div>
          <div class="long"><label for="need-days">When</label><select id="need-days" name="days">{p.days.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
          <button type="submit">Add</button>
        </form>
      </details>
      {p.groups.length > 0 && <p class="note">{p.read ?? "Typed in by hand."}</p>}
    </>
  );
}
