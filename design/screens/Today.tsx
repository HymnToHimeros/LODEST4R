import { useState } from "preact/hooks";
import { Line, Panel, Sure, Ticks, TypeIn } from "./parts";
import { Needs } from "./Planner";
import type { Energy as EnergyData, Game } from "./types";

export function Energy({ game, energy: e, small }: { game: Game; energy: EnergyData; small?: boolean }) {
  const { skin, act } = game;
  const [typing, type] = useState(false);
  const { now } = e;
  return (
    <div class="energy">
      <skin.Dial share={(now ?? 0) / e.cap}><b>{now ?? "–"}</b><span>of {e.cap}</span></skin.Dial>
      <div class="energy-text">
        <h2>{small ? e.short : e.name}</h2>
        {now === null ? <p>Not known yet</p> : e.full ? <p>Full in <strong>{e.full}</strong>{!small && <>, {e.at}</>}</p> : <p><strong>Full</strong></p>}
        {!small && now !== null && <Sure>{e.sure}</Sure>}
        {!small && game.content.energies[0] === e && game.content.playing && <p class="playing">{game.content.playing}<small>A guess from {e.short} being spent</small></p>}
        {!small && e.other !== undefined && (
          <div class="ask">
            <p>The connection says <strong>{e.other}</strong>. You typed something else, so nothing was replaced.</p>
            <button type="button" onClick={() => act.settle(e.id, "import")}>Use {e.other}</button>
            <button type="button" class="quiet" onClick={() => act.settle(e.id, "mine")}>Keep mine</button>
          </div>
        )}
        {!small && !typing && (
          <div class="buttons">
            {now !== null && e.spends.map((n) => <button key={n} type="button" class="quiet" disabled={now < n} aria-label={`Spend ${n}`} onClick={() => act.spend(e.id, n)}>−{n}</button>)}
            <button type="button" class="quiet" onClick={() => type(true)}>{now === null ? "Type it in" : "Change"}</button>
          </div>
        )}
        {!small && typing && <TypeIn label="What you have now" max={9999} set={(n) => act.setEnergy(e.id, n)} close={() => type(false)} />}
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

export function Today({ game }: { game: Game }) {
  const { content: c } = game;
  const [first, second, ...rest] = c.lists;
  const list = (l: (typeof c.lists)[number], wide?: boolean) => <Panel key={l.name} title={l.name} side={l.ends} wide={wide}><Ticks game={game} items={l.items} /></Panel>;
  return (
    <div class="panels">
      {c.energies.length > 0 && <section class="panel lead">{c.energies.map((e) => <Energy key={e.id} game={game} energy={e} />)}</section>}
      {first && list(first)}
      {second && list(second)}
      {c.planner?.groups.filter((g) => g.today).map((g) => <Panel key={g.name} title="Farm today" side="Still needed" wide><Needs game={game} group={g} /></Panel>)}
      {c.others && (
        <Panel title="Your other accounts" wide>
          <ul class="rows">{c.others.map((o) => <li key={o.id}><span>{o.name}<small>{[o.energy, o.playing].filter(Boolean).join(". ")}</small></span><button type="button" class="quiet small" onClick={() => game.act.useAccount(o.id)}>Open</button></li>)}</ul>
        </Panel>
      )}
      {c.timers.length > 0 && <Panel title="On a timer" wide><Timers game={game} /></Panel>}
      {rest.map((l) => list(l, true))}
      {c.trials && (
        <Panel title="Challenges" wide>
          <ul class="trials">
            {c.trials.map((t) => (
              <li key={t.name}>
                <p class="big">{t.done}<span>/{t.of}</span></p>
                <div class="pips" aria-hidden="true">{Array.from({ length: Math.min(12, t.of) }, (_, i) => <i key={i} class={i < Math.round((t.done / t.of) * Math.min(12, t.of)) ? "on" : ""} />)}</div>
                <h3>{t.name}</h3>
                <small>{t.unit}, ends in {t.ends}</small>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
