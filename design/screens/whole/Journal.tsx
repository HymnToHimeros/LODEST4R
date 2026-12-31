import { useState } from "preact/hooks";
import { move } from "../move";
import { Dial, Star } from "../Orbit";
import { Form, Glyph, Sure, useKept } from "../parts";
import type { Game } from "../types";
import { Shots } from "./Shots";
import { Story, type StoryBook } from "./Story";
import type { JournalView, SessionView, Whole } from "./types";

export const time = (m: number) => { const x = Math.max(1, Math.round(m)); return x < 60 ? `${x} min` : `${Math.floor(x / 60)} h${x % 60 ? ` ${x % 60}` : ""}`; };

/** The diary of playing: a week at a glance, then one evening at a time. */
export function Journal({ games, view, whole, book }: { games: Game[]; view: JournalView; /** What the characters said. Missing where nothing can read it. */ book?: StoryBook; whole: Pick<Whole, "writeJournal" | "noteJournal" | "dropJournal" | "photoWallpaper"> }) {
  const [id, open] = useKept("journal/open", "");
  const [writing, write] = useState(false);
  const [leaf, turn] = useKept("journal/leaf", "evenings");
  const story = book && leaf === "story";
  const s = view.sessions.find((x) => x.id === id) ?? view.sessions[0];
  const played = games.filter((g) => view.days.some((d) => d.minutes[g.content.id]));
  const most = Math.max(30, ...view.days.flatMap((d) => Object.values(d.minutes)));
  const today = new Date().toLocaleDateString("sv-SE");
  return (
    <div class="journal-page">
      <header class="page-head"><h1>Journal<small>What playing brought you</small></h1>{!story && <button type="button" class="quiet" onClick={() => write(!writing)}>{writing ? "Close" : "Write one down"}</button>}</header>
      {book && <div class="tabs" role="group" aria-label="Pages of the journal"><button type="button" aria-pressed={!story} onClick={() => turn("evenings")}>Evenings</button><button type="button" aria-pressed={!!story} onClick={() => turn("story")}>Story</button></div>}
      {story ? <Story games={games} book={book} /> : <>
      {writing && <Form id="journal" button="Write it down" send={(v) => { whole.writeJournal(v.game!, v.day || today, Number(v.minutes), v.note ?? ""); write(false); }}
        fields={[{ name: "game", label: "Game", of: games.map((g): [string, string] => [g.content.id, g.content.name]) }, { name: "day", label: "Day, such as 2026-12-31", free: true }, { name: "minutes", label: "Minutes", max: 1440 }, { name: "note", label: "A note", free: true }]} />}
      {!view.sessions.length ? (
        <div class="nothing"><Star /><h2>The first page is still empty</h2><p>Leave LODEST4R open while you play. Afterwards you find here how long it was, what you pulled, who grew and what you spent. It only looks at which window is in front, never into the game.</p></div>
      ) : (
        <>
          <section class="weeks">
            <Dial share={view.before ? Math.min(1, view.week / view.before) : 1}><b class="long">{time(view.week)}</b><span>in seven days</span></Dial>
            <div>
              <table class="played">
                <caption class="unseen">Time played each day</caption>
                <thead><tr><th><span class="unseen">Game</span></th>{view.days.map((d) => <th key={d.name} scope="col">{d.short.slice(0, 2)}</th>)}</tr></thead>
                <tbody>{played.map((g) => (
                  <tr key={g.content.id} class={`skin-${g.skin.id}`}><th scope="row"><Glyph game={g} of="game" size={34} label={g.content.name} /></th>
                    {view.days.map((d) => { const m = d.minutes[g.content.id] ?? 0; return <td key={d.name} title={m ? `${g.content.name}, ${d.name}: ${time(m)}` : undefined}>{m > 0 ? <span style={{ "--big": Math.sqrt(m / most) }}><Star /><span class="unseen">{time(m)}</span></span> : <i />}</td>; })}
                  </tr>
                ))}</tbody>
              </table>
              <p class="note">The larger the star, the longer you played. {view.before > 0 && `The week before it was ${time(view.before)}. `}<Sure>Estimated</Sure></p>
            </div>
          </section>
          <div class="evenings">
            <ol class="evening-list">{view.sessions.map((x, i) => (
              <li key={x.id}>
                {x.day !== view.sessions[i - 1]?.day && <h3>{x.day}</h3>}
                <button type="button" aria-pressed={x === s} onClick={() => move(() => open(x.id))}><Glyph game={x.game} of="game" size={40} /><span><strong>{x.game.content.short}</strong><small>{x.time || "Written down"}</small></span><b>{time(x.minutes)}</b></button>
              </li>
            ))}</ol>
            {s && <Evening key={s.id} s={s} whole={whole} />}
          </div>
        </>
      )}
      </>}
    </div>
  );
}

function Evening({ s, whole }: { s: SessionView; whole: Pick<Whole, "noteJournal" | "dropJournal" | "photoWallpaper"> }) {
  const [sure, ask] = useState(false);
  const main = s.gains.filter((g) => g.big && ["prize", "new", "pulls", "spent"].includes(g.kind)), rest = s.gains.filter((g) => !main.includes(g));
  return (
    <article class={`evening skin-${s.game.skin.id}`}>
      <header><p class="where">{s.day}{s.time && <span>{s.time}</span>}</p><h2>{time(s.minutes)} of {s.game.content.name}</h2></header>
      {s.open ? <p class="lede">What it brought appears here a while after you stop, once everything has had time to arrive.</p>
        : s.gains.length ? (
          <>
            {main.length > 0 && <ul class="brought">{main.map((g, i) => <li key={i} class={g.kind}><b>{g.big}</b><span>{g.text}</span><Sure>{g.sure}</Sure></li>)}</ul>}
            {rest.length > 0 && <ul class="also">{rest.map((g, i) => <li key={i}>{g.big && <b>{g.big}</b>}<span>{g.text}</span>{g.sure !== "Exact" && <Sure>{g.sure}</Sure>}</li>)}</ul>}
          </>
        ) : !s.typed && <p class="lede">Nothing else is known about it. The more connections are on, the more is written here.</p>}
      {s.photos && s.photos.length > 0 && <Shots s={s} wallpaper={whole.photoWallpaper} />}
      <label class="own-note"><span>Your note</span><textarea rows={2} maxLength={600} defaultValue={s.note ?? ""} placeholder="Anything worth remembering" onChange={(e) => whole.noteJournal(s.id, e.currentTarget.value)} /></label>
      <p>{sure ? <><button type="button" class="danger small" onClick={() => whole.dropJournal(s.id)}>Yes, take it out</button> <button type="button" class="quiet small" onClick={() => ask(false)}>Keep it</button></> : <button type="button" class="link" onClick={() => ask(true)}>Take this out of the journal</button>}</p>
    </article>
  );
}
