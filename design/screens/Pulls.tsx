import { useState } from "preact/hooks";
import { Line, Panel, Sure, Toggle, TypeIn, useKept } from "./parts";
import type { Banner, Game, Saving } from "./types";

export function Pity({ game, banner: b }: { game: Game; banner: Banner }) {
  return <Line game={game} at={b.since / b.hard} soft={b.soft === undefined ? undefined : b.soft / b.hard} />;
}

export function Pulls({ game }: { game: Game }) {
  const { name, pulls: p } = game.content;
  const [id, choose] = useKept(`${name}/banner`, "");
  const b = p?.banners.find((x) => x.id === id) ?? p?.banners[0];
  if (!p || !b) return null;
  return (
    <>
      {p.banners.length > 1 && (
        <div class="chips" role="group" aria-label="Banner">
          {p.banners.map((x) => <button key={x.id} type="button" aria-pressed={x === b} onClick={() => choose(x.id)}>{x.name}</button>)}
        </div>
      )}
      {p.running && p.running.length > 0 && (
        <Panel title="Running now" wide>
          <ul class="rows">{p.running.map((r) => <li key={r.name + r.prizes.join()}><span>{r.prizes.join(", ") || r.name}<small>{r.name}</small></span><strong>{r.ends}</strong></li>)}</ul>
        </Panel>
      )}
      <div class="panels" key={b.id}>
        <Counter game={game} b={b} />
        <Panel title="What you've saved">
          <div class="wallet">
            {b.pays.map((c) => (
              <div key={c.id}>
                <label for={`save-${c.id}`}>{c.name}</label>
                <input id={`save-${c.id}`} type="number" inputMode="numeric" min="0" max="9999999" placeholder="0" defaultValue={c.have || ""}
                  onChange={(e) => game.act.save(c.id, Number(e.currentTarget.value) || 0)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
              </div>
            ))}
          </div>
          <p class="huge small">{b.saved}<span>{word(p, b.saved)} you can pay for</span></p>
        </Panel>
        <Panel title="Your odds">
          <dl class="pairs">
            <div><dt>Chance of {b.featured ?? "one"} {b.saved ? "with all you've saved" : `in the next ${b.tries}`}</dt><dd>{b.chance}</dd><Sure>{b.chanceSure}</Sure></div>
            <div><dt>{word(p, b.most)} at most for {b.featured ?? "one"}</dt><dd>{b.most}</dd><small>{b.mostCost}</small></div>
          </dl>
        </Panel>
        {p.saving && <Later game={game} b={b} s={p.saving} />}
        {b.last && (
          <Panel title={`Your last ${b.prize}s`} side={b.kept === undefined ? undefined : `${b.kept.toLocaleString("en-GB")} ${word(p, b.kept)} on record`} wide>
            <ul class="last">
              {b.last.map((l, i) => (
                <li key={i}>
                  <span>{l.name}{l.won === false && <small>not the featured one</small>}</span>
                  <span class="track" style={{ "--at": l.pulls / b.hard }} /><strong>{l.pulls}{l.least && "+"}</strong>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </>
  );
}

function Later({ game, b, s }: { game: Game; b: Banner; s: Saving }) {
  const { act, content } = game;
  return (
    <Panel title="Saving until a day" wide>
      <div class="wallet">
        <div><label for="until">Until</label><input id="until" type="date" value={s.until} onChange={(e) => act.setSaving({ until: e.currentTarget.value })} /></div>
        <div><label for="extra">Extra {s.unit} you expect</label><input id="extra" type="number" inputMode="numeric" min="0" max="9999999" placeholder="0" defaultValue={s.extra || ""} onChange={(e) => act.setSaving({ extra: Number(e.currentTarget.value) || 0 })} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} /></div>
      </div>
      <div class="income">{s.income.map((i) => <Toggle key={i.id} id={`income-${i.id}`} label={`${i.name}, ${i.note}`} on={i.on} change={(on) => act.setIncome(i.id, on)} />)}</div>
      {b.later
        ? <dl class="pairs"><div><dt>{word(content.pulls!, b.later.tries)} in {s.days} {s.days === 1 ? "day" : "days"}</dt><dd>{b.later.tries}</dd></div><div><dt>Chance of {b.featured ?? "one"} by then</dt><dd>{b.later.chance}</dd><Sure>Estimated</Sure></div></dl>
        : <p class="note">Pick a day to see what you will have by then.</p>}
    </Panel>
  );
}

const word = (p: { one: string; many: string }, n: number) => (n === 1 ? p.one : p.many).toLowerCase();

function Counter({ game, b }: { game: Game; b: Banner }) {
  const { act, content } = game;
  const [asking, ask] = useState<"" | "type" | "which">("");
  const got = (featured: boolean) => { ask(""); act.gotOne(b.id, featured); };
  return (
    <section class="panel wide pity">
      <p class="huge">{b.since}<span>{word(content.pulls!, b.since)} since the last {b.prize}</span></p>
      <Pity game={game} banner={b} />
      <p class="scale">{b.soft !== undefined && `Better odds from about ${b.soft}, `}certain at {b.hard}</p>
      {b.other && (
        <div class="ask">
          <p>Your history says <strong>{b.other.since}</strong>{b.other.sure !== undefined && `, and the next one ${b.other.sure ? "is" : "isn't"} guaranteed`}. You typed something else, so nothing was replaced.</p>
          <button type="button" onClick={() => act.settlePity(b.id, "import")}>Use the history</button>
          <button type="button" class="quiet" onClick={() => act.settlePity(b.id, "mine")}>Keep mine</button>
        </div>
      )}
      {asking === "" && (
        <div class="steps">
          <button type="button" onClick={() => act.setPity(b.id, b.since + 1)}>+1</button>
          <button type="button" onClick={() => act.setPity(b.id, b.since + 10)}>+10</button>
          <button type="button" onClick={() => ask("type")}>Change</button>
          <button type="button" onClick={() => (b.featured && !b.sure ? ask("which") : got(true))}>Got one</button>
        </div>
      )}
      {asking === "which" && (
        <div class="steps">
          <button type="button" onClick={() => got(true)}>It was {b.featured}</button>
          <button type="button" onClick={() => got(false)}>It was another one</button>
          <button type="button" onClick={() => ask("")}>Cancel</button>
        </div>
      )}
      {asking === "type" && <TypeIn label={`${content.pulls!.many} since the last one`} max={b.hard - 1} set={(n) => act.setPity(b.id, n)} close={() => ask("")} />}
      {b.sure !== undefined && <Toggle id={`sure-${b.id}`} label={`The next one is guaranteed to be ${b.featured}`} on={b.sure} change={(on) => act.setSure(b.id, on)} />}
      {b.note && <p class="note">{b.note}</p>}
    </section>
  );
}
