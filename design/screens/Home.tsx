import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { Path } from "./Orbit";
import { Cover, Glyph, Scene, useKept } from "./parts";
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

/** Every game stands side by side, then the next day in order, then what is still open. */
export function Home({ games, day, date, open: enter, children }: { games: Game[]; day: string; date: string; open: (id: string) => void; children?: ComponentChildren }) {
  const next = games.flatMap((game) => game.content.next.map((n) => ({ ...n, game }))).sort((a, b) => a.hours - b.hours);
  // Whatever was ticked here stays in sight, so a slip can be taken back.
  const [ticked, remember] = useState<string[]>([]);
  const isOpen = (i: { done?: number; times?: number }) => (i.done ?? 0) < (i.times ?? 1);
  const daily = games.map((game) => ({ game, all: game.content.lists.filter((l) => l.daily).flatMap((l) => l.items) })).filter((g) => g.all.length > 0);
  const left = daily.reduce((n, g) => n + g.all.filter(isOpen).length, 0);
  return (
    <div class="home-page">
      <header class="day">
        <h1>{day}<small>{date}</small></h1>
        {daily.length > 0 && <p>{left ? <><strong>{left}</strong> {left === 1 ? "thing" : "things"} left for today</> : "Everything is done for today"}</p>}
      </header>
      <div class={`worlds n${games.length}`}>
        {games.map((g) => {
          const { skin, content: { id, name, energies: [energy], headline, pulls, cover } } = g;
          const share = energy ? (energy.now ?? 0) / energy.cap : 0;
          return (
            <button key={id} type="button" class={`world skin-${skin.id} ${skin.standing ? "stands" : ""}`} style={{ "--tone": cover?.tone, "--at": share }} onClick={() => enter(id)}>
              <Scene game={g} />
              <Cover game={g} />
              <span class="world-text">
                <span class="world-name">{name}</span>
                {energy && <span class="world-now"><Glyph game={g} of={energy.id} size={34} /><b>{energy.now ?? "–"}</b><i>/{energy.cap}</i></span>}
                {energy && <span class="fill" />}
                {energy && <span>{energy.now === null ? `${energy.short} not typed in yet` : energy.full ? <>Full in <strong>{energy.full}</strong></> : energy.now < energy.cap ? "Not filling yet" : <strong class="now-full">{energy.short} full</strong>}</span>}
                <span class="world-more">{[headline, pulls && pulls.banners[0]!.saved > 0 && `${pulls.banners[0]!.saved} ${(pulls.banners[0]!.saved === 1 ? pulls.one : pulls.many).toLowerCase()} saved`].filter(Boolean).map((x) => <span key={String(x)}>{x}</span>)}</span>
              </span>
            </button>
          );
        })}
      </div>
      {children}
      {next.length > 0 && (
        <section class="ahead">
          <h2>The next day</h2>
          <Path>{next.slice(0, ON_PATH).map((n) => <div key={n.game.content.id + n.what} class={`skin-${n.game.skin.id}`} title={n.game.content.name}><Glyph game={n.game} of={n.icon ?? "game"} size={34} /><time>{n.time}</time><p>{n.what}</p></div>)}</Path>
        </section>
      )}
      <div class="panels before">
        <Break games={games} /><Leaving games={games} />
      </div>
      {daily.length > 0 && (
        <section class="to-do">
          <h2>Still to do today</h2>
          <div class="to-dos">
            {daily.map(({ game, all }) => {
              const items = all.filter((i) => isOpen(i) || ticked.includes(game.content.id + i.id));
              return (
                <div key={game.content.id} class={`skin-${game.skin.id}`}>
                  <h3><Glyph game={game} of="game" size={28} />{game.content.name}</h3>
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
        </section>
      )}
    </div>
  );
}
