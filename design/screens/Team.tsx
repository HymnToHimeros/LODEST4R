import type { ComponentChildren } from "preact";
import { useContext, useEffect, useState } from "preact/hooks";
import { Ground, Hall } from "./Ground";
import { move } from "./move";
import { Amount, Doors, enter, Sure, Tabs, Toggle, useKept, type Door, type PageProps } from "./parts";
import { Picture } from "./Picture";
import { Poster } from "./Poster";
import { ToolsHere } from "./Prints";
import type { Fighter, Game, Lift, Mate, TeamCard, TeamsView } from "./types";

const and = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
const names = (l: Mate[]) => and(l.map((m) => m.name));
const portrait = (m: Mate) => m.face ?? m.card ?? m.art;

/** Somebody's face, or their first letter as long as there is no picture. */
const Face = ({ of: m, size = 56 }: { of: Mate; size?: number }) => <span class="of-face" title={m.name} style={{ "--tone": m.tone, "--size": `${size}px` }}>{portrait(m) ? <Picture of={portrait(m)} width={size} class="round" /> : <span class="round" aria-hidden="true">{m.name[0]}</span>}</span>;
const Faces = ({ of, size }: { of: Mate[]; size?: number }) => <span class="of-faces" aria-hidden="true">{of.map((m) => <Face key={m.id} of={m} size={size} />)}</span>;

/** What is worth doing, and where the team stands after that. */
const Lifts = ({ of, who }: { of: Lift[]; /** Say whom it is about. */ who?: boolean }) => (
  <ul class="ledger lifts">{of.map((l) => <li key={`${l.who.id} ${l.text}`}>{who && <Face of={l.who} size={44} />}<p><strong>{l.text}</strong>{who && <small>{l.who.name}</small>}</p><b>{l.to}%</b></li>)}</ul>
);

/** One team in a list: who is in it, and how strong it is. */
function Row({ of: x, percent, more, on, open }: { of: TeamCard; percent: number; more?: string; on?: boolean; open: () => void }) {
  return <li><button type="button" class="team-row" aria-current={on ? "true" : undefined} onClick={open}><Faces of={x.seats} /><span><strong>{x.seats.map((s) => s.name).join(", ")}</strong><small>{[x.kind, more].filter(Boolean).join(". ")}</small></span><b>{percent}%</b></button></li>;
}

/** Everything there is to say about the open team: why it works, what helps it, what to give everybody. */
function This({ x, once }: { x: TeamCard; once: boolean }) {
  const { openPage } = useContext(ToolsHere), dressed = x.seats.filter((s) => s.wears);
  return (
    <div class="this-team">
      <section><h2>Why it works</h2><ul class="reasons">{x.good.map((g) => <li key={g}>{g}</li>)}{x.weak.map((w) => <li key={w} class="weak">{w}</li>)}</ul>{x.order && <p><strong>Who acts when</strong> {x.order}</p>}</section>
      {!once && x.lifts.length > 0 && <section><h2>What helps it most</h2><p class="note">The team's percent after each step alone.</p><Lifts of={x.lifts} who /></section>}
      {dressed.length > 0 && <section><h2>What to give them here</h2><ul class="ledger">{dressed.map((s) => <li key={s.id}><Face of={s} size={44} /><p><strong>{s.wears![0]}</strong><small>{s.wears!.slice(1).filter(Boolean).join(". ")}</small></p><b /></li>)}</ul></section>}
      {x.known.length > 0 && openPage && <p class="note">Written down by {x.known.map((k, i) => <>{i > 0 && ", "}<button key={k.url} type="button" class="link" onClick={() => openPage(k.url)}>{k.name}</button></>)}</p>}
    </div>
  );
}

const SHOWN = 12;
/** Every team worth knowing, or those of one character. */
function All({ game, t, teams, once, at, open }: { game: Game; t: TeamsView; teams: TeamCard[]; once: boolean; at?: TeamCard; open: (id: string) => void }) {
  const [who, filter] = useKept(`${game.content.name}/team-of`, ""), [more, show] = useState(false);
  const own = t.fighters.filter((f) => teams.some((x) => x.seats.some((s) => s.id === f.id))).sort((a, b) => a.name.localeCompare(b.name)), one = own.find((f) => f.id === who);
  const list = one ? teams.filter((x) => x.seats.some((s) => s.id === one.id)) : teams;
  return (
    <>
      <div class="tools"><select aria-label="Teams with" value={one?.id ?? ""} onChange={(e) => filter(e.currentTarget.value)}><option value="">Teams of everybody</option>{own.map((f) => <option key={f.id} value={f.id}>Teams with {f.name}</option>)}</select></div>
      <ul class="team-list">{list.slice(0, more ? list.length : SHOWN).map((x) => { const lead = x.seats.find((s) => s.lead) ?? x.seats[0]!, n = once ? x.onceOfLead : x.nowOfLead; return <Row key={x.id} of={x} on={x.id === at?.id} percent={once ? x.once : x.now} more={[`${n}% of what ${lead.name} can reach`, !once && t.knows ? `${x.once}% once built` : ""].filter(Boolean).join(", ")} open={() => open(x.id)} />; })}</ul>
      {list.length > SHOWN && !more && <button type="button" class="link" onClick={() => show(true)}>Show all {list.length}</button>}
    </>
  );
}

/** Who isn't here yet and would make the best teams stronger. */
function Get({ t }: { t: TeamsView }) {
  return (
    <>
      <p class="lede">What somebody new would do for your two best teams, once everybody is well built.</p>
      <ul class="ledger wanted">{t.wished.map((w) => <li key={w.who.id}><Face of={w.who} size={64} /><p><strong>{w.who.name}{w.who.leaked && <Sure>Leaked</Sure>}</strong><small>With {names(w.with)}{w.note && `. ${w.note}`}</small></p><b>+{w.more}<small>{w.from && `${w.from.map((n) => `${n}%`).join(" and ")} without, `}{w.to.map((n) => `${n}%`).join(" and ")}{w.from && " with them"}</small></b></li>)}</ul>
    </>
  );
}

/** One of the person's own characters: whether they count, what helps them, and what to give them. */
function About({ game, f, open }: { game: Game; f: Fighter; open: (id: string) => void }) {
  const { act } = game, { copies } = game.content.team!;
  return (
    <section class="about-one" key={f.id}>
      <header><h2>{f.name}</h2>{f.state && <p>{f.state}</p>}{f.unknown && <p class="note">{f.unknown}</p>}</header>
      {act.count && (f.ticked
        ? <div class="wallet">{copies && <Amount id="team-copies" label={copies} max={6} value={f.copies ?? 0} set={(n) => act.count!(f.id, n)} />}<button type="button" class="link" onClick={() => act.count!(f.id, null)}>I don't have {f.name}</button></div>
        : <Toggle id="team-counts" label="Use them in teams" on={!f.out} change={(on) => act.count!(f.id, on ? null : "out")} />)}
      {f.best && <p>Best team now: <strong>{f.best.now}%</strong> with {names(f.best.with)}{f.best.once > f.best.now && `, and up to ${f.best.once}% once built`}. <button type="button" class="link" onClick={() => open(f.best!.id)}>Open it</button></p>}
      {f.lifts.length > 0 && <><h3>What helps them most</h3><Lifts of={f.lifts} /></>}
      {f.builds.length > 0 && <><h3>What to give them</h3><ul class="ledger">{f.builds.map((b, i) => <li key={i}><p><strong>{b.weapon}{b.worn && <Sure>Worn now</Sure>}</strong><small>{[b.set, b.stats, b.with.length ? `For teams with ${names(b.with)}` : ""].filter(Boolean).join(". ")}</small></p><b><small>{b.teams} {b.teams === 1 ? "team" : "teams"}</small></b></li>)}</ul></>}
      {f.swaps.map((s) => <details key={s.name} class="by-hand"><summary>{s.name}</summary><p class="note">What their team gains or loses next to the first one above.</p><ul class="ledger">{s.list.map((x) => <li key={x.name}><p><strong>{x.name}</strong></p><b>{x.worth}</b></li>)}</ul></details>)}
    </section>
  );
}

const MOST = 18;
/** Everybody the person has, each on a small clock that shows how ready they are. */
function Own({ game, t, open }: { game: Game; t: TeamsView; open: (id: string) => void }) {
  const { Dial } = game.skin, [who, pick] = useKept(`${game.content.name}/fighter`, ""), [find, look] = useState(""), [more, show] = useState(false);
  const all = [...t.fighters].sort((a, b) => Number(a.out ?? false) - Number(b.out ?? false) || (b.best?.now ?? 0) - (a.best?.now ?? 0) || b.rarity - a.rarity), word = find.trim().toLowerCase();
  const list = all.filter((f) => f.name.toLowerCase().includes(word)), at = all.find((f) => f.id === who) ?? all[0];
  return (
    <>
      {all.length > MOST && <div class="tools"><input class="find" type="search" aria-label="Search" placeholder="Search" value={find} onInput={(e) => look(e.currentTarget.value)} /></div>}
      <section class="aims"><ul>{list.slice(0, more || word ? list.length : MOST).map((f) => <li key={f.id}><button type="button" aria-pressed={f === at} class={f.out ? "left-out" : ""} title={f.name} style={{ "--tone": f.tone }} onClick={() => pick(f.id)}><Dial share={f.out ? 0 : f.ready ?? 1}>{portrait(f) ? <Picture of={portrait(f)} width={96} class="round" /> : <b>{f.name[0]}</b>}</Dial><span>{f.name}</span></button></li>)}</ul>
        {!more && !word && list.length > MOST && <button type="button" class="link" onClick={() => show(true)}>Show all {list.length}</button>}</section>
      {at && <About game={game} f={at} open={open} />}
    </>
  );
}

/** Tap whoever you have. They count from then on, without anything typed in. */
function Add({ game, t }: { game: Game; t: TeamsView }) {
  const [find, look] = useState(""), word = find.trim().toLowerCase(), { count } = game.act;
  return (
    <>
      {t.others.length > MOST && <div class="tools"><input class="find" type="search" aria-label="Search" placeholder="Search" value={find} onInput={(e) => look(e.currentTarget.value)} /></div>}
      <ul class="to-add">{t.others.filter((m) => m.name.toLowerCase().includes(word)).map((m) => <li key={m.id}><button type="button" title={`I have ${m.name}`} onClick={() => count?.(m.id, 0)}><Face of={m} size={64} /><span>{m.name}</span>{m.leaked && <small>Leaked</small>}</button></li>)}</ul>
    </>
  );
}

/** The best team stands on top, as tall as the page. Everything about it, the other teams, and who would help, lie behind a few doors. */
export function Team({ game, offer }: PageProps) {
  const { name, team: t } = game.content, { act } = game;
  const [later, turn] = useKept(`${name}/once`, false), [picked, pick] = useKept(`${name}/team`, "");
  // Worked out as soon as somebody looks, and again whenever something about the account has changed.
  useEffect(() => { act.teams?.(); });
  if (!t) return null;
  const once = later && t.knows, teams = once ? t.byOnce.flatMap((id) => t.teams.find((x) => x.id === id) ?? []) : t.teams, at = teams.find((x) => x.id === picked) ?? teams[0], percent = (x: TeamCard) => (once ? x.once : x.now);
  const lead = at && (at.seats.find((s) => s.lead) ?? at.seats[0]!), door = `${name}/team-room`, pair = (once ? t.pairOnce : t.pair)?.map((id) => t.teams.find((x) => x.id === id)!), nobody = !t.fighters.length && t.others.length > 0;
  const open = (id: string) => move(() => { pick(id); enter(door, "this"); document.querySelector("main")?.scrollTo(0, 0); });
  const doors: Door[] = at ? [
    { id: "this", name: "This team", note: at.kind, room: () => <This x={at} once={once} /> },
    { id: "all", name: "All teams", note: `${teams.length} worth a look`, room: () => <All game={game} t={t} teams={teams} once={once} at={at} open={open} /> },
    ...(pair ? [{ id: "two", name: "Two at once", note: pair.map((x) => `${percent(x)}%`).join(" and "), room: () => <><p class="lede">The two strongest teams that share nobody, for fights with two sides.</p><ul class="team-list">{pair.map((x) => <Row key={x.id} of={x} percent={percent(x)} open={() => open(x.id)} />)}</ul></> }] : []),
    ...(t.wished.length ? [{ id: "get", name: "Who to get", note: `${t.wished[0]!.who.name} helps most`, room: () => <Get t={t} /> }] : []),
    { id: "own", name: "Your characters", note: `${t.fighters.length}`, room: () => <Own game={game} t={t} open={open} /> },
  ] : [];
  const cover = lead && { name: lead.name, art: lead.art, card: lead.card, face: lead.gameFace ?? lead.face, tone: lead.tone, at: lead.artAt };
  let say: ComponentChildren;
  if (at && lead) say = <><p class="say"><strong>{lead.name}</strong> with {names(at.seats.filter((s) => s !== lead))}</p><p>{once ? "Once everybody here is finished." : t.knows ? `As they are now. Once everybody is finished, ${at.once}%.` : "If everybody is well built."} <Sure>Estimated</Sure></p></>;
  else if (t.busy === "first") say = <p class="say" role="status">Looking for your best teams</p>;
  else say = <><p class="say">{nobody ? "Who do you have?" : t.none}</p>{nobody && <p>Tap everybody you own. The teams work themselves out.</p>}</>;
  return (
    <>
      <Ground game={game} place="team" who={cover} />
      <Hall game={game} title="Team" share={at ? percent(at) / 100 : 0} now={at ? `${percent(at)}%` : "–"} of={at && "of the best there is"}>
        {t.knows && at && <Tabs label="How they are built" of={[["now", "As you are now"], ["once", "Once built"]]} at={once ? "once" : "now"} go={(id) => turn(id === "once")} />}
        {say}
        {t.busy === "finer" && <p class="note" role="status">Still trying out more ideas.</p>}
      </Hall>
      {offer}
      {at && <ul class="posters lineup">{at.seats.map((s) => <li key={s.id}><Poster game={game} of={{ name: s.name, art: s.art ?? s.card, face: s.gameFace ?? s.face, tone: s.tone, at: s.artAt }} ware={s.face}><small>{s.role}{s.leaked && ", leaked"}</small>{!once && s.ready !== undefined && <span class="track" role="img" aria-label={`${Math.round(s.ready * 100)}% ready`} style={{ "--at": Math.min(1, s.ready) }} />}{!once && s.state && <small>{s.state}</small>}</Poster></li>)}</ul>}
      {doors.length > 0 && <Doors id={door} label="Team" doors={doors} />}
      {nobody ? <Add game={game} t={t} /> : t.others.length > 0 && <details class="by-hand"><summary>Add somebody you have</summary><Add game={game} t={t} /></details>}
      <details class="by-hand"><summary>How sure is this?</summary><ul class="reasons">{t.trust.map((x) => <li key={x}>{x}</li>)}</ul><Thanks of={t.thanks} /></details>
    </>
  );
}

function Thanks({ of }: { of: TeamsView["thanks"] }) {
  const { openPage } = useContext(ToolsHere);
  return of.length ? <p class="note">With thanks to {of.map((k, i) => <>{i > 0 && ", "}{openPage ? <button key={k.url} type="button" class="link" onClick={() => openPage(k.url)}>{k.name}</button> : k.name}</>)}.</p> : null;
}
