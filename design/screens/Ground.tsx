import type { ComponentChildren } from "preact";
import { ChangeArt } from "./ArtPicker";
import { Dial as Orbit } from "./Orbit";
import { Art, Glyph } from "./parts";
import type { Cover, Game, Place } from "./types";

/**
 * What lies behind a page: the game's own clock, engraved as large as the wall, and somebody standing before it.
 * It stays where it is while the page moves over it. `who` is whoever the page is about, as long as nobody was chosen for it. `now` was picked a moment ago and stands there in any case.
 * `quiet` leaves the wall to a page that shows a thing instead. On somebody's own page `one` is how far they have come, 0 to 1, and the whole clock stands around them.
 */
export function Ground({ game, place, who, now, quiet, one, reading, lit, children }: { game: Game; place?: Exclude<Place, "start">; who?: Cover; now?: Cover; quiet?: boolean; one?: number; /** They make room for what is written beside them. */ reading?: boolean; /** On a page of all games it brings its colours along. */ lit?: boolean; /** What else hangs on the wall. */ children?: ComponentChildren }) {
  const { covers, choices } = game.content, { Dial } = game.skin;
  const c = quiet ? undefined : now || !place ? now : who?.art && !choices?.[place] && !choices?.all ? who : covers?.[place];
  return (
    <div class={`ground ${c?.art ? "" : "nobody"} ${one === undefined ? "" : "of-one"} ${reading ? "reading" : ""} ${lit ? `skin-${game.skin.id}` : ""}`} style={{ "--tone": c?.tone }}>
      <div class="behind" aria-hidden="true">
        <div class="great"><Dial share={one ?? 1} /></div>
        {c?.art && <Art key={c.art} of={c.art} face={c.face} at={c.at} />}
      </div>
      {children}
      {!quiet && place && <ChangeArt game={game} spot={{ place }} />}
    </div>
  );
}

/** How a page begins: its one number on the game's own clock, and beside it what that number means. */
export function Hall({ game, title, share, now, of, sign, lit, children }: { game: Game; title: string; /** How far the clock has come, 0 to 1. */ share: number; now: ComponentChildren; of?: ComponentChildren; /** One of the game's own icons. */ sign?: string; /** On a page of all games it brings its colours along. */ lit?: boolean; children?: ComponentChildren }) {
  const { Dial } = game.skin;
  return (
    <header class={`hall of-page ${lit ? `skin-${game.skin.id}` : ""}`}>
      <Dial share={Math.max(0, Math.min(1, share))}>{sign && <Glyph game={game} of={sign} size={44} />}<b class={/^(string|number)$/.test(typeof now) && String(now).length > 3 ? "long" : ""}>{now}</b>{of && <span>{of}</span>}</Dial>
      <div class="hall-text"><h1>{title}</h1>{children}</div>
    </header>
  );
}

/** Behind a page that belongs to all games at once: LODEST4R's own star, on its way round the wall. */
export const Vault = () => <div class="ground nobody of-app"><div class="behind" aria-hidden="true"><div class="great"><Orbit share={1} /></div></div></div>;

/** Nothing here yet: what would stand here, and the way to it. */
export function Nothing({ game, title, children }: { game: Game; title: string; children?: ComponentChildren }) {
  const { Mark } = game.skin;
  return <section class="nothing"><i class="pin"><Mark /></i><h2>{title}</h2>{children}</section>;
}
