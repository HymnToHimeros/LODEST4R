import type { ComponentChildren } from "preact";
import { Backlog } from "./Backlog";
import { Bag } from "./Bag";
import { Leaks } from "./Leaks";
import { Scene, useKept } from "./parts";
import { Planner } from "./Planner";
import { Pulls } from "./Pulls";
import { Roster } from "./Roster";
import { Team } from "./Team";
import { Today } from "./Today";
import type { Game } from "./types";

const PAGES = { today: Today, pulls: Pulls, roster: Roster, bag: Bag, planner: Planner, team: Team, backlog: Backlog, leaks: Leaks };
type PageId = keyof typeof PAGES;

/** The frame every game shares: its scene, its name and the pages it has. */
export function GamePage({ game, children }: { game: Game; children?: ComponentChildren }) {
  const { skin, content: c } = game;
  const names: Partial<Record<PageId, string>> = {
    today: "Today",
    ...(c.pulls && { pulls: c.pulls.many }),
    ...(c.roster && { roster: c.roster.many }),
    ...(c.bag && { bag: c.bag.name }),
    ...(c.planner && { planner: "Planner" }),
    ...(c.team && { team: "Team" }),
    ...(c.backlog && { backlog: "Backlog" }),
    leaks: "Leaks",
  };
  const [chosen, go] = useKept<PageId>(`${c.name}/page`, "today");
  const page = names[chosen] ? chosen : "today";
  const Page = PAGES[page];
  return (
    <div class={`game-page skin-${skin.id}`}>
      <header class="hero">
        <Scene game={game} />
        <div><h1>{c.name}</h1>{children ?? <p>{c.account}, {c.server}</p>}</div>
      </header>
      <div class="tabs" role="group" aria-label="Pages">
        {Object.entries(names).map(([id, name]) => <button key={id} type="button" aria-pressed={id === page} onClick={(e) => { go(id as PageId); e.currentTarget.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); }}>{name}</button>)}
      </div>
      <div class="page" key={page}><Page game={game} /></div>
    </div>
  );
}
