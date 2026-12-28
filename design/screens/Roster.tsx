import { useState } from "preact/hooks";
import { Chips, Form, Panel, Sure, useKept } from "./parts";
import type { Game, Person } from "./types";

export function Roster({ game }: { game: Game }) {
  const { name, roster: r } = game.content;
  const [id, open] = useKept(`${name}/person`, "");
  const [find, look] = useState("");
  if (!r) return null;
  const one = r.people.find((p) => p.id === id);
  if (one) return <Sheet game={game} p={one} back={() => open("")} />;
  const word = find.trim().toLowerCase();
  const shown = r.people.filter((p) => `${p.name} ${p.kind} ${p.sets.join(" ")}`.toLowerCase().includes(word));
  return (
    <div class="roster">
      {r.people.length > 8 && <input class="find" type="search" aria-label="Search" placeholder={`Search ${r.people.length} ${r.many.toLowerCase()}`} value={find} onInput={(e) => look(e.currentTarget.value)} />}
      {shown.length > 0 && (
        <ul class="people">
          {shown.map((p) => (
            <li key={p.id}>
              <button type="button" class={`person r${p.rarity}`} style={{ "--tone": p.tone }} onClick={() => open(p.id)}>
                <strong>{p.name}</strong><small>{p.kind || (p.rarity ? `${p.rarity} stars` : "")}</small>
                <span><b>{p.level}</b><i>{p.rank}</i></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {word && !shown.length && <p class="note">Nobody here matches that.</p>}
      {r.read && <p class="note">{r.read}</p>}
      <Panel title={`Add a ${r.one.toLowerCase()} by hand`} wide>
        <Form id="person" button="Add" fields={[{ name: "name", label: "Name" }, { name: "level", label: "Level", max: r.maxLevel, first: 1 }, { name: "rank", label: "Extra copies", max: r.maxRank, first: 0 }, { name: "rarity", label: "Stars", max: 5, first: 5 }]}
          send={(v) => game.act.addPerson({ name: v.name!, level: Number(v.level), rank: Number(v.rank), rarity: Number(v.rarity) })} />
        <p class="note">Someone you add by hand is never changed by a connection.</p>
      </Panel>
    </div>
  );
}

function Sheet({ game, p, back }: { game: Game; p: Person; back: () => void }) {
  const r = game.content.roster!;
  return (
    <>
      <button type="button" class="quiet back" onClick={back}>All {r.many.toLowerCase()}</button>
      <div class="panels">
        <section class="panel wide person-head" style={{ "--tone": p.tone }}>
          <div><h2>{p.name}</h2><p>{[p.kind, p.rarity && `${p.rarity} stars`].filter(Boolean).join(", ")}</p></div>
          <p class="huge small">{p.level}<span>level<br />{p.rank}</span></p>
        </section>
        {p.gear && <Panel title={r.gear}><p class="gear">{p.gear.name}<small>{p.gear.note}</small></p></Panel>}
        {p.skills.length > 0 && <Panel title={r.skills}><ul class="rows">{p.skills.map((s) => <li key={s.name}><span>{s.name}</span><strong>{s.level}</strong></li>)}</ul></Panel>}
        {p.pieces.length > 0 && (
          <Panel title={r.pieces} side={p.sets.join(", ")} wide>
            <p class="note">Pick the extra stats that matter for {p.name}. The score says how close each piece comes to the best one possible for them.</p>
            <Chips label="Stats that count" items={p.stats} change={(id, on) => game.act.want(p.id, id, on)} />
            {p.score && <p class="huge small">{p.score}<span>on average<br /><Sure>Rule of thumb</Sure></span></p>}
            <ul class="pieces">
              {p.pieces.map((x) => (
                <li key={x.slot}>
                  <small>{x.slot}, +{x.level}{x.score && `, ${x.score}`}</small><strong>{x.main}</strong>
                  <ul>{x.subs.map((s) => <li key={s}>{s}</li>)}</ul>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        <Panel title="Goal" side={p.goal ? "On your Planner" : undefined} wide>
          <Form id="goal" button={p.goal ? "Change" : "Set goal"} fields={[
            { name: "level", label: "Level", max: r.maxLevel, first: p.goal?.level ?? 90 }, { name: "gear", label: r.gear, max: r.maxLevel, first: p.goal?.gear ?? 90 }, { name: "skills", label: r.skills, max: 10, first: p.goal?.skills ?? 9 },
          ]} send={(v) => game.act.setGoal(p.id, { level: Number(v.level), gear: Number(v.gear), skills: Number(v.skills) })} />
          {p.goal && <button type="button" class="quiet drop" onClick={() => game.act.setGoal(p.id, null)}>Remove goal</button>}
        </Panel>
        {p.typed && <Panel title="Added by hand" wide><button type="button" class="quiet" onClick={() => { back(); game.act.dropPerson(p.id); }}>Remove {p.name}</button></Panel>}
      </div>
    </>
  );
}
