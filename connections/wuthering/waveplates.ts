import type { Connection, Reading } from "../../app/core/connection";
import { base, login } from "./kuro";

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
  everyMinutes: 15,
  async run(job) {
    const { base: b, server } = await base(job);
    const seconds = (id: string) => job.pack.stamina.find((s) => s.id === id)!.secondsPerPoint;
    return { ...readBase(b, { waveplates: seconds("waveplates"), crystals: seconds("crystals") }, Date.now()), ...(server && { server }) };
  },
};
