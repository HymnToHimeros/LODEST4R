import { sourcesOf, worthIn } from "./goal";
import { offsetOf } from "./flow";
import { comingUp } from "./versions";
import type { Account, AccountData, AppState, Chore, GamePack, Tempo } from "./types";

// How much of a game somebody wants to do. Six games with every list full are a second job, so each one can be turned down by itself.
// Nothing is ever ticked off or hidden for good by this: it only decides what LODEST4R brings up by itself.

const DAY = 86_400_000;

/** What counts now. A rest ends by itself. */
export function tempoOf(s: Pick<AppState, "tempo">, packId: string, now: number): Tempo {
  const t = s.tempo?.[packId];
  return !t || (t.how === "rest" && t.until !== undefined && t.until <= now) ? { how: "all" } : t;
}

/** A rest lasts until the next version begins, because that is when most people come back. Six weeks where nobody knows. */
export const restUntil = (pack: GamePack, now: number) => (pack.versions && comingUp(pack.versions, now).find((m) => m.what === "version")?.at) || now + 42 * DAY;

const daily = (pack: GamePack, id: string) => { const reset = pack.checklist.find((c) => c.id === id)?.reset; return !reset || pack.resets.find((r) => r.id === reset)?.every === "day"; };

/** The essentials are what is lost every day: the daily things and the stamina. And what is free or gone for good: gift codes, and events. */
export function matters(t: Tempo, pack: GamePack, c: Pick<Chore, "id"> & { what: string }): boolean {
  if (t.how === "all" || c.what === "codes" || c.what === "banner") return true;
  if (t.how === "rest") return false;
  return c.what === "stamina" || c.what === "event" || (c.what === "item" && daily(pack, c.id));
}

/** About how many pulls stay behind in thirty days at that pace. Estimated from what the rounds usually bring. */
export function givesUp(t: Tempo["how"], pack: GamePack, account: Account, d: AccountData, now: number): number {
  if (t === "all") return 0;
  const all = sourcesOf(pack, offsetOf(pack, account), { ...d, plan: { ...d.plan, without: [] } }, now, now + 30 * DAY);
  const lost = all.filter((x) => x.kind !== "help" && !x.id.startsWith("income-") && !(t === "essentials" && (x.id.startsWith("event-") || daily(pack, x.id.replace(/-later$/, "")))));
  return Math.floor(lost.reduce((n, x) => n + worthIn(pack, x.gives), 0));
}
