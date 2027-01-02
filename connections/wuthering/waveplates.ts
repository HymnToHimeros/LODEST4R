import type { Connection, Job, Reading } from "../../app/core/connection";
import { base, login } from "./kuro";

/**
 * The day's activity. The numbers are from the last save, so a full one may still be yesterday's: it only counts once it was seen to rise.
 * One that isn't full is always right, because whoever hasn't played today hasn't done it either.
 * Field names as written down on https://blog.3irun.moe/2025/11/10/wuwa_api_document/, read on 28 December 2026.
 */
export function readActivity(b: Record<string, unknown>, memo: Job["memo"]): NonNullable<Reading["done"]> {
  const have = b.Liveness, of = b.LivenessMaxCount, last = memo.get("activity");
  if (typeof have !== "number" || typeof of !== "number" || of <= 0) return [];
  memo.set("activity", String(have));
  if (have < of) return [{ itemId: "activity", count: 0 }];
  return last !== undefined && Number(last) < of ? [{ itemId: "activity", count: 1 }] : [];
}
export const readWho = (b: Record<string, unknown>): Reading["who"] => ({
  ...(b.Id ? { uid: String(b.Id) } : {}), ...(typeof b.Name === "string" && b.Name && { name: b.Name }), ...(typeof b.Level === "number" && b.Level > 0 && { level: b.Level }),
});

/** Kuro's numbers are from the game's last save, so they can be some minutes old while the game runs. */
export function readBase(b: Record<string, unknown>, seconds: { waveplates: number; crystals: number }, now: number): Reading {
  const one = (staminaId: keyof typeof seconds, name: string) => {
    const value = Number(b[name] ?? NaN), cap = Number(b[`Max${name}`] ?? NaN), full = Number(b[`${name}RecoverTime`] ?? 0);
    if (!Number.isFinite(value)) return [];
    // Working back from the full time keeps the minutes until the next point right.
    const filling = value < cap && full > now;
    return [{ staminaId, value, at: filling ? Math.min(now, full - (cap - value) * seconds[staminaId] * 1000) : now }];
  };
  const stamina = [...one("waveplates", "Energy"), ...one("crystals", "StoreEnergy")];
  if (stamina[0]?.staminaId !== "waveplates") throw new Error("Kuro sent no Waveplates.");
  const number = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : undefined);
  const chests = Object.values((b.Boxes ?? {}) as object).reduce((n: number, x) => n + (number(x) ?? 0), 0);
  const marks = Object.fromEntries(Object.entries({ "played on another day": number(b.ActiveDays), "did a daily activity": number(b.Liveness), "opened a chest": chests || undefined }).flatMap(([sign, n]) => (n === undefined ? [] : [[sign, n]])));
  return { stamina, ...(Object.keys(marks).length > 0 && { about: { marks } }) };
}

export const waveplates: Connection = {
  id: "wuthering-waveplates",
  login,
  everyMinutes: 60,
  async run(job) {
    const { base: b, server } = await base(job);
    const seconds = (id: string) => job.pack.stamina.find((s) => s.id === id)!.secondsPerPoint;
    return { ...readBase(b, { waveplates: seconds("waveplates"), crystals: seconds("crystals") }, Date.now()), who: readWho(b), done: readActivity(b, job.memo), ...(server && { server }) };
  },
};
