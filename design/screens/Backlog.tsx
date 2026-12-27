import { Panel, Sure } from "./parts";
import type { Game } from "./types";

export function Backlog({ game }: { game: Game }) {
  const { backlog: b, pulls: p } = game.content;
  if (!b || !p) return null;
  return (
    <div class="panels">
      <section class="panel wide pity">
        <p class="huge">{b.pulls}<span>{p.many.toLowerCase()} still out there for you</span></p>
        <Sure>Estimated</Sure>
        <dl class="sum">{b.parts.map((x) => <div key={x.name}><dd>{x.pulls}</dd><dt>{x.name}</dt></div>)}</dl>
      </section>
      <Panel title="Places to finish" side={p.many}>
        <ul class="last">{b.areas.map((a) => <li key={a.name}><span>{a.name}<small>{Math.round(a.share * 100)}% explored</small></span><span class="track" style={{ "--at": a.share }} /><strong>{a.pulls}</strong></li>)}</ul>
      </Panel>
      <Panel title="Before it's gone" side={p.many}>
        <ul class="rows">{b.events.map((e) => <li key={e.name}><span>{e.name}<small>{e.ends}</small></span><strong>{e.pulls}</strong></li>)}</ul>
      </Panel>
    </div>
  );
}
