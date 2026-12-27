import { useState } from "preact/hooks";
import { Panel, TypeIn } from "./parts";
import type { Game, Planner as Data } from "./types";

type Group = Data["groups"][number];

/** Things to farm. One typed in by hand can be counted down here. */
export function Needs({ game, group }: { game: Game; group: Group }) {
  const [counting, count] = useState("");
  return (
    <ul class="rows">
      {group.items.map((n) => (
        <li key={n.id}>
          <span>{n.name}<small>{n.note}</small></span>
          {n.typed ? <button type="button" class="quiet small" aria-label={`Got some ${n.name}, ${n.left} left`} onClick={() => count(counting === n.id ? "" : n.id)}>{n.left}</button> : <strong>{n.left.toLocaleString("en-GB")}</strong>}
          {counting === n.id && <TypeIn label="How many did you get?" max={99999} set={(x) => game.act.gotNeed(n.id, x)} close={() => count("")} />}
        </li>
      ))}
    </ul>
  );
}

export function Planner({ game }: { game: Game }) {
  const { planner: p, roster: r } = game.content;
  if (!p) return null;
  const { act } = game;
  return (
    <div class="panels">
      <Panel title="Goals" wide>
        {p.goals.length === 0 && <p class="note">No goals yet. Open someone on the {r?.many ?? "Characters"} page and set how far you want to raise them.</p>}
        <ul class="rows">{p.goals.map((g) => <li key={g.id}><span class="toned" style={{ "--tone": g.tone }}>{g.name}<small>{g.text}</small></span><button type="button" class="quiet small" aria-label={`Remove the goal for ${g.name}`} onClick={() => act.setGoal(g.id, null)}>×</button></li>)}</ul>
        {p.goals.length > 0 && p.groups.length === 0 && <p class="note">What this costs shows up here once "What to farm" is switched on in My games. You can also type materials in below.</p>}
      </Panel>
      {p.groups.map((g) => <Panel key={g.name} title={g.name} side="Still needed" wide={g.today}><Needs game={game} group={g} /></Panel>)}
      {p.groups.length > 0 && <p class="note wide">{p.read ?? "Typed in by hand."}</p>}
      <Panel title="Add something by hand" wide>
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
      </Panel>
    </div>
  );
}
