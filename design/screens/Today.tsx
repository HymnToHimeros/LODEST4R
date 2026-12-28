import { useState } from "preact/hooks";
import { Line, Panel, Scene, Sure, Ticks, TypeIn, type PageProps } from "./parts";
import "./own.css";
import { Needs } from "./Planner";
import type { Energy as EnergyData, Game } from "./types";

export function Energy({ game, energy: e, small }: { game: Game; energy: EnergyData; small?: boolean }) {
  const { skin, act } = game;
  const [typing, type] = useState(false);
  const [topping, most] = useState(false);
  const { now } = e;
  return (
    <div class="energy">
      <skin.Dial share={(now ?? 0) / e.cap}><b>{now ?? "–"}</b><span>of {e.cap}</span></skin.Dial>
      <div class="energy-text">
        <h2>{small ? e.short : e.name}</h2>
        {now === null ? <p>Not known yet</p> : e.full ? <p>Full in <strong>{e.full}</strong>{!small && <>, {e.at}</>}</p> : now < e.cap ? <p>Not filling yet</p> : <p><strong>Full</strong></p>}
        {!small && now !== null && <Sure>{e.sure}</Sure>}
        {!small && game.content.energies[0] === e && game.content.playing && <p class="playing">{game.content.playing}<small>A guess from {e.short} being spent</small></p>}
        {!small && e.warn && <p class="warn">{e.warn}</p>}
        {!small && e.other !== undefined && (
          <div class="ask">
            <p>The connection says <strong>{e.other}</strong>. You typed something else, so nothing was replaced.</p>
            <button type="button" onClick={() => act.settle(e.id, "import")}>Use {e.other}</button>
            <button type="button" class="quiet" onClick={() => act.settle(e.id, "mine")}>Keep mine</button>
          </div>
        )}
        {!small && !typing && !topping && (
          <div class="buttons">
            {now !== null && e.spends.map((n) => <button key={n} type="button" class="quiet" disabled={now < n} aria-label={`Spend ${n}`} onClick={() => act.spend(e.id, n)}>−{n}</button>)}
            <button type="button" class="quiet" onClick={() => type(true)}>{now === null ? "Type it in" : "Change"}</button>
            {e.grows && act.setMost && <button type="button" class="quiet" onClick={() => most(true)}>My maximum</button>}
          </div>
        )}
        {!small && typing && <TypeIn label="What you have now" max={9999} set={(n) => act.setEnergy(e.id, n)} close={() => type(false)} />}
        {!small && topping && <TypeIn label={`The most ${e.short} your account can hold`} max={9999} set={(n) => act.setMost?.(e.id, n)} close={() => most(false)} />}
        {!small && e.extra && (
          <div class="extra">
            <p>{e.extra.name} <strong>{e.extra.now.toLocaleString("en-GB")}</strong> of {e.extra.cap.toLocaleString("en-GB")}</p>
            <div class="track" style={{ "--at": e.extra.now / e.extra.cap }} />
            <small>{e.extra.note}</small>
          </div>
        )}
      </div>
    </div>
  );
}

export function Timers({ game }: { game: Game }) {
  return <ul class="rows across">{game.content.timers.map((t) => <li key={t.name}><span>{t.name}</span><strong>{t.left}</strong><Line game={game} at={t.share} /></li>)}</ul>;
}

export function Today({ game, go, offer }: PageProps) {
  const { content: c } = game;
  const [first, second, ...rest] = c.lists;
  const list = (l: (typeof c.lists)[number], wide?: boolean) => <Panel key={l.name} title={l.name} side={l.ends} wide={wide}><Ticks game={game} items={l.items} /></Panel>;
  const farm = c.planner?.groups.find((g) => g.today && g.items.length > 0);
  const events = c.backlog?.events ?? [];
  return (
    <>
      <header class="lead-scene">
        <Scene game={game} />
        <h1 class="unseen">Today</h1>
        {c.energies.map((e) => <Energy key={e.id} game={game} energy={e} />)}
      </header>
      {offer}
      <div class="panels">
        {first && list(first)}
        {second && list(second)}
        {farm && <Panel title="Farm today" wide><Needs game={game} group={{ ...farm, items: farm.items.slice(0, 6) }} />{farm.items.length > 6 && <button type="button" class="link" onClick={() => go("planner")}>All {farm.items.length} on your Planner</button>}</Panel>}
        {events.length > 0 && (
          <Panel title="Before it's gone" side={c.backlog!.pulls ? `About ${c.backlog!.pulls} ${c.pulls?.many.toLowerCase() ?? "pulls"} still in it` : undefined} wide>
            <ul class="ending">{events.map((e) => <li key={e.name}><strong>{e.name}</strong><small>{e.ends}</small><b>{e.worth ?? e.pulls}</b></li>)}</ul>
          </Panel>
        )}
        {c.trials && (
          <Panel title="Challenges" wide>
            <ul class="trials">
              {c.trials.map((t) => (
                <li key={t.name}>
                  <p class="big">{t.done.toLocaleString("en-GB")}<span>/{t.of.toLocaleString("en-GB")}</span></p>
                  <div class="pips" aria-hidden="true">{Array.from({ length: Math.min(12, t.of) }, (_, i) => <i key={i} class={i < Math.round((t.done / t.of) * Math.min(12, t.of)) ? "on" : ""} />)}</div>
                  <h3>{t.name}</h3>
                  <small>{t.unit}{t.ends && `, ends in ${t.ends}`}</small>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        {rest.map((l) => list(l, true))}
        {c.timers.length > 0 && <Panel title="On a timer" wide><Timers game={game} /></Panel>}
        {c.others && (
          <Panel title="Your other accounts" wide>
            <ul class="rows">{c.others.map((o) => <li key={o.id}><span>{o.name}<small>{[o.energy, o.playing].filter(Boolean).join(". ")}</small></span><button type="button" class="quiet small" onClick={() => game.act.useAccount(o.id)}>Open</button></li>)}</ul>
          </Panel>
        )}
      </div>
    </>
  );
}
