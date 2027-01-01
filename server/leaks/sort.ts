import type { Leaked } from "../../app/core/live";
import type { GameId } from "../source";
import type { Post } from "./telegram";

// Sorts leaks by plain rules: which game, which version, and which posts belong together. It reads only the words.
// What is in the pictures is written down by Claude afterwards, and until then the app says that nobody has looked yet.

/** How the channels tag their posts. */
const TAGS: [RegExp, GameId | null][] = [
  [/^(gi|genshin|genshin impact|原神)$/i, "genshin"],
  [/^(hsr|sr|star ?rail|崩坏：?星穹铁道|星穹铁道)$/i, "star-rail"],
  [/^(zzz|zenless|绝区零)$/i, "zenless"],
  [/^(ww|wuwa|wuthering|鸣潮)$/i, "wuthering-waves"],
  [/^(ef|ake|akef|endfield|终末地)$/i, "endfield"],
  [/^(sp|silver ?palace|白银之城)$/i, "silver-palace"],
  // Other games the same channels report on.
  [/^(hi3|hi3rd|hna|hyg|nte|ba|ak|pgr|varsapura|petit planet|nexus anima|崩坏3|星布谷地|崩坏：?因缘精灵)$/i, null],
];
const NUMBER = /(\d{1,2}\.[\dx])(?!\d)/i;

export interface Sorted { game?: GameId; version?: string; /** False for another game, missing if the words don't say. */ ours?: boolean; /** What is left of the words without the tag. */ rest: string }

/** `near` are the versions each game is about to have. They tell whom a bare number belongs to. */
export function sortPost(words: string, near: Partial<Record<GameId, string[]>>): Sorted {
  const text = words.trim();
  // 「ZZZ 3.5」, [HSR 5.0 BETA], [GI] ...
  const [all = "", inside = ""] = /^[「\[【(『]\s*([^」\]】)』\n]{1,40})\s*[」\]】)』]/.exec(text) ?? [];
  const rest = text.slice(all.length).trim();
  const version = NUMBER.exec(inside)?.[1]?.toLowerCase();
  // The version goes, and "beta" with it. A number inside a name, as in "HI3rd", stays.
  const name = inside.replace(/(^|[\s:–-])v?\d{1,2}\.[\dx].*$/i, "").replace(/\s*\bbeta\b.*$/i, "").replace(/[\s:–-]+$/, "").trim();
  for (const [tag, game] of TAGS) if (name && tag.test(name)) return game ? { game, ours: true, rest, ...(version && { version }) } : { ours: false, rest };
  // "HSR 5.0 Story"
  const [front = "", word = "", number = ""] = /^([A-Za-z]{2,5}) (\d{1,2}\.\d)(?:v\d)?(?=\s|$)/.exec(text) ?? [];
  for (const [tag, game] of TAGS) if (word && tag.test(word)) return game ? { game, ours: true, rest: text.slice(front.length).trim(), version: number } : { ours: false, rest: text };
  // 《绝区零》3.5版本 ...
  const title = /《([^》]{2,12})》/.exec(text)?.[1];
  for (const [tag, game] of TAGS) if (title && tag.test(title)) return game ? { game, ours: true, rest: text, ...(NUMBER.test(text) && { version: NUMBER.exec(text)![1]! }) } : { ours: false, rest: text };
  // "5.0 jade count", "[7.4] ...", "7.4v2 -> 7.4v3"
  const bare = (name ? undefined : version) ?? /^(?:new |second |first )?(\d{1,2}\.\d)(?=\s|v\d|$)/i.exec(text)?.[1] ?? /\b(?:in|for) (\d{1,2}\.\d)\b/i.exec(text)?.[1];
  const whose = bare ? (Object.keys(near) as GameId[]).filter((g) => near[g]!.includes(bare)) : [];
  if (bare && whose.length === 1) return { game: whose[0]!, ours: true, version: bare, rest: version ? rest : text };
  return { rest: text };
}

const KINDS: [RegExp, string][] = [
  [/\b(boss|enem(y|ies)|elite|weekly)\b/i, "Enemy"],
  [/\b(stygian|abyss|spire|theater|moc|pf|as|aa|endgames?|memory of chaos|pure fiction|apocalyptic|anomaly|deadly assault|shiyu)\b/i, "Challenge"],
  [/\b(primos?|primogems?|jades?|polychromes?|codes?|rewards?|selector|free)\b/i, "Rewards"],
  [/\b(light ?cones?|w-?engines?|weapons?|signature)\b/i, "Weapon"],
  [/\b(relics?|artifacts?|disks?|drives?|sets?)\b/i, "Gear"],
  [/\b(banners?|reruns?|gacha)\b/i, "Banner"],
  [/\b(story|quests?|wq|aq|cutscenes?|plot|patch name)\b/i, "Story"],
  [/\b(events?|mini-?games?|music game)\b/i, "Event"],
  [/\b(maps?|areas?|regions?|murals?|npcs?)\b/i, "World"],
  [/\b(kits?|skills?|sfx|animations?|renders?|skins?|outfits?|characters?|splash|ult(imate)?|eidolons?|constellations?|mindscapes?)\b/i, "Character"],
];
export const kindOf = (words: string): string => KINDS.find(([r]) => r.test(words))?.[1] ?? "Leak";

/** A series is one post and the ones right behind it that have no words of their own. */
const SERIES = 4 * 60_000;

export interface Series { posts: Post[]; sorted: Sorted }
/** Puts posts that belong together in one series. They have to come in the order they were written. */
export function seriesOf(posts: Post[], near: Partial<Record<GameId, string[]>>): Series[] {
  const all: Series[] = [];
  for (const p of posts) {
    const last = all.at(-1), before = last?.posts.at(-1);
    if (last && before && !p.words && p.channel === before.channel && p.of === before.of && Date.parse(p.at) - Date.parse(before.at) <= SERIES) last.posts.push(p);
    else all.push({ posts: [p], sorted: sortPost(p.words, near) });
  }
  return all;
}

const count = (n: number, one: string) => (n === 1 ? `1 ${one}` : `${n} ${one}s`);
const latin = (s: string) => !/[\u3000-\u9fff\uac00-\ud7af\u0400-\u04ff]/.test(s);
/** However they spell it: "(Spolier)". */
const SPOILER = /[（(]?\s*\bspo[il]{2,3}ers?\b\s*[）)]?/i;
const clean = (s: string) => s.replace(SPOILER, "").replace(/#\S+/g, "").replace(/\s+/g, " ").trim();

/** What can be shown right away. Nothing if the words need somebody who can read them first. */
export function shown({ posts, sorted }: Series): Omit<Leaked, "pictures" | "since"> & { game: GameId; series: string[]; spoiler?: true } | undefined {
  const first = posts[0]!, { game, version } = sorted;
  if (!game || !latin(sorted.rest)) return undefined;
  const pictures = posts.reduce((n, p) => n + p.pictures.length, 0), videos = posts.reduce((n, p) => n + p.videos, 0);
  const lines = sorted.rest.split("\n").map(clean).filter(Boolean);
  const what = [videos && count(videos, "video"), pictures > videos && count(pictures - videos, "picture")].filter(Boolean).join(" and ");
  const [head = "", ...more] = lines;
  const long = head.length > 90;
  const name = long ? `${head.slice(0, 80).replace(/\s\S*$/, "")} …` : head || what;
  if (!name) return undefined;
  const id = `${first.channel}/${first.id}`;
  return {
    id, game, name: name[0]!.toUpperCase() + name.slice(1), kind: kindOf(sorted.rest), note: (long ? lines : more).join(" ").slice(0, 600), ...(version && { version }), at: first.at,
    ...(first.of && { by: first.of }), url: `https://t.me/${id}`, ...(videos && { videos }), plain: true, series: posts.map((p) => `${p.channel}/${p.id}`),
    ...(SPOILER.test(sorted.rest) && { spoiler: true as const }),
  };
}
