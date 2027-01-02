import type { ComponentChildren } from "preact";
import { Album } from "./Album";
import { Bag } from "./Bag";
import { Events } from "./Events";
import { Explore, Regions } from "./Explore";
import { Ground, Hall } from "./Ground";
import { Icon } from "./Icons";
import { move } from "./move";
import { Crumbs, useWarm } from "./parts";
import { Guide } from "./Guide";
import { Manager } from "./Helper";
import { Planner } from "./Planner";
import { Pulls } from "./Pulls";
import { Records } from "./Records";
import { Rewards } from "./Rewards";
import { Roster } from "./Roster";
import { Team } from "./Team";
import { Today } from "./Today";
import { Town } from "./Town";
import { Works } from "./Works";
import { Workshop } from "./Workshop";
import type { Game } from "./types";

const PAGES = { today: Today, events: Events, people: Roster, team: Team, pulls: Pulls, rewards: Rewards, planner: Planner, album: Album, workshop: Workshop, works: Works, guide: Guide, town: Town, records: Records, explore: Explore, bag: Bag, manager: Manager };
type PageId = keyof typeof PAGES;

export interface PageName { id: string; name: string; /** The pages behind this one. */ rooms?: { id: string; name: string }[] }

/** What a page behind World is for, in a few words. */
const WHAT: Record<string, string> = {
  explore: "The map, and how much of every area is done", works: "Your lines, and blueprints to build after", guide: "Short help, topic by topic",
  town: "What the city pays, and what is yours in it", records: "Every stage, and what it still gives",
};

/** The pages a game has, in the order of the menu. What belongs to its world shares one entry. */
export function pagesOf({ content: c, map }: Pick<Game, "content" | "map">): PageName[] {
  const world = [...(map || c.backlog ? [{ id: "explore", name: "Explore" }] : []), ...(["works", "guide", "town", "records"] as const).flatMap((id) => (c[id] ? [{ id, name: c[id].name }] : []))];
  return [
    { id: "today", name: "Today" },
    ...(c.events ? [{ id: "events", name: "Events" }] : []),
    ...(c.roster ? [{ id: "people", name: c.roster.many }] : []),
    ...(c.team ? [{ id: "team", name: "Team" }] : []),
    ...(c.pulls ? [{ id: "pulls", name: c.pulls.title ?? c.pulls.many }] : []),
    ...(c.rewards ? [{ id: "rewards", name: "Rewards" }] : []),
    ...(c.planner ? [{ id: "planner", name: "Planner" }] : []),
    ...(["album", "workshop"] as const).flatMap((id) => (c[id] ? [{ id, name: c[id].name }] : [])),
    ...(world.length > 1 ? [{ id: "world", name: "World", rooms: world }] : world),
    ...(c.bag ? [{ id: "bag", name: c.bag.name }] : []),
  ];
}

/** The one number that says how a place is doing, and how far that is. */
function standing(c: Game["content"], id: string): { now: string | number; what: string; share?: number } | undefined {
  if (id === "explore" && c.backlog?.areas.length) { const share = c.backlog.areas.reduce((n, a) => n + a.share, 0) / c.backlog.areas.length; return { now: `${Math.floor(share * 100)}%`, what: "explored", share }; }
  if (id === "works" && c.works?.lines.length) { const well = c.works.lines.filter((l) => !l.wrong).length, all = c.works.lines.length; return { now: well, what: `of ${all} ${all === 1 ? "line runs" : "lines run"} well`, share: well / all }; }
  if (id === "guide" && c.guide) return { now: c.guide.topics.reduce((n, t) => n + t.notes.length, 0), what: "answers" };
  if (id === "town" && c.town && c.town.waiting.value !== "0") return { now: c.town.waiting.value, what: c.town.waiting.what };
  if (id === "records" && c.records?.groups.some((g) => g.of)) { const all = c.records.groups.reduce((n, g) => n + g.of, 0), done = c.records.groups.reduce((n, g) => n + g.cleared, 0); return { now: done, what: `of ${all} cleared`, share: done / all }; }
  return undefined;
}

/** Everything outside the characters: how far the world is done, the way to each place, and what is still unexplored. */
function World({ game, go, rooms }: { game: Game; go: (page: string) => void; rooms: { id: string; name: string }[] }) {
  const areas = [...(game.content.backlog?.areas ?? [])].sort((a, b) => a.share - b.share), left = areas.filter((a) => a.share < 1);
  const all = rooms.map((r) => standing(game.content, r.id)).find((s) => s?.share !== undefined);
  return (
    <>
      <Ground game={game} place="world" />
      <Hall game={game} title="World" share={all?.share ?? 1} now={all?.now ?? rooms.length} of={all?.what ?? "places"}>
        {left[0] ? <p class="say"><strong>{left[0].name}</strong> has the most left to find.</p> : areas.length > 0 ? <p class="say">Every area you have is finished.</p> : <p class="say">{rooms.length} places to go to.</p>}
        {areas.length > 1 && left.length > 0 && <p>{areas.length - left.length || "None"} of {areas.length} areas {areas.length - left.length === 1 ? "is" : "are"} finished.</p>}
      </Hall>
      <ul class="places">{rooms.map((r) => { const s = standing(game.content, r.id); return (
        <li key={r.id}><button type="button" onClick={(e) => { const from = e.currentTarget; move(() => go(r.id), from); }}><Icon of={r.id} /><span><strong>{r.name}</strong><small>{WHAT[r.id]}</small></span>{s && <p><b>{s.now}</b><small>{s.what}</small></p>}</button></li>
      ); })}</ul>
      {left.length > 0 && <section class="to-find"><h2>Still to explore</h2><Regions game={game} areas={left} open={() => move(() => go("explore"))} /></section>}
    </>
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
