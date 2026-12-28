import type { About } from "../../app/core/types";

// Banners and events of Wuthering Waves, from tide-tracker-data by ethanxiang6 (CC BY-SA 3.0), which is filled from the Wuthering Waves Wiki.
// Nothing of it is kept in LODEST4R.

export const HOST = "raw.githubusercontent.com";
export const SCHEDULE = `https://${HOST}/ethanxiang6/tide-tracker-data/main/schedule.json`;

/** Its list also holds leaks and guesses. Only what the game itself announced is used. */
const KNOWN = "CONFIRMED";
interface Banner { type: string; featured?: string | null; start?: string | null; end?: string | null; status: string }
export interface Schedule { banners?: Banner[]; events?: { name: string; start?: string | null; end?: string | null; status: string }[] }

/** Times without a zone are the Asian server's day. */
const moment = (t?: string | null) => (t ? Date.parse(t.includes("T") ? t : `${t}T00:00:00+08:00`) : NaN);
const running = (s: Schedule, type: string, at: number) => (s.banners ?? []).filter((b) => b.status === KNOWN && b.type === type && b.featured && moment(b.start) <= at && at < moment(b.end));

/** Who was featured on a day, or nothing if the list doesn't say. */
export const featuredOn = (s: Schedule, type: "CHARACTER" | "WEAPON", at: number) => running(s, type, at).map((b) => b.featured!);

/** Whether the list knows this name as a featured one at any time, leaks included. Such a prize is never a lost chance. */
export const everFeatured = (s: Schedule, name: string) => (s.banners ?? []).some((b) => b.featured === name);

export function readSchedule(s: Schedule, now: number): Pick<About, "running" | "events"> {
  const row = (type: string, name: string) => {
    const ends = new Map<number, string[]>();
    for (const b of running(s, type, now)) ends.set(moment(b.end), [...(ends.get(moment(b.end)) ?? []), b.featured!]);
    return [...ends].map(([at, prizes]) => ({ name, ends: at, prizes: [...new Set(prizes)] }));
  };
  return {
    running: [...row("CHARACTER", "Resonator"), ...row("WEAPON", "Weapon")],
    events: (s.events ?? []).filter((e) => e.status === KNOWN && moment(e.start) <= now && moment(e.end) > now).map((e) => ({ name: e.name, ends: moment(e.end), done: false })),
  };
}
