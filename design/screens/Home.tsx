import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { Cover, Scene, useKept } from "./parts";
import type { Energy, Game } from "./types";

/** What to spend before a break of so many hours, so that nothing is lost while nobody plays. */
export const spendFirst = (e: Energy, hours: number) => (e.now === null || !e.fills ? 0 : Math.min(e.now, Math.max(0, Math.ceil((hours - e.fills.hours) * e.fills.perHour - 1e-6))));

const BREAKS = [4, 8, 10, 12, 24];
/** For the moment before bed or work: which game still needs a visit. */
function Break({ games }: { games: Game[] }) {
  const [hours, set] = useKept("home/break", 8);
  const all = games.flatMap((game) => game.content.energies.filter((e) => e.fills).slice(0, 1).map((e) => ({ game, e, spend: spendFirst(e, hours) }))).sort((a, b) => b.spend / b.e.cap - a.spend / a.e.cap);
  if (!all.length) return null;
  const busy = all.filter((x) => x.spend > 0);
  return (
    <section class="ahead">
      <h2>Before a break</h2>
      <div class="chips plain" role="group" aria-label="How long you are away">{BREAKS.map((h) => <button key={h} type="button" aria-pressed={h === hours} onClick={() => set(h)}>{h} h</button>)}</div>
      {busy.length ? <ol>{busy.map(({ game, e, spend }) => (
        <li key={game.content.id} class={`skin-${game.skin.id}`}>
          <time>{spend}</time><span class="pin"><game.skin.Mark /></span><p>Spend {spend} {e.short} first<small>{game.content.name}{e.spends.length > 0 && `, ${rounds(spend, e)}`}</small></p>
        </li>
      ))}</ol> : <p class="note">Nothing fills up in {hours} hours. You can go.</p>}
    </section>
  );
}
const rounds = (spend: number, e: Energy) => { const least = Math.min(...e.spends); const n = Math.ceil(spend / least); return n === 1 ? `one run of ${least}` : `${n} runs of ${least}`; };

/** Every game at a glance, then the next day in order. */
export function Home({ games, day, date, open: enter, children }: { games: Game[]; day: string; date: string; open: (id: string) => void; children?: ComponentChildren }) {
  const next = games.flatMap((game) => game.content.next.map((n) => ({ ...n, game }))).sort((a, b) => a.hours - b.hours);
  // Whatever was ticked here stays in sight, so a slip can be taken back.
  const [ticked, remember] = useState<string[]>([]);
  const [all, show] = useState(false);
  const open = games.flatMap((game) => game.content.lists.filter((l) => l.daily).flatMap((l) => l.items).filter((i) => (i.done ?? 0) < (i.times ?? 1) || ticked.includes(game.content.id + i.id)).map((i) => ({ i, game, whole: (i.done ?? 0) >= (i.times ?? 1) })));
  const later = games.flatMap((game) => (game.content.soon ?? []).map((n) => ({ ...n, game }))).sort((a, b) => a.hours - b.hours);
  const [far, showFar] = useState(false);
  const known = games.some((g) => g.content.lists.some((l) => l.daily));
  return (
    <>
      <h1>{day}<small>{date}</small></h1>
      <div class={`posters ${games.length > 3 ? "many" : games.length === 2 ? "two" : ""}`}>
        {games.map((g) => {
          const { skin, content: { id, name, energies: [energy], headline, pulls } } = g;
          return (
            <button key={id} type="button" class={`poster skin-${skin.id}`} onClick={() => enter(id)}>
              <Scene game={g} />
              <Cover game={g} />
              {energy && <span class="poster-dial"><skin.Dial share={(energy.now ?? 0) / energy.cap}><b>{energy.now ?? "–"}</b></skin.Dial></span>}
              <span class="poster-text">
                <span class="poster-name">{name}</span>
                {energy && (energy.now === null ? <span>{energy.short} not typed in yet</span> : energy.full ? <span>{energy.short} full in <strong>{energy.full}</strong></span> : energy.now < energy.cap ? <span>{energy.short} isn't filling yet</span> : <span><strong>{energy.short} full</strong></span>)}
                {headline && <span>{headline}</span>}
                {pulls && pulls.banners[0]!.saved > 0 && <span>{pulls.banners[0]!.saved} {(pulls.banners[0]!.saved === 1 ? pulls.one : pulls.many).toLowerCase()} saved</span>}
              </span>
            </button>
          );
        })}
      </div>
      {children}
      <div class="panels ahead-of-you">
      {known && <section class="ahead">
        <h2>Still to do today</h2>
        {open.length > 0 ? (
          <ul class="checks">
            {open.slice(0, all ? open.length : 8).map(({ i, game, whole }) => (
              <li key={game.content.id + i.id} class={`skin-${game.skin.id}`}>
                <button type="button" class="tick" aria-pressed={whole} onClick={() => { remember([...ticked, game.content.id + i.id]); game.act.tick(i.id, whole ? 0 : (i.done ?? 0) + 1); }}>
                  <i style={{ "--at": (i.done ?? 0) / (i.times ?? 1) }} />
                  <span>{i.name}{i.note && <small>{i.note}</small>}</span>
                  {(i.times ?? 1) > 1 && <small>{i.done ?? 0} of {i.times}</small>}
                  <span class="pin" title={game.content.name}><game.skin.Mark /></span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p class="note">Everything is done. Enjoy your day.</p>}
        {open.length > 8 && <button type="button" class="link" onClick={() => show(!all)}>{all ? "Show fewer" : `Show all ${open.length}`}</button>}
      </section>}
      {next.length > 0 && <section class="ahead">
        <h2>The next day</h2>
        <ol>
          {next.map((n) => (
            <li key={n.game.content.id + n.what} class={`skin-${n.game.skin.id}`}>
              <time>{n.time}</time><span class="pin"><n.game.skin.Mark /></span><p>{n.what}<small>{n.game.content.name}</small></p>
            </li>
          ))}
        </ol>
      </section>}
      <Break games={games} />
      {later.length > 0 && <section class="ahead leaving">
        <h2>Gone within a week</h2>
        <ol>
          {later.slice(0, far ? later.length : 6).map((n) => (
            <li key={n.game.content.id + n.what} class={`skin-${n.game.skin.id}`}>
              <time>{n.left}</time><span class="pin"><n.game.skin.Mark /></span><p>{n.what}<small>{n.game.content.name}</small></p>
            </li>
          ))}
        </ol>
        {later.length > 6 && <button type="button" class="link" onClick={() => showFar(!far)}>{far ? "Show fewer" : `Show all ${later.length}`}</button>}
      </section>}
      </div>
    </>
  );
}
