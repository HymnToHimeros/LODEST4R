import { useState, type StateUpdater, type Dispatch } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { move } from "../move";
import { Crumbs, Glyph, Sure, TypeIn, useKept } from "../parts";
import type { MonthView, SavingsView, Whole } from "./types";

const n = (x: number) => Math.round(x).toLocaleString("en-GB");
const word = (v: SavingsView, x: number) => (Math.round(x) === 1 ? v.one : v.many).toLowerCase();

/** The savings of every game, and one game's months in detail. */
export function Savings({ views, typeLog, offer }: { views: SavingsView[]; typeLog: Whole["typeLog"]; offer?: (game: string) => ComponentChildren }) {
  const [id, open] = useKept("savings/game", "");
  const v = views.find((x) => x.game.content.id === id) ?? (views.length === 1 ? views[0] : undefined);
  if (v) return <One key={v.game.content.id} v={v} typeLog={typeLog} offer={offer} back={views.length > 1 ? () => move(() => open("")) : undefined} />;
  return (
    <div class="savings-page">
      <header class="page-head"><h1>Savings<small>Counted in pulls, month by month</small></h1></header>
      <ul class="saved-all">
        {views.map((x) => {
          const now = x.months.at(-1);
          const change = now?.earned && now.spent ? now.earned.pulls - now.spent.pulls : undefined;
          return (
            <li key={x.game.content.id} class={`skin-${x.game.skin.id}`}>
              <button type="button" onClick={(e) => move(() => open(x.game.content.id), e.currentTarget.querySelector(".glyph"))}>
                <Glyph game={x.game} of="game" size={64} />
                <span class="saved-name"><strong>{x.game.content.name}</strong><small>{x.goal ? (x.goal.when === "You have enough" ? "Enough for what you want" : `${n(x.goal.pulls)} wanted${x.goal.when && `, ${x.goal.when}`}`) : "Nothing wished for yet"}</small></span>
                <span class="saved-now"><b>{n(x.saved)}</b><small>{word(x, x.saved)}</small></span>
                <span class="saved-change">{change !== undefined ? <><b>{change < 0 ? "−" : "+"}{n(Math.abs(change))}</b><small>this month</small></> : null}</span>
                {x.months.filter((m) => m.left).length > 1 || !x.goal ? <Trend months={x.months.slice(-12)} /> : <Share have={x.saved} of={x.goal.pulls} />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const points = (months: MonthView[], high: number, top: number) => months.flatMap((m, i) => (m.left ? [[((i + 0.5) / months.length) * 1000, high - (m.left.pulls / top) * high] as const] : []));

/** How far the savings are toward what is wanted, as long as there are no months to compare. */
const Share = ({ have, of }: { have: number; of: number }) => (
  <span class="saved-share"><i><i style={{ width: `${Math.min(100, (have / Math.max(1, of)) * 100)}%` }} /></i><small>{n(Math.min(100, (have / Math.max(1, of)) * 100))}% of what you want</small></span>
);

/** Just the shape of the last year. */
function Trend({ months }: { months: MonthView[] }) {
  const top = Math.max(1, ...months.map((m) => m.left?.pulls ?? 0));
  const p = points(months, 60, top);
  if (p.length < 2) return <span class="trend" />;
  return <span class="trend"><svg viewBox="0 -4 1000 68" preserveAspectRatio="none" aria-hidden="true"><path class="under" d={`M${p[0]![0]} 60L${p.map((x) => x.join(" ")).join("L")}L${p.at(-1)![0]} 60Z`} /><path class="edge" d={`M${p.map((x) => x.join(" ")).join("L")}`} /></svg></span>;
}

function One({ v, typeLog, offer, back }: { v: SavingsView; typeLog: Whole["typeLog"]; offer?: (game: string) => ComponentChildren; back?: () => void }) {
  const { game, months } = v;
  const [at, pick] = useState<string>("");
  const [typing, type] = useState<"" | "earned" | "spent">("");
  const m = months.find((x) => x.id === at) ?? months.at(-1)!;
  const known = months.filter((x) => x.earned || x.spent);
  const sum = (what: "earned" | "spent") => known.reduce((a, x) => a + (x[what]?.pulls ?? 0), 0);
  return (
    <div class={`savings-page one skin-${game.skin.id}`}>
      {back && <Crumbs of={[["All savings", back]]} here={game.content.name} />}
      <header class="saved-head">
        <Glyph game={game} of="game" size={76} />
        <p class="huge">{n(v.saved)}<span>{word(v, v.saved)} saved</span></p>
        <dl class="pairs">
          <div><dt>in a usual month</dt><dd>{v.usual === undefined ? "–" : `+${n(v.usual)}`}</dd><small>{v.usual === undefined ? "after the first whole month" : "average of the last months"}</small></div>
          {v.goal && <div><dt>for what you want</dt><dd>{n(v.goal.pulls)}</dd><small>{v.goal.when || "nine in ten get it with that"}</small></div>}
          {months.length > 1 && <div><dt>since {months[0]!.short} {months[0]!.id.slice(0, 4)}</dt><dd>{n(sum("spent"))}</dd><small>spent{months.every((x) => x.earned) && `, ${n(sum("earned"))} earned`}</small></div>}
        </dl>
      </header>
      {offer?.(game.content.id)}
      <Months v={v} at={m.id} pick={pick} />
      <section class="month-of" key={m.id}>
        <header><h2>{m.name}</h2>{m.left && <p>{m === months.at(-1) ? "There are" : "It ended with"} <strong>{n(m.left.pulls)}</strong> {word(v, m.left.pulls)} left. <Sure>{m.left.sure}</Sure></p>}</header>
        <div class="in-out">
          <div>
            <p class="huge small">{m.earned ? `+${n(m.earned.pulls)}` : "–"}<span>earned</span></p>
            {m.earned ? <><Sure>{m.earned.sure}</Sure><p class="note">{m.earned.from}</p></> : <p class="note">Not known. Type it in, or turn on this game's monthly record.</p>}
            <Hand what="earned" typing={typing} type={type} typed={m.earned?.typed} label={`${v.many} earned in ${m.name}`} set={(x) => typeLog(game.content.id, m.id, "earned", x)} />
          </div>
          <div>
            <p class="huge small">{m.spent ? n(m.spent.pulls) : "–"}<span>spent</span></p>
            {m.spent ? <Sure>{m.spent.typed ? "Typed in" : "Exact"}</Sure> : <p class="note">Your pull history doesn't go back that far.</p>}
            {m.apart > 0 && <p class="note">And {n(m.apart)} with tickets that can't be saved for anything else.</p>}
            <Hand what="spent" typing={typing} type={type} typed={m.spent?.typed} label={`${v.many} spent in ${m.name}`} set={(x) => typeLog(game.content.id, m.id, "spent", x)} />
          </div>
          {m.earned && m.earned.parts.length > 0 && (
            <div class="came-from">
              <h3>Where it came from</h3>
              <ul>{m.earned.parts.slice(0, 7).map((p) => <li key={p.name}><span>{p.name}</span><i style={{ "--at": p.pulls / m.earned!.parts[0]!.pulls }} /><b>{p.pulls < 10 ? (Math.round(p.pulls * 10) / 10).toLocaleString("en-GB") : n(p.pulls)}</b></li>)}</ul>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function Hand({ what, typing, type, typed, label, set }: { what: "earned" | "spent"; typing: string; type: Dispatch<StateUpdater<"" | "earned" | "spent">>; typed?: boolean; label: string; set: (n: number | null) => void }) {
  if (typing === what) return <TypeIn label={label} max={99999} set={set} close={() => type("")} />;
  return <p class="by-hand"><button type="button" class="link" onClick={() => type(what)}>{typed ? "Change" : "Type it in"}</button>{typed && <button type="button" class="link" onClick={() => set(null)}>Take mine back</button>}</p>;
}

/** What was left as a line, and below it what came in and went out. Both are in pulls. */
function Months({ v, at, pick }: { v: SavingsView; at: string; pick: (id: string) => void }) {
  const months = v.months.slice(-18);
  const top = Math.max(10, ...months.map((m) => m.left?.pulls ?? 0));
  const most = Math.max(10, ...months.flatMap((m) => [m.earned?.pulls ?? 0, m.spent?.pulls ?? 0]));
  const p = points(months, 200, top);
  const line = p.map((x) => x.map((y) => y.toFixed(1)).join(" ")).join("L");
  return (
    <figure class="month-flow" style={{ "--n": months.length }}>
      <div class="flow-left" aria-hidden="true">
        <span class="flow-word">Left at the end</span>
        <svg viewBox="0 0 1000 200" preserveAspectRatio="none"><path class="grid" d="M0 200H1000" />{p.length > 1 && <><path class="under" d={`M${p[0]![0]} 200L${line}L${p.at(-1)![0]} 200Z`} /><path class="edge" d={`M${line}`} /></>}</svg>
        {months.map((m, i) => m.left && <i key={m.id} class={`dot ${m.id === at ? "here" : ""}`} style={{ left: `${((i + 0.5) / months.length) * 100}%`, top: `${(1 - m.left.pulls / top) * 100}%` }}>{(m.id === at || m === months.at(-1)) && <b>{n(m.left.pulls)}</b>}</i>)}
      </div>
      <div class="flow-in" role="group" aria-label="Months">
        <span class="flow-word" aria-hidden="true">Earned above, spent below</span>
        {months.map((m) => (
          <button key={m.id} type="button" aria-pressed={m.id === at} onClick={() => pick(m.id)} aria-label={`${m.name}: ${m.earned ? `${n(m.earned.pulls)} earned` : "earned not known"}, ${m.spent ? `${n(m.spent.pulls)} spent` : "spent not known"}`} title={`${m.name}: ${m.earned ? `+${n(m.earned.pulls)}` : "?"} earned, ${m.spent ? n(m.spent.pulls) : "?"} spent`}>
            <span class="up"><i style={{ height: `${((m.earned?.pulls ?? 0) / most) * 100}%` }} /></span>
            <span class="down"><i style={{ height: `${((m.spent?.pulls ?? 0) / most) * 100}%` }} /></span>
            <small>{m.short}{(m.id.endsWith("-01") || m === months[0]) && <span>{m.id.slice(0, 4)}</span>}</small>
          </button>
        ))}
      </div>
    </figure>
  );
}
