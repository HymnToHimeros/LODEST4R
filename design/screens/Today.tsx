import { useContext, useState } from "preact/hooks";
import { Dial, Limb } from "./Orbit";
import { ToolsHere } from "./Prints";
import { Cover, Form, Glyph, Line, Panel, Scene, Sure, Ticks, TypeIn, type PageProps } from "./parts";
import { Needs } from "./Planner";
import type { Challenge, Energy as EnergyData, Game } from "./types";

export function Energy({ game, energy: e, small }: { game: Game; energy: EnergyData; small?: boolean }) {
  const { act } = game;
  const [typing, type] = useState(false);
  const [topping, most] = useState(false);
  const { now } = e;
  return (
    <div class="energy">
      {small ? <Dial share={(now ?? 0) / e.cap}><Glyph game={game} of={e.id} size={26} /></Dial> : <p class="amount"><Glyph game={game} of={e.id} size={64} /><b>{now ?? "–"}</b><span>/{e.cap}</span></p>}
      <div class="energy-text">
        <h2>{small ? <>{e.short} <b>{now ?? "–"}<i>/{e.cap}</i></b></> : e.name}</h2>
        {now === null ? <p>Not known yet</p> : e.full ? <p>Full in <strong>{e.full}</strong>{!small && <>, {e.at}</>}</p> : now < e.cap ? <p>Not filling yet</p> : <p><strong>Full</strong></p>}
        {!small && now !== null && <Sure>{e.sure}</Sure>}
        {!small && game.content.energies[0] === e && game.content.playing && <p class="playing">{game.content.playing}<small>A guess from what changed in the account</small></p>}
        {!small && e.warn && <p class="warn">{e.warn}</p>}
        {!small && e.other !== undefined && (
          <div class="ask">
            <p>The connection says <strong>{e.other}</strong>. You typed something else, so nothing was replaced.</p>
            <button type="button" onClick={() => act.settle(e.id, "import")}>Use {e.other}</button>
            <button type="button" class="quiet" onClick={() => act.settle(e.id, "mine")}>Keep mine</button>
          </div>
        )}
        {!small && !typing && !topping && (
          <div class="buttons">
            {now !== null && e.spends.map((n) => <button key={n} type="button" class="quiet" disabled={now < n} aria-label={`Spend ${n}`} onClick={() => act.spend(e.id, n)}>−{n}</button>)}
            <button type="button" class="quiet" onClick={() => type(true)}>{now === null ? "Type it in" : "Change"}</button>
            {e.grows && act.setMost && <button type="button" class="quiet" onClick={() => most(true)}>My maximum</button>}
          </div>
        )}
        {!small && typing && <TypeIn label="What you have now" max={9999} set={(n) => act.setEnergy(e.id, n)} close={() => type(false)} />}
        {!small && topping && <TypeIn label={`The most ${e.short} your account can hold`} max={9999} set={(n) => act.setMost?.(e.id, n)} close={() => most(false)} />}
        {!small && e.extra && (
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

export function Timers({ game }: { game: Game }) {
  return <ul class="rows across">{game.content.timers.map((t) => <li key={t.name}><span>{t.name}</span><strong>{t.left}</strong><Line game={game} at={t.share} /></li>)}</ul>;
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
            <small>{[c.unit, `ends in ${c.left}`].filter(Boolean).join(", ")}</small>
            {c.id && c.of === undefined && <button type="button" class="link" aria-pressed={whole} onClick={() => game.act.tick(c.id!, whole ? 0 : 1)}>{whole ? "Not done after all" : "Mark as done"}</button>}
          </li>
        );
      })}
    </ul>
  );
}

function Codes({ game, codes }: { game: PageProps["game"]; codes: NonNullable<PageProps["game"]["content"]["codes"]> }) {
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
      ) : <p class="note">{used.length ? "You have used every code known right now." : "No codes yet. Turn on the list of codes under Connections, or add one below."}</p>}
      <p class="note">{codes.how}</p>
      {used.length > 0 && <details class="by-hand"><summary>Used, {used.length}</summary><ul class="rows">{used.map((c) => <li key={c.code}><span>{c.code}</span><button type="button" class="link" onClick={() => use(c.code, false)}>Not used after all</button></li>)}</ul></details>}
      <details class="by-hand"><summary>Add a code by hand</summary><Form id="codes" button="Add" fields={[{ name: "name", label: "Code" }]} send={(v) => game.act.keep?.("codes", { name: v.name!.trim() })} /></details>
    </Panel>
  );
}

export function Today({ game, go, offer }: PageProps) {
  const { content: c } = game;
  const [first, second, ...rest] = c.lists;
  const list = (l: (typeof c.lists)[number], wide?: boolean) => <Panel key={l.name} title={l.name} side={l.ends} wide={wide}><Ticks game={game} items={l.items} /></Panel>;
  const farm = c.planner?.groups.find((g) => g.today && g.items.length > 0);
  const events = c.backlog?.events ?? [];
  // Two short lists stand side by side. A long one gets the whole width.
  const pair = farm !== undefined && farm.items.length <= 4 && events.length > 0 && events.length <= 4;
  return (
    <>
      <header class={`stage ${c.energies.length > 1 ? "two" : ""}`} style={{ "--tone": c.cover?.tone }}>
        <Scene game={game} />
        <Cover game={game} />
        <h1 class="unseen">Today</h1>
        {c.energies[0] && <Limb share={(c.energies[0].now ?? 0) / c.energies[0].cap} />}
        <div class="stage-text">{c.energies.map((e) => <Energy key={e.id} game={game} energy={e} />)}</div>
        {c.timers.length > 0 && <ul class="clocks">{c.timers.slice(0, 5).map((t) => <li key={t.name} style={{ "--at": t.share }}><strong>{t.left}</strong><span>{t.name}</span></li>)}</ul>}
      </header>
      {offer}
      <div class="panels">
        {first && list(first)}
        {second && list(second)}
        {c.challenges && <Panel title="Challenges" wide><Challenges game={game} items={c.challenges} /></Panel>}
        {farm && <Panel title="Farm today" side={`${farm.items.length === 1 ? "One thing" : `${farm.items.length} things`} you need`} wide={!pair}><Needs game={game} items={farm.items.slice(0, 6)} />{farm.items.length > 6 && <button type="button" class="link" onClick={() => go("planner")}>All {farm.items.length} on your Planner</button>}</Panel>}
        {events.length > 0 && (
          <Panel title="Before it's gone" side={c.backlog!.pulls ? `About ${c.backlog!.pulls} ${c.pulls?.many.toLowerCase() ?? "pulls"} still in it` : undefined} wide={!pair}>
            <ul class="ending">{events.map((e) => <li key={e.name}><strong>{e.name}</strong><small>{e.ends}</small><b>{e.worth ?? e.pulls}</b></li>)}</ul>
          </Panel>
        )}
        {rest.map((l) => list(l, true))}
        {c.codes && <Codes game={game} codes={c.codes} />}
        {c.played && (
          <Panel title="When somebody played" side={c.played.every((p) => p.sure) ? "Exact" : c.played.some((p) => p.sure) ? "Estimated unless marked" : "Estimated"} wide>
            <ul class="rows">{c.played.map((p) => <li key={p.when}><span>{p.when}{p.sure && ", exact"}<small>{p.why}</small></span>{p.away && <b>Not on this computer</b>}</li>)}</ul>
          </Panel>
        )}
        {c.others && (
          <Panel title="Your other accounts" wide>
            <ul class="rows">{c.others.map((o) => <li key={o.id}><span>{o.name}<small>{[o.energy, o.playing].filter(Boolean).join(". ")}</small></span><button type="button" class="quiet small" onClick={() => game.act.useAccount(o.id)}>Open</button></li>)}</ul>
          </Panel>
        )}
      </div>
    </>
  );
}
