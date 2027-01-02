import { useContext, useState } from "preact/hooks";
import { FirstAll, openTodos, todosOf, useDone } from "./First";
import { Ground, Nothing } from "./Ground";
import { ToolsHere } from "./Prints";
import { Visits } from "./Helper";
import { Clock, Doors, Form, Panel, Sure, Ticks, TypeIn, type Door, type PageProps } from "./parts";
import { Needs } from "./Planner";
import type { Energy as EnergyData, Game, Item } from "./types";

function Energy({ game, energy: e }: { game: Game; energy: EnergyData }) {
  const { act } = game;
  const [typing, type] = useState(false);
  const [topping, most] = useState(false);
  const { now } = e;
  return (
    <div class="energy">
      <Clock game={game} energy={e} />
      <div class="energy-text">
        <h2>{e.name}</h2>
        {now === null ? <p>Not known yet</p> : e.full ? <p>Full in <strong>{e.full}</strong>, {e.at}</p> : now < e.cap ? <p>Not filling yet</p> : <p><strong>Full</strong></p>}
        {now !== null && <Sure>{e.sure}</Sure>}
        {game.content.energies[0] === e && game.content.playing && <p class="playing">{game.content.playing}<small>A guess from what changed in the account</small></p>}
        {e.warn && <p class="warn">{e.warn}</p>}
        {e.other !== undefined && (
          <div class="ask">
            <p>The connection says <strong>{e.other}</strong>. You typed something else, so nothing was replaced.</p>
            <button type="button" onClick={() => act.settle(e.id, "import")}>Use {e.other}</button>
            <button type="button" class="quiet" onClick={() => act.settle(e.id, "mine")}>Keep mine</button>
          </div>
        )}
        {!typing && !topping && (
          <div class="buttons">
            {now !== null && e.spends.map((n) => <button key={n} type="button" class="quiet" disabled={now < n} aria-label={`Spend ${n}`} onClick={() => act.spend(e.id, n)}>−{n}</button>)}
            <button type="button" class="quiet" onClick={() => type(true)}>{now === null ? "Type it in" : "Change"}</button>
            {e.grows && act.setMost && <button type="button" class="quiet" onClick={() => most(true)}>My maximum</button>}
          </div>
        )}
        {typing && <TypeIn label="What you have now" max={9999} set={(n) => act.setEnergy(e.id, n)} close={() => type(false)} />}
        {topping && <TypeIn label={`The most ${e.short} your account can hold`} max={9999} set={(n) => act.setMost?.(e.id, n)} close={() => most(false)} />}
        {e.extra && (
          <div class="extra">
            <p>{e.extra.name} <strong>{e.extra.now.toLocaleString("en-GB")}</strong> of {e.extra.cap.toLocaleString("en-GB")}</p>
            <div class="track" style={{ "--at": e.extra.now / e.extra.cap }} />
            <small>{e.extra.note}</small>
          </div>
        )}
      </div>
    </div>
  );
}

/** Every code on a ticket of its own. */
function Codes({ game, codes, go }: { game: PageProps["game"]; go: PageProps["go"]; codes: NonNullable<PageProps["game"]["content"]["codes"]> }) {
  const { copy, openPage } = useContext(ToolsHere);
  const [copied, say] = useState("");
  const { open, used } = codes;
  const use = (code: string, on: boolean) => game.act.own?.("codes", code, on ? 1 : 0);
  return (
    <div class="codes-room">
      {open.length > 0 ? (
        <ul class="gift-codes">{open.map((c) => (
          <li key={c.code}>
            <p><b>{c.code}</b>{(c.gives || c.note) && <small>{[c.gives, c.note].filter(Boolean).join(". ")}</small>}</p>
            <div class="buttons">
              {copy && <button type="button" class="quiet small" onClick={() => void copy(c.code).then(() => say(c.code), () => say(""))}>{copied === c.code ? "Copied" : "Copy"}</button>}
              {openPage && c.page && <button type="button" class="quiet small" onClick={() => openPage(c.page!)}>Use on the website</button>}
              {c.id && <button type="button" class="link" onClick={() => game.act.drop?.("codes", c.id!)}>Remove</button>}
              <button type="button" class="link" onClick={() => use(c.code, true)}>Used it</button>
            </div>
          </li>
        ))}</ul>
      ) : <Nothing game={game} title={used.length ? "Every code is used" : "No codes yet"}><p>{used.length ? "New ones show up here as soon as they are known." : "Turn on the list of codes under Connections, or add one below."}</p></Nothing>}
      {codes.auto === false && <aside class="offer"><p><strong>LODEST4R can redeem these for you.</strong> Every new code, as soon as it is known, on the publisher's own gift website. It uses your sign-in there, and stays off until you turn it on.</p><button type="button" onClick={() => go("connections")}>See how</button></aside>}
      <p class="note">{codes.auto && "New codes get redeemed by themselves. "}{codes.how}</p>
      <div class="folds">
        {used.length > 0 && <details class="by-hand"><summary>Used or over, {used.length}</summary><ul class="rows">{used.map((c) => <li key={c.code}><span>{c.code}{c.note && <small>{c.note}</small>}</span><button type="button" class="link" onClick={() => use(c.code, false)}>Not used after all</button></li>)}</ul></details>}
        <details class="by-hand"><summary>Add a code by hand</summary><Form id="codes" button="Add" fields={[{ name: "name", label: "Code" }]} send={(v) => game.act.keep?.("codes", { name: v.name!.trim() })} /></details>
      </div>
    </div>
  );
}

/** Everything there is to do here in one list, what is done folded away below it, and last what comes back by itself. */
function Now({ game, go }: Pick<PageProps, "game" | "go">) {
  const { content: c } = game;
  const all = todosOf([game]), list = useDone(all);
  const farm = c.planner?.groups.find((g) => g.today && g.items.length > 0);
  const known = new Set(all.map((x) => x.id));
  const items = [...c.lists.flatMap((l) => l.items), ...(c.challenges ?? []).filter((x) => x.id && x.of === undefined).map((x) => ({ id: x.id!, name: x.name, done: x.ticked ? 1 : 0, by: x.by, note: undefined }))];
  const whole = (i: Item) => (i.done ?? 0) >= (i.times ?? 1);
  // What was ticked a moment ago is still in the list above.
  const done = items.filter((i) => whole(i) && !list.shown.some((x) => x.id === i.id)), theirs = items.filter((i) => i.by && !whole(i)), rest = items.filter((i) => !whole(i) && !i.by && !known.has(i.id));
  const { tempo } = game, { Dial } = game.skin;
  // How long the day and the week last stands beside what has to be done in them.
  const day = c.timers.find((t) => t.every === "day"), week = c.timers.find((t) => t.every === "week"), back = c.timers.filter((t) => t !== day && t !== week);
  return (
    <div class="now-room">
      {tempo && tempo.how !== "all" && <p class="lede resting">{tempo.how === "rest" ? `You are taking a rest${tempo.until ? ` until ${tempo.until}` : ""}, so nothing is asked of you here.` : "Only the essentials are listed: daily things, stamina, events and codes."}{tempo.missed && <> That leaves {tempo.missed} behind. <Sure>Estimated</Sure></>} <button type="button" class="link" onClick={() => tempo.set("all")}>{tempo.how === "rest" ? "I'm back" : "Show everything"}</button></p>}
      {list.shown.length > 0 ? <FirstAll list={list} all={all} go={(_, page) => go(page)} ends={{ day: day?.left, week: week?.left }} /> : tempo?.how !== "rest" && <Nothing game={game} title="Everything is done"><p>Nothing here would be lost by waiting.{day && ` The next day begins in ${day.left}.`}</p></Nothing>}
      {farm && <Panel title="Farm today" side={`${farm.items.length === 1 ? "One thing" : `${farm.items.length} things`} you need`}><Needs game={game} items={farm.items.slice(0, 5)} />{farm.items.length > 5 && <button type="button" class="link" onClick={() => go("planner")}>All {farm.items.length} on your Planner</button>}</Panel>}
      {(rest.length > 0 || done.length > 0 || theirs.length > 0) && (
        <div class="folds">
          {rest.length > 0 && <details class="by-hand"><summary>When you like, {rest.length}</summary><Ticks game={game} items={rest} /></details>}
          {theirs.length > 0 && <details class="by-hand"><summary>{theirs[0]!.by} does these, {theirs.length}</summary><Ticks game={game} items={theirs} /></details>}
          {done.length > 0 && <details class="by-hand"><summary>Done, {done.length}</summary><Ticks game={game} items={done} /></details>}
        </div>
      )}
      {back.length > 0 && <section class="comes-back"><h2>Comes round again</h2><ul>{back.map((t) => <li key={t.name}><Dial share={t.share} /><p><strong>{t.left}</strong>{t.name}</p></li>)}</ul></section>}
    </div>
  );
}

export function Today({ game, go, offer }: PageProps) {
  const { content: c } = game;
  const open = openTodos([game]);
  const today = open.filter((x) => x.when === "day").length;
  const doors: Door[] = [
    { id: "now", name: "To do", note: today ? `${today} today, ${open.length} in all` : open.length ? `${open.length} open, none for today` : "All done", room: () => <Now game={game} go={go} /> },
    ...(c.codes ? [{ id: "codes", name: "Gift codes", note: c.codes.open.length ? `${c.codes.open.length} to use` : c.codes.used.length ? "All used" : "None yet", room: () => <Codes game={game} codes={c.codes!} go={go} /> }] : []),
    ...((c.played && !c.helper) || c.others ? [{ id: "accounts", name: c.others ? "Accounts" : "Visits", note: c.others ? `${c.others.length + 1} in this game` : "When somebody played", room: () => (
      <div class="panels">
        {c.others && (
          <Panel title="Your other accounts">
            <ul class="rows">{c.others.map((o) => <li key={o.id}><span>{o.name}<small>{[o.energy, o.playing].filter(Boolean).join(". ")}</small></span><button type="button" class="quiet small" onClick={() => game.act.useAccount(o.id)}>Open</button></li>)}</ul>
          </Panel>
        )}
        {!c.helper && c.played && <Visits played={c.played} />}
      </div>
    ) }] : []),
  ];
  return (
    <>
      <Ground game={game} place="today" />
      <h1 class="unseen">Today</h1>
      <header class={`halls of-day ${c.energies.length > 1 ? "two" : ""}`}>{c.energies.map((e) => <Energy key={e.id} game={game} energy={e} />)}</header>
      {offer}
      <Doors id={`${c.id}/door`} label="Today" doors={doors} />
    </>
  );
}
