import { comesBack, duration, nextReset, staminaOf, withCaps } from "./calc";
import { openEvents, withEvents } from "./events";
import { helps } from "./flow";
import { activeAccount, emptyData } from "./state";
import { leftOpen } from "./left";
import { tempoOf } from "./tempo";
import { lastPlay } from "./plays";
import type { AppState } from "./types";

const HOUR = 3_600_000;

export interface Reminder { key: string; game: string; text: string }

/** Everything worth a reminder at this moment. The same thing keeps the same key for as long as it is true. */
export function worthSaying(s: AppState, now: number): Reminder[] {
  const r = s.settings.reminders;
  if (!r.on) return [];
  return [...(r.left ? leftOpen(s, now).filter((x) => !r.muted?.includes(x.packId)) : []), ...Object.values(s.packs).filter((p) => p.enabled && !r.muted?.includes(p.pack.id)).flatMap(({ pack }) => {
    const account = activeAccount(s, pack.id);
    if (!account) return [];
    const offset = (pack.servers.find((x) => x.id === account.server) ?? pack.servers[0]!).utcOffset;
    const d = withEvents(pack, offset, s.data[account.id] ?? emptyData(), s.live?.[pack.id], now);
    const out: Reminder[] = [];
    const say = (key: string, text: string) => out.push({ key: `${account.id}/${key}`, game: pack.name, text });
    const left = (t: number) => duration(t - now);
    // This one is for every account of the game, because it is about accounts others play on.
    if (r.away) for (const a of s.accounts.filter((x) => x.packId === pack.id)) {
      const p = lastPlay(s.data[a.id], now);
      if (p?.play.away && p.ago < HOUR) out.push({ key: `${a.id}/away/${p.play.id}`, game: pack.name, text: `Somebody is probably playing on ${a.name}, and not on this computer. A guess: ${p.play.signs.join(", ")}.` });
    }

    // Nobody wants to be reminded of a game they are taking a rest from.
    if (tempoOf(s, pack.id, now).how === "rest") return out;
    if (r.stamina) for (const def of pack.stamina.filter((x) => !x.after)) {
      const live = staminaOf(withCaps(pack.stamina, d.caps), d.stamina, def.id, now);
      if (!live || !(live.full || live.fullAt - now <= r.hours * HOUR)) continue;
      say(`stamina/${def.id}`, live.full ? `${def.shortName ?? def.name} is full.` : `${def.shortName ?? def.name} is full in ${left(live.fullAt)}.`);
    }
    const daily = pack.resets.find((x) => x.every === "day");
    if (r.daily && daily) {
      const ends = nextReset(daily, offset, now);
      const open = pack.checklist.filter((c) => {
        if (c.reset !== daily.id || helps(pack, offset, d, c.id, now)) return false;
        const at = d.checks[c.id];
        return !(at !== undefined && comesBack(c, pack.resets, offset, at) > now && (d.counts[c.id] ?? c.times ?? 1) >= (c.times ?? 1));
      });
      if (open.length && ends - now <= 3 * HOUR) say(`daily/${ends}`, `${open.length === 1 ? open[0]!.name : `${open.length} daily things`} still open, ${left(ends)} left.`);
    }
    const last = (t: number) => t > now && t - now <= 24 * HOUR;
    if (r.ending) {
      if (!helps(pack, offset, d, "events", now)) for (const e of openEvents(d, now)) if (e.kind !== "login" && last(e.ends)) say(`event/${e.name}`, e.kind === "gift" ? `${e.name}: the ${e.ids.length > 1 ? "first one" : "gift"} goes in ${left(e.ends)}, collect it from the mail.` : `${e.name} ends in ${left(e.ends)}.`);
      for (const t of d.about.trials ?? []) if (t.done < t.of && last(t.ends)) say(`trial/${t.name}`, `${t.name} ends in ${left(t.ends)}, ${t.done} of ${t.of} ${t.unit}.`);
    }
    return out;
  })];
}

/** Whether it is one of the hours in which nothing is said, by this computer's clock. */
export function isQuiet({ quiet }: AppState["settings"]["reminders"], now: number): boolean {
  if (!quiet || quiet.from === quiet.to) return false;
  const h = new Date(now).getHours();
  return quiet.from < quiet.to ? h >= quiet.from && h < quiet.to : h >= quiet.from || h < quiet.to;
}

/** What would be said in the coming day if nobody did anything, each with the moment it is due. */
export function ahead(s: AppState, now: number, hours = 24): (Reminder & { at: number })[] {
  const r = s.settings.reminders, on = { ...s, settings: { ...s.settings, reminders: { ...r, on: true } } };
  const seen = new Set<string>(), out: (Reminder & { at: number })[] = [];
  for (let at = now; at <= now + hours * HOUR; at += HOUR / 2) {
    if (isQuiet(r, at)) continue;
    for (const x of worthSaying(on, at)) if (!seen.has(x.key)) { seen.add(x.key); out.push({ ...x, at }); }
  }
  return out;
}

/** What hasn't been said yet, one message for each game, and what to remember as said. */
export function toSay(s: AppState, now: number): { messages: { title: string; text: string }[]; said: string[] } {
  const all = worthSaying(s, now);
  const old = new Set(s.told ?? []);
  // What comes up in the quiet hours is said afterwards, if it is still true by then.
  if (isQuiet(s.settings.reminders, now)) return { messages: [], said: all.map((r) => r.key).filter((k) => old.has(k)) };
  const fresh = new Map<string, string[]>();
  for (const r of all) if (!old.has(r.key)) fresh.set(r.game, [...(fresh.get(r.game) ?? []), r.text]);
  return { messages: [...fresh].map(([title, text]) => ({ title, text: text.join("\n") })), said: all.map((r) => r.key) };
}
