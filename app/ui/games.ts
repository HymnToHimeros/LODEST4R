import { skinFor } from "../../design/skins";
import type { Game } from "../../design/screens/types";
import type { Store } from "../core/host";
import type { Pictures } from "../core/pictures";
import { activeAccount } from "../core/state";
import type { Account, AppState, GamePack } from "../core/types";
import { actionsFor, contentOf } from "./content";

export interface OpenGame extends Game { pack: GamePack; account: Account }

/** Every game that is switched on, dressed in its skin and ready for a screen. */
export function openGames(store: Store, state: AppState, now: number, pictures?: (packId: string) => Pictures | undefined): OpenGame[] {
  return Object.values(state.packs).filter((p) => p.enabled).flatMap(({ pack }) => {
    const account = activeAccount(state, pack.id);
    return account ? [{ pack, account, skin: skinFor(pack.id), content: contentOf(state, pack, account, now, pictures?.(pack.id)), act: actionsFor(store, pack, account.id, pictures?.(pack.id)) }] : [];
  }).sort((a, b) => a.skin.order - b.skin.order);
}

/** Tells the page how solid the overlay and the artwork are. */
export function solid(x: Partial<AppState["settings"]["solid"]>) {
  for (const [k, v] of Object.entries(x)) document.documentElement.style.setProperty(`--solid-${k}`, String(v / 100));
}

/** Tells the page how much may move and how large the bar and the cards are. */
export function wear({ motion, size }: Pick<AppState["settings"], "motion" | "size">) {
  const root = document.documentElement;
  root.dataset.motion = motion;
  root.style.setProperty("--over-size", String(size.over / 100));
}

/** The colours to wear: the chosen look, or each game's own on top of Midnight. */
export const dress = (state: AppState, game?: Game) => ({
  "data-style": state.settings.style === "own" ? "midnight" : state.settings.style,
  class: `${state.settings.style === "own" ? "own" : ""} ${game ? `skin-${game.skin.id}` : ""}`,
});
