import { useState } from "preact/hooks";
import { an, Art, Chips, Form, Glyph, Head, Panel, Stars, Sure, useKept, type PageProps } from "./parts";

import { Icon } from "./Icons";
import { Picture } from "./Picture";
import { TypePiece } from "./TypePiece";
import type { Game, Person } from "./types";

export function Roster({ game, offer }: PageProps) {
  const { name, roster: r } = game.content;
  const [id, open] = useKept(`${name}/person`, "");
  const [group, pick] = useKept(`${name}/group`, "");
  const [sort, order] = useKept(`${name}/order`, "stars");
  const [find, look] = useState("");
  const [near, glance] = useState("");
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
  const looked = r.people.find((p) => p.id === near) ?? shown[0];
  return (
    <div class={r.people.length ? "browse" : ""}>
      <div>
        <Head title={r.many} side={r.people.length ? `${r.people.length}` : undefined}>
          {r.people.length > 8 && (
            <div class="tools">
              <input class="find" type="search" aria-label="Search" placeholder="Search" value={find} onInput={(e) => look(e.currentTarget.value)} />
              {groups.length > 1 && <div class="signs" role="group" aria-label="Show only">{groups.map(([g, tone]) => <button key={g} type="button" title={g} aria-label={g} aria-pressed={g === group} style={{ "--tone": tone }} onClick={() => pick(g === group ? "" : g)}><Glyph game={game} of={g} size={28} /></button>)}</div>}
              <select class="end" aria-label="Sort" value={orders[sort] ? sort : "stars"} onChange={(e) => order(e.currentTarget.value)}>{Object.entries(orders).map(([id, o]) => <option key={id} value={id}>{o.name}</option>)}</select>
            </div>
          )}
        </Head>
        {offer}
        {r.people.length === 0 && <section class="start"><h2>Nobody here yet</h2><p>A connection can bring in everyone you own, with their gear. Or type {an(r.one)} in below, and the picture finds itself.</p><button type="button" onClick={() => document.getElementById("person-name")?.focus()}>Type {an(r.one)} in</button></section>}
        {groupsShown.map((g) => (
          <section class="gallery" key={g.key} aria-label={g.name || r.many}>
            {g.name && <h2>{g.name}<small>{g.people.length}</small></h2>}
            <ul class="people">
              {g.people.map((p) => (
                <li key={p.id}>
                  <button type="button" class={`person r${p.rarity}`} style={{ "--tone": p.tone }} aria-current={p === looked ? "true" : undefined} onClick={() => open(p.id)} onPointerEnter={() => glance(p.id)} onFocus={() => glance(p.id)}>
                    <span class="bust"><Picture of={p.face ?? p.card ?? p.art} width={132} class="art" />{p.group && <Glyph game={game} of={p.group} size={26} label={p.group} />}{p.goal && <span class="aim" title="On your Planner"><Icon of="planner" /></span>}</span>
                    <span class="plaque"><strong>{p.name}</strong><small>Lv. {p.level}<b>{sort === "weak" && p.score ? p.score : p.rank}</b></small></span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!shown.length && r.people.length > 0 && <p class="note">Nobody here matches that.</p>}
        <details class="by-hand" open={r.people.length === 0}><summary>Add {an(r.one)} by hand</summary>
          <Form id="person" button="Add" fields={[{ name: "name", label: "Name" }, { name: "level", label: "Level", max: r.maxLevel, first: 1 }, { name: "rank", label: "Extra copies", max: r.maxRank, first: 0 }, r.rarities ? { name: "rarity", label: "Rank", of: Object.entries(r.rarities).sort(([a], [b]) => Number(b) - Number(a)) } : { name: "rarity", label: "Stars", max: 5, first: 5 }]}
            send={(v) => game.act.addPerson({ name: v.name!, level: Number(v.level), rank: Number(v.rank), rarity: Number(v.rarity) })} />
          <p class="note">Someone you add by hand is never changed by a connection.</p>
        </details>
        {r.read && <p class="note">{r.read}</p>}
      </div>
      {looked && (
        <aside class={`glimpse r${looked.rarity}`} style={{ "--tone": looked.tone }}>
          <Art key={looked.id} game={game} of={looked.art} />
          <div>
            <Stars of={looked.rarity} name={rarity(looked.rarity)} />
            <h2>{looked.name}</h2>
            <Kind game={game} p={looked} />
            <dl><div><dt>Level</dt><dd>{looked.level}</dd></div><div><dt>Copies</dt><dd>{looked.rank}</dd></div>{looked.score && <div><dt>{r.pieces}</dt><dd>{looked.score}</dd></div>}</dl>
            <button type="button" onClick={() => open(looked.id)}>Open</button>
          </div>
        </aside>
      )}
    </div>
  );
}

/** What somebody is, with the game's own icons for it. */
const Kind = ({ game, p }: { game: Game; p: Person }) => (
  <p class="kind">{p.group && <span><Glyph game={game} of={p.group} size={28} />{p.group}</span>}{p.type && <span><Glyph game={game} of={p.type} size={28} />{p.type}</span>}{!p.group && !p.type && p.kind}</p>
);

/** "CRIT Rate 3.9%" with its number standing to the right. */
export function Sub({ of, on }: { of: string; on?: boolean }) {
  const cut = of.lastIndexOf(" ");
  return <li class={on ? "on" : ""}><span>{of.slice(0, cut)}</span><b>{of.slice(cut + 1)}</b></li>;
}

/** A picture, or the skin's own sign for that place while there is none. */
function Tile({ game, of, sign, width, stars }: { game: Game; of?: string; sign: string; width: number; stars?: number }) {
  return !of ? <span class={`picture tile r${stars ?? 0}`}><Glyph game={game} of={sign} size={width * 0.6} /></span> : <Picture of={of} width={width} class={`tile r${stars ?? 0}`} />;
}

function Sheet({ game, p, back, before, next, open }: { game: Game; p: Person; back: () => void; before?: Person; next?: Person; open: (id: string) => void }) {
  const r = game.content.roster!;
  const [tuning, tune] = useState(false);
  return (
    <div class="sheet" style={{ "--tone": p.tone }}>
      <header class="stage cover">
        <Art game={game} of={p.art} />
        <nav class="back" aria-label={r.many}>
          <button type="button" class="quiet" onClick={back}><Icon of="back" />All {r.many.toLowerCase()}</button>
          <span>
            {before && <button type="button" class="quiet" aria-label={`Before: ${before.name}`} onClick={() => open(before.id)}><Icon of="back" />{before.name}</button>}
            {next && <button type="button" class="quiet" aria-label={`Next: ${next.name}`} onClick={() => open(next.id)}>{next.name}<Icon of="on" /></button>}
          </span>
        </nav>
        <div class="stage-text">
          <Stars of={p.rarity} name={r.rarities?.[p.rarity] ?? `${p.rarity} stars`} />
          <h1 class={p.name.length > 18 ? "long" : ""}>{p.name}</h1>
          <Kind game={game} p={p} />
          <dl class="stand"><div><dt>Level</dt><dd>{p.level}</dd></div>{p.score && <div><dt>{r.pieces}</dt><dd>{p.score}</dd></div>}</dl>
          {p.art && <button type="button" class="link" aria-pressed={p.cover ?? false} onClick={() => game.act.setCover(p.cover ? "" : p.id)}>{p.cover ? "Take off the cover" : `Put on the cover of ${game.content.short}`}</button>}
        </div>
        {p.ranks.length > 0 && <div class="ranks" role="img" aria-label={`${p.rank} of ${p.ranks.length}`}><ul>{p.ranks.map((x, i) => <li key={i} class={x.on ? "on" : ""} style={{ "--i": i - (p.ranks.length - 1) / 2 }}>{x.pic ? <Picture of={x.pic} width={34} /> : <b>{i + 1}</b>}</li>)}</ul></div>}
      </header>
      <div class="panels">
        {p.gear && <Panel title={r.gear}><div class="thing"><Tile game={game} of={p.gear.pic} stars={p.gear.stars} sign={p.type ?? r.gear} width={96} /><p><strong>{p.gear.name}</strong><small>{p.gear.note}</small></p></div></Panel>}
        {p.skills.length > 0 && <Panel title={r.skills}><ul class="talents">{p.skills.map((s) => <li key={s.name}><span>{s.pic && <Picture of={s.pic} width={44} class="round" />}<b>{s.level}</b></span><small>{s.name}</small></li>)}</ul></Panel>}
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
                <li key={i} style={{ "--at": parseInt(x.score ?? "0") / 100 }}>
                  <header><span class="held"><Tile game={game} of={x.pic} stars={x.stars} sign={x.slot} width={72} /><i>+{x.level}</i></span>{x.score && <b class="score">{x.score}</b>}</header>
                  <p><small>{x.slot}</small><strong>{x.main}</strong></p>
                  <ul>{x.subs.map((s, n) => <Sub key={s} of={s} on={x.counts?.[n]} />)}</ul>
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
