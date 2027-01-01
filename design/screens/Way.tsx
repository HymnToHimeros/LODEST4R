import { useState } from "preact/hooks";
import { move } from "./move";
import { Panel, Sure, Toggle, Amount } from "./parts";
import { Picture } from "./Picture";
import type { Game, WayPart, WayView } from "./types";

const ODDS = [[0.5, "Even odds"], [0.9, "Nine in ten"], [1, "Certain"]] as const;

/** Whom the savings are for, whether they will be enough, and what still helps. */
export function Way({ game }: { game: Game }) {
  const p = game.content.pulls;
  const [changing, change] = useState(false);
  if (!p?.aims || !game.act.setAim) return null;
  if (!p.way || changing) return <Choose game={game} close={() => change(false)} chosen={p.way?.name} />;
  return <Going game={game} w={p.way} change={() => move(() => change(true))} />;
}

function Choose({ game, chosen, close }: { game: Game; chosen?: string; close: () => void }) {
  const { act, content } = game, a = content.pulls!.aims!;
  const pick = (name: string, key: string) => move(() => { act.setAim!({ name, ...(content.pulls!.way && { odds: content.pulls!.way.odds }) }, key); close(); });
  return (
    <section class="way-pick panel wide">
      <header class="panel-head"><h2>Who are you saving for?</h2>{chosen && <button type="button" class="link" onClick={close}>Keep {chosen}</button>}</header>
      {a.running.length > 0 && <ul class="who">{a.running.map((r) => <li key={r.name}><button type="button" aria-pressed={r.name === chosen} onClick={() => pick(r.name, r.key)}><Picture of={r.face} width={92} class="round" /><span>{r.name}<small>{r.left}</small></span></button></li>)}</ul>}
      <form class="inline" onSubmit={(e) => { e.preventDefault(); const name = (e.currentTarget.elements.namedItem("aim") as HTMLInputElement).value.trim(); if (name) pick(name, a.key); }}>
        <label for="aim">{a.running.length ? "Or anybody else, also one who isn't out yet" : `Any ${a.one.toLowerCase()}, also one who isn't out yet`}</label>
        <input id="aim" name="aim" maxLength={40} list="aim-names" autocomplete="off" />
        <datalist id="aim-names">{a.names.map((n) => <option key={n} value={n} />)}</datalist>
        <button type="submit">Save for them</button>
      </form>
    </section>
  );
}

function Going({ game, w, change }: { game: Game; w: WayView; change: () => void }) {
  const { act, content } = game, p = content.pulls!;
  const word = (n: number) => (n === 1 ? p.one : p.many).toLowerCase();
  const end = Math.max(w.need, w.all, 1), at = (n: number) => `${(n / end) * 100}%`;
  const parts = [
    { id: "have", from: 0, to: w.saved, name: "Saved" }, { id: "keeps", from: w.saved, to: w.kept, name: "Keeps coming" }, { id: "open", from: w.kept, to: w.all, name: "Open now" }, { id: "short", from: w.all, to: w.need, name: "Missing" },
  ].filter((x) => x.to > x.from);
  return (
    <section class={`way-to panel wide is-${w.state}`} style={w.tone && { "--tone": w.tone }}>
      <header>
        {(!w.art || content.choices?.pulls || content.choices?.all) && <Picture of={w.face} width={124} class="round" />}
        <div><p class="way-for">Saving for <strong>{w.name}</strong>{w.day && <>, {w.runs ? "here until" : "by"} {w.day}</>}</p><h2>{w.verdict}</h2><p>{w.more}</p></div>
        <button type="button" class="quiet small" onClick={change}>Somebody else</button>
      </header>
      <figure class="way-bar" aria-label={`${w.saved} saved, ${w.kept - w.saved} keep coming, ${w.all - w.kept} open now, ${w.need} needed`}>
        <div>{parts.map((x) => <i key={x.id} class={x.id} style={{ left: at(x.from), width: at(x.to - x.from) }} />)}<span class="goal-at" style={{ left: at(w.need) }}><b>{w.need}</b><small>{w.oddsName.toLowerCase()}</small></span></div>
        <figcaption>{parts.map((x) => <span key={x.id} class={x.id}><i /><b>{x.to - x.from}</b>{x.name}</span>)}</figcaption>
      </figure>
      <p class="way-odds">With what you have the chance is <strong>{w.chances.now}</strong>{w.day && w.all > w.saved && <>, with all of it <strong>{w.chances.then}</strong></>}. <Sure>Estimated</Sure></p>
      {w.open.length > 0 && <Sources game={game} title="Closes the gap now" parts={w.open} word={word} />}
      {w.keeps.length > 0 && <Sources game={game} title="Comes in on the way" parts={w.keeps} word={word} />}
      <Tune game={game} w={w} act={act} />
    </section>
  );
}

function Sources({ game, title, parts, word }: { game: Game; title: string; parts: WayPart[]; word: (n: number) => string }) {
  return (
    <div class="sources">
      <h3>{title}</h3>
      <ul>{parts.map((s) => (
        <li key={s.id} class={s.on ? "" : "off"}>
          <b>{s.pulls < 0.1 ? "0" : s.pulls < 10 ? s.pulls : Math.round(s.pulls)}<small>{word(s.pulls)}</small></b>
          <p>{s.name}<small>{[s.note, s.sure.toLowerCase()].filter(Boolean).join(", ")}</small></p>
          {game.act.countOn && <button type="button" role="switch" class="switch" aria-checked={s.on} aria-label={`Count on ${s.name}`} onClick={() => game.act.countOn!(s.id, !s.on)}><i /></button>}
        </li>
      ))}</ul>
    </div>
  );
}

/** Everything that can be set, out of the way. */
function Tune({ game, w, act }: { game: Game; w: WayView; act: Game["act"] }) {
  const { wish, saving: s, ahead } = game.content.pulls!;
  const days = (ahead ?? []).filter((a) => a.what !== "livestream").slice(0, 4);
  return (
    <details class="by-hand" open={!w.day}>
      <summary>{w.day ? "Change the day, the odds and what comes in" : "Pick a day and what comes in"}</summary>
      <div class="panels">
        {s && !w.runs && (
          <Panel title="Until when">
            <div class="chips many" role="group" aria-label="Pick a day">{days.map((a) => <button key={a.iso} type="button" aria-pressed={a.iso === s.until} onClick={() => act.setSaving({ until: a.iso === s.until ? "" : a.iso })}>{a.name}{a.what === "second half" && ", second half"}</button>)}</div>
            <div class="wallet"><div><label for="until">Another day</label><input id="until" type="date" value={s.until} onChange={(e) => act.setSaving({ until: e.currentTarget.value })} /></div></div>
          </Panel>
        )}
        <Panel title="How sure it has to be">
          <div class="chips many" role="group" aria-label="How sure">{ODDS.map(([n, name]) => <button key={n} type="button" aria-pressed={w.odds === n} onClick={() => act.setAim!({ name: w.name, odds: n })}>{name}</button>)}</div>
          {wish && <ul class="wants">{wish.items.map((i) => (
            <li key={i.id}>
              <span>{i.name}<small>{i.prize}</small></span>
              <button type="button" class="quiet small" aria-label={`One fewer from ${i.name}`} disabled={i.copies === 0} onClick={() => act.setWish(i.id, i.copies - 1)}>−</button><b>{i.copies}</b>
              <button type="button" class="quiet small" aria-label={`One more from ${i.name}`} disabled={i.copies >= i.most} onClick={() => act.setWish(i.id, i.copies + 1)}>+</button>
            </li>
          ))}</ul>}
        </Panel>
        {s && (
          <Panel title="What else comes in" wide>
            <div class="income">{s.income.filter((i) => !i.listed).map((i) => <Toggle key={i.id} id={`income-${i.id}`} label={`${i.name}, ${i.note}`} on={i.on} change={(on) => act.setIncome(i.id, on)} />)}</div>
            <div class="wallet"><Amount id="extra" label={`Extra ${s.unit} you expect`} value={s.extra} set={(extra) => act.setSaving({ extra })} /></div>
          </Panel>
        )}
      </div>
      <button type="button" class="link" onClick={() => act.setAim!(null)}>Stop saving for {w.name}</button>
    </details>
  );
}
