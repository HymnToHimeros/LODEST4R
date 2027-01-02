import { useState } from "preact/hooks";
import { coverOf } from "../art";
import { Ground, Vault } from "../Ground";
import { Dial, Star } from "../Orbit";
import { Form, Glyph, Sure, Tabs, useKept } from "../parts";
import type { Game } from "../types";
import { Shots } from "./Shots";
import { Story, type StoryBook } from "./Story";
import type { JournalView, SessionView, Whole } from "./types";

export const time = (m: number) => { const x = Math.max(1, Math.round(m)); return x < 60 ? `${x} min` : `${Math.floor(x / 60)} h${x % 60 ? ` ${x % 60}` : ""}`; };

/** Whoever came that evening stands beside it, and otherwise somebody of that game. */
const withWhom = (s: SessionView) => { const c = s.game.content; return s.gains.filter((g) => (g.kind === "prize" || g.kind === "new") && g.big).map((g) => coverOf(c, g.big!)).find((x) => x?.art) ?? c.covers?.album ?? c.covers?.today; };

/** The diary of playing: two weeks as stars, then one evening after the other. */
export function Journal({ games, view, whole, book }: { games: Game[]; view: JournalView; /** What the characters said. Missing where nothing can read it. */ book?: StoryBook; whole: Pick<Whole, "writeJournal" | "noteJournal" | "dropJournal" | "photoWallpaper"> }) {
  const [id, open] = useKept("journal/open", "");
  const [writing, write] = useState(false);
  const [few, more] = useState(5);
  const [leaf, turn] = useKept("journal/leaf", "evenings");
  const story = book && leaf === "story";
  const s = id === "none" ? undefined : view.sessions.find((x) => x.id === id) ?? view.sessions[0];
  const seen = s ?? view.sessions[0];
  const played = games.filter((g) => view.days.some((d) => d.minutes[g.content.id]));
  const most = Math.max(30, ...view.days.flatMap((d) => Object.values(d.minutes)));
  const today = new Date().toLocaleDateString("sv-SE");
  // A few days at a time, and as far back as the evening that is open.
  const days = [...new Set(view.sessions.map((x) => x.day))], upTo = Math.max(few, s ? days.indexOf(s.day) + 1 : 0);
  const listed = view.sessions.filter((x) => days.indexOf(x.day) < upTo);
  const show = (x: SessionView) => { open(x.id); setTimeout(() => document.querySelector(".diary .unfolded")?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 80); };
  return (
    <div class="game-page journal-page">
      {seen && !story ? <Ground key={seen.game.content.id} game={seen.game} lit now={withWhom(seen)} /> : games[0] ? <Ground key="nobody yet" game={games[0]} lit now={games[0].content.covers?.[story ? "guide" : "records"] ?? games[0].content.covers?.today} /> : <Vault />}
      <header class="hall of-page">
        <Dial share={view.before ? Math.min(1, view.week / view.before) : view.week ? 1 : 0}><b class="long">{view.week ? time(view.week) : "–"}</b><span>in seven days</span></Dial>
        <div class="hall-text">
          <h1>Journal</h1>
          {book && <Tabs label="Pages of the journal" of={[["evenings", "Evenings"], ["story", "Story"]]} at={story ? "story" : "evenings"} go={turn} />}
          {view.before > 0 && <p>{time(view.before)} the week before. <Sure>Estimated</Sure></p>}
          {!story && <p><button type="button" class="quiet" aria-expanded={writing} onClick={() => write(!writing)}>{writing ? "Close" : "Write one down"}</button></p>}
        </div>
      </header>
      {story ? <Story games={games} book={book} /> : <>
        {writing && <Form id="journal" button="Write it down" send={(v) => { whole.writeJournal(v.game!, v.day || today, Number(v.minutes), v.note ?? ""); write(false); }}
          fields={[{ name: "game", label: "Game", of: games.map((g): [string, string] => [g.content.id, g.content.name]) }, { name: "day", label: "Day, such as 2026-12-31", free: true }, { name: "minutes", label: "Minutes", max: 1440 }, { name: "note", label: "A note", free: true }]} />}
        {!view.sessions.length ? (
          <section class="nothing"><Star /><h2>The first page is still empty</h2><p>Leave LODEST4R open while you play. Afterwards you find here how long it was, what you pulled, who grew and what you spent. It only looks at which window is in front, never into the game.</p></section>
        ) : <>
          <table class="nights">
            <caption class="unseen">Time played each day. The larger the star, the longer it was.</caption>
            <thead><tr><th><span class="unseen">Game</span></th>{view.days.map((d) => <th key={d.name} scope="col">{d.short.slice(0, 2)}</th>)}</tr></thead>
            <tbody>{played.map((g) => (
              <tr key={g.content.id} class={`skin-${g.skin.id}`}><th scope="row"><Glyph game={g} of="game" size={32} label={g.content.name} /></th>
                {view.days.map((d) => {
                  const m = d.minutes[g.content.id] ?? 0, one = view.sessions.find((x) => x.day === d.name && x.game === g);
                  const star = <><Star /><span class="unseen">{g.content.name}, {d.name}: {time(m)}</span></>;
                  return <td key={d.name} style={{ "--big": Math.sqrt(m / most) }} title={m ? `${d.name}: ${time(m)}` : undefined}>{!m ? <i /> : one ? <button type="button" aria-pressed={!!s && s.game === g && s.day === d.name} onClick={() => show(one)}>{star}</button> : <span>{star}</span>}</td>;
                })}
              </tr>
            ))}</tbody>
          </table>
          <ol class="diary">{listed.map((x, i) => {
            const now = x === s;
            return (
              <li key={x.id} class={`skin-${x.game.skin.id} ${now ? "unfolded" : ""}`}>
                {x.day !== listed[i - 1]?.day && <h2>{x.day}</h2>}
                <button type="button" aria-expanded={now} onClick={() => open(now ? "none" : x.id)}><Glyph game={x.game} of="game" size={44} /><span><strong>{x.game.content.name}</strong><small>{x.time || "Written down"}{!now && x.gains[0]?.big && `, ${x.gains[0].big} ${x.gains[0].text}`}</small></span><b>{time(x.minutes)}</b></button>
                {now && <Evening s={x} whole={whole} />}
              </li>
            );
          })}</ol>
          {days.length > upTo && <p class="by-hand"><button type="button" class="quiet" onClick={() => more(upTo + 10)}>Show earlier days</button></p>}
        </>}
      </>}
    </div>
  );
}

/** What an evening brought, unfolded under its line. */
function Evening({ s, whole }: { s: SessionView; whole: Pick<Whole, "noteJournal" | "dropJournal" | "photoWallpaper"> }) {
  const [sure, ask] = useState(false);
  const main = s.gains.filter((g) => g.big && ["prize", "new", "pulls", "spent"].includes(g.kind)), rest = s.gains.filter((g) => !main.includes(g));
  return (
    <article>
      {s.open ? <p>What it brought appears here a while after you stop, once everything has had time to arrive.</p>
        : s.gains.length ? <>
          {main.length > 0 && <ul class="won">{main.map((g, i) => <li key={i} class={g.kind}><b>{g.big}</b><span>{g.text}</span>{g.sure !== "Exact" && <Sure>{g.sure}</Sure>}</li>)}</ul>}
          {rest.length > 0 && <ul class="besides">{rest.map((g, i) => <li key={i}>{g.big && <b>{g.big}</b>}<span>{g.text}</span>{g.sure !== "Exact" && <Sure>{g.sure}</Sure>}</li>)}</ul>}
        </> : !s.typed && <p>Nothing else is known about it. The more connections are on, the more is written here.</p>}
      {s.photos && s.photos.length > 0 && <Shots s={s} wallpaper={whole.photoWallpaper} />}
      <textarea rows={1} maxLength={600} aria-label="Your note" defaultValue={s.note ?? ""} placeholder="Anything worth remembering" onChange={(e) => whole.noteJournal(s.id, e.currentTarget.value)} />
      <p class="by-hand">{sure ? <><button type="button" class="danger small" onClick={() => whole.dropJournal(s.id)}>Yes, take it out</button> <button type="button" class="quiet small" onClick={() => ask(false)}>Keep it</button></> : <button type="button" class="link" onClick={() => ask(true)}>Take this out of the journal</button>}</p>
    </article>
  );
}
