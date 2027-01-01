import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { Icon } from "./Icons";
import { pagesOf } from "./GamePage";
import { move } from "./move";
import { Opening } from "./Opening";
import { Star } from "./Orbit";
import { Glyph, Scene, nearly } from "./parts";
import type { Game } from "./types";

/** Where somebody is: a page of a game, or one of the app's own pages. */
export interface Spot { game?: string; page: string }

/** Pages without artwork of their own have the land of the game lying far behind them. */
const FAR = new Set(["planner", "bag", "workshop", "works", "guide", "town", "records", "album", "manager", "connections"]);

/**
 * The rail holds the games, the line above the page holds what one game has. So everything is two clicks away at most.
 * `whole` are the pages of all games together, the opening page (`home`) first.
 * `account` is whatever picks the account, `mine` are pages the app adds for this game, `end` comes last on the line.
 */
export function Frame({ games, at, go, account, mine = [], whole = [], settings, prefs = true, opening = true, find, end, look, style, children }: {
  games: Game[]; at: Spot; go: (to: Spot) => void; account?: ComponentChildren; mine?: { id: string; name: string }[]; whole?: { id: string; name: string }[]; settings?: boolean; /** Whether the rail has a way to Settings. */ prefs?: boolean; /** Whether the star draws its orbit at the start. */ opening?: boolean; /** Opens the search over everything. */ find?: () => void; end?: ComponentChildren; look: string; style: string; children: ComponentChildren;
}) {
  const game = games.find((g) => g.content.id === at.game);
  /** Where a page stands: the games from top to bottom, the pages of one from left to right. The new one comes from there. */
  const place = (s: Spot) => {
    const g = games.findIndex((x) => x.content.id === s.game), names = g < 0 ? whole.map((p) => [p.id]) : pagesOf(games[g]!).map((p) => [p.id, ...(p.rooms ?? []).map((r) => r.id)]);
    const n = names.findIndex((ids) => ids.includes(s.page));
    return [s.page === "settings" ? games.length : g, n < 0 ? names.length : n] as const;
  };
  const to = (spot: Spot) => {
    if (spot.game === at.game && spot.page === at.page) return go(spot);
    const [a, b] = [place(at), place(spot)];
    move(() => go(spot), null, "page", Math.sign(b[0] - a[0] || b[1] - a[1]));
  };
  const line = useRef<HTMLElement>(null);
  // On a narrow screen the open page's name may stand outside the line.
  useEffect(() => {
    const here = line.current?.querySelector<HTMLElement>("[aria-current]");
    if (here && line.current) line.current.scrollLeft = here.offsetLeft - (line.current.clientWidth - here.offsetWidth) / 2;
  }, [at.game, at.page]);
  const page = (id: string, name: ComponentChildren, inside?: string[]) => (
    <button key={id} type="button" aria-current={at.page === id || inside?.includes(at.page) ? "page" : undefined} onPointerEnter={() => game && id !== at.page && (id === "today" || id === "pulls") && nearly([game], id)} onClick={() => to({ game: at.game, page: id })}>{name}</button>
  );
  return (
    <div class={`app ${look} ${game ? "in-game" : ""} ${settings ? "" : "alone"} ${at.page === "home" ? "at-home" : ""}`} data-style={style} style={game?.content.cover?.tone ? { "--tone": game.content.cover.tone } : undefined}>
      {settings && (
        <nav class="rail" aria-label="Games">
          <button type="button" class="home" title="All games" aria-label="All games" aria-current={at.page === "home" ? "page" : undefined} onPointerEnter={() => at.page !== "home" && nearly(games, "start")} onClick={() => to({ page: "home" })}><Star /></button>
          <div class="switcher">
            {games.map((g) => <button key={g.content.id} type="button" class={`skin-${g.skin.id}`} title={g.content.name} aria-label={g.content.name} aria-current={g === game ? "true" : undefined} onPointerEnter={() => nearly([g], "today")} onClick={() => to({ game: g.content.id, page: "today" })}><Glyph game={g} of="game" size={46} /></button>)}
          </div>
          {find && <button type="button" class="search" title="Search everything (Ctrl+K)" aria-label="Search everything" onClick={find}><Icon of="find" /></button>}
          {prefs && <button type="button" class="low" title="Settings" aria-label="Settings" aria-current={at.page === "settings" ? "page" : undefined} onClick={() => to({ page: "settings" })}><Icon of="settings" /></button>}
        </nav>
      )}
      <div class="room">
        {game && FAR.has(at.page) && <Scene game={game} />}
        {game && (
          <header class="top">
            <p class="whose"><strong>{game.content.name}</strong>{account ?? <span>{game.content.account}, {game.content.server}</span>}</p>
            <div class="more">{mine.map((p) => page(p.id, <><Icon of={p.id} />{p.name}</>))}{end}</div>
            <nav class="pages" aria-label="Pages" ref={line}>{pagesOf(game).map((p) => page(p.id, p.name, p.rooms?.map((r) => r.id)))}</nav>
          </header>
        )}
        {!game && whole.some((p) => p.id === at.page) && (
          <header class="top whole"><nav class="pages" aria-label="Pages" ref={line}>{whole.map((p) => page(p.id, p.name))}</nav></header>
        )}
        <main key={`${at.game} ${at.page}`}>{children}</main>
      </div>
      {settings && games.length > 0 && <Opening games={games} wanted={opening} />}
    </div>
  );
}
