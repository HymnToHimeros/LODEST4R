import { when } from "../core/days";
import { settle } from "../core/sync/merge";
import { readOf, same, split } from "../core/sync/pieces";
import type { AppState, Clash, GamePack } from "../core/types";
import type { Store } from "../core/host";
import { shelf } from "./account";

// Two devices said something different about the same thing. Here both answers become words, so that the person can choose.

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
/** Says nothing to anybody: when it was written down, where it came from, and names only the program knows. */
const DULL = new Set(["id", "at", "source", "found", "typed", "from", "sheet", "does", "read"]);
const words = (name: string) => name.replace(/([A-Z])/g, " $1").toLowerCase();

function plainly(v: unknown): string {
  if (v == null || v === "") return "Nothing";
  if (typeof v === "number") return v.toLocaleString("en-GB", { maximumFractionDigits: 2 });
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (Array.isArray(v)) return v.length ? v.map(plainly).join(", ") : "Nothing";
  if (isObj(v)) return Object.entries(v).filter(([k, x]) => x != null && !DULL.has(k)).map(([k, x]) => (k === "name" ? String(x) : `${words(k)} ${plainly(x).toLowerCase()}`)).join(", ") || "Something";
  return String(v);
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

/** What a number or a note is called, and how its two answers read. */
function told(pack: GamePack | undefined, kind: string, [field = "", a = "", b = ""]: string[], v: any): { what: string; of: unknown } {
  const banner = pack?.banners.find((x) => x.id === a.split("/")[0]), name = typeof v?.name === "string" && v.name;
  switch (`${kind}/${field}`) {
    case "now/stamina": return { what: pack?.stamina.find((x) => x.id === a)?.name ?? "Stamina", of: v?.now?.value };
    case "now/cap": return { what: `Highest ${pack?.stamina.find((x) => x.id === a)?.name ?? "stamina"}`, of: v?.n };
    case "now/wallet": return { what: pack?.currencies.find((x) => x.id === a)?.name ?? "Savings", of: v?.n };
    case "now/count": return { what: `${pack?.pullWords[1] ?? "Pulls"} since the last hit${banner ? `, ${banner.name}` : ""}`, of: v && { pulls: v.n, ...(v.sure !== undefined && { guaranteed: v.sure }) } };
    case "now/goals": return { what: name ? `Your goal: ${name}` : "A goal", of: v };
    case "now/wants": return { what: a ? `What matters for ${a}` : "What matters in your bag", of: v };
    case "now/wish": return { what: `How many you save for${banner ? `, ${banner.name}` : ""}`, of: v };
    case "now/plan": return { what: "What you save until", of: v };
    case "now/aim": return { what: "Who you save for", of: v };
    case "now/help": return { what: "Who looks after the account", of: v };
    case "now/log": return { what: `What came in, ${a}`, of: v };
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
    const [kind, id] = readOf(c.of), account = s.accounts.find((a) => a.id === id), pack = account && s.packs[account.packId]?.pack, parts = c.key.split("/").map(decodeURIComponent);
    const is = here[c.of]?.[c.key], mine = told(pack, kind, parts, is), other = told(pack, kind, parts, c.other), [x, y] = apart(mine.of, other.of);
    return { id: c.id, what: is == null ? other.what : mine.what, where: [pack?.shortName ?? pack?.name, account && s.accounts.filter((a) => a.packId === account.packId).length > 1 && account.name].filter(Boolean).join(", "), now: x, other: y, when: c.when > 0 ? when(c.when) : "" };
  });
}

/** The person decides. */
export const answer = (store: Store, id: string, take: "this" | "other") => store.join((s) => { const next = settle(s, id, take, shelf); return next === s ? s : { ...next, rev: s.rev + 1 }; });
