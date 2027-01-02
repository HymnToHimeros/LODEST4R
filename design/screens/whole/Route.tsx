import { useEffect, useRef, useState } from "preact/hooks";
import { Ground, Vault } from "../Ground";
import { Launch, LaunchNote } from "../Launch";
import { move } from "../move";
import { Dial } from "../Orbit";
import { Crumbs, Glyph, Sure, useKept } from "../parts";
import type { Game } from "../types";
import type { RouteView, StepView } from "./types";

const TIMES = [10, 20, 40, 60, 120];
const about = (n: number) => { if (n < 0.75) return "under 1 min"; const m = Math.max(1, Math.round(n)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`; };
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Counts on by itself, but only while this page is in sight. */
function useClock() {
  const [now, set] = useState(Date.now);
  useEffect(() => { const t = setInterval(() => !document.hidden && set(Date.now()), 1000); return () => clearInterval(t); }, []);
  return now;
}

/** One page for "I have twenty minutes": pick the time, see the way, then one step at a time. Somebody of the game that comes next stands beside it. */
export function Route({ games, route, back }: { games: Game[]; route: RouteView; back: () => void }) {
  const now = route.now;
  return (
    <div class="game-page route-page">
      <Crumbs of={[["All games", back]]} />
      {now ? (now.ended ? <Finished games={games} now={now} route={route} back={back} /> : <Going games={games} now={now} route={route} />) : <Choose games={games} route={route} />}
    </div>
  );
}

const Wall = ({ games, of }: { games: Game[]; of?: string }) => { const g = games.find((x) => x.content.id === of); return g ? <Ground key={of} game={g} lit now={g.content.covers?.planner ?? g.content.covers?.today} /> : <Vault />; };

function Choose({ games, route }: { games: Game[]; route: RouteView }) {
  const [minutes, set] = useKept("route/minutes", 20);
  const [without, leave] = useState<string[]>([]);
  const { steps, minutes: takes, more } = route.plan(minutes, without);
  return (
    <>
      <Wall games={games} of={steps[0]?.game} />
      <header class="hall of-page">
        <Dial share={Math.min(1, takes / minutes)}><b class={minutes > 99 ? "long" : ""}>{minutes}</b><span>minutes</span></Dial>
        <div class="hall-text">
          <h1>{steps.length ? "The best use of it" : "Nothing fits into that"}</h1>
          <p>{steps.length ? <>{count(steps.length, "thing", "things")} in about {about(takes)}. What would be lost soonest comes first. <Sure>Rule of thumb</Sure></> : more ? "Even the shortest thing takes longer. Give it a little more time." : "Everything LODEST4R knows of is done. Type your stamina in, or turn on a connection, and it can tell you more."}</p>
          <div class="chips" role="group" aria-label="How much time you have">{TIMES.map((t) => <button key={t} type="button" aria-pressed={t === minutes} onClick={() => { leave([]); set(t); }}>{t}</button>)}</div>
          <input type="range" min="5" max="180" step="5" value={minutes} aria-label="Another time" aria-valuetext={`${minutes} minutes`} onInput={(e) => set(Number(e.currentTarget.value))} />
          {steps.length > 0 && <div class="buttons"><button type="button" class="enter" onClick={() => move(() => route.begin(minutes, without))}>Begin</button>{without.length > 0 && <button type="button" class="quiet" onClick={() => leave([])}>Bring back what I left out</button>}</div>}
        </div>
      </header>
      <ol class="steps-ahead">{steps.map((s) => <Step key={s.id} s={s} games={games} leave={() => leave([...without, s.id])} />)}</ol>
      {steps.length > 0 && more > 0 && <p class="hint">{count(more, "other thing has", "other things have")} to wait. More time brings them in.</p>}
    </>
  );
}

function Step({ s, games, leave }: { s: StepView; games: Game[]; leave?: () => void }) {
  const game = games.find((g) => g.content.id === s.game);
  if (!game) return null;
  return (
    <li class={`skin-${game.skin.id} ${s.done ? `was-${s.done}` : ""}`}>
      <Glyph game={game} of="game" size={44} label={game.content.name} />
      <p><strong>{s.name}</strong><small>{s.done === "left" ? "Left out" : s.done ? "Done" : s.why}</small></p>
      <span class="takes">{about(s.done === "yes" && s.took !== undefined ? s.took : s.minutes)}{!s.done && <small>{s.opens ? `and ${s.opens} to start the game` : s.own ? "as you usually do" : s.outside ? "without the game" : ""}</small>}</span>
      {leave && <button type="button" class="link" onClick={leave}>Not now</button>}
    </li>
  );
}

function Going({ games, now, route }: { games: Game[]; now: NonNullable<RouteView["now"]>; route: RouteView }) {
  const top = useRef<HTMLElement>(null);
  useEffect(() => { top.current?.closest("main")?.scrollTo(0, 0); }, [now.at]);
  const t = useClock();
  const s = now.steps[now.at]!;
  const game = games.find((g) => g.content.id === s.game) ?? games[0]!;
  const { Dial: Own } = game.skin;
  const spent = Math.max(0, (t - now.since) / 60_000), all = Math.max(0, (t - now.began) / 60_000);
  // Once the game runs, the button has done its work.
  const starts = !s.outside && game.start && game.start.state !== "open";
  const planned = s.minutes + (s.opens ?? 0);
  const ahead = now.steps.slice(now.at + 1);
  const mm = `${Math.floor(spent)}:${String(Math.floor((spent * 60) % 60)).padStart(2, "0")}`;
  return (
    <>
      <Wall games={games} of={game.content.id} />
      <header class={`hall of-page going skin-${game.skin.id}`} ref={top}>
        <Own share={Math.min(1, spent / planned)}><b class="long">{mm}</b><span>{planned < 0.75 ? "" : "of about "}{about(planned)}</span></Own>
        <div class="hall-text" key={now.at}>
          <p class="of-whom">{game.content.name}, {now.at + 1} of {now.steps.length}</p>
          <h1>{s.name}</h1>
          <p>{s.opens && !game.start ? `Start ${game.content.short}. ` : ""}{s.why}</p>
          <div class="buttons">
            {starts && <Launch game={game} as="full" />}
            <button type="button" class={starts ? "quiet" : "enter"} title={s.counts ? "Also ticks it off, so you never do it twice" : undefined} onClick={() => move(() => route.step("yes"))}>Done</button>
            <button type="button" class="quiet" onClick={() => move(() => route.step("left"))}>Leave it out</button>
          </div>
          {starts && <LaunchNote game={game} />}
        </div>
      </header>
      {ahead.length > 0 && <><h2 class="then">Then</h2><ol class="steps-ahead">{ahead.map((x) => <Step key={x.id} s={x} games={games} />)}</ol></>}
      <p class="hint">{about(all)} of your {about(now.minutes)} are gone. <button type="button" class="link" onClick={() => move(route.stop)}>Stop here</button></p>
    </>
  );
}

function Finished({ games, now, route, back }: { games: Game[]; now: NonNullable<RouteView["now"]>; route: RouteView; back: () => void }) {
  const did = now.steps.filter((s) => s.done === "yes");
  const took = (now.ended! - now.began) / 60_000;
  return (
    <>
      <Wall games={games} of={now.steps.at(-1)?.game} />
      <header class="hall of-page">
        <Dial share={Math.min(1, took / now.minutes)}><b class={took > 99 ? "long" : ""}>{Math.max(1, Math.round(took))}</b><span>{Math.round(took) > 1 ? "minutes" : "minute"}</span></Dial>
        <div class="hall-text">
          <h1>{did.length === now.steps.length ? "Everything done" : `${did.length} of ${now.steps.length} done`}</h1>
          <p>{took <= now.minutes ? `${about(now.minutes - took)} left over.` : `${about(took - now.minutes)} longer than planned.`} LODEST4R remembers how long each thing took you and plans with that from now on.</p>
          <div class="buttons"><button type="button" class="enter" onClick={() => move(() => { route.stop(); back(); })}>Close</button><button type="button" class="quiet" onClick={() => move(route.stop)}>I have more time</button></div>
        </div>
      </header>
      <ol class="steps-ahead">{now.steps.map((s) => <Step key={s.id} s={s} games={games} />)}</ol>
    </>
  );
}
