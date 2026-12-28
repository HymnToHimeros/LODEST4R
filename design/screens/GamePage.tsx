import type { ComponentChildren } from "preact";
import { Bag } from "./Bag";
import { Explore } from "./Explore";
import { Planner } from "./Planner";
import { Pulls } from "./Pulls";
import { Roster } from "./Roster";
import { Team } from "./Team";
import { Today } from "./Today";
import type { Game, GameContent } from "./types";

const PAGES = { today: Today, people: Roster, team: Team, pulls: Pulls, planner: Planner, explore: Explore, bag: Bag };
type PageId = keyof typeof PAGES;

/** The pages a game has, in the order of the menu. */
export function pagesOf(c: GameContent): { id: string; name: string }[] {
  return [
    { id: "today", name: "Today" },
    ...(c.roster ? [{ id: "people", name: c.roster.many }] : []),
    ...(c.team ? [{ id: "team", name: "Team" }] : []),
    ...(c.pulls ? [{ id: "pulls", name: c.pulls.many }] : []),
    ...(c.planner ? [{ id: "planner", name: "Planner" }] : []),
    ...(c.backlog && !c.backlog.noAreas ? [{ id: "explore", name: "Explore" }] : []),
    ...(c.bag ? [{ id: "bag", name: c.bag.name }] : []),
  ];
}

/** One page of a game. `offer` is shown on top, `map` is a page that lives elsewhere. */
export function GamePage({ game, page, go, map, offer }: { game: Game; page: string; go: (page: string) => void; map?: () => ComponentChildren; offer?: ComponentChildren }) {
  const Page = PAGES[page as PageId] ?? Today;
  return <div class={`game-page skin-${game.skin.id}`}><Page game={game} go={go} map={map} offer={offer} /></div>;
}
