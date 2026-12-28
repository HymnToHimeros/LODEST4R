import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { ChangeArt } from "./ArtPicker";
import { Icon } from "./Icons";
import { move } from "./move";
import { Path } from "./Orbit";
import { Clock, Cover, Doors, Glyph, Scene, useKept, type Door } from "./parts";
import type { Energy, Game } from "./types";

/** What to spend before a break of so many hours, so that nothing is lost while nobody plays. */
export const spendFirst = (e: Energy, hours: number) => (e.now === null || !e.fills ? 0 : Math.min(e.now, Math.max(0, Math.ceil((hours - e.fills.hours) * e.fills.perHour - 1e-6))));

const BREAKS = [4, 8, 10, 12, 24];
const rounds = (spend: number, e: Energy) => { const least = Math.min(...e.spends); const n = Math.ceil(spend / least); return n === 1 ? `one run of ${least}` : `${n} runs of ${least}`; };
/** For the moment before bed or work: which game still needs a visit. */
function Break({ games }: { games: Game[] }) {
  const [hours, set] = useKept("home/break", 8);
  const all = games.flatMap((game) => game.content.energies.filter((e) => e.fills).slice(0, 1).map((e) => ({ game, e, spend: spendFirst(e, hours) }))).sort((a, b) => b.spend / b.e.cap - a.spend / a.e.cap);
  if (!all.length) return null;
  const busy = all.filter((x) => x.spend > 0);
  return (
    <section class="panel break">
      <header class="panel-head"><h2>Before a break</h2><div class="chips hours" role="group" aria-label="How long you are away">{BREAKS.map((h) => <button key={h} type="button" aria-pressed={h === hours} onClick={() => set(h)}>{h} h</button>)}</div></header>
      {busy.length ? <ul class="spend">{busy.map(({ game, e, spend }) => (
        <li key={game.content.id} class={`skin-${game.skin.id}`} title={game.content.name}>
          <Glyph game={game} of={e.id} size={38} /><b>{spend}</b><p>{e.short} to spend first{e.spends.length > 0 && <small>{rounds(spend, e)}</small>}</p>
        </li>
      ))}</ul> : <p class="note">Nothing fills up in {hours} hours. You can go.</p>}
    </section>
  );
}

/** What ends before the week is over, in every game. */
function Leaving({ games }: { games: Game[] }) {
  const [far, show] = useState(false);
  const all = games.flatMap((game) => (game.content.soon ?? []).map((n) => ({ ...n, game }))).sort((a, b) => a.hours - b.hours);
  if (!all.length) return null;
  return (
    <section class="panel">
      <header class="panel-head"><h2>Gone within a week</h2></header>
      <ul class="leaving">{all.slice(0, far ? all.length : 6).map((n) => <li key={n.game.content.id + n.what} title={n.game.content.name}><Glyph game={n.game} of="game" size={28} /><p>{n.what}</p><time>{n.left}</time></li>)}</ul>
      {all.length > 6 && <button type="button" class="link" onClick={() => show(!far)}>{far ? "Show fewer" : `Show all ${all.length}`}</button>}
    </section>
  );
}

const ON_PATH = 7;

/** One game fills the window, with its clock. The others wait in a row below, and the rest of the day behind a few doors. */
export function Home({ games, day, date, open: enter, route, children }: { games: Game[]; day: string; date: string; open: (id: string) => void; /** Opens the way through all games. `going` if one was begun. */ route?: { open: () => void; going: boolean }; children?: ComponentChildren }) {
  const [id, look] = useKept("home/game", "");
  const next = games.flatMap((game) => game.content.next.map((n) => ({ ...n, game }))).sort((a, b) => a.hours - b.hours);
  // Whatever was ticked here stays in sight, so a slip can be taken back.
  const [ticked, remember] = useState<string[]>([]);
  const isOpen = (i: { done?: number; times?: number }) => (i.done ?? 0) < (i.times ?? 1);
  const daily = games.map((game) => ({ game, all: game.content.lists.filter((l) => l.daily).flatMap((l) => l.items) })).filter((g) => g.all.length > 0);
  const left = daily.reduce((n, g) => n + g.all.filter(isOpen).length, 0);
  const soon = games.reduce((n, g) => n + (g.content.soon?.length ?? 0), 0);
  const g = games.find((x) => x.content.id === id) ?? games[0]!;
  const { name, short, energies: [energy], headline } = g.content;
  const cover = g.content.covers ? g.content.covers.start : g.content.cover;
  const step = (e: KeyboardEvent) => {
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    const n = (games.indexOf(g) + by + games.length) % games.length;
    look(games[n]!.content.id);
    (e.currentTarget as HTMLElement).querySelectorAll("button")[n]?.focus();
  };
  const doors: Door[] = [
    ...(daily.length ? [{ id: "do", name: "Today", note: left ? `${left} ${left === 1 ? "thing" : "things"} left` : "Everything is done", room: () => (
      <div class="to-dos">
        {daily.map(({ game, all }) => {
          const items = all.filter((i) => isOpen(i) || ticked.includes(game.content.id + i.id));
          return (
            <div key={game.content.id} class={`skin-${game.skin.id}`}>
              <h3><Glyph game={game} of="game" size={34} />{game.content.name}</h3>
              {items.length ? <ul>{items.map((i) => (
                <li key={i.id}>
                  <button type="button" class="tick" aria-pressed={!isOpen(i)} onClick={() => { remember([...ticked, game.content.id + i.id]); game.act.tick(i.id, isOpen(i) ? (i.done ?? 0) + 1 : 0); }}>
                    <i style={{ "--at": (i.done ?? 0) / (i.times ?? 1) }} />
                    <span>{i.name}{i.note && <small>{i.note}</small>}</span>
                    {(i.times ?? 1) > 1 && <small>{i.done ?? 0} of {i.times}</small>}
                  </button>
                </li>
              ))}</ul> : <p class="note">All done</p>}
            </div>
          );
        })}
      </div>
    ) }] : []),
    ...(next.length ? [{ id: "next", name: "The next day", note: `${next[0]!.what}, ${next[0]!.time}`, room: () => (
      <Path>{next.slice(0, ON_PATH).map((n) => <div key={n.game.content.id + n.what} class={`skin-${n.game.skin.id}`} title={n.game.content.name}><Glyph game={n.game} of={n.icon ?? "game"} size={44} /><time>{n.time}</time><p>{n.what}</p></div>)}</Path>
    ) }] : []),
    ...(games.some((x) => x.content.energies.some((e) => e.fills)) ? [{ id: "break", name: "Before a break", note: "What to spend first", room: () => <Break games={games} /> }] : []),
    ...(soon ? [{ id: "gone", name: "Gone within a week", note: `${soon} ${soon === 1 ? "thing ends" : "things end"}`, room: () => <Leaving games={games} /> }] : []),
  ];
  return (
    <div class={`home-page skin-${g.skin.id}`}>
      <section class="stage lobby" style={{ "--tone": cover?.tone }}>
        <Scene key={`scene ${g.content.id}`} game={g} />
        <Cover key={g.content.id} game={g} place="start" />
        <p class="today-is">{day}<span>{date}</span></p>
        <div class="hall" key={`hall ${g.content.id}`}>
          {energy && <Clock game={g} energy={energy} />}
          <div class="hall-text">
            <h1>{name}</h1>
            {energy && <p class="say">{energy.now === null ? `${energy.short} not typed in yet` : energy.full ? <>{energy.short} full in <strong>{energy.full}</strong></> : energy.now < energy.cap ? "Not filling yet" : <strong class="now-full">{energy.short} full</strong>}</p>}
            {headline && <p>{headline}</p>}
            <div class="entries"><button type="button" class="enter" onClick={() => move(() => enter(g.content.id))}>Open {short}</button>{route && <button type="button" class="quiet with-time" onClick={() => move(route.open)}><Icon of="route" />{route.going ? "Go on with my route" : "I have 20 minutes"}</button>}</div>
          </div>
        </div>
        <ChangeArt key={`change ${g.content.id}`} game={g} spot={{ place: "start" }} />
        {games.length > 1 && (
          <div class="pick-game" role="group" aria-label="Games" onKeyDown={step}>
            {games.map((x) => { const e = x.content.energies[0]; return (
              <button key={x.content.id} type="button" class={`skin-${x.skin.id}`} aria-pressed={x === g} aria-label={x.content.name} title={x.content.name} style={{ "--at": e ? Math.min(1, (e.now ?? 0) / e.cap) : 0 }} onClick={() => move(() => (x === g ? enter(x.content.id) : look(x.content.id)))}><Glyph game={x} of="game" size={68} /></button>
            ); })}
          </div>
        )}
      </section>
      {children}
      <Doors id="home/door" label="The rest of the day" doors={doors} />
    </div>
  );
}
