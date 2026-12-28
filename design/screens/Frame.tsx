import type { ComponentChildren } from "preact";
import { Icon } from "./Icons";
import { pagesOf } from "./GamePage";
import type { Game } from "./types";

/** Where somebody is: a page of a game, or one of the app's own pages. */
export interface Spot { game?: string; page: string }

/**
 * The menu and the page beside it. The menu belongs to one game at a time, so it stays short.
 * `account` is whatever picks the account, `mine` are pages the app adds for this game, `end` comes last in the menu.
 */
export function Frame({ games, at, go, account, mine = [], settings, end, look, style, children }: {
  games: Game[]; at: Spot; go: (to: Spot) => void; account?: ComponentChildren; mine?: { id: string; name: string }[]; settings?: boolean; end?: ComponentChildren; look: string; style: string; children: ComponentChildren;
}) {
  const game = games.find((g) => g.content.id === at.game);
  const Item = ({ to, icon, name }: { to: Spot; icon: string; name: string }) => (
    <button type="button" aria-current={to.game === at.game && to.page === at.page ? "page" : undefined} onClick={() => go(to)}><Icon of={icon} /><span>{name}</span></button>
  );
  return (
    <div class={`app ${look} ${game ? "in-game" : ""}`} data-style={style}>
      <nav aria-label="Pages">
        <span class="brand" aria-label="LODEST4R"><b>LODEST4R</b></span>
        {games.length > 1 && (
          <div class="switcher" role="group" aria-label="Games">
            <button type="button" title="All games" aria-label="All games" aria-pressed={at.page === "home"} onClick={() => go({ page: "home" })}><Icon of="home" /></button>
            {games.map(({ skin, content }) => <button key={content.id} type="button" class={`skin-${skin.id}`} title={content.name} aria-label={content.name} aria-pressed={content.id === at.game} onClick={() => go({ game: content.id, page: "today" })}><span class="pin"><skin.Mark /></span></button>)}
          </div>
        )}
        {game && <div class="whose"><strong>{game.content.name}</strong>{account ?? <span>{game.content.account}, {game.content.server}</span>}</div>}
        {game && pagesOf(game.content).map((p) => <Item key={p.id} to={{ game: at.game, page: p.id }} icon={p.id} name={p.name} />)}
        <div class="low">
          {game && mine.map((p) => <Item key={p.id} to={{ game: at.game, page: p.id }} icon={p.id} name={p.name} />)}
          {settings && <Item to={{ game: at.game, page: "settings" }} icon="settings" name="Settings" />}
          {end}
        </div>
      </nav>
      <main key={`${at.game} ${at.page}`}>{children}</main>
    </div>
  );
}
