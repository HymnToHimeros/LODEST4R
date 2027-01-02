import { useEffect, useMemo, useState } from "preact/hooks";
import { coverOf } from "../art";
import { Star } from "../Orbit";
import { Glyph, useKept } from "../parts";
import { Picture } from "../Picture";
import type { Game } from "../types";

export interface Told { day: string; lines: { at: number; who: string; text: string }[] }
export interface StoryBook { read(game: string): Promise<Told[]>; drop(game: string, day: string): Promise<void>; /** The shortcut that reads aloud. */ keys: string }

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^\p{L}\p{N} ]/gu, "");
const dayName = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const MOST = 400;

/** Everything the characters said while it was read aloud, to look up again. */
export function Story({ games, book }: { games: Game[]; book: StoryBook }) {
  const [id, choose] = useKept("journal/story", "");
  const game = games.find((g) => g.content.id === id) ?? games[0];
  const [days, got] = useState<Told[] | null>(null);
  const [words, look] = useState("");
  const [sure, ask] = useState("");
  // The game with the newest story comes first, until another one is chosen.
  useEffect(() => {
    if (id) return;
    let here = true;
    void Promise.all(games.map(async (g) => ({ id: g.content.id, day: (await book.read(g.content.id).catch(() => []))[0]?.day ?? "" }))).then((all) => { const best = all.sort((a, b) => b.day.localeCompare(a.day))[0]; if (here && best?.day) choose(best.id); });
    return () => { here = false; };
  }, []);
  const load = () => { if (game) void book.read(game.content.id).then(got, () => got([])); };
  useEffect(() => { got(null); load(); }, [game?.content.id]);
  const wanted = plain(words).trim();
  const found = useMemo(() => {
    let left = MOST;
    return (days ?? []).map((d) => {
      const all = d.lines.filter((l) => typeof l?.text === "string" && (!wanted || plain(`${l.who} ${l.text}`).includes(wanted))), lines = wanted ? all.slice(0, left) : all.slice(-left);
      left = Math.max(0, left - lines.length);
      return { ...d, lines, all: all.length };
    }).filter((d) => d.lines.length);
  }, [days, wanted]);
  const many = found.reduce((n, d) => n + d.all, 0), shown = found.reduce((n, d) => n + d.lines.length, 0);
  if (!game) return null;
  const face = (who: string) => coverOf(game.content, who)?.face;
  return (
    <section class={`story skin-${game.skin.id}`} aria-label="Story">
      <div class="story-head">
        {games.length > 1 && <div class="which" role="group" aria-label="Story of">{games.map((g) => <button key={g.content.id} type="button" aria-pressed={g === game} title={g.content.name} aria-label={g.content.name} onClick={() => choose(g.content.id)}><Glyph game={g} of="game" size={36} /></button>)}</div>}
        {days !== null && days.length > 0 && <label class="story-find"><span class="unseen">Search the story</span><input type="search" value={words} placeholder="A name, a place, anything somebody said" onInput={(e) => look(e.currentTarget.value)} /></label>}
      </div>
      {days === null ? null : !days.length ? (
        <div class="nothing"><Star /><h2>No story kept yet</h2><p>Press <kbd>{book.keys}</kbd> in {game.content.name} while somebody is speaking. Windows reads the lines aloud, everybody with a voice of their own, and each line is kept here to look up again. Your game's texts must be in English.</p></div>
      ) : !found.length ? <p class="lede">Nobody said that.</p> : (
        <>
          {wanted && <p class="note">{many} {many === 1 ? "line" : "lines"}{many > shown && `, the first ${shown} are here`}</p>}
          {found.map((d) => (
            <article key={d.day}>
              <header><h2>{dayName(d.day)}</h2>{sure === d.day ? <span><button type="button" class="danger small" onClick={() => { ask(""); void book.drop(game.content.id, d.day).then(load, load); }}>Yes, delete this day</button> <button type="button" class="quiet small" onClick={() => ask("")}>Keep it</button></span> : <button type="button" class="link" onClick={() => ask(d.day)}>Delete</button>}</header>
              <dl>{d.lines.map((l, i) => <div key={`${l.at} ${i}`} class={l.who && l.who === d.lines[i - 1]?.who ? "same" : ""}><dt>{l.who ? <>{l.who}{face(l.who) && <Picture of={face(l.who)!} width={34} class="round" />}</> : <span class="unseen">Nobody named</span>}</dt><dd>{l.text}</dd></div>)}</dl>
            </article>
          ))}
        </>
      )}
    </section>
  );
}
