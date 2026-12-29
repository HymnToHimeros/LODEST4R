import type { Store } from "../../core/host";
import type { AppState, Settings, StyleId } from "../../core/types";
import { skinFor } from "../../../design/skins";
import { Limb, Star } from "../../../design/screens/Orbit";
import { Picture } from "../../../design/screens/Picture";
import { Clock, Cover, Scene } from "../../../design/screens/parts";
import type { Game } from "../../../design/screens/types";
import { solid } from "../../ui/games";
import { Pick, Slide, Switch } from "../../ui/parts";

export const STYLES: [StyleId, string][] = [["own", "Each game's own"], ["midnight", "Midnight"], ["porcelain", "Porcelain"], ["emerald", "Emerald"]];
const MOTIONS: [Settings["motion"], string, string][] = [
  ["full", "Full", "Pages glide in, clocks wake up, pictures grow into their place."],
  ["calm", "Calm", "Things fade from one to the next, and nothing travels."],
  ["still", "None", "Everything simply changes."],
];
const SIZES: [number, string][] = [[90, "Small"], [100, "Usual"], [110, "Large"], [125, "Largest"]];

export function Look({ store, state, games, icons }: { store: Store; state: AppState; games: Game[]; icons: (id: string) => string | undefined }) {
  const s = state.settings;
  const set = (change: Partial<Settings>) => void store.do({ do: "settings", change });
  const packs = Object.values(state.packs).filter((p) => p.enabled).map(({ pack }) => ({ id: pack.id, skin: skinFor(pack.id) })).sort((a, b) => a.skin.order - b.skin.order).slice(0, 6);
  // Somebody has to stand in it, or there is nothing to see through.
  const shown = games.find((g) => g.content.covers?.today?.art ?? g.content.cover?.art) ?? games[0];
  return (
    <>
      <section>
        <h2>Look</h2>
        <div class="styles" role="radiogroup" aria-label="Look">
          {STYLES.map(([id, name]) => (
            <button type="button" role="radio" aria-checked={s.style === id} key={id} class="look" data-style={id === "own" ? "midnight" : id} onClick={() => set({ style: id })}>
              {id === "own" ? <span class="marks" aria-hidden="true">{packs.map(({ id: game, skin: { id: skin, Mark } }) => (icons(game) ? <Picture key={game} of={icons(game)} width={40} /> : <span key={game} class={`own skin-${skin}`}><i class="pin"><Mark /></i></span>))}</span> : <Limb share={0.62} />}
              <span>{name}</span>
            </button>
          ))}
        </div>
      </section>
      <section>
        <h2>Movement</h2>
        <div class="moving-choice">
          <Pick label="Movement" of={MOTIONS.map(([id, name]) => [id, name])} at={s.motion} set={(motion) => set({ motion })} />
          <p class="note">{MOTIONS.find(([id]) => id === s.motion)![2]}</p>
          {/* A star that shows what was chosen, once for every choice. */}
          <span key={s.motion} class={`shows is-${s.motion}`} aria-hidden="true"><Star /></span>
        </div>
      </section>
      <section>
        <h2>Size and artwork</h2>
        <ul class="rows">
          <li class="with-pick"><span>Size of everything<small>In this window. What lies over the game has its own size</small></span><Pick label="Size of everything" of={SIZES} at={s.size.app} set={(app) => set({ size: { ...s.size, app } })} /></li>
        </ul>
        {shown && (
          <figure class={`stage sample skin-${shown.skin.id}`} style={{ "--tone": (shown.content.covers?.today ?? shown.content.cover)?.tone }} aria-hidden="true">
            <Scene game={shown} /><Cover game={shown} place="today" />
            <div class="hall">{shown.content.energies[0] && <Clock game={shown} energy={shown.content.energies[0]} />}</div>
          </figure>
        )}
        <Slide id="solid-art" label="Artwork behind the pages" note="How strongly it shows" value={s.solid.art} says={(n) => (n === 0 ? "None" : `${n}%`)} now={(art) => solid({ art })} set={(art) => set({ solid: { ...s.solid, art } })} />
      </section>
      <section>
        <h2>What it shows</h2>
        <ul class="rows">
          <li><span>Pictures of characters and items<small>Fetched from sites made by players, such as Enka.Network, and kept on this computer</small></span><Switch id="pictures-on" on={s.pictures} label="Pictures" onChange={(pictures) => set({ pictures })} /></li>
          <li><span>Leaks<small>Always marked as leaked and unconfirmed</small></span><Switch id="leaks-on" on={s.showLeaks} label="Show leaks" onChange={(showLeaks) => set({ showLeaks })} /></li>
        </ul>
      </section>
    </>
  );
}
