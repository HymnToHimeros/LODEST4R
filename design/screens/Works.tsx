import { Amount, Form, Head, Panel, Sure, useKept, type PageProps } from "./parts";
import { Picture } from "./Picture";
import type { FlowStep } from "./types";
import "./own.css";

const Step = ({ s }: { s: FlowStep }) => <li class={s.slow ? "slow" : ""}><Picture of={s.pic} width={52} class="tile" /><strong>{s.name}</strong><small>{s.note}</small></li>;

/** A factory: the lines somebody runs, what a new line takes, and layouts worth keeping. */
export function Works({ game, offer }: PageProps) {
  const { name, works: w } = game.content;
  const [view, show] = useKept(`${name}/works`, "lines");
  if (!w) return null;
  const { plan } = w;
  const { act } = game;
  return (
    <>
      <Head title={w.name} tabs={[["lines", "Lines"], ["plan", "Plan a line"], ["prints", "Blueprints"]]} at={view} go={show} />
      {offer}
      {view === "lines" && (
        <>
          <ul class="sums">{w.sums.map((s) => <li key={s.name}><small>{s.name}</small><p class="big">{s.value}{s.of && <span>/{s.of}</span>}</p>{s.share !== undefined && <span class="track" style={{ "--at": s.share }} />}<small>{s.note}</small></li>)}</ul>
          <div class="wallet"><Amount id="works-power" label="Power your base has" value={w.power} set={(n) => act.own?.("works", "power", n)} /></div>
          {!w.lines.length && <p class="note">No lines yet. Plan one, and keep it from there.</p>}
          <ul class="lines">
            {w.lines.map((l) => (
              <li key={l.id}>
                <header><h2>{l.name}</h2><b>{l.rate}</b><small class={l.wrong ? "wrong" : ""}>{l.note}</small>{act.drop && <button type="button" class="link" aria-label={`Remove the line for ${l.name}`} onClick={() => act.drop!("lines", l.id)}>Remove</button>}</header>
                <ol class="flow">{l.steps.map((s) => <Step key={s.note} s={s} />)}</ol>
              </li>
            ))}
          </ul>
        </>
      )}
      {view === "plan" && plan && (
        <div class="panels">
          <section class="panel wide wanted">
            <label for="want-rate">I want</label>
            <input id="want-rate" key={plan.rate} type="number" inputMode="numeric" min="1" max="999" defaultValue={plan.rate} onChange={(e) => act.own?.("works", "rate", Number(e.currentTarget.value))} />
            <select aria-label="What" value={plan.want} onChange={(e) => act.own?.("works", "want", plan.choices.indexOf(e.currentTarget.value))}>{plan.choices.map((c) => <option key={c}>{c}</option>)}</select>
            <span>every minute</span>
            <button type="button" onClick={() => { act.keep?.("lines", { name: plan.want, rate: String(plan.rate) }); show("lines"); }}>Keep this line</button>
          </section>
          <Panel title="What it takes" wide>
            <div class="tree">
              <div>{plan.branches.map((b, i) => <ol class="flow" key={i}>{b.map((s) => <Step key={s.note} s={s} />)}</ol>)}</div>
              <ol class="flow end"><Step s={plan.end} /></ol>
            </div>
          </Panel>
          <section class="panel wide"><dl class="sums">{plan.totals.map((t) => <div key={t.name}><dt>{t.name}</dt><dd class="big">{t.value}</dd></div>)}</dl><p class="note"><Sure>{plan.sure}</Sure></p></section>
        </div>
      )}
      {view === "plan" && (
        <>
          {!plan && <p class="note">There are no recipes yet. Turn on a connection above, or type in the ones you use.</p>}
          {w.typed.length > 0 && <ul class="rows">{w.typed.map((r) => <li key={r.id}><span>{r.name}<small>{r.note}</small></span><button type="button" class="quiet small" onClick={() => act.drop?.("recipes", r.id)}>Remove</button></li>)}</ul>}
          <details class="by-hand"><summary>Add a recipe by hand</summary>
            <Form id="recipe" button="Add" fields={[
              { name: "name", label: "Makes" }, { name: "rate", label: "Each minute, one machine", max: 9999, first: 6 }, { name: "machine", label: "Machine" }, { name: "power", label: "Power it takes", max: 9999, first: 0 },
              { name: "in1", label: "Takes" }, { name: "count1", label: "For one round", max: 9999, first: 1 }, { name: "in2", label: "And", free: true }, { name: "count2", label: "For one round", max: 9999, free: true },
            ]} send={(v) => act.keep?.("recipes", v)} />
            <p class="note">One round is one minute of one machine, so type what goes in and comes out in a minute.</p>
          </details>
        </>
      )}
      {view === "prints" && (
        <>
          <ul class="rows">{w.prints.map((p) => <li key={p.id}><span>{p.name}<small>{p.note}</small></span><code>{p.code}</code>{act.drop && <button type="button" class="link" aria-label={`Remove ${p.name}`} onClick={() => act.drop!("prints", p.id)}>Remove</button>}</li>)}</ul>
          {!w.prints.length && <p class="note">Keep the codes of blueprints you like here, so you find them again.</p>}
          <details class="by-hand" open={!w.prints.length}><summary>Add a blueprint</summary><Form id="print" button="Add" fields={[{ name: "name", label: "Name" }, { name: "code", label: "Code" }, { name: "note", label: "Note", free: true }]} send={(v) => act.keep?.("prints", v)} /></details>
        </>
      )}
    </>
  );
}
