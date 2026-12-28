import { useState } from "preact/hooks";
import { Panel, Sure, Toggle, type PageProps } from "./parts";
import { Report } from "./Report";
import type { Game, GameContent, HelperView, Moves } from "./types";

const n = (x: number) => x.toLocaleString("en-GB");

/** Somebody else looks after the account: who, until when, and what they do. */
export function Helper({ game, helper: h, go }: { game: Game; helper: HelperView; go: PageProps["go"] }) {
  const { act, content } = game;
  // Before it is turned on nothing is saved, so what is chosen waits here.
  const [draft, keep] = useState({ who: h.who, until: "", does: h.does, gives: h.gives });
  const now = h.on ? { who: h.who, until: h.until, does: h.does, gives: h.gives } : draft;
  const change = (x: Partial<typeof now>) => (h.on ? act.setHelper?.({ ...now, ...x }) : keep({ ...now, ...x }));
  const rounds = h.jobs.filter((j) => j.round !== undefined && now.does.includes(j.id));
  const moves = content.pulls?.moves;
  return (
    <div class="panels helper">
      <Report game={game} />
      <Panel title="Somebody else plays this for me" side={h.on ? (h.left ? `${h.left} ${h.left === "1" ? "day" : "days"} left` : "Until you turn it off") : "Off"} wide>
        <Toggle id="helper-on" label={h.on ? "On. What you tick below gets counted" : "Turn it on"} on={h.on} change={(on) => act.setHelper?.(on ? now : null)} />
        <div class="wallet">
          <div><label for="helper-until">Until, with that day</label><input id="helper-until" type="date" value={now.until} onChange={(e) => change({ until: e.currentTarget.value })} /></div>
          <div><label for="helper-who">Who, if you like</label><input key={now.who} id="helper-who" maxLength={30} autocomplete="off" defaultValue={now.who} onChange={(e) => change({ who: e.currentTarget.value.trim() })} /></div>
        </div>
        {h.on && h.next && <p class="huge small">{h.next}<span>still to come by {h.nextTo}</span></p>}
        {h.on && h.next && <Sure>Estimated</Sure>}
        <p class="note">Everything counts once its day, week or round is over, also while this computer is off. Nobody can see whether it really was done, so it is always marked as estimated. Type in the real number any time, and it counts on from there.</p>
      </Panel>
      <Panel title="What they do" wide>
        <ul class="jobs">
          {h.jobs.map((j) => {
            const on = now.does.includes(j.id);
            return (
              <li key={j.id}>
                <button type="button" class="tick" aria-pressed={on} onClick={() => change({ does: on ? now.does.filter((x) => x !== j.id) : [...now.does, j.id] })}>
                  <i style={{ "--at": on ? 1 : 0 }} /><span>{j.name}<small>{j.when}</small></span>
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
        <p class="note">The numbers are what the whole thing pays. If they don't get everything, type in what they do get.</p>
      </Panel>
      {rounds.length > 0 && (
        <Panel title="Done already this time?" wide>
          <p class="note">Turn on what was finished before you typed in your savings, so it isn't added twice.</p>
          <div class="income">{rounds.map((j) => <Toggle key={j.id} id={`round-${j.id}`} label={j.name} on={j.round!} change={(on) => act.already?.(j.id, on)} />)}</div>
        </Panel>
      )}
      {moves && <Counted game={game} m={moves} go={() => go("pulls")} />}
      {content.played && <Visits played={content.played} />}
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
