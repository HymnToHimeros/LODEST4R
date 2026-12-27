import { useKept, Scene } from "./parts";
import { Backlog } from "./Backlog";
import { Leaks } from "./Leaks";
import { Pulls } from "./Pulls";
import { Team } from "./Team";
import { Today } from "./Today";
import type { Game } from "./types";

/** The frame every game shares: its scene, its name and its pages. */
export function GamePage({ game }: { game: Game }) {
  const { skin, content } = game;
  const pages = { today: "Today", pulls: content.pulls.many, team: "Team", backlog: "Backlog", leaks: "Leaks" };
  const [page, go] = useKept<keyof typeof pages>(`${skin.id}/page`, "today");
  const Page = { today: Today, pulls: Pulls, team: Team, backlog: Backlog, leaks: Leaks }[page];
  return (
    <div class="game-page">
      <header class="hero">
        <Scene game={game} />
        <div><h1>{skin.name}</h1><p>{content.account}, {content.server}</p></div>
      </header>
      <div class="tabs" role="group" aria-label="Pages">
        {Object.entries(pages).map(([id, name]) => <button key={id} type="button" aria-pressed={id === page} onClick={(e) => { go(id as keyof typeof pages); e.currentTarget.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); }}>{name}</button>)}
      </div>
      <div class="page" key={page}><Page game={game} /></div>
    </div>
  );
}
