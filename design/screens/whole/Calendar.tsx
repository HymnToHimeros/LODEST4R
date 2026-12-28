import { useState } from "preact/hooks";
import { Star } from "../Orbit";
import { Glyph, Sure, useKept } from "../parts";
import { Picture } from "../Picture";
import type { CalendarView, LaneItem } from "./types";

const DAY = 86_400_000;
const KINDS: [LaneItem["kind"], string][] = [["banner", "Banners"], ["version", "Versions"], ["event", "Events"], ["trial", "Challenges"]];
/** So many days wide is the room a name needs. */
const WORDS = 9;

/** Puts what would lie over each other into rows below each other. */
export function rowsOf(items: LaneItem[], from: number, days: number) {
  const ends: number[] = [];
  return items.map((i) => {
    const at = (i.at - from) / DAY;
    // Near the right edge the name stands on the left of its day.
    const flip = i.kind !== "banner" && at > days - WORDS;
    const a = i.kind === "banner" ? 0 : flip ? at - WORDS : at, b = i.kind === "banner" ? Math.max(at, WORDS * 1.4) : flip ? at + 0.6 : at + WORDS;
    let row = ends.findIndex((e) => e <= a);
    if (row < 0) row = ends.length;
    ends[row] = b;
    return { i, at, flip, row };
  });
}

/** Six weeks of every game below each other, so a clash shows at once. */
export function Calendar({ view }: { view: CalendarView }) {
  const [off, hide] = useKept<string[]>("calendar/off", []);
  const [open, pick] = useState("");
  const { from, days, lanes } = view;
  const place = (d: number) => `${(d / days) * 100}%`;
  const weeks = Array.from({ length: days }, (_, i) => new Date(from + i * DAY)).flatMap((d, i) => (d.getDay() === 1 ? [{ i, d }] : []));
  const all = lanes.flatMap((l) => l.items.map((i) => ({ i, l })));
  const chosen = all.find((x) => `${x.l.game.content.id} ${x.i.id}` === open);
  const next = all.filter((x) => !off.includes(x.i.kind)).sort((a, b) => a.i.at - b.i.at)[0];
  const show = chosen ?? next;
  return (
    <div class="calendar-page">
      <header class="page-head"><h1>Calendar<small>The next six weeks in every game</small></h1>
        <div class="chips many" role="group" aria-label="What to show">{KINDS.map(([k, name]) => <button key={k} type="button" aria-pressed={!off.includes(k)} onClick={() => hide(off.includes(k) ? off.filter((x) => x !== k) : [...off, k])}>{name}</button>)}</div>
      </header>
      {show && (
        <section class={`day-of skin-${show.l.game.skin.id}`} aria-live="polite">
          {show.i.faces?.[0] ? <Picture of={show.i.faces[0]} width={96} class="round" /> : <Glyph game={show.l.game} of="game" size={76} />}
          <div><p class="where">{chosen ? show.l.game.content.name : "Next"}<span>{new Date(show.i.at).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</span></p><h2>{show.i.name}</h2><p>{show.i.note} <Sure>{show.i.sure}</Sure></p></div>
          {show.i.pulls !== undefined && <p class="huge small">{show.i.pulls.toLocaleString("en-GB")}<span>{(show.i.pulls === 1 ? show.l.one : show.l.many).toLowerCase()} by then{show.i.chance && `, ${show.i.chance} for the featured one`}. <Sure>Estimated</Sure></span></p>}
        </section>
      )}
      <div class="lanes" style={{ "--days": days }}>
        <div class="lane-days" aria-hidden="true">{weeks.map(({ i, d }) => <span key={i} style={{ left: place(i) }}>{d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>)}</div>
        {weeks.map(({ i }) => <i key={i} class="week-line" style={{ "--x": i / days }} />)}
        <i class="week-line now" style={{ "--x": 0 }}><Star /></i>
        {lanes.map(({ game, items, one, many }) => {
          const rows = rowsOf(items.filter((x) => !off.includes(x.kind)), from, days);
          return (
            <section key={game.content.id} class={`lane skin-${game.skin.id}`} aria-label={game.content.name}>
              <h2><Glyph game={game} of="game" size={48} label={game.content.name} /></h2>
              <ul style={{ "--rows": Math.max(1, ...rows.map((r) => r.row + 1)) }}>
                {rows.map(({ i, at, flip, row }) => {
                  const key = `${game.content.id} ${i.id}`;
                  return (
                    <li key={i.id} class={`${i.kind} ${flip ? "flip" : ""}`} style={i.kind === "banner" ? { left: 0, width: place(at), "--row": row } : flip ? { right: place(days - at), "--row": row } : { left: place(at), "--row": row }}>
                      <button type="button" aria-pressed={key === open} aria-label={`${i.name}, ${i.note}`} onClick={() => pick(key === open ? "" : key)}>
                        {i.kind === "banner" ? i.faces?.map((f) => <Picture key={f} of={f} width={40} class="round" />) : i.kind === "version" ? <Star /> : <i />}
                        <span>{i.name}{i.kind === "banner" && i.pulls !== undefined && <small>{i.pulls} {(i.pulls === 1 ? one : many).toLowerCase()} by the end</small>}</span>
                      </button>
                    </li>
                  );
                })}
                {!rows.length && <li class="note">Nothing known for these weeks. Turn on a connection for this game, and its banners and events come in.</li>}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
