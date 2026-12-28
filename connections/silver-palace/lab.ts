import type { Connection } from "../../app/core/connection";
import type { About } from "../../app/core/types";

// Silver Palace Lab (https://silverpalacelab.com) keeps open lists about the game, checked by players against the official notices.
// MIT licence, with credit. Its files were read on 28 December 2026. Nothing of them is kept in LODEST4R.

const HOST = "raw.githubusercontent.com";
const DATA = `https://${HOST}/ken-zy/silver-palace-launch-data/main/data`;

export interface Calendar { events?: { id: string; names?: { en?: string }; starts?: string; ends?: string; ends_server_time?: string; claim_window?: { starts?: string; ends?: string } }[] }
export function readCalendar(c: Calendar, offset: number, now: number): Pick<About, "events" | "running"> {
  const events: NonNullable<About["events"]> = [], running: NonNullable<About["running"]> = [];
  for (const e of c.events ?? []) {
    const { starts = e.starts, ends: end = e.ends } = e.claim_window ?? {};
    // Some times are written on the server's own clock.
    const ends = end ? Date.parse(end) : e.ends_server_time ? Date.parse(`${e.ends_server_time}Z`) - offset * 3_600_000 : NaN;
    const full = e.names?.en;
    if (!full || !(ends > now) || (starts && Date.parse(starts) > now)) continue;
    const [, name = full, inside] = full.match(/^(.*?) \(([^)]*)\)$/) ?? [];
    if (e.id.startsWith("banner-") && inside) running.push({ name, ends, prizes: [inside] });
    else events.push({ name, ends, done: false });
  }
  return { events, running };
}

const PLACES: Record<string, string> = { story: "Story", sewers: "Sewers", "special-response": "Special Response" };
export const readSafes = (list: { code: string; region_group: string; district?: { en?: string }; title?: { en?: string }; clue_hint_en?: string }[]): NonNullable<About["album"]> =>
  list.flatMap((s) => (s.title?.en && /^\d{4}$/.test(s.code) ? [{ name: s.title.en, kind: PLACES[s.region_group] ?? "City", where: `Code ${s.code}. ${s.district?.en?.replaceAll(" · ", ", ") ?? ""}` }] : []));

const calendar: Connection = {
  id: "silver-palace-calendar",
  open: [HOST],
  everyMinutes: 720,
  async run({ ask, pack, server }) {
    const got = JSON.parse(await ask({ method: "GET", url: `${DATA}/events-calendar-1.0.json`, headers: {} })) as Calendar;
    return { about: readCalendar(got, pack.servers.find((s) => s.id === server)?.utcOffset ?? 0, Date.now()) };
  },
};

const safes: Connection = {
  id: "silver-palace-safes",
  open: [HOST],
  everyMinutes: 1440,
  async run({ list }) {
    const got = JSON.parse(await list("silver-palace-safes.json", `${DATA}/safe-codes.json`, 1)) as { entries?: Parameters<typeof readSafes>[0] };
    return { about: { album: readSafes(got.entries ?? []) } };
  },
};

export const lab = [calendar, safes];
