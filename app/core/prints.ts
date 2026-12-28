import { plainName } from "./state";
import type { CodeRule, Machine } from "./types";

// A blueprint is kept as it was typed: its codes and what it needs are plain text, one thing on each line.

/** One thing to place. A count of 0 means that nobody said how many. */
export interface Part { name: string; count: number }

/** Reads "4 Refining Unit", "Refining Unit x4" or just "Refining Unit", one on each line or between commas. */
export function readParts(text: string): Part[] {
  const parts = new Map<string, Part>();
  for (const line of text.split(/[\n,;]+/)) {
    const [, first, after] = /^\s*(\d{1,4})\s*[x×]?\s+(.+?)\s*$/i.exec(line) ?? [];
    const [, before, last] = /^\s*(.+?)\s*(?:\s[x×]\s*|:\s*)(\d{1,4})\s*$/i.exec(line) ?? [];
    const name = (after ?? before ?? line).trim();
    const key = plainName(name);
    if (!key) continue;
    const count = Number(first ?? last ?? 0);
    const had = parts.get(key);
    parts.set(key, had ? { ...had, count: had.count + count } : { name, count });
  }
  return [...parts.values()];
}
export const writeParts = (parts: Part[]) => parts.map((p) => (p.count ? `${p.count} ${p.name}` : p.name)).join("\n");

/** Several codes can belong together, one for each part of a big layout. A whole chat message may be pasted: if the game's codes are in it, only they count. */
export function readCodes(text: string, rule?: CodeRule): string[] {
  const words = text.split(/[\s,;|/]+/).map((x) => x.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "")).filter((x) => x.length >= 4);
  const begins = rule ? [rule.starts, ...(rule.others ?? []).map((o) => o.starts)] : [];
  const sure = words.filter((x) => x.length >= 10 && begins.some((b) => x.startsWith(b)));
  return [...new Set(sure.length ? sure : words)];
}

/** What looks wrong about a code. Only a hint, because the game alone knows whether a code is good. */
export function codeTrouble(code: string, rule?: CodeRule): string | undefined {
  if (!rule) return undefined;
  if (/[^A-Za-z0-9]/.test(code)) return "There is a sign in it that is neither a letter nor a number.";
  if (code.startsWith(rule.starts)) return undefined;
  const other = rule.others?.find((o) => code.startsWith(o.starts));
  return other?.note ?? `Codes usually start with ${rule.starts}. Look again at the letter O and the number 0.`;
}

/** The power everything on the list draws, if each count and each machine is known. */
export function powerOf(parts: Part[], machines: Machine[] = []): number | undefined {
  let sum = 0;
  for (const p of parts) {
    const m = machines.find((x) => plainName(x.name) === plainName(p.name));
    if (!m || !p.count) return undefined;
    sum += m.power * p.count;
  }
  return parts.length ? sum : undefined;
}

/** What a website where players share blueprints says about one of them. */
export interface FoundPrint { id: string; name: string; codes: string[]; server: string; region: string; size?: [number, number]; makes: string[]; machines: string[]; by: string; link: string; pic?: string; small?: string; likes: number; changed: string }
export interface PrintSource {
  packId: string;
  /** The website's name, shown wherever something of it is shown, and its address. */
  site: string;
  home: string;
  /** Where it is asked, so the person knows who hears about it. */
  hosts: string[];
  /** What can be looked for. */
  things(get: Get): Promise<{ id: string; name: string }[]>;
  /** The most liked ones that make this thing, for one of the game's servers. */
  find(get: Get, thing: string, server: string): Promise<{ total: number; found: FoundPrint[] }>;
}
/** A public list from the web, or the copy on this PC if it is younger than `days`. */
export type Get = (name: string, url: string, days: number) => Promise<string>;
