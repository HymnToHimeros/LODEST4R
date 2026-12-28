import { Head, Panel, Sure, useKept, type PageProps } from "./parts";
import { Picture } from "./Picture";
import type { FlowStep } from "./types";
import "./own.css";

const Step = ({ s }: { s: FlowStep }) => <li class={s.slow ? "slow" : ""}><Picture of={s.pic} width={52} class="tile" /><strong>{s.name}</strong><small>{s.note}</small></li>;

/** A factory: how its lines run, what a new line takes, and layouts worth keeping. */
export function Works({ game, offer }: PageProps) {
  const { name, works: w } = game.content;
  const [view, show] = useKept(`${name}/works`, "lines");
  if (!w) return null;
  const { plan } = w;
  return (
    <>
      <Head title={w.name} tabs={[["lines", "Lines"], ["plan", "Plan a line"], ["prints", "Blueprints"]]} at={view} go={show} />
      {offer}
      {view === "lines" && (
        <>
          <ul class="sums">{w.sums.map((s) => <li key={s.name}><small>{s.name}</small><p class="big">{s.value}{s.of && <span>/{s.of}</span>}</p>{s.share !== undefined && <span class="track" style={{ "--at": s.share }} />}<small>{s.note}</small></li>)}</ul>
          <ul class="lines">
            {w.lines.map((l) => (
              <li key={l.name}>
                <header><h2>{l.name}</h2><b>{l.rate}</b><small class={l.wrong ? "wrong" : ""}>{l.note}</small></header>
                <ol class="flow">{l.steps.map((s) => <Step key={s.name} s={s} />)}</ol>
              </li>
            ))}
          </ul>
        </>
      )}
      {view === "plan" && (
        <div class="panels">
          <section class="panel wide wanted">
            <label for="want-rate">I want</label>
            <input id="want-rate" type="number" inputMode="numeric" min="1" max="999" defaultValue={plan.rate} onChange={(e) => game.act.own?.("works", "rate", Number(e.currentTarget.value))} />
            <select aria-label="What" value={plan.want} onChange={(e) => game.act.own?.("works", "want", plan.choices.indexOf(e.currentTarget.value))}>{plan.choices.map((c) => <option key={c}>{c}</option>)}</select>
            <span>every minute</span>
          </section>
          <Panel title="What it takes" wide>
            <div class="tree">
              <div>{plan.branches.map((b, i) => <ol class="flow" key={i}>{b.map((s) => <Step key={s.name} s={s} />)}</ol>)}</div>
              <ol class="flow end"><Step s={plan.end} /></ol>
            </div>
          </Panel>
          <section class="panel wide"><dl class="sums">{plan.totals.map((t) => <div key={t.name}><dt>{t.name}</dt><dd class="big">{t.value}</dd></div>)}</dl><p class="note"><Sure>{plan.sure}</Sure></p></section>
        </div>
      )}
      {view === "prints" && <ul class="rows">{w.prints.map((p) => <li key={p.name}><span>{p.name}<small>{p.note}</small></span><code>{p.code}</code></li>)}</ul>}
    </>
  );
}
