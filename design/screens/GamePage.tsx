import type { ComponentChildren } from "preact";
import { Album } from "./Album";
import { Bag } from "./Bag";
import { Explore } from "./Explore";
import { Icon } from "./Icons";
import { move } from "./move";
import { Crumbs, Scene, useWarm } from "./parts";
import { Guide } from "./Guide";
import { Manager } from "./Helper";
import { Planner } from "./Planner";
import { Pulls } from "./Pulls";
import { Records } from "./Records";
import { Roster } from "./Roster";
import { Team } from "./Team";
import { Today } from "./Today";
import { Town } from "./Town";
import { Works } from "./Works";
import { Workshop } from "./Workshop";
import type { Game } from "./types";

const PAGES = { today: Today, people: Roster, team: Team, pulls: Pulls, planner: Planner, album: Album, workshop: Workshop, works: Works, guide: Guide, town: Town, records: Records, explore: Explore, bag: Bag, manager: Manager };
type PageId = keyof typeof PAGES;

export interface PageName { id: string; name: string; /** The pages behind this one. */ rooms?: { id: string; name: string }[] }

/** What a page behind World is for, in a few words. */
const WHAT: Record<string, string> = {
  explore: "The map, and how much of every area is done", works: "What every line makes, and your blueprints", guide: "Short help, topic by topic",
  town: "What the city pays and what it wants from you", records: "Every stage, and what is left of it",
};

/** The pages a game has, in the order of the menu. What belongs to its world shares one entry. */
export function pagesOf({ content: c, map }: Pick<Game, "content" | "map">): PageName[] {
  const world = [...(map || c.backlog ? [{ id: "explore", name: "Explore" }] : []), ...(["works", "guide", "town", "records"] as const).flatMap((id) => (c[id] ? [{ id, name: c[id].name }] : []))];
  return [
    { id: "today", name: "Today" },
    ...(c.roster ? [{ id: "people", name: c.roster.many }] : []),
    ...(c.team ? [{ id: "team", name: "Team" }] : []),
    ...(c.pulls ? [{ id: "pulls", name: c.pulls.title ?? c.pulls.many }] : []),
    ...(c.planner ? [{ id: "planner", name: "Planner" }] : []),
    ...(["album", "workshop"] as const).flatMap((id) => (c[id] ? [{ id, name: c[id].name }] : [])),
    ...(world.length > 1 ? [{ id: "world", name: "World", rooms: world }] : world),
    ...(c.bag ? [{ id: "bag", name: c.bag.name }] : []),
  ];
}

/** The one number that says how a place is doing. */
function standing(c: Game["content"], id: string): [now: ComponentChildren, what: string] | undefined {
  if (id === "explore" && c.backlog?.areas.length) return [`${Math.floor((c.backlog.areas.reduce((n, a) => n + a.share, 0) / c.backlog.areas.length) * 100)}%`, "explored"];
  if (id === "works" && c.works?.lines.length) return [`${c.works.lines.filter((l) => !l.wrong).length} of ${c.works.lines.length}`, "lines run well"];
  if (id === "guide" && c.guide) return [c.guide.topics.reduce((n, t) => n + t.notes.length, 0), "answers"];
  if (id === "town" && c.town && c.town.waiting.value !== "0") return [c.town.waiting.value, c.town.waiting.what];
  if (id === "records" && c.records?.groups.some((g) => g.of)) return [c.records.groups.reduce((n, g) => n + g.of - g.cleared, 0), "not cleared"];
  return undefined;
}

/** Everything outside the characters: one tall door for each place to go. */
function World({ game, go, rooms }: { game: Game; go: (page: string) => void; rooms: { id: string; name: string }[] }) {
  const areas = [...(game.content.backlog?.areas ?? [])].sort((a, b) => a.share - b.share);
  return (
    <div class="gate">
      <Scene game={game} />
      <h1>World</h1>
      <div class="gates">{rooms.map((r) => { const s = standing(game.content, r.id); return <button key={r.id} type="button" onClick={(e) => { const from = e.currentTarget; move(() => go(r.id), from); }}><Icon of={r.id} /><strong>{r.name}</strong>{s && <span class="now"><b>{s[0]}</b>{s[1]}</span>}<small>{WHAT[r.id]}</small></button>; })}</div>
      {areas.length > 0 && <section class="still"><h2>Still to explore</h2>{areas.some((a) => a.share < 1) ? <ul>{areas.filter((a) => a.share < 1).map((a) => <li key={a.id ?? a.name}><button type="button" onClick={() => move(() => go("explore"))}><span>{a.name}{a.note && a.note !== "Explored" && <small>{a.note}</small>}</span><b>{a.tally ? `${a.tally[0]} of ${a.tally[1]} parts` : `${Math.floor(a.share * 100)}%`}</b><span class="track" style={{ "--at": a.share }} /></button></li>)}</ul> : <p class="note">Every area you have is finished.</p>}</section>}
    </div>
  );
}

/** One page of a game. `offer` is shown on top, `map` is a page that lives elsewhere. */
export function GamePage({ game, page, go, map, offer }: { game: Game; page: string; go: (page: string) => void; map?: () => ComponentChildren; offer?: ComponentChildren }) {
  const Page = PAGES[page as PageId] ?? Today;
  useWarm(game);
  const world = pagesOf(game).find((p) => p.id === "world")?.rooms;
  if (page === "world" && world) return <div class={`game-page skin-${game.skin.id}`}><World game={game} go={go} rooms={world} /></div>;
  const behind = world?.some((r) => r.id === page);
  return <div class={`game-page skin-${game.skin.id}`}>{behind && <Crumbs of={[["World", () => move(() => go("world"))]]} />}<Page game={game} go={go} map={map} offer={offer} />{game.content.notice && <p class="note owner">{game.content.notice}</p>}</div>;
}
