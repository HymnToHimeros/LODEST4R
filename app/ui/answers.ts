import { when } from "../core/days";
import { said } from "../core/said";
import { settle } from "../core/sync/merge";
import { readOf, same, split } from "../core/sync/pieces";
import type { AppState, Clash, GamePack } from "../core/types";
import type { Store } from "../core/host";
import { shelf } from "./account";

// Two devices said something different about the same thing. Here both answers become words, so that the person can choose.

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
/** Says nothing to anybody: when it was written down, where it came from, and names only the program knows. */
const DULL = new Set(["id", "at", "source", "found", "typed", "from", "sheet", "does", "read", "packId", "accountId"]);
const words = (name: string) => name.replace(/([A-Z])/g, " $1").toLowerCase();

/** `inside` a list of things, where a Yes stands in the middle of a line. */
function plainly(v: unknown, inside = false): string {
  const word = (w: string) => (inside ? w.toLowerCase() : w), list = (l: string[]) => l.filter(Boolean).join(", ");
  if (v == null || v === "") return word("Nothing");
  // No number a person types is this large. It is a moment.
  if (typeof v === "number") return v > 1e12 ? when(v) : v.toLocaleString("en-GB", { maximumFractionDigits: 2 });
  if (typeof v === "boolean") return word(v ? "Yes" : "No");
  if (typeof v === "string") return /^\d{4}-\d\d-\d\d$/.test(v) ? said(`${v}T12:00`, { day: "numeric", month: "long", year: "numeric" }) : v;
  // A name with its number, such as "HP 4,780", belongs together. What comes after it only counts.
  if (Array.isArray(v)) return typeof v[0] === "string" && /^[\d.,%]+$/.test(String(v[1])) ? `${v[0]} ${v[1]}` : list(v.map((x) => plainly(x, inside))) || word("Nothing");
  return list(Object.entries(v).filter(([k, x]) => x != null && !DULL.has(k)).map(([k, x]) => (k === "name" ? String(x) : `${words(k)} ${plainly(x, true)}`))) || word("Something");
}
/** Only what makes the two different, because the rest helps nobody to choose. */
function apart(a: unknown, b: unknown): [string, string] {
  if (isObj(a) && isObj(b)) {
    const pick = (o: Obj, other: Obj) => Object.fromEntries(Object.entries({ ...Object.fromEntries(Object.keys(other).map((k) => [k, null])), ...o }).filter(([k, v]) => !DULL.has(k) && !same(v, other[k])).map(([k, v]) => [k, v ?? "nothing"]));
    const [x, y] = [pick(a, b), pick(b, a)];
    if (Object.keys(x).length) return [plainly(x), plainly(y)];
  }
  return [plainly(a), plainly(b)];
}

const first = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** What somebody typed or the game calls it. What only the program calls it has no large letter and no space. */
const called = (key: string) => { const name = key.slice(key.indexOf("/") + 1); return /^[a-z0-9-]*$/.test(name) ? "" : name; };

/** What a number or a note is called, and how its two answers read. */
function told(pack: GamePack | undefined, kind: string, [field = "", a = "", b = ""]: string[], v: any): { what: string; of: unknown } {
  const banner = pack?.banners.find((x) => x.id === a.split("/")[0]), name = typeof v?.name === "string" && v.name, money = (id: string) => pack?.currencies.find((x) => x.id === id)?.name;
  switch (`${kind}/${field}`) {
    case "now/stamina": return { what: pack?.stamina.find((x) => x.id === a)?.name ?? "Stamina", of: v?.now?.value };
    case "now/cap": return { what: `Highest ${pack?.stamina.find((x) => x.id === a)?.name ?? "stamina"}`, of: v?.n };
    case "now/wallet": return { what: money(a) ?? "Savings", of: v?.n };
    case "now/count": return { what: `${first(pack?.pullWords[1] ?? "pulls")} since the last hit${banner ? `, ${banner.name}` : ""}`, of: v && { pulls: v.n, guaranteed: v.sure ?? false } };
    case "now/goals": return { what: name ? `Your goal: ${name}` : "A goal", of: v };
    case "now/wants": return { what: a ? `What matters for ${a}` : "What matters in your bag", of: v };
    case "now/wish": return { what: `How many you save for${banner ? `, ${banner.name}` : ""}`, of: v };
    case "now/plan": return { what: "What you save until", of: v };
    case "now/aim": return { what: "Who you save for", of: v };
    case "now/help": return { what: "Who looks after the account", of: v };
    case "now/log": return { what: `What came in, ${said(`${a}-15`, { month: "long", year: "numeric" }) || a}`, of: Array.isArray(v) ? v.map((x) => [money(x.currency) ?? x.name ?? first(x.currency), plainly(x.amount)]) : v };
    case "self/account": return b === "uid" ? { what: "Its UID", of: v } : { what: b === "name" ? "The name of an account" : "An account", of: v };
    case "now/own": return a.startsWith("event/") ? { what: `Event: ${first(a.slice(6).replace(/-/g, " "))}`, of: v > 0 ? "Done" : "Not done" } : a.startsWith("reward/") ? { what: "A reward you ticked off", of: v > 0 ? "Got it" : "Not yet" } : a.startsWith("codes/") ? { what: `Gift code ${a.slice(6)}`, of: v == null ? v : v > 0 ? "Used" : "Not used" } : { what: called(a) || "A number you typed in", of: v };
    case "now/typedPieces": return { what: "A piece you typed in", of: v };
    case "map/own": return { what: name ? `Your mark on the map: ${name}` : "A mark on the map", of: v };
    case "journal/journal": return { what: "An evening in your journal", of: v };
    default: return { what: name || (kind === "now" ? "A number you typed in" : b || a || "Something you typed in"), of: v };
  }
}

export interface Answers { id: string; what: string; /** The game and the account it is about. */ where: string; now: string; other: string; /** When the other one was typed. */ when: string }

export function answersOf(s: AppState): Answers[] {
  if (!s.clashes?.length) return [];
  const here = split(s, shelf);
  return [...s.clashes].sort((a, b) => b.at - a.at).map((c: Clash) => {
    const [kind, its] = readOf(c.of), parts = c.key.split("/").map(decodeURIComponent), id = kind === "self" && parts[0] === "account" ? parts[1] : its;
    const account = s.accounts.find((a) => a.id === id), pack = account && s.packs[account.packId]?.pack;
    const is = here[c.of]?.[c.key], mine = told(pack, kind, parts, is), other = told(pack, kind, parts, c.other), [x, y] = apart(mine.of, other.of);
    return { id: c.id, what: is == null ? other.what : mine.what, where: [pack?.shortName ?? pack?.name, account && s.accounts.filter((a) => a.packId === account.packId).length > 1 && account.name].filter(Boolean).join(", "), now: x, other: y, when: c.when > 0 ? when(c.when) : "" };
  });
}

/** The person decides. */
export const answer = (store: Store, id: string, take: "this" | "other") => store.join((s) => { const next = settle(s, id, take, shelf); return next === s ? s : { ...next, rev: s.rev + 1 }; });
