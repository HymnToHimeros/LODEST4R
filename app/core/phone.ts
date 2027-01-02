import type { Store } from "./host";
import { act, readState, type Action } from "./state";
import type { AppState } from "./types";

// What the page on the person's phone may know and do. The app window decides, never the phone.

/** Things a person does while playing. Connections, logins, other apps, games, backups and settings stay with the PC. */
const MAY = new Set<Action["do"]>([
  "check", "typeStamina", "spendStamina", "setCap", "settlePending", "setCounter", "setGuarantee", "hit", "pull", "newBanner", "settleCounter", "setWallet", "settleWallet", "keepCount",
  "own", "keep", "drop", "typePiece", "dropPiece", "want", "addOwned", "removeOwned", "setArea", "removeArea", "setGoal", "removeGoal", "addNeed", "gotNeed", "setPlan", "setWish", "setAim", "setArt",
  "map", "route", "step", "tempo", "typeLog", "writeJournal", "noteJournal", "dropJournal", "useAccount", "setHelp", "pastHelp", "caughtUp",
]);

/** Everything but who else may read along, and the logins, which are locked here anyway. */
export const forPhone = (s: AppState): string => JSON.stringify({
  ...s, grants: [], told: [], safe: undefined, logins: undefined,
  // The pictures of leaks are only addresses on other websites, which the page on the phone doesn't open.
  ...(s.live && { live: Object.fromEntries(Object.entries(s.live).map(([id, l]) => [id, { ...l, ...(l.leaks && { leaks: l.leaks.map(({ pictures: _, ...x }) => x) }) }])) }),
  connections: Object.fromEntries(Object.entries(s.connections).map(([id, c]) => [id, { on: c.on }])),
  settings: { ...s.settings, link: false, phone: false, keepLogins: false },
});

const allowed = (s: AppState, a: Action) => {
  if (a.do === "settings") return Object.keys(a.change ?? {}).join() === "showLeaks";
  if (!MAY.has(a.do)) return false;
  return !("accountId" in a) || s.accounts.some((x) => x.id === a.accountId);
};

/** Does what the phone asked for, all of it or nothing. Gives back why not, or nothing. */
export async function fromPhone(store: Store, text: string): Promise<string> {
  let actions: Action[];
  try { actions = JSON.parse(text) as Action[]; } catch { return "That couldn't be read."; }
  if (!Array.isArray(actions) || !actions.length || actions.length > 50 || actions.some((a) => typeof a?.do !== "string")) return "That couldn't be read.";
  if (!actions.every((a) => allowed(store.state, a))) return "That can only be done on your PC.";
  try {
    // Tried on a copy first, so nothing odd is ever saved.
    if (!readState(JSON.stringify(actions.reduce((s, a) => act(s, a, Date.now()), store.state)))) return "That couldn't be saved.";
  } catch { return "That couldn't be saved."; }
  await store.do(...actions);
  return "";
}
