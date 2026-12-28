import { staminaOf, withCaps } from "./calc";
import { offsetOf } from "./flow";
import type { Account, AccountData, GamePack, StaminaEntry } from "./types";

// How much stamina was lost because it stood full, by day in the game. It can only be known once the number changes again, so it is counted then.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const KEEP = 60;

/** Written like 2026-12-28. A day in the game begins at its daily reset. */
export const gameDate = (pack: GamePack, offset: number, t: number) => new Date(t + (offset - (pack.resets.find((r) => r.every === "day")?.hour ?? 0)) * HOUR).toISOString().slice(0, 10);

function between(pack: GamePack, offset: number, from: number, to: number, seconds: number): Record<string, number> {
  const out: Record<string, number> = {};
  // Whole points only, each on the day it would have come.
  const all = Math.floor((to - from) / 1000 / seconds);
  let had = 0;
  for (let t = from; had < all; ) {
    const day = gameDate(pack, offset, t);
    const next = Math.min(to, Date.parse(`${day}T00:00:00Z`) + DAY + ((pack.resets.find((r) => r.every === "day")?.hour ?? 0) - offset) * HOUR);
    const by = Math.min(all, Math.floor((next - from) / 1000 / seconds));
    if (by > had) out[day] = by - had;
    had = by;
    if (next >= to) break;
    t = next;
  }
  return out;
}

/** What was lost between the moment one ran full and now. Nothing where the rest fills something else. */
export function lostSince(pack: GamePack, account: Account, d: Pick<AccountData, "stamina" | "caps">, id: string, now: number): Record<string, number> {
  const defs = withCaps(pack.stamina, d.caps), def = defs.find((x) => x.id === id);
  if (!def || def.after || defs.some((x) => x.after === id)) return {};
  const live = staminaOf(defs, d.stamina, id, now);
  return live?.full && now > live.fullAt ? between(pack, offsetOf(pack, account), live.fullAt, now, def.secondsPerPoint) : {};
}

const same = (a?: StaminaEntry, b?: StaminaEntry) => a?.value === b?.value && a?.at === b?.at;

/** Adds up what was lost behind every stamina that just changed. */
export function addWaste(pack: GamePack, account: Account, was: AccountData, d: AccountData, now: number): AccountData["wasted"] {
  let out = d.wasted;
  for (const { id } of pack.stamina) {
    if (!was.stamina[id] || same(was.stamina[id], d.stamina[id])) continue;
    for (const [day, n] of Object.entries(lostSince(pack, account, was, id, d.stamina[id]?.source === "imported" ? d.stamina[id].at : now))) out = { ...out, [id]: { ...out?.[id], [day]: (out?.[id]?.[day] ?? 0) + n } };
  }
  if (out === d.wasted) return out;
  const oldest = gameDate(pack, 0, now - KEEP * DAY);
  return Object.fromEntries(Object.entries(out!).map(([id, days]) => [id, Object.fromEntries(Object.entries(days).filter(([day]) => day >= oldest))]));
}
