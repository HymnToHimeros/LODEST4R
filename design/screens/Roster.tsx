import { useState } from "preact/hooks";
import { Chips, Form, Head, Panel, Sure, useKept, type PageProps } from "./parts";
import "./own.css";
import { Icon } from "./Icons";
import { Picture } from "./Picture";
import { TypePiece } from "./TypePiece";
import type { Game, Person } from "./types";

export function Roster({ game, offer }: PageProps) {
  const { name, roster: r } = game.content;
  const { Sign } = game.skin;
  const [id, open] = useKept(`${name}/person`, "");
  const [group, pick] = useKept(`${name}/group`, "");
  const [sort, order] = useKept(`${name}/order`, "stars");
  const [find, look] = useState("");
  if (!r) return null;
  const one = r.people.find((p) => p.id === id);
  if (one) {
    const i = r.people.indexOf(one);
    return <Sheet key={one.id} game={game} p={one} back={() => open("")} before={r.people[i - 1]} next={r.people[i + 1]} open={open} />;
  }
  const rarity = (n: number) => r.rarities?.[n] ?? `${n} stars`;
  const word = find.trim().toLowerCase();
  const shown = r.people.filter((p) => (!group || p.group === group) && `${p.name} ${p.kind} ${p.sets.join(" ")}`.toLowerCase().includes(word));
  const groups = [...new Map(r.people.filter((p) => p.group).map((p) => [p.group!, p.tone])).entries()].sort(([a], [b]) => a.localeCompare(b));
  const score = (p: Person) => (p.score ? parseInt(p.score) : 101);
  const orders: Record<string, { name: string; by?: (a: Person, b: Person) => number }> = {
    stars: { name: "By rarity" }, level: { name: "Highest level", by: (a, b) => b.level - a.level || b.rarity - a.rarity }, low: { name: "Lowest level", by: (a, b) => a.level - b.level || b.rarity - a.rarity },
    ...(r.people.some((p) => p.score) && { weak: { name: `Weakest ${r.pieces.toLowerCase()} first`, by: (a: Person, b: Person) => score(a) - score(b) } }), name: { name: "By name", by: (a, b) => a.name.localeCompare(b.name) },
  };
  const by = orders[sort]?.by;
  const groupsShown = by ? [{ key: sort, name: "", people: [...shown].sort(by) }]
    : [...new Set(shown.map((p) => p.rarity))].sort((a, b) => b - a).map((n) => ({ key: `${n}`, name: n ? rarity(n) : "Others", people: shown.filter((p) => p.rarity === n) }));
  return (
    <>
      <Head title={r.many} side={r.people.length ? `${r.people.length}` : undefined}>
        {r.people.length > 8 && (
          <div class="tools">
            <input class="find" type="search" aria-label="Search" placeholder="Search" value={find} onInput={(e) => look(e.currentTarget.value)} />
            {Sign && groups.length > 1 && <div class="signs" role="group" aria-label="Show only">{groups.map(([g, tone]) => <button key={g} type="button" title={g} aria-label={g} aria-pressed={g === group} style={{ "--tone": tone }} onClick={() => pick(g === group ? "" : g)}><Sign of={g} /></button>)}</div>}
            <select class="end" aria-label="Sort" value={orders[sort] ? sort : "stars"} onChange={(e) => order(e.currentTarget.value)}>{Object.entries(orders).map(([id, o]) => <option key={id} value={id}>{o.name}</option>)}</select>
          </div>
        )}
      </Head>
      {offer}
      {groupsShown.map((g) => (
        <section class="gallery" key={g.key} aria-label={g.name || r.many}>
          {g.name && <h2>{g.name}<small>{g.people.length}</small></h2>}
          <ul class="people">
            {g.people.map((p) => (
              <li key={p.id}>
                <button type="button" class="person" style={{ "--tone": p.tone }} onClick={() => open(p.id)}>
                  <Picture of={p.card ?? p.art} {...(game.skin.standing && !p.card ? { width: 300, height: 476, class: "art standing" } : { width: 250, height: 340, class: p.card ? "art upright" : "art" })} />
                  {Sign && p.group && <Sign of={p.group} />}
                  {p.goal && <span class="aim" title="On your Planner"><Icon of="planner" /></span>}
                  <span class="plaque"><strong>{p.name}</strong><small>Level {p.level}<i />{p.rank}{sort === "weak" && p.score && <><i /><b>{p.score}</b></>}</small></span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!shown.length && r.people.length > 0 && <p class="note">Nobody here matches that.</p>}
      <details class="by-hand" open={r.people.length === 0}><summary>Add {/^[aeiou]/i.test(r.one) ? "an" : "a"} {r.one.toLowerCase()} by hand</summary>
        <Form id="person" button="Add" fields={[{ name: "name", label: "Name" }, { name: "level", label: "Level", max: r.maxLevel, first: 1 }, { name: "rank", label: "Extra copies", max: r.maxRank, first: 0 }, r.rarities ? { name: "rarity", label: "Rank", of: Object.entries(r.rarities).sort(([a], [b]) => Number(b) - Number(a)) } : { name: "rarity", label: "Stars", max: 5, first: 5 }]}
          send={(v) => game.act.addPerson({ name: v.name!, level: Number(v.level), rank: Number(v.rank), rarity: Number(v.rarity) })} />
        <p class="note">Someone you add by hand is never changed by a connection.</p>
      </details>
      {r.read && <p class="note">{r.read}</p>}
    </>
  );
}

/** A picture, or the skin's own sign for that place while there is none. */
function Tile({ game, of, sign, width }: { game: Game; of?: string; sign: string; width: number }) {
  const { Sign } = game.skin;
  return !of && Sign ? <span class="picture tile"><Sign of={sign} /></span> : <Picture of={of} width={width} class="tile" />;
}

function Sheet({ game, p, back, before, next, open }: { game: Game; p: Person; back: () => void; before?: Person; next?: Person; open: (id: string) => void }) {
  const r = game.content.roster!;
  const { Sign } = game.skin;
  const [tuning, tune] = useState(false);
  return (
    <div class="sheet" style={{ "--tone": p.tone }}>
      <header class="cover">
        <Picture of={p.art} {...(game.skin.standing ? { width: 466, height: 740, class: "art standing" } : { width: 1000, height: 500, class: "art" })} />
        <nav class="back" aria-label={r.many}>
          <button type="button" class="quiet" onClick={back}>‹ All {r.many.toLowerCase()}</button>
          <span>
            {before && <button type="button" class="quiet" onClick={() => open(before.id)}>{before.name}</button>}
            {next && <button type="button" class="quiet" onClick={() => open(next.id)}>{next.name} ›</button>}
          </span>
        </nav>
        <div>
          <p class="kind">{Sign && p.group && <Sign of={p.group} />}{[p.kind, p.rarity && (r.rarities?.[p.rarity] ?? `${p.rarity} stars`)].filter(Boolean).join(", ")}</p>
          <h1>{p.name}</h1>
          <p class="level">Level <b>{p.level}</b><i />{p.rank}{p.score && <><i /><b>{p.score}</b> {r.pieces.toLowerCase()}</>}</p>
          {p.ranks.some((x) => x.pic) && <ul class="ranks" aria-hidden="true">{p.ranks.map((x, i) => <li key={i} class={x.on ? "on" : ""}><Picture of={x.pic} width={26} /></li>)}</ul>}
          {p.art && <button type="button" class="link" aria-pressed={p.cover ?? false} onClick={() => game.act.setCover(p.cover ? "" : p.id)}>{p.cover ? "Take off the cover" : `Put on the cover of ${game.content.short}`}</button>}
        </div>
      </header>
      <div class="panels">
        {p.gear && <Panel title={r.gear}><div class="thing"><Tile game={game} of={p.gear.pic} sign={r.gear} width={84} /><p><strong>{p.gear.name}</strong><small>{p.gear.note}</small></p></div></Panel>}
        {p.skills.length > 0 && <Panel title={r.skills}><ul class="talents">{p.skills.map((s) => <li key={s.name}>{s.pic && <Picture of={s.pic} width={44} class="round" />}<b>{s.level}</b><small>{s.name}</small></li>)}</ul></Panel>}
        {p.kit && (
          <Panel title={p.kit.name} side={p.kit.side} wide>
            <ul class="kit">
              {p.kit.slots.map((s, i) => (
                <li key={i} class={s.have ? "" : "missing"}>
                  <Tile game={game} of={s.pic} sign={s.slot} width={84} />
                  <p><small>{s.slot}</small><strong>{s.name}</strong><small>{s.note}</small>{s.typed && <button type="button" class="link" onClick={() => game.act.dropPiece?.(s.typed!)}>Remove</button>}</p>
                </li>
              ))}
            </ul>
            {p.kit.note && <p class="note">{p.kit.note}</p>}
          </Panel>
        )}
        {p.pieces.length > 0 && (
          <Panel title={r.pieces} side={p.sets.join(", ")} wide>
            <ul class="pieces">
              {p.pieces.map((x, i) => (
                <li key={i}>
                  <Tile game={game} of={x.pic} sign={x.slot} width={64} />
                  <div><small>{x.slot}, +{x.level}</small><strong>{x.main}</strong></div>
                  <ul>{x.subs.map((s, n) => <li key={s} class={x.counts?.[n] ? "on" : ""}>{s}</li>)}</ul>
                  {x.score && <b class="score">{x.score}</b>}
                </li>
              ))}
            </ul>
            {p.score && <p class="verdict"><b>{p.score}</b> on average, for {p.stats.filter((s) => s.on).map((s) => s.name).join(", ") || "no stats yet"}{p.guessed && ", guessed from the main stats worn"}. <Sure>Rule of thumb</Sure> <button type="button" class="link" aria-expanded={tuning} onClick={() => tune(!tuning)}>{tuning ? "Done" : "Choose the stats"}</button></p>}
            {(tuning || !p.score) && <><p class="note">Pick the extra stats that matter for {p.name}. The score says how close each piece comes to the best one possible for them.</p><Chips label="Stats that count" items={p.stats} change={(id, on) => game.act.want(p.id, id, on)} /></>}
          </Panel>
        )}
        {r.type && <TypePiece type={r.type} act={game.act} who={p.name} one={`Type in ${r.pieces.toLowerCase()} for ${p.name}`} />}
        {p.better && p.better.length > 0 && (
          <Panel title="Better ones in your bag" side="Same set and main stat, nobody wears them" wide>
            <ul class="swaps">{p.better.map((x) => (
              <li key={x.slot}>
                <Picture of={x.pic} width={64} class="tile" />
                <p><strong>{x.slot}, {x.main}</strong><small>{x.set}, now +{x.level}</small></p>
                <p class="climb"><span>{x.from}</span><b>{x.to}</b></p>
              </li>
            ))}</ul>
            <p class="note">The second number is what it will probably reach at its highest level. <Sure>Estimated</Sure></p>
          </Panel>
        )}
        <Panel title="Goal" side={p.goal ? "On your Planner" : undefined} wide>
          <Form id="goal" button={p.goal ? "Change" : "Set goal"} fields={[
            { name: "level", label: "Level", max: r.maxLevel, first: p.goal?.level ?? Math.min(90, r.maxLevel) }, { name: "gear", label: r.gear, max: r.maxLevel, first: p.goal?.gear ?? Math.min(90, r.maxLevel) }, { name: "skills", label: r.skills, max: r.maxSkill ?? 10, first: p.goal?.skills ?? (r.maxSkill ?? 10) - 1 },
          ]} send={(v) => game.act.setGoal(p.id, { level: Number(v.level), gear: Number(v.gear), skills: Number(v.skills) })} />
          {p.goal && <button type="button" class="link" onClick={() => game.act.setGoal(p.id, null)}>Remove goal</button>}
        </Panel>
        {p.typed && <Panel title="Added by hand" wide><button type="button" class="quiet" onClick={() => { back(); game.act.dropPerson(p.id); }}>Remove {p.name}</button></Panel>}
      </div>
    </div>
  );
}
