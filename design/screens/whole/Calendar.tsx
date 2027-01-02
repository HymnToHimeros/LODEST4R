import { useState } from "preact/hooks";
import { coverOf } from "../art";
import { Ground, Hall, Vault } from "../Ground";
import { Star } from "../Orbit";
import { Glyph, Sure, useKept } from "../parts";
import { Picture } from "../Picture";
import type { CalendarView, LaneItem } from "./types";

const DAY = 86_400_000;
const KINDS: [LaneItem["kind"], string][] = [["banner", "Banners"], ["version", "Versions"], ["event", "Events"], ["trial", "Challenges"]];
/** So many days wide is the room a name needs. */
const WORDS = 9;
/** How high a ribbon stands, and how high everything else. */
const RIBBON = 58, LINE = 36;

interface Mark { id: string; kind: LaneItem["kind"]; at: number; items: LaneItem[] }
/** What ends together lies on one ribbon. */
export const marksOf = (items: LaneItem[]) => items.reduce<Mark[]>((all, i) => {
  const same = i.kind === "banner" && all.find((m) => m.kind === "banner" && Math.abs(m.at - i.at) < DAY / 2);
  if (same) same.items.push(i); else all.push({ id: i.id, kind: i.kind, at: i.at, items: [i] });
  return all;
}, []);

/** Puts what would lie over each other into rows below each other. */
export function rowsOf(marks: Mark[], from: number, days: number) {
  const ends: number[] = [], high: number[] = [];
  const all = marks.map((m) => {
    const at = (m.at - from) / DAY;
    // Near the right edge the name stands on the left of its day.
    const flip = m.kind !== "banner" && at > days - WORDS;
    const a = m.kind === "banner" ? 0 : flip ? at - WORDS : at, b = m.kind === "banner" ? Math.max(at, WORDS) + 0.6 : flip ? at + 0.6 : at + WORDS;
    let row = ends.findIndex((e) => e <= a);
    if (row < 0) row = ends.length;
    ends[row] = b;
    high[row] = Math.max(high[row] ?? 0, m.kind === "banner" ? RIBBON : LINE);
    return { m, at, flip, row };
  });
  const top = (row: number) => high.slice(0, row).reduce((s, h) => s + h, 0);
  return { all: all.map((x) => ({ ...x, top: top(x.row), high: high[x.row]! })), high: Math.max(LINE, top(high.length)) };
}

/** The time until something, as one large number. */
const until = (at: number): [number, string] => { const h = Math.max(0, (at - Date.now()) / 3.6e6); return h < 48 ? [Math.floor(h), Math.floor(h) === 1 ? "hour left" : "hours left"] : [Math.floor(h / 24), "days left"]; };

/** Six weeks of every game below each other, so a clash shows at once. Whatever was picked, or comes next, stands above them. */
export function Calendar({ view }: { view: CalendarView }) {
  const [off, hide] = useKept<string[]>("calendar/off", []);
  const [open, pick] = useState("");
  const { from, days, lanes } = view;
  const place = (d: number) => `${(d / days) * 100}%`;
  const weeks = Array.from({ length: days }, (_, i) => new Date(from + i * DAY)).flatMap((d, i) => (d.getDay() === 1 ? [{ i, d }] : []));
  const all = lanes.flatMap((l) => l.items.map((i) => ({ i, l })));
  const show = all.find((x) => `${x.l.game.content.id} ${x.i.id}` === open) ?? all.filter((x) => !off.includes(x.i.kind) && x.i.at > Date.now()).sort((a, b) => a.i.at - b.i.at)[0];
  const [left, unit] = show ? until(show.i.at) : [0, ""];
  const c = show?.l.game.content;
  return (
    <div class="game-page calendar-page">
      {show ? <Ground key={c!.id} game={show.l.game} lit now={coverOf(c!, show.i.name) ?? c!.covers?.pulls ?? c!.covers?.today} /> : <Vault />}
      {show ? (
        <Hall game={show.l.game} lit title="Calendar" share={1 - Math.min(1, (show.i.at - Date.now()) / DAY / days)} now={left} of={unit}>
          <div class="shown-day" key={show.i.id} aria-live="polite">
            <p class="of-whom">{c!.name}</p>
            <h2>{show.i.name}</h2>
            <p>{new Date(show.i.at).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}{/^[a-z]/.test(show.i.note) ? " " : ". "}{show.i.note} <Sure>{show.i.sure}</Sure></p>
            {show.i.pulls !== undefined && <p>{show.i.pulls.toLocaleString("en-GB")} {(show.i.pulls === 1 ? show.l.one : show.l.many).toLowerCase()} by then{show.i.chance && `, ${show.i.chance} for the featured one`}. <Sure>Estimated</Sure></p>}
          </div>
        </Hall>
      ) : <header class="page-head"><h1>Calendar</h1></header>}
      <section class="six-weeks" style={{ "--days": days }} aria-label="The next six weeks">
        <header>
          <h2>The next six weeks</h2>
          <div class="legend" role="group" aria-label="What to show">{KINDS.map(([k, name]) => <button key={k} type="button" class={k} aria-pressed={!off.includes(k)} onClick={() => hide(off.includes(k) ? off.filter((x) => x !== k) : [...off, k])}>{k === "version" ? <Star /> : <i />}{name}</button>)}</div>
        </header>
        <div class="weeks-of">
          <div class="dates" aria-hidden="true">{weeks.map(({ i, d }) => <span key={i} style={{ left: place(i) }}>{d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>)}</div>
          {weeks.map(({ i }) => <i key={i} class="week" style={{ "--x": i / days }} />)}
          <i class="week today" style={{ "--x": 0 }}><Star /></i>
          {lanes.map(({ game, items }) => {
            const rows = rowsOf(marksOf(items.filter((x) => !off.includes(x.kind))), from, days);
            return (
              <section key={game.content.id} class={`lane-of skin-${game.skin.id}`} aria-label={game.content.name}>
                <h3><Glyph game={game} of="game" size={44} label={game.content.name} /></h3>
                <ul style={{ height: `${rows.high}px` }}>
                  {rows.all.map(({ m, at, flip, top, high }) => (
                    <li key={m.id} class={`${m.kind} ${flip ? "flip" : ""} ${m.items.length > 1 ? `of${Math.min(4, m.items.length)}` : ""}`} style={{ top: `${top}px`, height: `${high}px`, ...(m.kind === "banner" ? { left: 0, width: place(at) } : flip ? { right: place(days - at) } : { left: place(at) }) }}>
                      {m.items.map((i) => { const key = `${game.content.id} ${i.id}`; return (
                        <button key={i.id} type="button" aria-pressed={i === show?.i && game === show.l.game} title={i.name} aria-label={`${i.name}, ${i.note}`} onClick={() => pick(key === open ? "" : key)}>
                          {m.kind === "banner" ? i.faces?.slice(0, 1).map((f) => <Picture key={f} of={f} width={44} class="round" />) : m.kind === "version" ? <Star /> : <i />}
                          <span>{i.name}</span>
                        </button>
                      ); })}
                    </li>
                  ))}
                  {!rows.all.length && <li class="unknown">Nothing known for these weeks yet</li>}
                </ul>
              </section>
            );
          })}
        </div>
      </section>
    </div>
  );
}
