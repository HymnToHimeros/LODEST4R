import { Form, Panel, Sure } from "./parts";
import type { Game } from "./types";

export function Backlog({ game }: { game: Game }) {
  const { backlog: b, pulls: p } = game.content;
  if (!b || !p) return null;
  const { act } = game;
  return (
    <div class="panels">
      {b.pulls !== null && (
        <section class="panel wide pity">
          <p class="huge">{b.pulls}<span>{p.many.toLowerCase()} {b.what ?? "still out there for you"}</span></p>
          <Sure>Estimated</Sure>
          {b.parts.length > 0 && <dl class="sum">{b.parts.map((x) => <div key={x.name}><dd>{x.pulls}</dd><dt>{x.name}</dt></div>)}</dl>}
        </section>
      )}
      <Panel title="Places to finish" side={b.areas.some((a) => a.pulls !== undefined) ? p.many : undefined}>
        {b.areas.length === 0 && <p class="note">Nothing here yet. Type an area in, or switch on the connection for it in Settings.</p>}
        <ul class="last">
          {b.areas.map((a) => (
            <li key={a.id ?? a.name}>
              <span>{a.name}<small>{a.note ?? `${Math.round(a.share * 100)}% explored`}</small></span>
              <span class="track" style={{ "--at": a.share }} />
              {a.typed ? <button type="button" class="quiet small" aria-label={`Remove ${a.name}`} onClick={() => act.dropArea(a.id!)}>×</button> : <strong>{a.pulls ?? `${Math.floor(a.share * 100)}%`}</strong>}
            </li>
          ))}
        </ul>
        <Form id="area" button="Set" fields={[{ name: "name", label: "Area" }, { name: "share", label: "Percent", max: 100 }]} send={(v) => act.setArea(v.name!, Number(v.share))} />
      </Panel>
      <Panel title="Before it's gone" side={b.events.some((e) => e.pulls !== undefined) ? p.many : undefined}>
        {b.events.length === 0 && <p class="note">No running events known.</p>}
        <ul class="rows">{b.events.map((e) => <li key={e.name}><span>{e.name}<small>{e.ends}</small></span><strong>{e.worth ?? e.pulls}</strong></li>)}</ul>
      </Panel>
      {b.read && <p class="note wide">{b.read}</p>}
    </div>
  );
}
