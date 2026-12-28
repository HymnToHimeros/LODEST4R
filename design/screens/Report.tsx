import { useContext, useEffect, useRef, useState } from "preact/hooks";
import { ToolsHere } from "./Prints";
import { Sure } from "./parts";
import type { Game, ReportView } from "./types";

const n = (x: number) => x.toLocaleString("en-GB");
const KEY = { done: "Done", missed: "Not done", unknown: "Nobody saw it", open: "Still open" } as const;

/** What whoever looks after the account did, missed and let run over, and the list to send them. */
export function Report({ game }: { game: Game }) {
  const r = game.content.report;
  if (!r) return null;
  const shown = new Set([...r.rows, ...r.rounds].flatMap((x) => x.marks.map((m) => m.state)));
  return (
    <section class="report panel wide">
      <header><p class="way-for">{r.who}, the last two weeks</p><h2>{r.verdict}</h2><p>{r.more}</p></header>
      {r.rows.length > 0 && (
        <div class="report-days" style={{ "--days": r.days.length }}>
          <div class="report-row head" aria-hidden="true"><span />{r.days.map((d) => <small key={d.id}>{d.short}</small>)}<span /></div>
          {r.rows.map((x) => <Marks key={x.id} x={x} />)}
          {r.waste.map((w) => <Waste key={w.name} w={w} days={r.days} />)}
        </div>
      )}
      {r.rounds.length > 0 && <div class="report-days rounds"><h3>Weeks and longer rounds</h3>{r.rounds.map((x) => <Marks key={x.id} x={x} />)}</div>}
      <p class="report-key">{(Object.keys(KEY) as (keyof typeof KEY)[]).filter((k) => shown.has(k)).map((k) => <span key={k}><i class={`mark is-${k}`} />{KEY[k]}</span>)}{shown.has("missed") && <span>Not done means it was still open when last looked at, shortly before the end. <Sure>Estimated</Sure></span>}</p>
      {r.letter && <Letter text={r.letter} />}
    </section>
  );
}

const Marks = ({ x }: { x: ReportView["rows"][number] }) => (
  <div class="report-row" role="group" aria-label={`${x.name}${x.of ? `, ${x.done} of ${x.of} done` : ""}`}>
    <span>{x.name}</span>
    {x.marks.map((m) => <i key={m.id} class={`mark is-${m.state}`} role="img" aria-label={m.title} title={m.title} />)}
    <b>{x.of > 0 && <>{x.done}<small> of {x.of}</small></>}</b>
  </div>
);

function Waste({ w, days }: { w: ReportView["waste"][number]; days: ReportView["days"] }) {
  const most = Math.max(...w.days.map((d) => d.n), 1);
  return (
    <div class="report-row lost" role="group" aria-label={`${w.name} lost, ${n(w.all)}`}>
      <span>{w.name} lost<small>while it stood full, estimated</small></span>
      {w.days.map((d, i) => { const title = `${days[i]!.name}: ${d.n ? `${n(d.n)} lost` : "nothing lost that anybody saw"}`; return <i key={d.id} role="img" aria-label={title} title={title}>{d.n > 0 && <em style={{ height: `${Math.max(12, (d.n / most) * 100)}%` }} />}</i>; })}
      <b>{n(w.all)}</b>
    </div>
  );
}

function Letter({ text }: { text: string }) {
  const { copy } = useContext(ToolsHere);
  const box = useRef<HTMLTextAreaElement>(null);
  const [own, write] = useState<string>();
  const [said, say] = useState("");
  const now = own ?? text;
  // As tall as what is in it, so nothing has to be scrolled in there.
  const fit = () => { const b = box.current; if (b) { b.style.height = "auto"; b.style.height = `${b.scrollHeight + 2}px`; } };
  useEffect(fit, [now]);
  useEffect(() => { if (!said) return; const t = setTimeout(() => say(""), 2500); return () => clearTimeout(t); }, [said]);
  return (
    <details class="by-hand letter" onToggle={fit}>
      <summary>The list to send them</summary>
      <label for="letter">Written from what is ticked below. Change anything you like, it isn't kept.</label>
      <textarea id="letter" ref={box} value={now} spellcheck={false} onInput={(e) => write(e.currentTarget.value)} />
      <p>{copy && <button type="button" onClick={() => copy(now).then(() => say("Copied"), () => say("Couldn't copy it"))}>{said || "Copy it"}</button>}{own !== undefined && own !== text && <button type="button" class="quiet" onClick={() => write(undefined)}>Start over</button>}</p>
    </details>
  );
}
