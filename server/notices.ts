import type { Gift, Happening, Moment, Pays, Place } from "../app/core/live";
import type { Ask, GameId } from "./source";
import { slug } from "./words";

// What the readers of the games' own notice boards share. The boards answer without a login, as every game asks them before anybody has signed in.
// People write these notices by hand, so nearly everything in them comes in several spellings.

/** What a reader gives back. The server itself writes down when it first heard of something. */
export type Found = Omit<Happening, "since">;
/** The version a board speaks about, and when it runs, as far as the board says. */
export interface Version { name?: string; from?: Moment; until?: Moment }

const SIGNS: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", times: "×", middot: "·", bull: "•" };
const unpacked = (t: string) => t.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (all, k: string) => (k[0] === "#" ? String.fromCodePoint(/^#x/i.test(k) ? parseInt(k.slice(2), 16) : Number(k.slice(1))) : SIGNS[k.toLowerCase()] ?? all));
/** Some boards pack their text twice. */
const open = (html: string) => (/&lt;\/?\w/.test(html) ? unpacked(html) : html);

/** A notice line by line, without its marks. A time with a mark of its own gets the name of its clock in words. */
export const rows = (html: string): string[] =>
  unpacked(open(html)
    .replace(/<t class="t_(lc|gl)"[^>]*>([^<]*)<\/t>/g, (_, clock: string, when: string) => `${when.trim()} (${clock === "lc" ? "server time" : "UTC+8"})`)
    .replace(/<\/(?:p|h\d|li|tr|td|th|div|ul|ol)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, ""))
    .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
export const line = (html: string) => rows(html).join(" ");
export const pictureIn = (html: string) => /<img[^>]+src="(https:\/\/[^"\s]+)"/i.exec(open(html))?.[1];

const OWN = /^https:\/\/(?:act\.hoyoverse\.com|[\w-]+\.kurogames?-global\.com|[\w-]+\.gryphline\.com)\//;
/** The page of an event that takes place on the web. Only the makers' own, and without what the game adds to it about the player. */
export function linkIn(html: string): string | undefined {
  const at = [...unpacked(unpacked(html)).matchAll(/https:\/\/[^\s'"<>)]+/g)].map((m) => m[0]).find((u) => OWN.test(u) && !/\.(?:png|jpe?g|webp|gif)\b|\{/.test(u));
  if (!at) return undefined;
  const u = new URL(at), biz = u.searchParams.get("game_biz");
  return `${u.origin}${u.pathname}${biz ? `?game_biz=${biz}` : ""}`;
}

/** A notice in pieces, by its headings. What stands before the first heading is under "". */
export function pieces(lines: string[], heading: RegExp): Map<string, string[]> {
  const all = new Map<string, string[]>([["", []]]);
  let at = "";
  for (const l of lines) {
    const [, name, rest] = heading.exec(l) ?? [];
    if (name === undefined) { all.get(at)!.push(l); continue; }
    at = name.toLowerCase().trim();
    all.set(at, [...(all.get(at) ?? []), ...(rest?.trim() ? [rest.trim()] : [])]);
  }
  return all;
}
/** The first piece whose heading fits. */
export const under = (p: Map<string, string[]>, heading: RegExp) => [...p].find(([name]) => heading.test(name))?.[1] ?? [];

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const WHEN = /(?:(\d{4})[/-](\d{1,2})[/-](\d{1,2})|\b([A-Z][a-z]{2})[a-z]*\.? (\d{1,2}), (\d{4}))(?:(?: at)? ?(\d{1,2}):(\d{2})(?::\d{2})?)?(?: ?\((server time|(?:UTC|GMT) ?[+-] ?\d+)\))?/gi;
const two = (n: number) => String(n).padStart(2, "0");
/** The same moment everywhere, written down for a clock so many hours ahead of Greenwich. */
export const everywhere = (ms: number): Moment => `${new Date(ms).toISOString().slice(0, 16)}:00Z`;
/** In which order moments come. A game server's own clock counts as Greenwich here, which is close enough for that. */
export const order = (m: Moment) => Date.parse(m.endsWith("Z") ? m : `${m}Z`);

/** All moments in a line, in the order they stand there. Where only the last one names its clock, the others mean the same one. */
export function momentsIn(text: string): Moment[] {
  const all = [...text.matchAll(WHEN)].flatMap((m) => {
    const month = m[4] ? MONTHS.indexOf(m[4].toLowerCase()) + 1 : Number(m[2]);
    return month ? [{ y: Number(m[1] ?? m[6]), mo: month, d: Number(m[3] ?? m[5]), h: Number(m[7] ?? 0), mi: Number(m[8] ?? 0), clock: m[9]?.replace(/ /g, "") }] : [];
  });
  return all.map((t, i) => {
    const clock = t.clock ?? all.slice(i).find((x) => x.clock)?.clock, ahead = /[+-]\d+/.exec(clock ?? "")?.[0];
    return ahead ? everywhere(Date.UTC(t.y, t.mo - 1, t.d, t.h - Number(ahead), t.mi)) : `${t.y}-${two(t.mo)}-${two(t.d)}T${two(t.h)}:${two(t.mi)}`;
  });
}

/** Lines beside the real time: when something is judged, shown afterwards, no longer sold or gets its next part. */
const BESIDE = /judging|announcement period|showcase|preparation|purchas|unlock on|opens? on|speed up|update time|^※/i;
const SINCE = /\bafter\b[^–—~\n]*\bversion\b[^–—~\n]*\bupdate|^\s*version [\d.]+ update|(?:during|throughout) the\b[^–—~\n]*\bversion\b/im;
const TILL = /\bend of (?:the )?version ([\d.]+x?)|\bbefore (?:the )?(?:next )?(?:version )?[\d.]* ?(?:version )?update|\bbefore version [^–—~\n]* ends|(?:during|throughout) the\b[^–—~\n]*\bversion\b|until the next version/i;

/** When something runs, from the lines that say so. */
export function span(lines: string[], v: Version): Pick<Found, "from" | "until" | "ends" | "stays"> & { named?: string } {
  const told = lines.filter((l) => !BESIDE.test(l)), text = told.join("\n");
  const times = told.flatMap(momentsIn).sort((a, b) => order(a) - order(b));
  const since = SINCE.exec(text)?.[0], named = since && /version ([\d.]+\d)/i.exec(since)?.[1];
  const from = since ? (!named || named === v.name ? v.from : undefined) : times[0];
  const start = { ...(from && { from }), ...(named && { named }) };
  if (/\bpermanent|^long-term$/im.test(text)) return { ...start, stays: true };
  const last = since ? times.at(-1) : times.length > 1 ? times.at(-1) : undefined;
  if (last) return { ...start, until: last };
  const till = TILL.exec(text);
  if (!till) return start;
  const now = v.name ?? "this", which = till[1] ?? now;
  return { ...start, ...(which === now && v.until ? { until: v.until } : { ends: which }) };
}

/** What counts toward pulls, as the notices call it: how its name begins, its real name and its id in the game's own file. */
const MONEY: Record<GameId, [string, string][]> = {
  genshin: [["Primogem", "primogems"], ["Intertwined Fate", "intertwined"], ["Acquaint Fate", "acquaint"]],
  "star-rail": [["Stellar Jade", "jade"], ["Star Rail Special Pass", "special-pass"], ["Star Rail Pass", "pass"]],
  zenless: [["Polychrome", "polychromes"], ["Encrypted Master Tape", "encrypted-tapes"], ["Master Tape", "master-tapes"], ["Boopon", "boopons"]],
  "wuthering-waves": [["Astrite", "astrite"], ["Radiant Tide", "radiant"], ["Forging Tide", "forging"], ["Lustrous Tide", "lustrous"]],
  endfield: [["Oroberyl", "oroberyl"], ["Chartered HH Permit", "chartered-permit"], ["Basic HH Permit", "basic-permit"], ["New Horizons HH Permit", "new-permit"], ["Arsenal Ticket", "arsenal"]],
  "silver-palace": [["Reactor Crystal", "crystals"], ["Judgement Shot", "judgement"], ["Deduction Shot", "deduction"], ["Simulation Shot", "simulation"]],
};
/** One or many: "Passes" and "Pass", "Polychromes" and "Polychrome", "Marks of Honor" and "Mark of Honor" are the same. */
const root = (name: string) => name.normalize("NFKC").toLowerCase().replace(/(?:e?s|e)+\b/g, "");
/** One gift under its real name. */
export function gift(game: GameId, name: string, amount: number): Gift {
  const [real, currency] = MONEY[game].find(([n]) => root(name) === root(n)) ?? [];
  return { name: real ?? name, amount, ...(currency && { currency }) };
}

const COUNTED = /(\[[^\]]+\]|[\p{Lu}\d][\p{L}\d'’.&-]*:?(?: (?:[\p{Lu}\dⅠ-Ⅻ][\p{L}\d'’.&-]*:?|of|the|in|to|for|at|on|from|by|a|an|-|–))*)(?: \([^)]*\))? ?[×x*] ?(\d[\d,]*)/gu;
const VERBS = /^(?:Receive|Obtain|Claim|Get|Earn|Win|Collect|Day \d+|(?:\w+ )*(?:Compensation|Rewards?)):? (?=[\p{Lu}[])/u;
/** Where a sentence comes to what there is to get. "To earn" only counts where no "including" follows. */
const GETS = [/\b(?:includ(?:e|es|ing)|such as)\b:?/i, /\bto (?:earn|receive|claim|obtain|get)\b|\brewards?:/i];
/** "Primogems ×400, Mora ×20,000" or "[Oroberyl]×500". With `loose`, names in brackets without a number count too, where the sentence speaks of rewards: there is some of it, but nobody says how much. */
export function giftsIn(game: GameId, text: string, loose = false): Gift[] {
  const found = [...text.matchAll(COUNTED)].map((m) => gift(game, m[1]!.replace(/^\[|\]$/g, "").replace(VERBS, "").trim(), Number(m[2]!.replaceAll(",", ""))));
  const told = loose ? text.split(/(?<=[.!])\s/).flatMap((s) => { const at = GETS.map((g) => g.exec(s)).find(Boolean); return at ? [s.slice(at.index + at[0].length)] : []; }) : [];
  // Tokens that are only there to be spent in the event itself are no gift.
  const token = (name: string) => text.includes(`spend [${name}]`) || text.includes(`[${name}] can be spent`);
  const named = told.flatMap((s) => [...s.matchAll(/(operator )?\[([^\]]+)\](?! ?[×x*] ?\d)/g)].filter((m) => !token(m[2]!)).map((m) => gift(game, m[2]!, m[1] ? 1 : 0)));
  return agree(found, named) ?? [];
}

/** Everything of a list that names some things more than once, such as the seven days of a login. */
export function addUp(gifts: Gift[]): Gift[] | undefined {
  const by = new Map<string, Gift>();
  for (const g of gifts) { const had = by.get(g.name); by.set(g.name, had ? { ...had, amount: had.amount + g.amount } : g); }
  return agree([...by.values()]);
}
/** Rewards that are told day by day ("Day 1", and below it what there is) or stage by stage ("First stage: ..."). Everything together, and each part by itself. */
export function inParts(game: GameId, lines: string[]): Pick<Found, "gives" | "parts"> {
  const parts: { name: string; gives: Gift[] }[] = [];
  let day = "";
  for (const l of lines) {
    const only = /^(?:Login )?(Day \d+)\b[:：]?(.*)$/i.exec(l), [, stage, rest] = /^((?:(?! ?[x×*] ?\d)[^:]){3,60}): (.+)$/.exec(l) ?? [];
    if (only) day = only[1]!;
    const gives = giftsIn(game, only ? only[2]! : stage && !day ? rest! : l);
    if (gives.length) parts.push({ name: day || stage || "", gives });
  }
  const gives = addUp(parts.flatMap((p) => p.gives));
  return tidy({ gives, parts: parts.length > 1 && parts.every((p) => p.name) ? parts : undefined });
}

const SOMEBODY = /(?:obtain|claim|receive|invite|get) (?:the |a |an )?(?:(?:limited|new|S-Rank|A-Rank|[45]-star|collaboration|Agent|character|Resonator) )*"?(?:[^"]+" )?([\p{Lu}][\p{L}'’.•-]*(?: [\p{Lu}•][\p{L}'’.•-]*)*)(?= \(| and receive|[!.])/u;
/** Somebody who joins for free: "invite “Swift-Striding Hound” Alyosha (Electro)". Only asked where the words speak of a character. */
export function joins(text: string): Gift[] {
  const name = /\b(?:agent|character|resonator|operator|invite)\b/i.test(text) ? SOMEBODY.exec(text)?.[1] : undefined;
  return name ? [{ name, amount: 1 }] : [];
}
/** What counts toward pulls and is only mentioned: "complete them to obtain Polychromes and more". */
export const mentioned = (game: GameId, text: string): Gift[] => MONEY[game].filter(([n]) => new RegExp(`\\b(?:obtain|earn|receive|claim|get|rewards?)\\b[^.!]*\\b${n.replace(/e?s$/, "")}`, "i").test(text)).map(([name, currency]) => ({ name, amount: 0, currency }));

/** Puts together what several places say about the same gifts. The first one that names an amount is right, and what counts toward pulls stands in front. */
export function agree(...all: (Gift[] | undefined)[]): Gift[] | undefined {
  const by = new Map<string, Gift>();
  for (const g of all.flatMap((l) => l ?? [])) {
    const key = root(g.name), had = by.get(key), name = had && had.name.length < g.name.length ? had.name : g.name;
    if (!had) by.set(key, g);
    else by.set(key, { ...(!had.amount && g.amount ? g : had), name });
  }
  return by.size ? [...by.values()].sort((a, b) => Number(!!b.currency) - Number(!!a.currency)) : undefined;
}

/** So much of a text as fits, in whole sentences. Greetings and footnotes are left out. */
export function short(lines: string[], most = 280): string | undefined {
  const text = lines.filter((l) => !/^(?:※|\*|dear )|^[A-Z][\w ]{2,30}:$/i.test(l)).map((l) => l.replace(/^(?:[●•·○◆■▼>\s-]+|\(?\d+[.)] ?)+/, "").replace(/^and (.)/i, (_, c: string) => c.toUpperCase()).replace(/\[([^\]]+)\]/g, "$1")).filter(Boolean).map((l) => (/[.!?…:;,](?:["”)\]])?$/.test(l) ? l : `${l}.`)).join(" ");
  if (text.length <= most) return text || undefined;
  const cut = text.slice(0, most), end = Math.max(...[". ", "! ", "? ", ".” ", '." '].map((s) => { const at = cut.lastIndexOf(s); return at < 0 ? -1 : at + s.length - 1; }));
  return end > most / 3 ? cut.slice(0, end).trim() : `${cut.slice(0, cut.lastIndexOf(" "))} …`;
}

/** A name without the quotes or brackets around it. */
export const nameOf = (text: string) => { const t = text.replace(/\\n|\s+/g, " ").trim(), inner = /^(?:["“](.+)["”]|\[(.+)\])$/.exec(t), n = inner?.[1] ?? inner?.[2]; return n && !/["“”\][]/.test(n) ? n : t; };
/** Stays the same however often it is read: the name, and the version or the day it began with. */
export const idOf = (name: string, when: { from?: Moment; named?: string }) => [slug(name), when.named?.replaceAll(".", "-") ?? when.from?.slice(0, 10)].filter(Boolean).join("-");

/** What kind of thing a notice speaks about, by its words. */
export const kindOf = (name: string, text: string): Found["kind"] =>
  /battle pass|nameless honor|city fund|podcast|protocol pass/i.test(name) ? "pass"
    : /\bweb(?:site|page)? event\b|event page below|click to (?:take part|go)/i.test(text) ? "web"
      : /\blog(?:ging)? ?in\b(?! within)[^.]{0,60}\b(?:\d+|three|five|seven)[ -]days?\b|\b\d+-day (?:login|sign-in)|sign-in event|\blog in(?:to the game)? every day\b/i.test(`${name}. ${text}`) ? "login" : "event";

/** What is over for more than a day is of no use to anybody. */
export const running = (now: number) => (f: Found) => !f.until || order(f.until) > now - 86_400_000;

/** Throws away what is empty, so that nothing overwrites what another place knows. */
export const tidy = <T extends object>(x: T): T => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined && v !== "" && !(Array.isArray(v) && !v.length))) as T;

const OPEN = "https://hydvptmlrpbrufzwyxss.supabase.co/storage/v1/object/public/open";
/** The game's own tables as Claude read them for this version, by name. They know every single gift, but not when something runs. Without them it goes on. */
export async function tablesOf(ask: Ask, game: GameId): Promise<Map<string, Pays>> {
  try { return new Map((JSON.parse(await ask(`${OPEN}/lists/${game}-events.json`)) as Pays[]).map((p) => [slug(p.name), p])); } catch { return new Map(); }
}
export const board = (name: string, url: string): Place => ({ name, url });
