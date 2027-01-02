import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { Ground, Hall } from "../Ground";
import { move } from "../move";
import { Star } from "../Orbit";
import { Crumbs, Sure, TypeIn, useKept } from "../parts";
import type { MonthView, SavingsView, Whole } from "./types";

const n = (x: number) => Math.round(x).toLocaleString("en-GB");
const word = (v: SavingsView, x: number) => (Math.round(x) === 1 ? v.one : v.many).toLowerCase();
/** How far the savings are toward what is wanted. Without a wish the clock stands still. */
const way = (v: SavingsView) => (v.goal ? Math.min(1, v.saved / Math.max(1, v.goal.pulls)) : 0);
const missing = (v: SavingsView) => (v.goal ? Math.max(0, Math.ceil(v.goal.pulls - v.saved)) : 0);

/** The savings of every game, each on its own clock, and one game's months in detail. */
export function Savings({ views, typeLog, offer }: { views: SavingsView[]; typeLog: Whole["typeLog"]; offer?: (game: string) => ComponentChildren }) {
  const [id, open] = useKept("savings/game", "");
  const v = views.find((x) => x.game.content.id === id) ?? (views.length === 1 ? views[0] : undefined);
  if (v) return <One key={v.game.content.id} v={v} typeLog={typeLog} offer={offer} back={views.length > 1 ? () => move(() => open("")) : undefined} />;
  return (
    <div class="game-page savings-page">
      <header class="page-head"><h1>Savings</h1></header>
      <ul class="watches">
        {views.map((x) => {
          const now = x.months.at(-1), { Dial } = x.game.skin;
          const change = now?.earned && now.spent ? Math.round(now.earned.pulls - now.spent.pulls) : 0;
          return (
            <li key={x.game.content.id} class={`skin-${x.game.skin.id}`}>
              <button type="button" onClick={(e) => move(() => open(x.game.content.id), e.currentTarget.querySelector(".dial"), "clock")}>
                <Dial share={way(x)}><b class={n(x.saved).length > 3 ? "long" : ""}>{n(x.saved)}</b><span>{word(x, x.saved)}</span></Dial>
                <strong>{x.game.content.name}</strong>
                <span>{!x.goal ? "Nothing wished for yet" : missing(x) ? `${n(missing(x))} more for what you want` : "Enough for what you want"}</span>
                {change !== 0 && <small>{change < 0 ? "−" : "+"}{n(Math.abs(change))} this month</small>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function One({ v, typeLog, offer, back }: { v: SavingsView; typeLog: Whole["typeLog"]; offer?: (game: string) => ComponentChildren; back?: () => void }) {
  const { game, months } = v;
  const [at, pick] = useState("");
  const m = months.find((x) => x.id === at) ?? months.at(-1)!;
  const known = months.filter((x) => x.earned || x.spent);
  const sum = (what: "earned" | "spent") => known.reduce((a, x) => a + (x[what]?.pulls ?? 0), 0);
  return (
    <div class={`game-page savings-page skin-${game.skin.id}`}>
      {back && <Crumbs of={[["All savings", back]]} here={game.content.name} />}
      <Ground game={game} place="pulls" who={game.content.pulls?.way} />
      <Hall game={game} title="Savings" share={way(v)} now={n(v.saved)} of={word(v, v.saved)}>
        <p class="say">{!v.goal ? "Nothing wished for yet" : missing(v) ? <><strong>{n(missing(v))}</strong> more for what you want{v.goal.when && `, ${v.goal.when}`}</> : "Enough for what you want"}</p>
        {v.usual !== undefined && <p>{n(v.usual)} come in during a usual month. <Sure>Estimated</Sure></p>}
        {game.content.rewards?.version.pulls && <p>One version gives about {game.content.rewards.version.pulls} without paying. <Sure>{game.content.rewards.version.sure}</Sure></p>}
        {months.length > 1 && <p>{n(sum("spent"))} spent since {months[0]!.name}{months.every((x) => x.earned) && `, ${n(sum("earned"))} earned`}.</p>}
      </Hall>
      {offer?.(game.content.id)}
      {months.length > 1 && <Flow v={v} at={m.id} pick={pick} />}
      <Month key={m.id} v={v} m={m} set={(what, x) => typeLog(game.content.id, m.id, what, x)} />
    </div>
  );
}

/** One month: what came in, what went out, what was left, and where it came from. */
function Month({ v, m, set }: { v: SavingsView; m: MonthView; set: (what: "earned" | "spent", x: number | null) => void }) {
  const [typing, type] = useState<"" | "earned" | "spent">("");
  const hand = (what: "earned" | "spent", typed?: boolean) => typing === what
    ? <TypeIn label={`${v.many} ${what} in ${m.name}`} max={99999} set={(x) => set(what, x)} close={() => type("")} />
    : <p class="by-hand"><button type="button" class="link" onClick={() => type(what)}>{typed ? "Change" : "Type it in"}</button>{typed && <button type="button" class="link" onClick={() => set(what, null)}>Take mine back</button>}</p>;
  const parts = m.earned?.parts.slice(0, 7) ?? [];
  return (
    <section class="one-month">
      <h2>{m.name}</h2>
      <dl>
        <div><dt>Earned</dt><dd>{m.earned ? `+${n(m.earned.pulls)}` : "–"}</dd>
          <p>{m.earned ? <><Sure>{m.earned.typed ? "Typed in" : m.earned.sure}</Sure>{!m.earned.typed && ` ${m.earned.from}`}</> : "Not known. Type it in, or turn on this game's monthly record."}</p>{hand("earned", m.earned?.typed)}</div>
        <div><dt>Spent</dt><dd>{m.spent ? n(m.spent.pulls) : "–"}</dd>
          <p>{m.spent ? <Sure>{m.spent.typed ? "Typed in" : "Exact"}</Sure> : "Your pull history doesn't go back that far."}{m.apart > 0 && ` And ${n(m.apart)} with tickets that can't be saved for anything else.`}</p>{hand("spent", m.spent?.typed)}</div>
        {m.left && <div><dt>{m === v.months.at(-1) ? "Left now" : "Left at the end"}</dt><dd>{n(m.left.pulls)}</dd><p><Sure>{m.left.sure}</Sure></p></div>}
      </dl>
      {parts.length > 0 && (
        <div class="from-where">
          <h3>Where it came from</h3>
          <ul>{parts.map((p) => <li key={p.name}><span>{p.name}</span><i style={{ "--at": p.pulls / parts[0]!.pulls }} /><b>{p.pulls < 10 ? (Math.round(p.pulls * 10) / 10).toLocaleString("en-GB") : n(p.pulls)}</b></li>)}</ul>
        </div>
      )}
    </section>
  );
}

/** What was left as a line, and below it what came in and went out. Both are in pulls. */
function Flow({ v, at, pick }: { v: SavingsView; at: string; pick: (id: string) => void }) {
  const months = v.months.slice(-12);
  const top = Math.max(10, ...months.map((m) => m.left?.pulls ?? 0)) * 1.12;
  const most = Math.max(10, ...months.flatMap((m) => [m.earned?.pulls ?? 0, m.spent?.pulls ?? 0]));
  const x = (i: number) => ((i + 0.5) / months.length) * 100, y = (left: number) => (1 - left / top) * 100;
  const points = months.flatMap((m, i) => (m.left ? [`${x(i).toFixed(2)} ${y(m.left.pulls).toFixed(2)}`] : []));
  const ends = months.flatMap((m, i) => (m.left ? [x(i).toFixed(2)] : []));
  return (
    <figure class="saved-year" style={{ "--n": months.length }}>
      <figcaption class="legend" aria-hidden="true"><span class="what-left"><i />Left at the end</span><span class="what-came"><i />Earned</span><span class="what-went"><i />Spent</span></figcaption>
      <div class="year-of" role="group" aria-label="Months">
        {points.length > 1 && <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="under" d={`M${ends[0]} 100L${points.join("L")}L${ends.at(-1)} 100Z`} /><path class="edge" d={`M${points.join("L")}`} /></svg>}
        {months.map((m) => (
          <button key={m.id} type="button" aria-pressed={m.id === at} onClick={() => pick(m.id)} aria-label={`${m.name}: ${m.earned ? `${n(m.earned.pulls)} earned` : "earned not known"}, ${m.spent ? `${n(m.spent.pulls)} spent` : "spent not known"}${m.left ? `, ${n(m.left.pulls)} left` : ""}`}>
            <span class="level">{m.left && <i style={{ top: `${y(m.left.pulls)}%` }}>{m.id === at && <><Star /><b>{n(m.left.pulls)}</b></>}</i>}</span>
            <span class="bar-in"><i style={{ height: `${((m.earned?.pulls ?? 0) / most) * 100}%` }} /></span>
            <span class="bar-out"><i style={{ height: `${((m.spent?.pulls ?? 0) / most) * 100}%` }} /></span>
            <small>{m.short}{(m.id.endsWith("-01") || m === months[0]) && <span>{m.id.slice(0, 4)}</span>}</small>
          </button>
        ))}
      </div>
    </figure>
  );
}
