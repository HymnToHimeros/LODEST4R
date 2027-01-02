import type { Gift } from "../app/core/live";
import { everywhere, gift, giftsIn, idOf, line, momentsIn, pictureIn, rows, tidy, type Found, type Version } from "./notices";
import type { Ask, GameId } from "./source";

// Genshin Impact, Star Rail and Zenless come from one maker and hang up their notices in the same way. The same goes for the calendar of their website,
// which somebody hands on without a login at https://api.ennead.cc (https://github.com/torikushiii/hoyoverse-api). The calendar knows how much an event gives, the notices when it runs and what it asks for.

export interface Note { title: string; short: string; label: string; picture?: string; until: string; lines: string[]; html: string }
interface Entry { ann_id: number; title: string; subtitle?: string; banner?: string; type_label?: string; end_time?: string }
interface Group { list?: Entry[] }

/** The whole board: what hangs there, each with its text. */
export async function notes(ask: Ask, list: string, texts: string): Promise<Note[]> {
  const [all, said] = (await Promise.all([list, texts].map(async (u) => (JSON.parse(await ask(u)) as { data?: unknown }).data))) as [
    { list?: Group[]; pic_list?: { type_list?: Group[] }[] } | undefined, { list?: { ann_id: number; content?: string }[]; pic_list?: { ann_id: number; content?: string }[] } | undefined];
  if (!all?.list?.length || !said?.list?.length) throw new Error("The game's notice board is empty.");
  const text = new Map([...said.list, ...(said.pic_list ?? [])].map((t) => [t.ann_id, t.content ?? ""]));
  return [...all.list, ...(all.pic_list ?? []).flatMap((p) => p.type_list ?? [])].flatMap((g) => g.list ?? []).map((a) => {
    const html = text.get(a.ann_id) ?? "", picture = a.banner || pictureIn(html);
    return { title: line(a.title), short: line(a.subtitle ?? ""), label: a.type_label ?? "", ...(picture?.startsWith("https://") && { picture }), until: a.end_time ?? "", lines: rows(html), html };
  });
}

const HOURS: Record<string, number> = { three: 3, four: 4, five: 5, six: 6 };
/** Which version the big notice after an update speaks about, when that update was over and when the next one begins. */
export function versionIn(note: Note, until?: string): Version {
  const name = /version (\d+\.\d+)/i.exec(note.title)?.[1], text = note.lines.slice(0, 40).join("\n");
  const began = momentsIn(/(?:begins?|update start time|update time)\b[^]{0,80}/i.exec(text)?.[0] ?? "")[0], took = /(?:take|approximately|about) (?:about |approximately )?(\w+) hours/i.exec(text)?.[1];
  const ends = until ?? momentsIn(/(?:\buntil\b|ending on)[^.\n]{0,60}/i.exec(text.replace(/claimed until[^.]*\./gi, ""))?.[0] ?? "")[0];
  return tidy({ name, from: began && everywhere(Date.parse(began) + (HOURS[took ?? ""] ?? (Number(took) || 5)) * 3_600_000), until: ends });
}

/** What waits in the mail after an update, each with the day it goes away. */
export function mailIn(game: GameId, note: Note, v: Version): Found[] {
  const top = note.lines.slice(0, 20), gifts: { name: string; gives: Gift[] }[] = [], days: (string | undefined)[] = [];
  top.forEach((l, i) => {
    const gives = giftsIn(game, l), label = /^(?!compensation)([^:]*compensation)/i.exec(l)?.[1] ?? top[i - 1]?.replace(/^\W+/, "");
    if (gives.length && /compensation/i.test(l)) gifts.push({ name: label ?? "Compensation", gives });
    else if (/claim/i.test(l) && (/end of version/i.test(l) || momentsIn(l).length)) days.push(momentsIn(l)[0] ?? v.until);
  });
  return gifts.map((g, i) => {
    const name = `Version ${v.name}: ${g.name}`;
    return tidy({ id: idOf(name, {}), name, kind: "gift" as const, from: v.from, until: days[i], how: "Waits in the game's mail.", gives: g.gives, version: v.name, sure: "exact" as const });
  });
}

interface Thing { name?: string; amount?: number | string; rarity?: number | string }
export interface Dated { name: string; type_name?: string; description?: string; start_time?: number | null; end_time?: number | null; rewards?: Thing[] | null; special_reward?: Thing | null; polychrome?: number; image_url?: string | null }
export interface Row { version?: string; start_time?: number; end_time?: number; characters?: Thing[]; weapons?: Thing[]; light_cones?: Thing[]; agents?: Thing[] }
export interface Calendar { events?: Dated[]; challenges?: Dated[]; banners?: Row[] }

/** Without it the events only lack some of their amounts, so nothing stops if it is down. */
export async function calendar(ask: Ask, name: string): Promise<Calendar> {
  try { return JSON.parse(await ask(`https://api.ennead.cc/mihoyo/${name}/calendar`)) as Calendar; } catch { return {}; }
}

/** At these times of day something begins or ends on each game server by its own clock. Everything else is one moment for everybody. */
const USUAL = new Set(["04:00", "10:00", "12:00", "18:00", "03:59", "11:59", "14:59", "17:59"]);
/** The calendar counts in seconds, for the server of the person who asked. Seasons begin at four in the morning there, which tells whose clock it is. */
export function clockOf(c: Calendar) {
  const starts = (c.challenges ?? []).flatMap((x) => (x.start_time ? [x.start_time] : []));
  const fits = (ahead: number) => starts.filter((s) => (s / 3600 + ahead) % 24 === 4).length, ahead = [8, 1, -5].reduce((a, b) => (fits(b) > fits(a) ? b : a));
  return (seconds?: number | null) => {
    if (!seconds) return undefined;
    const there = new Date((seconds + ahead * 3600) * 1000).toISOString().slice(0, 16);
    return USUAL.has(there.slice(11)) ? there : everywhere(seconds * 1000);
  };
}

/** The calendar's own pictures lie at the games' fan wikis. */
export const pictureOf = (x?: Dated) => (x?.image_url?.startsWith("https://static.wikia.nocookie.net/") ? x.image_url : undefined);

/** What the calendar says something gives. An amount of 0 means that it doesn't say. */
export const gifts = (game: GameId, x: Dated): Gift[] => [
  ...(x.polychrome ? [gift(game, "Polychrome", x.polychrome)] : []),
  ...[...(x.special_reward ? [x.special_reward] : []), ...(x.rewards ?? [])].flatMap((g) => (g.name ? [gift(game, g.name, Number(g.amount) || 0)] : [])),
];

/** Who stands on a banner of the calendar: the rare ones, and who else comes more often. Its names for Zenless's W-Engines aren't the game's own, so they are left out. */
export function onBanner(b: Row) {
  const all = [...(b.characters ?? []), ...(b.agents ?? []), ...(b.weapons ?? []), ...(b.light_cones ?? [])].filter((x) => x.name);
  const rare = (x: Thing) => String(x.rarity) === "5" || x.rarity === "S";
  return { up: all.filter(rare).map((x) => x.name!), also: all.filter((x) => !rare(x)).map((x) => x.name!) };
}
