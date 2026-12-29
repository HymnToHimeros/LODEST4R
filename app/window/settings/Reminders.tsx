import { useMemo } from "preact/hooks";
import type { Host, Store } from "../../core/host";
import { said } from "../../core/said";
import { ahead } from "../../core/reminders";
import type { AppState, Settings } from "../../core/types";
import { Glyph } from "../../../design/screens/parts";
import type { Game } from "../../../design/screens/types";
import { Star } from "../../../design/screens/Orbit";
import { Pick, Switch } from "../../ui/parts";

const BEFORE: [number, string][] = [[0, "Once full"], [0.5, "30 min"], [1, "1 hour"], [2, "2 hours"], [4, "4 hours"]];
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const hour = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** Ordinary Windows messages, so Windows itself keeps them back during a game if the person wants that. */
export function Reminders({ host, store, state, games }: { host: Host; store: Store; state: AppState; games: Game[] }) {
  const r = state.settings.reminders;
  const change = (x: Partial<Settings["reminders"]>) => void store.do({ do: "settings", change: { reminders: { ...r, ...x } } });
  const now = Math.floor(Date.now() / 60_000) * 60_000;
  const next = useMemo(() => ahead(state, now).slice(0, 4), [state, now]);
  const kinds: { id: "stamina" | "daily" | "left" | "ending" | "away"; name: string; note: string }[] = [
    { id: "stamina", name: "Stamina is nearly full", note: "For every game that has one" },
    { id: "daily", name: "Daily things still open", note: "Three hours before the daily reset" },
    { id: "left", name: "Something is still open when I close a game", note: "A few minutes later, once LODEST4R could read what you did" },
    { id: "ending", name: "Something ends", note: "Events and challenges you haven't finished, a day before" },
    { id: "away", name: "Somebody plays on my account, but not here", note: "A guess, for accounts you share. Your own phone counts too" },
  ];
  const muted = r.muted ?? [];
  return (
    <>
      <section>
        <h2>Reminders</h2>
        <ul class="rows first-switch">
          <li><span>Remind me<small>A small message from Windows. It never takes the mouse or the keyboard from a game</small></span><Switch id="remind-on" on={r.on} label="Remind me" onChange={(on) => change({ on })} /></li>
        </ul>
        <div class={`toasts ${r.on ? "" : "asleep"}`}>
          <header><h3>{r.on ? "In the next day" : "What the next day would bring"}</h3><button type="button" class="quiet small" onClick={() => void host.remind("LODEST4R", "This is what a reminder looks like.").catch((e: Error) => store.say(e.message))}>Show me one</button></header>
          {next.length ? <ol>{next.map((x) => { const g = games.find((y) => y.content.name === x.game); return (
            <li key={x.key}>{g ? <Glyph game={g} of="game" size={40} /> : <Star />}<p><strong>{x.game}</strong><span>{x.text}</span></p><time>{x.at - now < 60_000 ? "now" : said(x.at, { hour: "2-digit", minute: "2-digit" })}</time></li>
          ); })}</ol> : <p class="note">Nothing, as things stand. Choose more below, or come back once something fills up.</p>}
        </div>
      </section>
      <section>
        <h2>What for</h2>
        <ul class="rows">
          {kinds.map((k) => (
            <li key={k.id} class={k.id === "stamina" && r.stamina ? "with-pick" : ""}>
              <span>{k.name}<small>{k.note}</small></span><Switch id={`remind-${k.id}`} on={r[k.id]} label={k.name} onChange={(on) => change({ [k.id]: on })} />
              {k.id === "stamina" && r.stamina && <Pick label="How long before" of={BEFORE} at={r.hours} set={(hours) => change({ hours })} />}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>When not</h2>
        <ul class="rows">
          <li>
            <span>Quiet hours<small>What comes up then is said afterwards, if it is still true</small></span>
            {r.quiet && <span class="from-to">
              <select id="quiet-from" aria-label="Quiet from" value={r.quiet.from} onChange={(e) => change({ quiet: { ...r.quiet!, from: Number(e.currentTarget.value) } })}>{HOURS.map((h) => <option key={h} value={h}>{hour(h)}</option>)}</select>to
              <select id="quiet-to" aria-label="Quiet until" value={r.quiet.to} onChange={(e) => change({ quiet: { ...r.quiet!, to: Number(e.currentTarget.value) } })}>{HOURS.map((h) => <option key={h} value={h}>{hour(h)}</option>)}</select>
            </span>}
            <Switch id="remind-quiet" on={r.quiet !== undefined} label="Quiet hours" onChange={(on) => change({ quiet: on ? { from: 23, to: 8 } : undefined })} />
          </li>
          {games.length > 1 && <li class="with-games">
            <span>Games that may speak up<small>{muted.length ? `${games.filter((g) => !muted.includes(g.content.id)).length} of ${games.length}` : "All of them"}</small></span>
            <div class="which large" role="group" aria-label="Games that may speak up">{games.map((g) => { const on = !muted.includes(g.content.id); return <button key={g.content.id} type="button" aria-pressed={on} title={g.content.name} aria-label={g.content.name} onClick={() => change({ muted: on ? [...muted, g.content.id] : muted.filter((m) => m !== g.content.id) })}><Glyph game={g} of="game" size={42} /></button>; })}</div>
          </li>}
        </ul>
      </section>
    </>
  );
}
