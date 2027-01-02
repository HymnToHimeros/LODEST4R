import { board, everywhere, giftsIn, idOf, order, running, tablesOf, tidy, type Found } from "../notices";
import type { Ask, Source } from "../source";
import { slug } from "../words";

// What goes on in Silver Palace. The game has no open notice board. Silver Palace Lab (https://silverpalacelab.com) keeps the official announcements in an open list, free to use with its name (MIT licence).
// It knows the banners, the pass and some events. What only the clocks inside the game tell is looked up by Claude with every new version and handed in.

const DATA = "https://raw.githubusercontent.com/ken-zy/silver-palace-launch-data/main/data", G = "silver-palace" as const;
const FROM = { ...board("Silver Palace Lab", "https://silverpalacelab.com/events/"), licence: "MIT" };

interface Entry { id: string; names?: { en?: string }; starts?: string; ends?: string; ends_server_time?: string; claim_window?: { starts?: string; ends?: string; note?: string }; f2p_note?: string; reward_summary?: string }
const at = (t?: string) => (t && Number.isFinite(Date.parse(t)) ? everywhere(Math.ceil(Date.parse(t) / 60_000) * 60_000) : undefined);

export async function read(ask: Ask, now: number): Promise<Found[]> {
  const version = async () => JSON.parse(await ask(`${DATA}/events-calendar-1.0.json`)) as { version?: string; events?: Entry[] };
  const [list, tables] = await Promise.all([version(), tablesOf(ask, G)]);
  if (!list.events?.length) throw new Error("The list of Silver Palace's events is empty.");
  const found = list.events.flatMap((e): Found[] => {
    const full = e.names?.en, { starts = e.starts, ends = e.ends } = e.claim_window ?? {}, until = at(ends) ?? e.ends_server_time?.slice(0, 16), from = at(starts);
    // Without an end it isn't something that runs, but the launch of the game or the next version.
    if (!full || !until) return [];
    const [, name = full, inside] = /^(.*?) \(([^)]*)\)$/.exec(full) ?? [], banner = /^banner-/.test(e.id), t = tables.get(slug(name));
    return [tidy({
      id: idOf(name, { from }), name, kind: banner ? "banner" as const : /pass|warrant/i.test(e.id) ? "pass" as const : /web/i.test(e.id) ? "web" as const : "event" as const, from, until,
      how: e.claim_window?.note ?? e.f2p_note, up: banner && inside ? [inside] : undefined, gives: giftsIn(G, e.reward_summary ?? "").length ? giftsIn(G, e.reward_summary!) : t?.gives, tasks: t?.parts?.length || t?.steps ? t.id : undefined, version: list.version, sure: "exact" as const,
    })];
  });
  return found.sort((a, b) => order(a.until!) - order(b.until!)).filter(running(now));
}

const source: Source = {
  id: "events-silver-palace", game: G, from: FROM, everyHours: 12, rank: 20,
  read: async (ask, now) => ({ happenings: await read(ask, now) }),
};
export default source;
