import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { an, Art, Chips, Crumbs, Form, Glyph, Head, Stars, Sure, useKept, type PageProps } from "./parts";

import { ChangeArt } from "./ArtPicker";
import { MakeCard } from "./Card";
import { Icon } from "./Icons";
import { move } from "./move";
import { Picture } from "./Picture";
import { TypePiece } from "./TypePiece";
import type { Game, Person, PieceView } from "./types";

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
    return <Sheet key={one.id} game={game} p={one} back={() => open("")} open={open} />;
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
                  <button type="button" class={`person r${p.rarity}`} style={{ "--tone": p.tone }} aria-current={p === looked ? "true" : undefined} onClick={(e) => move(() => open(p.id), e.currentTarget.querySelector(".bust"))} onPointerEnter={() => glance(p.id)} onFocus={() => glance(p.id)}>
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
          <Form id="person" button="Add" fields={[{ name: "name", label: "Name" }, { name: "level", label: "Level", max: r.maxLevel, first: 1 }, { name: "rank", label: r.rankName ?? "Extra copies", max: r.maxRank, first: 0 }, r.rarities ? { name: "rarity", label: "Rank", of: Object.entries(r.rarities).sort(([a], [b]) => Number(b) - Number(a)) } : { name: "rarity", label: "Stars", max: 5, first: 5 }]}
            send={(v) => game.act.addPerson({ name: v.name!, level: Number(v.level), rank: Number(v.rank), rarity: Number(v.rarity) })} />
          <p class="note">Someone you add by hand is never changed by a connection.</p>
        </details>
        {r.read && <p class="note">{r.read}</p>}
      </div>
      {looked && (
        <aside class={`glimpse r${looked.rarity}`} style={{ "--tone": looked.tone }}>
          <Art key={looked.id} of={looked.art} face={looked.gameFace ?? looked.face} />
          <div>
            <Rarity r={r} of={looked.rarity} />
            <h2>{looked.name}</h2>
            <Kind game={game} p={looked} />
            <dl><div><dt>Level</dt><dd>{looked.level}</dd></div><div><dt>{r.rankName ?? "Copies"}</dt><dd>{looked.rank}</dd></div>{looked.score && <div><dt>{r.pieces}</dt><dd>{looked.score}</dd></div>}</dl>
            <button type="button" onClick={() => move(() => open(looked.id))}>Open</button>
          </div>
        </aside>
      )}
    </div>
  );
}

/** Stars, or the game's own word where it has ranks instead. */
const Rarity = ({ r, of }: { r: NonNullable<Game["content"]["roster"]>; of: number }) => (r.rarities?.[of] ? <span class={`stars worded r${of}`}>{r.rarities[of]}</span> : <Stars of={of} name={`${of} stars`} />);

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

/** One piece. Only the one that was picked spells out everything. */
function Worn({ game, x, open, pick }: { game: Game; x: PieceView; open: boolean; pick: () => void }) {
  return (
    <li class={open ? "open" : ""}>
      <button type="button" aria-expanded={open} onClick={pick}>
        <span class="held"><Tile game={game} of={x.pic} stars={x.stars} sign={x.slot} width={76} /><i>+{x.level}</i></span>
        <span class="what"><small>{x.slot}</small><strong>{x.main}</strong></span>
        {x.score && <b class="score">{x.score}</b>}
      </button>
      {open && x.subs.length > 0 && <ul class="subs">{x.subs.map((s, n) => <Sub key={s} of={s} on={x.counts?.[n]} />)}</ul>}
    </li>
  );
}

/** Somebody stands in the middle of the window. What there is to know about them is on the left, one part at a time on the right. */
function Sheet({ game, p, back, open }: { game: Game; p: Person; back: () => void; open: (id: string) => void }) {
  const r = game.content.roster!;
  const [tuning, tune] = useState(false);
  const [wanted, turn] = useKept(`${game.content.id}/part`, "about");
  const [picked, pick] = useState(0);
  const parts: [id: string, name: string, room: ComponentChildren][] = [
    ["about", "Overview", null],
    ...(p.gear ? [["gear", r.gear, (
      <div class="held-one"><Tile game={game} of={p.gear.pic} stars={p.gear.stars} sign={p.type ?? r.gear} width={200} /><h2>{p.gear.name}</h2><p>{p.gear.note}</p></div>
    )] as [string, string, ComponentChildren]] : []),
    ...(p.kit ? [["kit", p.kit.name, (
      <>
        <h2>{p.kit.name}<small>{p.kit.side}</small></h2>
        <ul class="worn">{p.kit.slots.map((s, i) => (
          <li key={i} class={`flat ${s.have ? "" : "missing"}`}><Tile game={game} of={s.pic} sign={s.slot} width={76} /><span class="what"><small>{s.slot}</small><strong>{s.name}</strong><small>{s.note}</small></span>{s.typed && <button type="button" class="link" onClick={() => game.act.dropPiece?.(s.typed!)}>Remove</button>}</li>
        ))}</ul>
        {p.kit.note && <p class="note">{p.kit.note}</p>}
      </>
    )] as [string, string, ComponentChildren]] : []),
    ...(p.pieces.length || (r.type && !p.kit) ? [["pieces", r.pieces, (
      <>
        <h2>{r.pieces}{p.sets.length > 0 && <small>{p.sets.join(", ")}</small>}</h2>
        <ul class="worn">{p.pieces.map((x, i) => <Worn key={i} game={game} x={x} open={i === picked} pick={() => pick(i === picked ? -1 : i)} />)}</ul>
        {p.pieces.length > 0 && p.score && <p class="verdict"><b>{p.score}</b> on average, for {p.stats.filter((s) => s.on).map((s) => s.name).join(", ") || "no stats yet"}{p.guessed && ", guessed from the main stats worn"}. <Sure>Rule of thumb</Sure> <button type="button" class="link" aria-expanded={tuning} onClick={() => tune(!tuning)}>{tuning ? "Done" : "Choose the stats"}</button></p>}
        {p.pieces.length > 0 && (tuning || !p.score) && <><p class="note">Pick the extra stats that matter for {p.name}. The score says how close each piece comes to the best one possible for them.</p><Chips label="Stats that count" items={p.stats} change={(id, on) => game.act.want(p.id, id, on)} /></>}
        {r.type && <TypePiece type={r.type} act={game.act} who={p.name} one={`Type in ${r.pieces.toLowerCase()}`} />}
      </>
    )] as [string, string, ComponentChildren]] : []),
    ...(p.better?.length ? [["better", "Better ones", (
      <>
        <h2>Better ones in your bag<small>Same set and main stat, and nobody wears them</small></h2>
        <ul class="worn">{p.better.map((x) => (
          <li key={x.slot} class="flat"><Tile game={game} of={x.pic} sign={x.slot} width={76} /><span class="what"><small>{x.set}, now +{x.level}</small><strong>{x.slot}, {x.main}</strong></span><p class="climb"><span>{x.from}</span><b>{x.to}</b></p></li>
        ))}</ul>
        <p class="note">The second number is what it will probably reach at its highest level. <Sure>Estimated</Sure></p>
      </>
    )] as [string, string, ComponentChildren]] : []),
    ...(p.skills.length ? [["skills", r.skills, (
      <>
        <h2>{r.skills}</h2>
        <ul class="talents">{p.skills.map((s) => <li key={s.name}>{s.pic && <Picture of={s.pic} width={64} class="round" />}<span>{s.name}</span><b>{s.level}</b></li>)}</ul>
      </>
    )] as [string, string, ComponentChildren]] : []),
    ["goal", "Goal", (
      <>
        <h2>Goal{p.goal && <small>On your Planner</small>}</h2>
        <p class="lede">Say how far {p.name} should go, and the Planner works out what that takes.</p>
        <Form id="goal" button={p.goal ? "Change" : "Set goal"} fields={[
          { name: "level", label: "Level", max: r.maxLevel, first: p.goal?.level ?? Math.min(90, r.maxLevel) }, { name: "gear", label: r.gear, max: r.maxLevel, first: p.goal?.gear ?? Math.min(90, r.maxLevel) }, { name: "skills", label: r.skills, max: r.maxSkill ?? 10, first: p.goal?.skills ?? (r.maxSkill ?? 10) - 1 },
        ]} send={(v) => game.act.setGoal(p.id, { level: Number(v.level), gear: Number(v.gear), skills: Number(v.skills) })} />
        {p.goal && <button type="button" class="link" onClick={() => game.act.setGoal(p.id, null)}>Remove goal</button>}
      </>
    )],
  ];
  const [at, , room] = parts.find(([id]) => id === wanted) ?? parts[0]!;
  const faces = useRef<HTMLElement>(null);
  useEffect(() => { const el = faces.current?.querySelector<HTMLElement>("[aria-current]"); if (el) faces.current!.scrollLeft = el.offsetLeft - faces.current!.clientWidth / 2 + el.offsetWidth / 2; }, []);
  return (
    <div class="sheet" style={{ "--tone": p.tone }}>
      <header class={`stage cover ${room ? "reading" : ""}`}>
        <Art of={p.art} face={p.gameFace ?? p.face} at={p.artAt} />
        <Crumbs of={[[r.many, () => move(back)]]} />
        <div class="stage-text">
          <Rarity r={r} of={p.rarity} />
          <h1 class={p.name.length > 14 ? "long" : ""}>{p.name}</h1>
          <Kind game={game} p={p} />
          <nav class="parts" aria-label={p.name}>{parts.map(([id, name]) => <button key={id} type="button" aria-current={id === at ? "true" : undefined} onClick={() => move(() => turn(id))}>{name}</button>)}</nav>
        </div>
        {room ? <section class="reader" key={at} aria-label={parts.find(([id]) => id === at)![1]}>{room}</section> : (
          <>
            {p.ranks.length > 0 && <div class="ranks" role="img" aria-label={`${p.rank} of ${p.ranks.length}`}><ul>{p.ranks.map((x, i) => <li key={i} class={x.on ? "on" : ""} style={{ "--i": i - (p.ranks.length - 1) / 2 }}>{x.pic ? <Picture of={x.pic} width={34} /> : <b>{i + 1}</b>}</li>)}</ul></div>}
            <div class="foot">
              <div class="arts"><ChangeArt game={game} spot={{ art: p.name }} label="Change artwork" /><ChangeArt game={game} spot={{ face: p.name }} label="Change portrait" /><MakeCard game={game} person={p} /></div>
              <dl class="stand"><div><dt>Level</dt><dd>{p.level}</dd></div><div><dt>{r.rankName ?? "Copies"}</dt><dd>{p.rank}</dd></div>{p.score && <div><dt>{r.pieces}</dt><dd>{p.score}</dd></div>}</dl>
              <p>{p.art && game.act.setArt && <button type="button" class="link" aria-pressed={p.cover ?? false} onClick={() => game.act.setArt!("all", p.cover ? null : { who: p.name })}>{p.cover ? "Stop showing them on every page" : `Show them on every page of ${game.content.short}`}</button>}{p.typed && <button type="button" class="link" onClick={() => { back(); game.act.dropPerson(p.id); }}>Remove {p.name}</button>}</p>
            </div>
          </>
        )}
        {r.people.length > 1 && <nav class="faces" aria-label={r.many} ref={faces}>{r.people.map((x) => <button key={x.id} type="button" title={x.name} aria-label={x.name} aria-current={x === p ? "true" : undefined} style={{ "--tone": x.tone }} onClick={() => move(() => open(x.id))}>{x.face ? <Picture of={x.face} width={56} class="round" /> : <span class="round">{x.name[0]}</span>}</button>)}</nav>}
      </header>
    </div>
  );
}
