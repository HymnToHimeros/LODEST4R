import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { an, Chips, Crumbs, Form, Glyph, Head, Stars, Sure, Tucked, useKept, type PageProps } from "./parts";
import { ChangeArt } from "./ArtPicker";
import { MakeCard } from "./Card";
import { Ground, Nothing } from "./Ground";
import { Icon } from "./Icons";
import { move } from "./move";
import { Picture } from "./Picture";
import { TypePiece } from "./TypePiece";
import type { Cover, Game, Person, PieceView } from "./types";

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
  const head = (
    <>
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
    </>
  );
  const byHand = (
    <details class="by-hand" open={r.people.length === 0}><summary>Add {an(r.one)} by hand</summary>
      <Form id="person" button="Add" fields={[{ name: "name", label: "Name" }, { name: "level", label: "Level", max: r.maxLevel, first: 1 }, { name: "rank", label: r.rankName ?? "Extra copies", max: r.maxRank, first: 0 }, r.rarities ? { name: "rarity", label: "Rank", of: Object.entries(r.rarities).sort(([a], [b]) => Number(b) - Number(a)) } : { name: "rarity", label: "Stars", max: 5, first: 5 }]}
        send={(v) => game.act.addPerson({ name: v.name!, level: Number(v.level), rank: Number(v.rank), rarity: Number(v.rarity) })} />
      <p class="note">Someone you add by hand is never changed by a connection.</p>
    </details>
  );
  if (!r.people.length) return <><Ground game={game} now={game.content.covers?.today} />{head}<Nothing game={game} title="Nobody here yet"><p>A connection can bring in everyone you own, with their gear. Or type {an(r.one)} in, and the picture finds itself.</p>{byHand}</Nothing></>;
  return (
    <>
      <Ground game={game} now={looked && coverFor(looked)} />
      <div class="everyone">
        <div>
          {head}
          {groupsShown.map((g) => (
            <section class="gallery" key={g.key} aria-label={g.name || r.many}>
              {g.name && <h2>{g.name}<small>{g.people.length}</small></h2>}
              <ul class="people">
                {g.people.map((p) => (
                  <li key={p.id}>
                    <button type="button" class={`person r${p.rarity}`} style={{ "--tone": p.tone }} aria-current={p === looked ? "true" : undefined} onClick={() => move(() => open(p.id), null, "step")} onPointerEnter={() => glance(p.id)} onFocus={() => glance(p.id)}>
                      <span class="bust"><Picture of={p.face ?? p.card ?? p.art} width={132} class="art" />{p.group && <Glyph game={game} of={p.group} size={26} label={p.group} />}{p.goal && <span class="aim" title="On your Planner"><Icon of="planner" /></span>}</span>
                      <span class="plaque" style={{ "--long": Math.max(...p.name.split(" ").map((w) => w.length)) }}><strong>{p.name}</strong><small>Lv. {p.level}<b>{sort === "weak" && p.score ? p.score : p.rank}</b></small></span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {!shown.length && <p class="note">Nobody here matches that.</p>}
          {byHand}
          {r.read && <p class="note">{r.read}</p>}
        </div>
        {looked && (
          <aside class="introduced" key={looked.id} style={{ "--tone": looked.tone }}>
            <Rarity r={r} of={looked.rarity} />
            <h2>{looked.name}</h2>
            <Kind game={game} p={looked} />
            <p class="reckon"><span>Level <b>{looked.level}</b></span><span><b>{looked.rank}</b></span>{looked.score && <span>{r.pieces} <b>{looked.score}</b></span>}</p>
            <button type="button" onClick={() => move(() => open(looked.id), null, "step")}>Open</button>
          </aside>
        )}
      </div>
    </>
  );
}

const coverFor = (p: Person): Cover => ({ name: p.name, art: p.art, face: p.gameFace ?? p.face, tone: p.tone, at: p.artAt });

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

/** What somebody wears, side by side. The one that was picked spells out everything. */
function Worn({ game, pieces }: { game: Game; pieces: PieceView[] }) {
  const [picked, pick] = useState(0), x = pieces[picked] ?? pieces[0]!;
  return (
    <>
      <ul class="gems of-worn">{pieces.map((p, i) => (
        <li key={i}>
          <button type="button" class={`gem r${p.stars ?? 0}`} title={p.slot} aria-label={`${p.slot}, ${p.main}`} aria-current={p === x ? "true" : undefined} onClick={() => pick(i)}>{p.pic ? <Picture of={p.pic} width={76} /> : <Glyph game={game} of={p.slot} size={34} />}<i class="tag">+{p.level}</i></button>
          {p.score && <b class="under">{p.score}</b>}
        </li>
      ))}</ul>
      <div class="spelled" key={picked}><p>{x.slot}</p><h3>{x.main}</h3>{x.subs.length > 0 && <ul class="subs">{x.subs.map((s, n) => <Sub key={s} of={s} on={x.counts?.[n]} />)}</ul>}</div>
    </>
  );
}

interface Part { id: string; name: string; /** The one thing to know about it, beside its name. */ fact?: ComponentChildren; room?: ComponentChildren }

/** Somebody stands before their own clock. What there is to know about them is on the left, one part at a time on the right. */
function Sheet({ game, p, back, open }: { game: Game; p: Person; back: () => void; open: (id: string) => void }) {
  const r = game.content.roster!, { Dial } = game.skin;
  const [tuning, tune] = useState(false);
  const [wanted, turn] = useKept(`${game.content.id}/part`, "about");
  const parts: Part[] = [
    { id: "about", name: "Overview" },
    ...(p.gear ? [{ id: "gear", name: r.gear, fact: p.gear.short, room: (
      <div class={`in-clock r${p.gear.stars ?? 0}`}><div class="set-in"><Dial share={p.gear.at ?? 1}>{p.gear.pic ? <Picture of={p.gear.pic} width={200} /> : <Glyph game={game} of={p.type ?? r.gear} size={110} />}</Dial></div><h2>{p.gear.name}</h2><p>{p.gear.note}</p></div>
    ) }] : []),
    ...(p.kit ? [{ id: "kit", name: p.kit.name, fact: `${p.kit.slots.filter((s) => s.have).length} of ${p.kit.slots.length}`, room: (
      <>
        <h2>{p.kit.name}<small>{p.kit.side}</small></h2>
        <ul class="worn">{p.kit.slots.map((s, i) => (
          <li key={i} class={`flat ${s.have ? "" : "missing"}`}><Tile game={game} of={s.pic} sign={s.slot} width={64} /><span class="what"><small>{s.slot}</small><strong>{s.name}</strong><small>{s.note}</small></span>{s.typed && <button type="button" class="link" onClick={() => game.act.dropPiece?.(s.typed!)}>Remove</button>}</li>
        ))}</ul>
        {p.kit.note && <p class="note">{p.kit.note}</p>}
      </>
    ) }] : []),
    ...(p.pieces.length || (r.type && !p.kit) ? [{ id: "pieces", name: r.pieces, fact: p.score, room: (
      <>
        <h2>{r.pieces}{p.sets.length > 0 && <small>{p.sets.join(", ")}</small>}</h2>
        {p.pieces.length > 0 && <Worn key={p.id} game={game} pieces={p.pieces} />}
        {p.pieces.length > 0 && p.score && <p class="verdict"><b>{p.score}</b> on average, for {p.stats.filter((s) => s.on).map((s) => s.name).join(", ") || "no stats yet"}{p.guessed && ", guessed from the main stats worn"}. <Sure>Rule of thumb</Sure> <button type="button" class="link" aria-expanded={tuning} onClick={() => tune(!tuning)}>{tuning ? "Done" : "Choose the stats"}</button></p>}
        {p.pieces.length > 0 && (tuning || !p.score) && <><p class="note">Pick the extra stats that matter for {p.name}. The score says how close each piece comes to the best one possible for them.</p><Chips label="Stats that count" items={p.stats} change={(id, on) => game.act.want(p.id, id, on)} /></>}
        {r.type && <TypePiece type={r.type} act={game.act} who={p.name} one={`Type in ${r.pieces.toLowerCase()}`} />}
      </>
    ) }] : []),
    ...(p.better?.length ? [{ id: "better", name: "Better ones", fact: `${p.better.length}`, room: (
      <>
        <h2>Better ones in your bag<small>Same set and main stat, and nobody wears them</small></h2>
        <ul class="worn">{p.better.map((x) => (
          <li key={x.slot} class="flat"><Tile game={game} of={x.pic} sign={x.slot} width={64} /><span class="what"><small>{x.slot}, now +{x.level}</small><strong>{x.main}</strong><small>{x.set}</small></span><p class="climb"><span>{x.from}</span><b>{x.to}</b></p></li>
        ))}</ul>
        <p class="note">The second number is what it will probably reach at its highest level. <Sure>Estimated</Sure></p>
      </>
    ) }] : []),
    ...(p.skills.length ? [{ id: "skills", name: r.skills, fact: p.skills.length < 5 ? p.skills.map((s) => s.level).join(" ") : undefined, room: (
      <>
        <h2>{r.skills}</h2>
        <ul class="talents">{p.skills.map((s) => <li key={s.name}>{s.pic && <Picture of={s.pic} width={64} class="round" />}<span>{s.name}</span><b>{s.level}</b></li>)}</ul>
      </>
    ) }] : []),
    { id: "goal", name: "Goal", fact: p.goal && `Lv. ${p.goal.level}`, room: (
      <>
        <h2>Goal{p.goal && <small>On your Planner</small>}</h2>
        <p class="lede">Say how far {p.name} should go, and the Planner works out what that takes.</p>
        <Form id="goal" button={p.goal ? "Change" : "Set goal"} fields={[
          { name: "level", label: "Level", max: r.maxLevel, first: p.goal?.level ?? Math.min(90, r.maxLevel) }, { name: "gear", label: r.gear, max: r.maxLevel, first: p.goal?.gear ?? Math.min(90, r.maxLevel) }, { name: "skills", label: r.skills, max: r.maxSkill ?? 10, first: p.goal?.skills ?? (r.maxSkill ?? 10) - 1 },
        ]} send={(v) => game.act.setGoal(p.id, { level: Number(v.level), gear: Number(v.gear), skills: Number(v.skills) })} />
        {p.goal && <button type="button" class="link" onClick={() => game.act.setGoal(p.id, null)}>Remove goal</button>}
      </>
    ) },
  ];
  const here = parts.find((x) => x.id === wanted) ?? parts[0]!;
  const faces = useRef<HTMLElement>(null);
  useEffect(() => { const el = faces.current?.querySelector<HTMLElement>("[aria-current]"); if (el) faces.current!.scrollLeft = el.offsetLeft - faces.current!.clientWidth / 2 + el.offsetWidth / 2; }, []);
  const { setArt } = game.act;
  return (
    <>
      <Ground game={game} now={coverFor(p)} one={Math.min(1, p.level / r.maxLevel)} reading={!!here.room}>
        {p.ranks.length > 0 && !here.room && <ul class="set-stones" role="img" aria-label={`${p.rank} of ${p.ranks.length}`}>{p.ranks.map((x, i) => <li key={i} class={x.on ? "on" : ""} style={{ "--i": i - (p.ranks.length - 1) / 2 }}>{x.pic ? <Picture of={x.pic} width={34} /> : <b>{i + 1}</b>}</li>)}</ul>}
      </Ground>
      <div class="sheet" style={{ "--tone": p.tone }}>
        <Crumbs of={[[r.many, () => move(back, null, "step")]]} />
        <header class="who-is">
          <Rarity r={r} of={p.rarity} />
          <h1 class={p.name.length > 14 ? "long" : ""}>{p.name}</h1>
          <Kind game={game} p={p} />
          <p class="reckon"><span>Level <b>{p.level}</b></span><span title={r.rankName}><b>{p.rank}</b></span></p>
          <nav class="parts" aria-label={p.name}>{parts.map((x) => <button key={x.id} type="button" aria-current={x === here ? "true" : undefined} onClick={() => move(() => turn(x.id), null, "step")}>{x.name}{x.fact && <small>{x.fact}</small>}</button>)}</nav>
        </header>
        {here.room ? <section class="reader" key={here.id} aria-label={here.name}>{here.room}</section> : (
          <div class="doing">
            <MakeCard game={game} person={p} />
            {setArt && <Tucked label="Pictures" icon="picture">
              <ChangeArt game={game} spot={{ art: p.name }} label="Change artwork" />
              <ChangeArt game={game} spot={{ face: p.name }} label="Change portrait" />
              {p.art && <button type="button" aria-pressed={p.cover ?? false} onClick={() => setArt("all", p.cover ? null : { who: p.name })}>{p.cover ? "Take them off every page" : "Show them on every page"}</button>}
            </Tucked>}
            {p.typed && <button type="button" class="link" onClick={() => { back(); game.act.dropPerson(p.id); }}>Remove {p.name}</button>}
          </div>
        )}
        {r.people.length > 1 && <nav class="faces" aria-label={r.many} ref={faces}>{r.people.map((x) => <button key={x.id} type="button" title={x.name} aria-label={x.name} aria-current={x === p ? "true" : undefined} style={{ "--tone": x.tone }} onClick={() => move(() => open(x.id))}>{x.face ? <Picture of={x.face} width={56} class="round" /> : <span class="round">{x.name[0]}</span>}</button>)}</nav>}
      </div>
    </>
  );
}
