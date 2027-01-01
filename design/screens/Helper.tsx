import { useRef, useState } from "preact/hooks";
import { Ground, Hall } from "./Ground";
import { Panel, Sure, Toggle, type PageProps } from "./parts";
import { Report } from "./Report";
import type { Game, GameContent, HelperJob, HelperView, Moves, ServiceView } from "./types";

const n = (x: number) => x.toLocaleString("en-GB");

const GROUPS = [["day", "Every day"], ["week", "Every week"], ["longer", "Endgame and the rest"]] as const;
const WAS = { done: "done", missed: "not done", unknown: "nobody looked" };

/** The last rounds of one task as small marks: done, not done, or nobody looked. */
const Past = ({ past }: { past: HelperJob["past"] }) => <span class="past" role="img" aria-label={`Before: ${past.map((x) => `${x.name} ${WAS[x.was]}`).join(", ")}`}>{past.map((x) => <span key={x.name} class={x.was} title={`${x.name}: ${WAS[x.was]}`}><i /></span>)}</span>;

const DAY = 86_400_000, days = (x: number) => (x === 1 ? "day" : "days");
/** How many days from one to the other, both included, and the last of so many. */
const span = (begin: string, until: string) => (begin && until ? Math.round((Date.parse(until) - Date.parse(begin)) / DAY) + 1 : 0);
const lastOf = (begin: string, count: number) => new Date(Date.parse(begin) + (count - 1) * DAY).toISOString().slice(0, 10);
const dayName = (x: string) => new Date(Date.parse(x)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

interface Time { who: string; begin: string; until: string }
/** Who, from when, and for how long. The number of days and the last day follow each other. */
function Terms({ id, now, change }: { id: string; now: Time; change: (x: Partial<Time>) => void }) {
  const count = span(now.begin, now.until);
  return (
    <>
      <div><label for={`${id}-who`}>Their name (optional)</label><input key={now.who} id={`${id}-who`} maxLength={30} autocomplete="off" defaultValue={now.who} onChange={(e) => change({ who: e.currentTarget.value.trim() })} /></div>
      <div><label for={`${id}-begin`}>First day</label><input id={`${id}-begin`} type="date" value={now.begin} onChange={(e) => {
        const begin = e.currentTarget.value;
        // The last day was agreed on, so it stays, unless it would lie before the first.
        if (begin) change({ begin, ...(now.until && now.until < begin && { until: lastOf(begin, Math.max(1, count)) }) });
      }} /></div>
      <div class="short"><label for={`${id}-days`}>Days</label><input key={count} id={`${id}-days`} type="number" inputMode="numeric" min="1" max="1500" placeholder="open" defaultValue={count > 0 ? count : ""} onChange={(e) => {
        const box = e.currentTarget, x = Math.round(Number(box.value));
        if (!box.value) return change({ until: "" });
        if (x >= 1 && x <= 1500 && now.begin) { box.value = String(x); change({ until: lastOf(now.begin, x) }); } else box.value = count > 0 ? String(count) : "";
      }} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} /></div>
      <div><label for={`${id}-until`}>Last day</label><input id={`${id}-until`} type="date" min={now.begin} value={now.until} onChange={(e) => { const until = e.currentTarget.value; if (!until || until >= now.begin) change({ until }); }} /></div>
    </>
  );
}

/** What was really looked at, and what nobody could see. */
const Seen = ({ of: s }: { of: ServiceView["seen"] }) => (
  <p class="seen-of">
    <span><b>{n(s.done)}</b>seen done<Sure>Exact</Sure></span>
    <span class={s.missed ? "bad" : ""}><b>{n(s.missed)}</b>still open at the end<Sure>Estimated</Sure></span>
    <span><b>{n(s.unknown)}</b>nobody looked</span>
  </p>
);

/** Services that are over, and a place to write down one from before LODEST4R. */
function Earlier({ game, helper: h }: { game: Game; helper: HelperView }) {
  const { act } = game;
  const [adding, add] = useState<Time | null>(null);
  // Two can't look after the same days.
  const other = adding?.begin && adding.until && [...(h.service ? [h.service] : []), ...h.earlier].find((s) => s.begin <= adding.until && adding.begin <= (s.until || "9999"));
  const good = adding && adding.begin && adding.until && adding.until < h.today && !other;
  return (
    <section class="panel earlier">
      <header class="panel-head"><h2>Earlier services</h2>{h.earlier.length > 0 && <span>{h.earlier.length === 1 ? "One" : n(h.earlier.length)}, {n(h.earlier.reduce((x, s) => x + (s.total ?? 0), 0))} days in all</span>}</header>
      {h.earlier.length > 0 && <ul class="rows">{h.earlier.map((s) => (
        <li key={s.from}>
          <span>{s.who ?? "Somebody"}<small>{s.days}</small></span>
          <b>{n(s.total ?? 0)} {days(s.total ?? 0)}</b>
          <small class="seen-line">{s.seen.done + s.seen.missed > 0 ? `${n(s.seen.done)} seen done, ${n(s.seen.missed)} still open at the end, ${n(s.seen.unknown)} not looked at` : "Nobody looked whether it got done"}</small>
          <button type="button" class="link" aria-label={`Remove ${s.who ?? "the service"}, ${s.days}`} onClick={() => act.pastHelper?.(s.from, null)}>Remove</button>
        </li>
      ))}</ul>}
      {adding ? (
        <form class="wallet" onSubmit={(e) => { e.preventDefault(); if (good) { act.pastHelper?.(undefined, { ...adding, does: h.does }); add(null); } }}>
          <Terms id="earlier" now={adding} change={(x) => add({ ...adding, ...x })} />
          <div class="buttons"><button type="submit" disabled={!good}>Write it down</button><button type="button" class="quiet" onClick={() => add(null)}>Cancel</button></div>
          {other && adding.until < h.today && <p class="note" role="alert">{other.who ?? "Somebody"} already looks after some of these days ({other.days}). Choose other days, or change that service first.</p>}
          {adding.until >= h.today && <p class="note">An earlier service ends before today. One that is still going on belongs further up.</p>}
        </form>
      ) : <button type="button" class="quiet" onClick={() => add({ who: h.who, begin: "", until: "" })}>{h.earlier.length ? "Add another" : "Add one from before"}</button>}
    </section>
  );
}

/** How far the service is stands on the clock. */
function Top({ game, helper: h }: { game: Game; helper: HelperView }) {
  const { service: s } = h, { Mark } = game.skin, who = h.who || "Somebody else";
  const [share, now, of] = !s ? [0, <i class="pin"><Mark /></i>, ""] as const
    : s.state === "ahead" ? [0, s.total ?? "–", s.total ? "days planned" : "planned"] as const
    : [s.total ? s.done / s.total : 1, s.done + 1, s.total ? `of ${n(s.total)} days` : s.done ? "days so far" : "day so far"] as const;
  return (
    <Hall game={game} title="Account manager" share={share} now={now} of={of}>
      {!s ? <><p class="say">Somebody else plays this account for you?</p><p>Say who, since when and for how long, and tick what they do. It can have begun long ago. LODEST4R then looks whether it gets done and counts what it pays.</p></>
        : <><p class="say"><strong>{who}</strong> {s.state === "ahead" ? `begins on ${dayName(s.begin)}` : s.left !== undefined ? `has ${n(s.left)} ${days(s.left)} left, today included` : `has looked after it since ${dayName(s.begin)}`}</p>
          <p>{s.until && `Until ${dayName(s.until)}. `}{h.next && <>{h.next} still to come by {h.nextTo}. <Sure>Estimated</Sure></>}</p></>}
    </Hall>
  );
}

/** The page of its own, so it is found without knowing where to look. */
export const Manager = ({ game, go }: PageProps) => (game.content.helper ? (
  <>
    <Ground game={game} place="manager" />
    <Top game={game} helper={game.content.helper} />
    <Helper game={game} helper={game.content.helper} go={go} />
  </>
) : null);

/** Somebody else looks after the account: who, until when, what they do, and whether it was seen to be done. */
export function Helper({ game, helper: h, go }: { game: Game; helper: HelperView; go: PageProps["go"] }) {
  const { act, content } = game;
  // Before it is turned on nothing is saved, so what is chosen waits here.
  const [draft, keep] = useState({ who: h.who, begin: h.today, until: "", does: h.does, gives: h.gives });
  const now = h.on ? { who: h.who, begin: h.begin, until: h.until, does: h.does, gives: h.gives } : draft;
  // The newest choice, also for a press that comes before the page was drawn anew.
  const latest = useRef(now);
  latest.current = now;
  const change = (x: Partial<typeof now>) => {
    latest.current = { ...latest.current, ...x };
    if (h.on) act.setHelper?.(latest.current); else keep(latest.current);
  };
  const rounds = h.jobs.filter((j) => j.round !== undefined && now.does.includes(j.id));
  const moves = content.pulls?.moves;
  const checked = h.jobs.filter((j) => j.check === "on").length, could = h.jobs.filter((j) => j.check === "off").length, never = h.jobs.length - checked - could;
  return (
    <div class="helper">
      {h.on ? (
        <details class="by-hand terms"><summary>Change who it is, or the days</summary>
          <div class="wallet"><Terms id="helper" now={now} change={change} /></div>
          <div class="buttons"><button type="button" id="helper-on" class="quiet" aria-pressed="true" onClick={() => act.setHelper?.(null)}>{h.service?.state === "ahead" ? "Call it off" : "End it today"}</button></div>
          <p class="note">Everything ticked below is added to your savings once its day, week or round is over, unless a login or listening saw that it wasn't done.</p>
        </details>
      ) : (
        <section class="terms">
          <div class="wallet"><Terms id="helper" now={now} change={change} /></div>
          <div class="buttons"><button type="button" id="helper-on" aria-pressed="false" onClick={() => act.setHelper?.(latest.current)}>Begin</button></div>
        </section>
      )}
      {h.service && h.service.state === "now" && <section class="proof"><Seen of={h.service.seen} /><p class="note">{h.eyes.length ? `Seen by ${h.eyes.join(", ")}. ` : "No connection is looking right now. Turn one on under Connections and it proves what gets done. "}Only what a login or listening saw counts as seen. The rest is added to your savings as an estimate.</p></section>}
      <Report game={game} />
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
      {act.pastHelper && <Earlier game={game} helper={h} />}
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
      {act.keepCount && <Toggle id={`keep-count${go ? "-here" : ""}`} label="Keep my savings up to date by itself" on={m.on} change={(on) => act.keepCount!(on)} />}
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
