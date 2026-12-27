import { Line, Panel, Sure, useKept } from "./parts";
import type { Game } from "./types";

export function Pulls({ game }: { game: Game }) {
  const { skin, content: { pulls: p } } = game;
  const [name, choose] = useKept(`${skin.id}/banner`, p.banners[0]!.name);
  const b = p.banners.find((x) => x.name === name)!;
  return (
    <>
      <div class="chips" role="group" aria-label="Banner">
        {p.banners.map((x) => <button key={x.name} type="button" aria-pressed={x === b} onClick={() => choose(x.name)}>{x.name}</button>)}
      </div>
      <div class="panels" key={b.name}>
        <section class="panel wide pity">
          <p class="huge">{b.since}<span>{p.many.toLowerCase()} since the last {b.prize}</span></p>
          <Line game={game} at={b.since / b.hard} soft={b.soft / b.hard} />
          <p class="scale">Better odds from about {b.soft}, certain at {b.hard}</p>
          {b.sure !== null && <p class={`fate ${b.sure ? "yes" : ""}`}>{b.sure ? `The next ${b.prize} is guaranteed to be the featured one.` : `The next ${b.prize} might not be the featured one.`}</p>}
        </section>
        <Panel title="What you've saved">
          <p class="huge small">{p.savedPulls}<span>{p.many.toLowerCase()}, from {p.saved.toLocaleString("en-GB")} {p.currency}</span></p>
          <dl class="pairs">
            <div><dt>Chance with all of them</dt><dd>{b.chance}</dd><Sure>Estimated</Sure></div>
            <div><dt>{p.many} at most</dt><dd>{b.most}</dd><Sure>Exact</Sure></div>
          </dl>
        </Panel>
        <Panel title={`Your last ${b.prize}s`}>
          <ul class="last">
            {b.last.map((l) => (
              <li key={l.name}>
                <span>{l.name}{l.won === false && <small>not the featured one</small>}</span>
                <span class="track" style={{ "--at": l.pulls / b.hard }} /><strong>{l.pulls}</strong>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
