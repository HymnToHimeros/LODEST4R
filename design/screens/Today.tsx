import { useContext, useState } from "preact/hooks";
import { ChangeArt } from "./ArtPicker";
import { Dial } from "./Orbit";
import { ToolsHere } from "./Prints";
import { Helper } from "./Helper";
import { Clock, Cover, Doors, Form, Panel, Scene, Sure, Ticks, TypeIn, type Door, type PageProps } from "./parts";
import { Needs } from "./Planner";
import type { Challenge, Energy as EnergyData, Game } from "./types";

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

/** The big challenges that come round every few weeks. Without a connection each one is simply something to tick. */
function Challenges({ game, items }: { game: Game; items: Challenge[] }) {
  return (
    <ul class="challenges">
      {items.map((c) => {
        const whole = c.ticked || (c.of !== undefined && c.done! >= c.of);
        return (
          <li key={c.name} class={whole ? "whole" : ""}>
            <p class={`big ${(c.of ?? 0) > 999 ? "long" : ""}`}>{c.of === undefined ? (whole ? "Done" : "Open") : <>{c.done!.toLocaleString("en-GB")}<span>/{c.of.toLocaleString("en-GB")}</span></>}</p>
            <span class="track" style={{ "--at": c.of ? c.done! / c.of : whole ? 1 : 0 }} />
            <h3>{c.name}</h3>
            <small>{[c.unit, `ends in ${c.left}`, c.by && `${c.by} does this`].filter(Boolean).join(", ")}</small>
            {c.id && c.of === undefined && <button type="button" class="link" aria-pressed={whole} onClick={() => game.act.tick(c.id!, whole ? 0 : 1)}>{whole ? "Not done after all" : "Mark as done"}</button>}
          </li>
        );
      })}
    </ul>
  );
}

function Codes({ game, codes, go }: { game: PageProps["game"]; go: PageProps["go"]; codes: NonNullable<PageProps["game"]["content"]["codes"]> }) {
  const { copy, openPage } = useContext(ToolsHere);
  const [copied, say] = useState("");
  const { open, used } = codes;
  const use = (code: string, on: boolean) => game.act.own?.("codes", code, on ? 1 : 0);
  return (
    <Panel title="Gift codes" side={open.length ? `${open.length} to use` : used.length ? "All used" : undefined} wide>
      {open.length > 0 ? (
        <ul class="rows vouchers">{open.map((c) => (
          <li key={c.code}>
            <span><b>{c.code}</b><small>{[c.gives, c.note].filter(Boolean).join(". ")}</small></span>
            {copy && <button type="button" class="quiet small" onClick={() => void copy(c.code).then(() => say(c.code), () => say(""))}>{copied === c.code ? "Copied" : "Copy"}</button>}
            {openPage && c.page && <button type="button" class="quiet small" onClick={() => openPage(c.page!)}>Use on the website</button>}
            <button type="button" class="link" onClick={() => use(c.code, true)}>Used it</button>
            {c.id && <button type="button" class="link" onClick={() => game.act.drop?.("codes", c.id!)}>Remove</button>}
          </li>
        ))}</ul>
      ) : <p class="note">{used.length ? "Nothing is left to use right now." : "No codes yet. Turn on the list of codes under Connections, or add one below."}</p>}
      {codes.auto === false && <aside class="offer"><p><strong>LODEST4R can redeem these for you.</strong> Every new code, as soon as it is known, on the publisher's own gift website. It uses your sign-in there, and stays off until you turn it on.</p><button type="button" onClick={() => go("connections")}>See how</button></aside>}
      <p class="note">{codes.auto && "New codes get redeemed by themselves. "}{codes.how}</p>
      {used.length > 0 && <details class="by-hand"><summary>Used or over, {used.length}</summary><ul class="rows">{used.map((c) => <li key={c.code}><span>{c.code}{c.note && <small>{c.note}</small>}</span><button type="button" class="link" onClick={() => use(c.code, false)}>Not used after all</button></li>)}</ul></details>}
      <details class="by-hand"><summary>Add a code by hand</summary><Form id="codes" button="Add" fields={[{ name: "name", label: "Code" }]} send={(v) => game.act.keep?.("codes", { name: v.name!.trim() })} /></details>
    </Panel>
  );
}

export function Today({ game, go, offer }: PageProps) {
  const { content: c } = game;
  const farm = c.planner?.groups.find((g) => g.today && g.items.length > 0);
  const events = c.backlog?.events ?? [];
  const daily = c.lists.filter((l) => l.daily), later = c.lists.filter((l) => !l.daily);
  const left = (lists: typeof c.lists) => lists.flatMap((l) => l.items).filter((i) => !i.by && (i.done ?? 0) < (i.times ?? 1)).length;
  const say = (n: number) => (n ? `${n} left` : "All done");
  const list = (l: (typeof c.lists)[number]) => <Panel key={l.name} title={l.name} side={l.ends}><Ticks game={game} items={l.items} /></Panel>;
  const open = c.challenges?.filter((x) => !(x.by || x.ticked || (x.of !== undefined && x.done! >= x.of))).length ?? 0;
  const doors: Door[] = [
    ...(daily.length || farm ? [{ id: "day", name: "Today", note: daily.length ? say(left(daily)) : undefined, room: () => (
      <div class="panels">
        {daily.map(list)}
        {farm && <Panel title="Farm today" side={`${farm.items.length === 1 ? "One thing" : `${farm.items.length} things`} you need`}><Needs game={game} items={farm.items.slice(0, 5)} />{farm.items.length > 5 && <button type="button" class="link" onClick={() => go("planner")}>All {farm.items.length} on your Planner</button>}</Panel>}
      </div>
    ) }] : []),
    ...(later.length ? [{ id: "week", name: "This week", note: say(left(later)), room: () => <div class="panels">{later.map(list)}</div> }] : []),
    ...(c.challenges?.length ? [{ id: "challenges", name: "Challenges", note: open ? `${open} open` : "All done", room: () => <Challenges game={game} items={c.challenges!} /> }] : []),
    ...(c.timers.length ? [{ id: "clocks", name: "Resets", note: `${c.timers[0]!.name} in ${c.timers[0]!.left}`, room: () => <ul class="clocks">{c.timers.map((t) => <li key={t.name} style={{ "--at": t.share }}><Dial share={t.share} /><p><strong>{t.left}</strong><span>{t.name}</span></p></li>)}</ul> }] : []),
    ...(events.length ? [{ id: "events", name: "Before it's gone", note: c.backlog!.pulls ? `About ${c.backlog!.pulls} ${c.pulls?.many.toLowerCase() ?? "pulls"} still in it` : `${events.length} running`, room: () => (
      <ul class="ending">{events.map((e) => <li key={e.name}><strong>{e.name}</strong><small>{e.ends}</small><b>{e.worth ?? e.pulls}</b></li>)}</ul>
    ) }] : []),
    ...(c.codes ? [{ id: "codes", name: "Gift codes", note: c.codes.open.length ? `${c.codes.open.length} to use` : c.codes.used.length ? "All used" : "None yet", room: () => <Codes game={game} codes={c.codes!} go={go} /> }] : []),
    ...(c.helper ? [{ id: "helper", name: "Account manager", note: !c.helper.on ? "Off" : c.helper.left ? `${c.helper.who || "On"}, ${c.helper.left} ${c.helper.left === "1" ? "day" : "days"} left` : c.helper.who || "On", room: () => <Helper game={game} helper={c.helper!} go={go} /> }] : []),
    ...(c.played || c.others ? [{ id: "accounts", name: c.others ? "Accounts" : "Visits", note: c.others ? `${c.others.length + 1} in this game` : "When somebody played", room: () => (
      <div class="panels">
        {c.others && (
          <Panel title="Your other accounts">
            <ul class="rows">{c.others.map((o) => <li key={o.id}><span>{o.name}<small>{[o.energy, o.playing].filter(Boolean).join(". ")}</small></span><button type="button" class="quiet small" onClick={() => game.act.useAccount(o.id)}>Open</button></li>)}</ul>
          </Panel>
        )}
        {c.played && (
          <Panel title="When somebody played" side={c.played.every((p) => p.sure) ? "Exact" : c.played.some((p) => p.sure) ? "Estimated unless marked" : "Estimated"}>
            <ul class="rows">{c.played.map((p) => <li key={p.when}><span>{p.when}{p.sure && ", exact"}<small>{p.why}</small></span>{p.away && <b>Not on this computer</b>}</li>)}</ul>
          </Panel>
        )}
      </div>
    ) }] : []),
  ];
  return (
    <>
      <header class={`stage daily ${c.energies.length > 1 ? "two" : ""}`} style={{ "--tone": c.cover?.tone }}>
        <Scene game={game} />
        <Cover game={game} place="today" />
        <h1 class="unseen">Today</h1>
        <ChangeArt game={game} spot={{ place: "today" }} />
        <div class="halls">{c.energies.map((e) => <Energy key={e.id} game={game} energy={e} />)}</div>
      </header>
      {offer}
      <Doors id={`${c.id}/door`} label="Today" doors={doors} />
    </>
  );
}
