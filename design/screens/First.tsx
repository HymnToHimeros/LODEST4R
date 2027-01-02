import { useState } from "preact/hooks";
import { Icon } from "./Icons";
import { Glyph, keep, useKept } from "./parts";
import type { FirstView, Game } from "./types";

// One list for everything there is to do, best first. It takes the place of a door for each kind of thing.

export interface Todo extends FirstView { game: Game }
export const todosOf = (games: Game[]): Todo[] => games.flatMap((game) => (game.content.first ?? []).map((x) => ({ ...x, game }))).sort((a, b) => b.worth - a.worth || a.until - b.until);
export const openTodos = (games: Game[]) => todosOf(games).filter((x) => !x.aside);

const keyOf = (x: Todo) => `${x.game.content.id}/${x.id}`;
const about = (n: number) => (n < 0.75 ? "" : n < 60 ? `About ${Math.max(1, Math.round(n))} min.` : `About ${Math.round(n / 30) / 2} h.`);
/** So many of those that have time are shown at first. */
const FEW = 4;
const WHEN = { day: "Today", week: "This week", later: "Later" } as const;

/** The few to begin with. No game takes more than two of the places as long as another one has something. */
export function topOf<T extends { game: Game }>(all: T[], most = 3): T[] {
  const got: T[] = [];
  for (const x of all) if (got.length < most && got.filter((y) => y.game.content.id === x.game.content.id).length < 2) got.push(x);
  for (const x of all) if (got.length < most && !got.includes(x)) got.push(x);
  return all.filter((x) => got.includes(x));
}

/** Done with it, or it goes where it can be done. */
function finish(x: Todo, go: (page: string) => void) {
  const { act, content } = x.game;
  if (x.kind === "stamina") return act.spend(x.icon!, x.spend!);
  if (x.kind === "codes") { keep(`${content.id}/door`, "codes"); return go("today"); }
  if (x.kind === "banner") { keep(`${content.name}/pulls`, "save"); return go("pulls"); }
  const listed = content.lists.flatMap((l) => l.items).find((i) => i.id === x.id) ?? content.challenges?.find((c) => c.id === x.id && c.of === undefined);
  if (x.events?.length && act.finish) return act.finish(x.events, true);
  // What nobody keeps a tick for is put aside until it is over.
  if (listed) return act.tick(x.id, (x.done ?? 0) + 1);
  act.aside?.(x.id, x.until);
}
/** Takes a slip back. */
function undo(x: Todo) {
  const { act, content } = x.game;
  if (content.lists.some((l) => l.items.some((i) => i.id === x.id)) || content.challenges?.some((c) => c.id === x.id && c.of === undefined)) return act.tick(x.id, x.done ?? 0);
  if (x.events?.length && act.finish) return act.finish(x.events, false);
  act.aside?.(x.id, 0);
}
const TICKED = new Set(["item", "event", "trial"]);
/** The drawn sign for something the game has no picture of. */
const signOf = (x: Todo) => (x.kind === "item" ? (x.when === "day" ? "today" : "calendar") : x.kind === "banner" ? "pulls" : x.kind);

/** Whatever was just done stays where it was, so nothing jumps and a slip can be taken back. */
export function useDone(all: Todo[], few?: number) {
  const [held, hold] = useState<Todo[]>([]);
  const still = (h: Todo) => { const x = all.find((y) => keyOf(y) === keyOf(h)); return !x || x.aside; };
  const done = held.filter(still);
  const open = all.filter((x) => !x.aside && !done.some((h) => keyOf(h) === keyOf(x)));
  const shown = [...(few ? topOf(open, few) : open), ...done].sort((a, b) => b.worth - a.worth || a.until - b.until);
  return { shown, open, isDone: (x: Todo) => done.some((h) => keyOf(h) === keyOf(x)), press: (x: Todo, go: (page: string) => void) => {
    if (done.some((h) => keyOf(h) === keyOf(x))) { hold(held.filter((h) => keyOf(h) !== keyOf(x))); return undo(x); }
    // One of three isn't done yet.
    if (TICKED.has(x.kind) && (x.done ?? 0) + 1 >= (x.of ?? 1)) hold([...held, x]);
    finish(x, go);
  } };
}
type Done = ReturnType<typeof useDone>;

const Act = ({ x, list, go, worded }: { x: Todo; list: Done; go: (page: string) => void; worded?: boolean }) => {
  const word = x.kind === "stamina" ? "I spent it" : x.kind === "codes" ? "Show them" : x.kind === "banner" ? "See my savings" : "Done";
  return TICKED.has(x.kind)
    ? <button type="button" class="tick lone" aria-pressed={list.isDone(x)} title={list.isDone(x) ? "Not done after all" : "Done"} aria-label={`${x.name}: ${list.isDone(x) ? "not done after all" : "done"}`} onClick={() => list.press(x, go)}>{(x.of || worded) && <span>{list.isDone(x) ? "Done" : x.of ? `${x.done} of ${x.of}` : "Done?"}</span>}<i style={{ "--at": x.of ? (x.done ?? 0) / x.of : 0 }} /></button>
    : <button type="button" class="quiet small" onClick={() => list.press(x, go)}>{word}</button>;
};

/** How full it is, or how much of it is done. */
const shareOf = (x: Todo, done: boolean) => { const e = x.kind === "stamina" && x.game.content.energies.find((y) => y.id === x.icon); return done ? 1 : e ? Math.min(1, (e.now ?? 0) / e.cap) : x.of ? (x.done ?? 0) / x.of : 0; };

/** The first three, one beside the other, each on the clock of its game. */
export function FirstThree({ list, go }: { list: Done; go: (game: string, page: string) => void }) {
  return (
    <ol class="begin-with">{list.shown.map((x) => {
      const { skin: { id, Dial }, content: { name } } = x.game;
      return (
        <li key={keyOf(x)} class={`skin-${id} ${list.isDone(x) ? "is-done" : ""}`}>
          <Dial share={shareOf(x, list.isDone(x))}><Glyph game={x.game} of={x.icon ?? "game"} size={66} /></Dial>
          <div><small>{name}</small><h3>{x.name}</h3><p>{x.why}</p></div>
          <Act x={x} list={list} go={(page) => go(x.game.content.id, page)} worded />
        </li>
      );
    })}</ol>
  );
}

/** The whole list, by how soon it has to be done. `ends` says how long the day and the week still last. */
export function FirstAll({ list, go, named, all, ends }: { list: Done; go: (game: string, page: string) => void; named?: boolean; all: Todo[]; ends?: { day?: string; week?: string } }) {
  const aside = all.filter((x) => x.aside && !list.isDone(x)), [every, showAll] = useState(false);
  return (
    <div class="all-to-dos">
      {(["day", "week", "later"] as const).map((when) => {
        // What still has weeks is told in a few lines, unless somebody wants all of it.
        const some = list.shown.filter((x) => x.when === when), items = when === "later" && !every && some.length > FEW + 1 ? some.slice(0, FEW) : some;
        return items.length > 0 && (
          <section class="to-dos-of" key={when}>
            <header><h2>{WHEN[when]}</h2>{items.every((x) => list.isDone(x)) ? <p>All done</p> : when !== "later" && ends?.[when] ? <p><b>{ends[when]}</b> left</p> : null}</header>
            <ul>{items.map((x) => (
              <li key={keyOf(x)} class={`skin-${x.game.skin.id} ${list.isDone(x) ? "is-done" : ""}`}>
                <span class={`token ${named ? "of-game" : x.icon ? "" : "drawn"}`}>{named || x.icon ? <Glyph game={x.game} of={named ? "game" : x.icon} size={named ? 56 : 34} label={named ? x.game.content.name : undefined} /> : <Icon of={signOf(x)} />}</span>
                <p><strong>{x.name}</strong><small>{[x.why, about(x.minutes)].filter(Boolean).join(" ")}</small></p>
                {x.game.act.aside && !list.isDone(x) && x.kind !== "codes" && <button type="button" class="link later" onClick={() => x.game.act.aside!(x.id, x.until)}>Not this time</button>}
                <Act x={x} list={list} go={(page) => go(x.game.content.id, page)} />
              </li>
            ))}</ul>
            {some.length > items.length && <button type="button" class="link" onClick={() => showAll(true)}>Show {some.length - items.length} more</button>}
          </section>
        );
      })}
      {aside.length > 0 && <details class="by-hand"><summary>Put aside, {aside.length}</summary><ul class="rows">{aside.map((x) => <li key={keyOf(x)}><span>{x.name}{named && <small>{x.game.content.name}</small>}</span><button type="button" class="link" onClick={() => x.game.act.aside?.(x.id, 0)}>Bring it back</button></li>)}</ul></details>}
    </div>
  );
}

/** The start page's own: three things out of every game, and the rest on demand. */
export function FirstHome({ games, go, children }: { games: Game[]; go: (game: string, page: string) => void; children?: preact.ComponentChildren }) {
  const all = todosOf(games);
  const few = useDone(all, 3), every = useDone(all);
  const [open, set] = useKept("home/first", false);
  const rest = few.open.length - Math.min(3, few.open.length);
  if (!all.length) return null;
  return (
    <section class="to-begin" id="first">
      <header><h2>{few.open.length ? "Start here" : "Everything is done"}</h2>{few.open.length > 0 ? <p>What would be lost soonest or pays most. <small class="certain">Rule of thumb</small></p> : <p>Nothing is left that would be lost by waiting.</p>}</header>
      {open ? <FirstAll list={every} all={all} go={go} named /> : <FirstThree list={few} go={go} />}
      {(rest > 0 || open) && <button type="button" class="quiet more-todo" aria-expanded={open} onClick={() => set(!open)}>{open ? "Only the first three" : "Show everything"}<Icon of="on" /></button>}
      {children}
    </section>
  );
}
