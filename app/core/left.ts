import { duration, staminaOf, withCaps } from "./calc";
import { withEvents } from "./events";
import { firstOf } from "./first";
import { offsetOf } from "./flow";
import { activeAccount, emptyData } from "./state";
import { matters, tempoOf } from "./tempo";
import type { AppState } from "./types";

// What was left open when a game was closed. Said once, while going back still costs nothing but a click.

const MINUTE = 60_000, HOUR = 60 * MINUTE;
/** The websites need a few minutes until they show what was done. After a while nobody wants to hear about it any more. */
const SOON = 8 * MINUTE, LATE = 45 * MINUTE;
/** Whoever stops now sleeps or works before they come back. */
const AWAY = 9 * HOUR;

export interface LeftOpen { key: string; packId: string; game: string; text: string }

export function leftOpen(s: AppState, now: number): LeftOpen[] {
  return Object.values(s.packs).filter((p) => p.enabled).flatMap(({ pack }) => {
    const account = activeAccount(s, pack.id), tempo = tempoOf(s, pack.id, now);
    const last = account && s.journal?.findLast((x) => x.accountId === account.id && !x.typed);
    // A minute in the game is somebody looking something up.
    if (!last || last.minutes < 2 || now - last.to < SOON || now - last.to > LATE) return [];
    const d = withEvents(pack, offsetOf(pack, account), s.data[account.id] ?? emptyData(), s.live?.[pack.id], now);
    // What has to be done today, and only that. A week is long.
    const open = firstOf(pack, account, d, now).filter((c) => c.when === "day" && c.what !== "stamina" && c.what !== "banner" && !c.aside && !c.outside && matters(tempo, pack, c)).slice(0, 4);
    const names = open.map((c) => (c.count > 1 ? `${c.name}, ${c.count} to go` : c.name));
    const full = tempo.how === "rest" ? [] : withCaps(pack.stamina, d.caps).filter((x) => !x.after).flatMap((x) => {
      const live = staminaOf(withCaps(pack.stamina, d.caps), d.stamina, x.id, now);
      return !live || (!live.full && live.fullAt - now > AWAY) ? [] : [live.full ? `${x.shortName ?? x.name} is still full.` : `${x.shortName ?? x.name} runs full in ${duration(live.fullAt - now)}.`];
    });
    if (!names.length && !full.length) return [];
    return [{ key: `${account.id}/left/${last.id}`, packId: pack.id, game: pack.name, text: [names.length && `Still open today: ${names.join("; ")}.`, ...full].filter(Boolean).join(" ") }];
  });
}
