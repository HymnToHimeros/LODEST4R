import { useContext, useEffect, useState } from "preact/hooks";
import { Ground, Hall } from "./Ground";
import { move } from "./move";
import { Amount, Doors, enter, Sure, Tabs, Toggle, useKept, type Door, type PageProps } from "./parts";
import { Picture } from "./Picture";
import { Poster } from "./Poster";
import { ToolsHere } from "./Prints";
import type { Cover, Fighter, Game, Lift, Mate, TeamCard, TeamsView } from "./types";

const and = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
const names = (l: Mate[]) => and(l.map((m) => m.name));
const portrait = (m: Mate) => m.face ?? m.card ?? m.art;

/** Somebody's face, or their first letter as long as there is no picture. */
const Face = ({ of: m, size = 56 }: { of: Mate; size?: number }) => <span class="of-face" title={m.name} style={{ "--tone": m.tone, "--size": `${size}px` }}>{portrait(m) ? <Picture of={portrait(m)} width={size} class="round" /> : <span class="letter" aria-hidden="true">{m.name[0]}</span>}</span>;
const coverFor = (m: Mate): Cover => ({ name: m.name, art: m.art ?? m.card, card: m.card, face: m.gameFace ?? m.face, tone: m.tone, at: m.artAt });

/** What is worth doing, and where the team stands after that. `from` is where it stands now. */
const Lifts = ({ of, from, who }: { of: Lift[]; from?: number; /** Say whom it is about. */ who?: boolean }) => (
  <ul class="ledger lifts">{of.map((l) => <li key={`${l.who.id} ${l.text}`}>{who && <Face of={l.who} size={52} />}<p><strong>{l.text}</strong>{who && <small>{l.who.name}</small>}</p><b>{from !== undefined && l.to > from ? `+${l.to - from}` : l.to}%{from !== undefined && <small>to {l.to}%</small>}</b></li>)}</ul>
);

/** A whole team as one picture: everybody side by side, and how strong they are together. */
function Squad({ of: x, percent, more, on, open }: { of: TeamCard; percent: number; more?: string; on?: boolean; open: () => void }) {
  return (
    <li><button type="button" class="squad" aria-current={on ? "true" : undefined} onClick={open}>
      <span class="as-one">{x.seats.map((m) => <span key={m.id} style={{ "--tone": m.tone }}>{m.card ?? portrait(m) ? <Picture of={(m.card ?? portrait(m))!} width={150} height={0} /> : <i>{m.name[0]}</i>}</span>)}</span>
      <b>{percent}%</b><span><strong>{x.seats.map((m) => m.name).join(", ")}</strong><small>{[more, x.kind].filter(Boolean).join(". ")}</small></span>
    </button></li>
  );
}

/** Everything there is to say about the open team: what helps it, what to give everybody, and why it works. */
function This({ x, once }: { x: TeamCard; once: boolean }) {
  const { openPage } = useContext(ToolsHere), dressed = x.seats.filter((s) => s.wears);
  return (
    <div class="about-team">
      {!once && x.lifts.length > 0 && <section><h2>What helps it most</h2><Lifts of={x.lifts} from={x.now} who /></section>}
      {dressed.length > 0 && <section><h2>What to give them here</h2><ul class="ledger gives">{dressed.map((s) => <li key={s.id}><Face of={s} size={52} /><p><strong>{s.wears![0]}</strong><small>{s.wears![1]}</small>{s.wears![2] && <small>{s.wears![2]}</small>}</p></li>)}</ul></section>}
      <section class="why"><h2>Why it works</h2><ul class="reasons">{x.good.map((g) => <li key={g}>{g}</li>)}{x.weak.map((w) => <li key={w} class="weak">{w}</li>)}{x.order && <li>Who acts when: {x.order}</li>}</ul>
        {x.known.length > 0 && openPage && <p class="hint">Written down by {x.known.map((k, i) => <>{i > 0 && ", "}<button key={k.url} type="button" class="link" onClick={() => openPage(k.url)}>{k.name}</button></>)}</p>}</section>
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
      <ul class="squads">{list.slice(0, more ? list.length : SHOWN).map((x) => <Squad key={x.id} of={x} on={x.id === at?.id} percent={once ? x.once : x.now} more={!once && t.knows && x.once > x.now ? `${x.once}% once built` : undefined} open={() => open(x.id)} />)}</ul>
      {list.length > SHOWN && !more && <p class="by-hand"><button type="button" class="quiet" onClick={() => show(true)}>Show all {list.length}</button></p>}
    </>
  );
}

/** Who isn't here yet and would make the best teams stronger. */
function Get({ game, t }: { game: Game; t: TeamsView }) {
  return (
    <>
      <p class="say">What somebody new would do for your two best teams, once everybody is well built. <Sure>Estimated</Sure></p>
      <ul class="posters wanted" style={{ "--n": t.wished.length }}>{t.wished.map((w) => (
        <li key={w.who.id}><Poster game={game} of={coverFor(w.who)} ware={w.who.face}>
          <b>+{w.more}%</b>
          <small>With {names(w.with)}{w.who.leaked && ". Leaked"}</small>
          <small>{w.from && `${w.from.map((n) => `${n}%`).join(" and ")} now, `}{w.to.map((n) => `${n}%`).join(" and ")}{w.from && " with them"}{w.note && `. ${w.note}`}</small>
        </Poster></li>
      ))}</ul>
    </>
  );
}

/** One of the person's own characters: whether they count, what helps them, and what to give them. */
function About({ game, f, open }: { game: Game; f: Fighter; open: (id: string) => void }) {
  const { act } = game, { copies } = game.content.team!;
  return (
    <section class="about-one" key={f.id}>
      <header>{(f.art ?? f.card) && <span class="art-slip" style={{ "--tone": f.tone }}><Picture of={(f.card ?? f.art)!} width={360} height={0} /></span>}<h2>{f.name}</h2>{f.state && <p>{f.state}</p>}{f.unknown && <p class="hint">{f.unknown}</p>}</header>
      {act.count && (f.ticked
        ? <div class="wallet">{copies && <Amount id="team-copies" label={copies} max={6} value={f.copies ?? 0} set={(n) => act.count!(f.id, n)} />}<button type="button" class="link" onClick={() => act.count!(f.id, null)}>I don't have {f.name}</button></div>
        : <Toggle id="team-counts" label="Use them in teams" on={!f.out} change={(on) => act.count!(f.id, on ? null : "out")} />)}
      {f.best && <p>Best team now: <strong>{f.best.now}%</strong> with {names(f.best.with)}{f.best.once > f.best.now && `, and up to ${f.best.once}% once built`}. <button type="button" class="link" onClick={() => open(f.best!.id)}>Open it</button></p>}
      {f.lifts.length > 0 && <><h3>What helps them most</h3><Lifts of={f.lifts} from={f.best?.now} /></>}
      {f.builds.length > 0 && <><h3>What to give them</h3><ul class="ledger">{f.builds.map((b, i) => <li key={i}><p><strong>{b.weapon}{b.worn && <Sure>Worn now</Sure>}</strong><small>{[b.set, b.stats, b.with.length ? `For teams with ${names(b.with)}` : ""].filter(Boolean).join(". ")}</small></p><b><small>{b.teams} {b.teams === 1 ? "team" : "teams"}</small></b></li>)}</ul></>}
      {f.swaps.map((s) => <details key={s.name} class="fold"><summary>{s.name}</summary><p class="hint">What their team gains or loses next to the first one above.</p><ul class="ledger">{s.list.map((x) => <li key={x.name}><p><strong>{x.name}</strong></p><b>{x.worth}</b></li>)}</ul></details>)}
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
    <div class="own-people">
      <section class="aims">
        {all.length > MOST && <div class="tools"><input class="find" type="search" aria-label="Search" placeholder="Search" value={find} onInput={(e) => look(e.currentTarget.value)} /></div>}
        <ul>{list.slice(0, more || word ? list.length : MOST).map((f) => <li key={f.id}><button type="button" aria-pressed={f === at} class={f.out ? "left-out" : ""} title={f.ready === undefined ? f.name : `${f.name}, ${Math.round(f.ready * 100)}% ready`} style={{ "--tone": f.tone }} onClick={() => pick(f.id)}><Dial share={f.out ? 0 : f.ready ?? 1}>{portrait(f) ? <Picture of={portrait(f)} width={96} class="round" /> : <b>{f.name[0]}</b>}</Dial><span>{f.name}</span></button></li>)}</ul>
        {!more && !word && list.length > MOST && <p class="by-hand"><button type="button" class="quiet" onClick={() => show(true)}>Show all {list.length}</button></p>}
      </section>
      {at && <About game={game} f={at} open={open} />}
    </div>
  );
}

/** Tap whoever you have. They count from then on, without anything typed in. */
function Add({ game, t }: { game: Game; t: TeamsView }) {
  const [find, look] = useState(""), word = find.trim().toLowerCase(), { count } = game.act;
  return (
    <>
      {t.others.length > MOST && <div class="tools"><input class="find" type="search" aria-label="Search" placeholder="Search" value={find} onInput={(e) => look(e.currentTarget.value)} /></div>}
      <ul class="to-add">{t.others.filter((m) => m.name.toLowerCase().includes(word)).map((m) => <li key={m.id}><button type="button" title={`I have ${m.name}`} onClick={() => count?.(m.id, 0)}><Face of={m} size={76} /><span>{m.name}</span>{m.leaked && <small>Leaked</small>}</button></li>)}</ul>
    </>
  );
}

/** Everybody of the best team stands side by side, as tall as the window. Everything about it, the other teams, and who would help, lie behind a few doors. */
export function Team({ game, offer }: PageProps) {
  const { name, team: t } = game.content, { act } = game;
  const [later, turn] = useKept(`${name}/once`, false), [picked, pick] = useKept(`${name}/team`, ""), [, look] = useKept(`${name}/fighter`, "");
  // Worked out as soon as somebody looks, and again whenever something about the account has changed.
  useEffect(() => { act.teams?.(); });
  if (!t) return null;
  const once = later && t.knows, teams = once ? t.byOnce.flatMap((id) => t.teams.find((x) => x.id === id) ?? []) : t.teams, at = teams.find((x) => x.id === picked) ?? teams[0], percent = (x: TeamCard) => (once ? x.once : x.now);
  const lead = at && (at.seats.find((s) => s.lead) ?? at.seats[0]!), door = `${name}/team-room`, pair = (once ? t.pairOnce : t.pair)?.map((id) => t.teams.find((x) => x.id === id)!), waits = !at && t.busy === "first", nobody = !t.fighters.length && t.others.length > 0;
  const open = (id: string) => move(() => { pick(id); enter(door, "this"); document.querySelector("main")?.scrollTo(0, 0); });
  const doors: Door[] = at ? [
    { id: "this", name: "This team", note: at.kind, room: () => <This x={at} once={once} /> },
    { id: "all", name: "All teams", note: `${teams.length} worth a look`, room: () => <All game={game} t={t} teams={teams} once={once} at={at} open={open} /> },
    ...(pair ? [{ id: "two", name: "Two at once", note: pair.map((x) => `${percent(x)}%`).join(" and "), room: () => <><p class="say">The two strongest teams that share nobody, for fights with two sides.</p><ul class="squads two">{pair.map((x) => <Squad key={x.id} of={x} percent={percent(x)} open={() => open(x.id)} />)}</ul></> }] : []),
    ...(t.wished.length ? [{ id: "get", name: "Who to get", note: `${t.wished[0]!.who.name.split(" • ").at(-1)} helps most`, room: () => <Get game={game} t={t} /> }] : []),
    { id: "own", name: "Your characters", note: `${t.fighters.length} here`, room: () => <Own game={game} t={t} open={open} /> },
  ] : [];
  return (
    <>
      <Ground game={game} place="team" quiet={!nobody} />
      <div class={at || waits ? "parade" : ""}>
        <Hall game={game} title="Team" share={at ? percent(at) / 100 : 0} now={at ? `${percent(at)}%` : "–"} of={at && "of the best there is"}>
          {at && lead ? <>
            {t.knows && <Tabs label="How they are built" of={[["now", "As you are now"], ["once", "Once built"]]} at={once ? "once" : "now"} go={(id) => turn(id === "once")} />}
            <p class="say"><strong>{lead.name}</strong> with {names(at.seats.filter((s) => s !== lead))}</p>
            <p>{once ? "Once everybody here is finished." : t.knows ? `As they are now. Once everybody is finished, ${at.once}%.` : "If everybody is well built."} <Sure>Estimated</Sure></p>
          </> : waits ? <p class="say" role="status">Looking for your best teams</p> : <><p class="say">{nobody ? "Who do you have?" : t.none}</p>{nobody && <p>Tap everybody you own. The teams work themselves out.</p>}</>}
          {t.busy === "finer" && <p class="hint" role="status">Still trying out more ideas.</p>}
        </Hall>
        {at && <ul class="lineup">{[...at.seats].sort((a, b) => Number(b === lead) - Number(a === lead)).map((s) => (
          <li key={s.id} class={s === lead ? "lead" : ""}><Poster game={game} of={coverFor(s)} ware={s.face} press={() => { look(s.id); enter(door, "own"); }}>
            <small>{s.role}{s.leaked && ", leaked"}</small>
            {once ? s.wears && <small>{s.wears[0]}</small> : s.ready !== undefined && <><span class="track" aria-hidden="true" style={{ "--at": Math.min(1, s.ready) }} /><small>{Math.round(Math.min(1, s.ready) * 100)}% ready</small></>}
          </Poster></li>
        ))}</ul>}
        {waits && <ul class="lineup to-come" aria-hidden="true">{[0, 1, 2, 3].map((i) => <li key={i}><Poster game={game} of={{ name: "", tone: "var(--light)" }} /></li>)}</ul>}
      </div>
      {offer}
      {doors.length > 0 && <Doors id={door} label="Team" doors={doors} />}
      {nobody ? <Add game={game} t={t} /> : t.others.length > 0 && <details class="fold"><summary>Add somebody you have</summary><Add game={game} t={t} /></details>}
      <details class="fold"><summary>How sure is this?</summary><ul class="reasons">{t.trust.map((x) => <li key={x}>{x}</li>)}</ul><Thanks of={t.thanks} /></details>
    </>
  );
}

function Thanks({ of }: { of: TeamsView["thanks"] }) {
  const { openPage } = useContext(ToolsHere);
  return of.length ? <p class="hint">With thanks to {of.map((k, i) => <>{i > 0 && ", "}{openPage ? <button key={k.url} type="button" class="link" onClick={() => openPage(k.url)}>{k.name}</button> : k.name}</>)}.</p> : null;
}
