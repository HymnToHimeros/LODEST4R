import { Line, Panel, Sure, Tick, useKept } from "./parts";
import type { Game } from "./types";

export function Energy({ game, small }: { game: Game; small?: boolean }) {
  const { skin, content: { energy: e } } = game;
  const [now, set] = useKept(`${skin.id}/energy`, e.now);
  return (
    <div class="energy">
      <skin.Dial share={now / e.cap}><b>{now}</b><span>of {e.cap}</span></skin.Dial>
      <div class="energy-text">
        <h2>{e.name}</h2>
        {now === e.now ? <p>Full in <strong>{e.full}</strong>{!small && <>, {e.at}</>}</p> : <p>You spent <strong>{e.now - now}</strong></p>}
        {!small && <Sure>Estimated</Sure>}
        {!small && (
          <div class="buttons">
            {e.spends.map((n) => <button key={n} type="button" class="quiet" disabled={now < n} aria-label={`Spend ${n}`} onClick={() => set(now - n)}>−{n}</button>)}
            {now !== e.now && <button type="button" class="quiet" onClick={() => set(e.now)}>Undo</button>}
          </div>
        )}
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

export function Today({ game }: { game: Game }) {
  const { skin, content: c } = game;
  return (
    <div class="panels">
      <section class="panel lead"><Energy game={game} /></section>
      {c.lists.map((l) => (
        <Panel key={l.name} title={l.name} side={l.ends}>
          <ul class="checks">{l.items.map((i) => <Tick key={i.name} id={`${skin.id}/${l.name}/${i.name}`} {...i} />)}</ul>
        </Panel>
      ))}
      <Panel title="On a timer" wide>
        <ul class="rows across">{c.timers.map((t) => <li key={t.name}><span>{t.name}</span><strong>{t.left}</strong><Line game={game} at={t.share} /></li>)}</ul>
      </Panel>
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
    </div>
  );
}
