import { useState } from "preact/hooks";
import { Head, Panel, Sure, Toggle, type PageProps } from "./parts";
import { Report } from "./Report";
import type { Game, GameContent, HelperJob, HelperView, Moves } from "./types";

const n = (x: number) => x.toLocaleString("en-GB");

const GROUPS = [["day", "Every day"], ["week", "Every week"], ["longer", "Endgame and the rest"]] as const;
const WAS = { done: "done", missed: "not done", unknown: "nobody looked" };

/** The last rounds of one task as small marks: done, not done, or nobody looked. */
const Past = ({ past }: { past: HelperJob["past"] }) => <span class="past" role="img" aria-label={`Before: ${past.map((x) => `${x.name} ${WAS[x.was]}`).join(", ")}`}>{past.map((x) => <span key={x.name} class={x.was} title={`${x.name}: ${WAS[x.was]}`}><i /></span>)}</span>;

/** The page of its own, so it is found without knowing where to look. */
export const Manager = ({ game, go }: PageProps) => (game.content.helper ? (
  <>
    <Head title="Account manager" side={game.content.helper.on ? (game.content.helper.left ? `${game.content.helper.left} ${game.content.helper.left === "1" ? "day" : "days"} left` : "On") : "Off"} />
    <Helper game={game} helper={game.content.helper} go={go} />
  </>
) : null);

/** Somebody else looks after the account: who, until when, what they do, and whether it was seen to be done. */
export function Helper({ game, helper: h, go }: { game: Game; helper: HelperView; go: PageProps["go"] }) {
  const { act, content } = game;
  // Before it is turned on nothing is saved, so what is chosen waits here.
  const [draft, keep] = useState({ who: h.who, until: "", does: h.does, gives: h.gives });
  const now = h.on ? { who: h.who, until: h.until, does: h.does, gives: h.gives } : draft;
  const change = (x: Partial<typeof now>) => (h.on ? act.setHelper?.({ ...now, ...x }) : keep({ ...now, ...x }));
  const rounds = h.jobs.filter((j) => j.round !== undefined && now.does.includes(j.id));
  const moves = content.pulls?.moves;
  const checked = h.jobs.filter((j) => j.check === "on").length, could = h.jobs.filter((j) => j.check === "off").length, never = h.jobs.length - checked - could;
  return (
    <div class="helper">
      <Report game={game} />
      <section class="handover">
        <div>
          <p class="lede">{h.on ? <><strong>{h.who || "Somebody else"}</strong> plays this account. Everything ticked below is added to your savings once its day, week or round is over, unless a login or listening saw that it wasn't done.</> : "Somebody else plays this account for you? Say who and until when, and tick what they do. LODEST4R then looks whether it gets done and counts what it pays."}</p>
          <div class="wallet">
            <div><label for="helper-who">Their name (optional)</label><input key={now.who} id="helper-who" maxLength={30} autocomplete="off" defaultValue={now.who} onChange={(e) => change({ who: e.currentTarget.value.trim() })} /></div>
            <div><label for="helper-until">Last day</label><input id="helper-until" type="date" value={now.until} onChange={(e) => change({ until: e.currentTarget.value })} /></div>
            <button type="button" id="helper-on" class={h.on ? "quiet" : ""} aria-pressed={h.on} onClick={() => act.setHelper?.(h.on ? null : now)}>{h.on ? "Turn it off" : "Turn it on"}</button>
          </div>
        </div>
        {h.on && h.next && <div class="to-come"><p class="huge small">{h.next}<span>still to come by {h.nextTo}</span></p><Sure>Estimated</Sure></div>}
      </section>
      <p class="checks-line"><span><b>{checked}</b> checked by itself</span>{could > 0 && <span><b>{could}</b> could be, <button type="button" class="link" onClick={() => go("connections")}>turn on more</button></span>}{never > 0 && <span><b>{never}</b> only by hand</span>}</p>
      <div class="job-groups">{GROUPS.map(([every, name]) => { const jobs = h.jobs.filter((j) => j.every === every); return jobs.length > 0 && (
        <section key={every} class="panel">
          <header class="panel-head"><h2>{name}</h2></header>
          <ul class="jobs">
            {jobs.map((j) => {
              const on = now.does.includes(j.id);
              return (
                <li key={j.id} class={j.state}>
                  <button type="button" class="tick" aria-pressed={on} aria-label={`${j.name}, ${on ? "they do this" : "not theirs"}`} title={on ? "They do this" : "Tick it if they do this"} onClick={() => change({ does: on ? now.does.filter((x) => x !== j.id) : [...now.does, j.id] })}>
                    <i style={{ "--at": on ? 1 : 0 }} /><span>{j.name}<small class={`says ${j.state} ${j.check}`}>{j.says}</small>{j.past.length > 0 && <Past past={j.past} />}</span>
                  </button>
                  {j.usual !== undefined && on && (
                    <label class="job-pays"><input key={now.gives[j.id] ?? j.usual} type="number" inputMode="numeric" min="0" max="99999" aria-label={`${j.coin} from ${j.name}`} defaultValue={now.gives[j.id] ?? j.usual}
                      onChange={(e) => { const x = Math.max(0, Math.round(Number(e.currentTarget.value) || 0)); const { [j.id]: _, ...rest } = now.gives; change({ gives: x === j.usual ? rest : { ...rest, [j.id]: x } }); }}
                      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} /><small>{j.coin}</small></label>
                  )}
                  {j.usual !== undefined && !on && <small class="job-pays">{n(j.usual)} {j.coin}</small>}
                </li>
              );
            })}
          </ul>
        </section>
      ); })}</div>
      <details class="by-hand"><summary>How this is checked and counted</summary>
        <p class="note">A task counts once its day, week or round is over, also while this computer is off. Where a connection looks, it says when it last did, and a round it saw still open shortly before the end is not counted. Where nobody looked, it is counted and marked as estimated. Type in the real number any time, and it counts on from there.</p>
        <p class="note">The numbers are what the whole thing pays. If they don't get everything, type in what they do get.</p>
      </details>
      {rounds.length > 0 && (
        <details class="by-hand"><summary>Done already before you typed in your savings?</summary>
          <p class="note">Turn on what was finished by then, so it isn't added twice.</p>
          <div class="income">{rounds.map((j) => <Toggle key={j.id} id={`round-${j.id}`} label={j.name} on={j.round!} change={(on) => act.already?.(j.id, on)} />)}</div>
        </details>
      )}
      <div class="panels">
        {moves && <Counted game={game} m={moves} go={() => go("pulls")} />}
        {content.played && <Visits played={content.played} />}
      </div>
    </div>
  );
}

/** When somebody probably played, so it can be seen whether they come at all. */
export const Visits = ({ played }: { played: NonNullable<GameContent["played"]> }) => (
  <Panel title="When somebody played" side={played.every((p) => p.sure) ? "Exact" : played.some((p) => p.sure) ? "Estimated unless marked" : "Estimated"} wide>
    <ul class="rows">{played.map((p) => <li key={p.when}><span>{p.when}{p.sure && ", exact"}<small>{p.why}</small></span>{p.away && <b>Not on this computer</b>}</li>)}</ul>
  </Panel>
);

/** What the savings did by themselves since they were typed in. */
export function Counted({ game, m, go }: { game: Game; m: Moves; go?: () => void }) {
  const { act } = game;
  return (
    <Panel title="Counted by itself" side={m.on && m.since ? `Since ${m.since}` : undefined} wide>
      {act.keepCount && <Toggle id={`keep-count${go ? "-here" : ""}`} label="Add what is earned and take off what is pulled" on={m.on} change={(on) => act.keepCount!(on)} />}
      {!m.since ? <p class="note">Type in what you have first. It counts on from that number.</p> : m.on && (
        <>
          {m.typed && <p class="note">You started from {m.typed}.</p>}
          {m.lines.length > 0 ? (
            <ul class="rows moves">{m.lines.map((l) => <li key={l.name + l.note}><span>{l.name}<small>{l.note}</small></span><b class={l.out ? "out" : ""}>{l.gives}</b><Sure>{l.sure}</Sure></li>)}</ul>
          ) : <p class="note">Nothing came in or went out since then. Ticking off your dailies adds what they pay, and {game.content.pulls!.many.toLowerCase()} take it off again.</p>}
          {m.short && <p class="warn">More was pulled than there should have been, so something came in that wasn't counted. Type in what you have now and it is right again.</p>}
        </>
      )}
      {go && <button type="button" class="link" onClick={go}>To your savings</button>}
    </Panel>
  );
}
