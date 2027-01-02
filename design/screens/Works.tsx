import { useState } from "preact/hooks";
import { Ground, Hall } from "./Ground";
import { Amount, Form, Sure, Tabs, Token, useKept, type PageProps } from "./parts";
import { Prints, type Doing } from "./Prints";
import type { FlowStep, Game } from "./types";

const Step = ({ game, s }: { game: Game; s: FlowStep }) => <li class={s.slow ? "slow" : ""}><Token game={game} of={s.pic} /><strong>{s.name}</strong><small>{s.note}</small></li>;

/** A factory: the lines somebody runs, what a new line takes, and layouts worth keeping. */
export function Works({ game, offer }: PageProps) {
  const { name, works: w } = game.content;
  const [view, show] = useKept(`${name}/works`, "lines"), [at, open] = useKept(`${name}/print`, ""), [doing, set] = useState<Doing>("");
  if (!w) return null;
  const { plan } = w, { act } = game, [power, machines] = w.sums;
  /** Laid over the game and opened, ready to be ticked off. */
  const build = (name: string, rate: string) => { act.keep?.("build", { name, rate }); show("prints"); };
  /** One blueprint, a new one and those of others have the whole table to themselves. */
  const alone = view === "prints" && (doing !== "" || w.prints.some((p) => p.id === at));
  return (
    <>
      <Ground game={game} place="works" quiet={alone && doing !== "look"} />
      {!alone && <Hall game={game} title={w.name} share={power?.share ?? 0} now={power?.value ?? 0} of={power?.of ? `of ${power.of} power` : "power"}>
        <Tabs label={w.name} of={[["lines", "Lines"], ["plan", "Plan a line"], ["prints", "Blueprints"]]} at={view} go={show} />
        <p class="say">{w.lines.length === 0 ? "No lines yet" : <>{machines?.value} {machines?.value === "1" ? "machine" : "machines"} in {w.lines.length} {w.lines.length === 1 ? "line" : "lines"}</>}</p>
        <p>{w.lines.length === 0 ? "Plan one, and keep it from there." : power?.note}</p>
        {view === "lines" && <div class="wallet"><Amount id="works-power" label="Power your base has" value={w.power} set={(n) => act.own?.("works", "power", n)} /></div>}
      </Hall>}
      {!alone && offer}
      {view === "lines" && (
        <ul class="belts">
          {w.lines.map((l) => (
            <li key={l.id}>
              <header><h2>{l.name}</h2><b>{l.rate}</b><p class={l.wrong ? "wrong" : ""}>{l.note}</p></header>
              <ol class="belt">{l.steps.map((s) => <Step game={game} key={s.note} s={s} />)}</ol>
              <footer>{!l.wrong && <button type="button" class="quiet" aria-label={`Build ${l.name} over the game`} onClick={() => build(l.name, l.each)}>Build it over the game</button>}{act.drop && <button type="button" class="link" aria-label={`Remove the line for ${l.name}`} onClick={() => act.drop!("lines", l.id)}>Remove</button>}</footer>
            </li>
          ))}
        </ul>
      )}
      {view === "plan" && plan && (
        <section class="wish-line">
          <div class="sentence">
            <label for="want-rate">I want</label>
            <input id="want-rate" key={plan.rate} type="number" inputMode="numeric" min="1" max="999" defaultValue={plan.rate} onChange={(e) => act.own?.("works", "rate", Number(e.currentTarget.value))} />
            <select aria-label="What" value={plan.want} onChange={(e) => act.own?.("works", "want", plan.choices.indexOf(e.currentTarget.value))}>{plan.choices.map((c) => <option key={c}>{c}</option>)}</select>
            <span>every minute</span>
          </div>
          <div class="buttons">
            <button type="button" onClick={() => { act.keep?.("lines", { name: plan.want, rate: String(plan.rate) }); show("lines"); }}>Keep this line</button>
            <button type="button" class="quiet" onClick={() => build(plan.want, String(plan.rate))}>Build it over the game</button>
          </div>
          <h2>What it takes</h2>
          {plan.branches.length === 1 ? <ol class="belt">{[...plan.branches[0]!, plan.end].map((s) => <Step game={game} key={s.note} s={s} />)}</ol> : (
            <div class="meets">
              <div>{plan.branches.map((b, i) => <ol class="belt" key={i}>{b.map((s) => <Step game={game} key={s.note} s={s} />)}</ol>)}</div>
              <ol class="belt end"><Step game={game} s={plan.end} /></ol>
            </div>
          )}
          <dl class="totals">{plan.totals.map((t) => <div key={t.name}><dt>{t.name}</dt><dd>{t.value}</dd></div>)}</dl>
          <p class="note"><Sure>{plan.sure}</Sure></p>
        </section>
      )}
      {view === "plan" && (
        <>
          {!plan && <p class="note">There are no recipes yet. Turn on a connection above, or type in the ones you use.</p>}
          {w.typed.length > 0 && <ul class="ledger">{w.typed.map((r) => <li key={r.id}><p><strong>{r.name}</strong><small>{r.note}</small></p><b /><button type="button" class="quiet small" onClick={() => act.drop?.("recipes", r.id)}>Remove</button></li>)}</ul>}
          <details class="by-hand"><summary>Add a recipe by hand</summary>
            <Form id="recipe" button="Add" fields={[
              { name: "name", label: "Makes" }, { name: "rate", label: "Each minute, one machine", max: 9999, first: 6 }, { name: "machine", label: "Machine" }, { name: "power", label: "Power it takes", max: 9999, first: 0 },
              { name: "in1", label: "Takes" }, { name: "count1", label: "For one round", max: 9999, first: 1 }, { name: "in2", label: "And", free: true }, { name: "count2", label: "For one round", max: 9999, free: true },
            ]} send={(v) => act.keep?.("recipes", v)} />
            <p class="note">One round is one minute of one machine, so type what goes in and comes out in a minute.</p>
          </details>
        </>
      )}
      {view === "prints" && <Prints game={game} at={at} open={open} doing={doing} set={set} />}
    </>
  );
}
