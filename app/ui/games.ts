import { skinFor } from "../../design/skins";
import type { Game, LongListName } from "../../design/screens/types";
import type { Store } from "../core/host";
import type { Pictures } from "../core/pictures";
import { activeAccount, emptyData } from "../core/state";
import type { Account, AppState, GamePack, Tempo } from "../core/types";
import { givesUp, restUntil, tempoOf } from "../core/tempo";
import { actionsFor, contentOf } from "./content";
import { eventsView, giverOf } from "./events";
import type { Lists } from "./lists";
import { rewardsView } from "./rewards";
import type { Starts } from "./starts";
import { countKey, countOf, type Teams } from "./teams";

export interface OpenGame extends Game { pack: GamePack; account: Account }

/** Every game that is switched on, dressed in its skin and ready for a screen. `teams` and `lists` are only given where whole pages are shown. */
export function openGames(store: Store, state: AppState, now: number, pictures?: (packId: string) => Pictures | undefined, starts?: Starts, teams?: Teams, lists?: Lists): OpenGame[] {
  return Object.values(state.packs).filter((p) => p.enabled).flatMap(({ pack }) => {
    const account = activeAccount(state, pack.id);
    if (!account) return [];
    const pics = pictures?.(pack.id), give = giverOf(pack, pics), d = state.data[account.id] ?? emptyData(), team = pack.collection && teams?.view(pack, account.id, pics, state.art[pack.id]);
    return [{
      pack, account, skin: skinFor(pack.id), start: starts?.view(pack, now), tempo: tempoView(store, state, pack, account, now),
      content: { ...contentOf(state, pack, account, now, pics), ...(team && { team }), ...(lists && { events: eventsView(state, pack, account, d, now, pics), rewards: rewardsView(state, pack, account, d, now, pics) }) },
      act: { ...actionsFor(store, pack, account.id, pics), ...(lists && { list: (name: LongListName) => lists.list(give, name), steps: (id: string, of: "steps" | "events") => lists.steps(give, id, of), whatGives: (words: string) => lists.find(give, account.id, words) }), ...(team && { teams: () => teams!.open(pack.id, account.id, pics), count: (id: string, as: "in" | "out" | number | null) => void store.do({ do: "own", accountId: account.id, key: countKey(id), value: countOf(as) }) }) },
    }];
  }).sort((a, b) => a.skin.order - b.skin.order);
}

const dayText = (t: number) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
function tempoView(store: Store, state: AppState, pack: GamePack, account: Account, now: number): Game["tempo"] {
  const { how, until } = tempoOf(state, pack.id, now);
  const lost = givesUp(how, pack, account, state.data[account.id] ?? emptyData(), now);
  return {
    how, ...(until && { until: dayText(until) }), missed: lost > 0 ? `about ${lost} ${pack.pullWords[lost === 1 ? 0 : 1]} a month` : "",
    set: (to: Tempo["how"]) => void store.do({ do: "tempo", packId: pack.id, tempo: to === "rest" ? { how: to, until: restUntil(pack, Date.now()) } : { how: to } }),
  };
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
