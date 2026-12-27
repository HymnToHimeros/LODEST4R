import type { Connection, Reading } from "../../app/core/connection";
import { get, login, stamped, trouble } from "./site";

// What HoYoLAB knows about Genshin Impact, turned into the names used in games/genshin.

const REGIONS: Record<string, string> = { europe: "os_euro", america: "os_usa", asia: "os_asia", "tw-hk-mo": "os_cht" };
const CHECK_IN = "https://sg-hk4e-api.hoyolab.com/event/sol";
const ACT = "act_id=e202102251931481&lang=en-us";
const FROM_SITE = { "x-rpc-signgame": "hk4e", referer: "https://act.hoyolab.com/" };

interface Notes {
  current_resin: number;
  max_resin: number;
  /** Seconds until full, as text. */
  resin_recovery_time: string;
  finished_task_num: number;
  total_task_num: number;
  is_extra_task_reward_received: boolean;
  remain_resin_discount_num: number;
  resin_discount_num_limit: number;
}

export function read(n: Notes, secondsPerPoint: number, now: number): Reading {
  const full = Number(n.resin_recovery_time) * 1000;
  // Working back from the full time keeps the minutes until the next point right.
  const at = n.current_resin >= n.max_resin || !Number.isFinite(full) ? now : Math.min(now, now + full - (n.max_resin - n.current_resin) * secondsPerPoint * 1000);
  const done: NonNullable<Reading["done"]> = [];
  if (n.is_extra_task_reward_received) done.push({ itemId: "commissions", count: 1 });
  const bosses = n.resin_discount_num_limit - n.remain_resin_discount_num;
  if (bosses > 0) done.push({ itemId: "bosses", count: bosses });
  return { stamina: [{ staminaId: "resin", value: n.current_resin, at }], done };
}

const notes: Connection = {
  id: "hoyolab-notes",
  login,
  everyMinutes: 10,
  async run(pack, server, ask) {
    const region = REGIONS[server];
    const roles = await get<{ list: { game_uid: string; region: string }[] }>(ask, { method: "GET", url: "https://api-os-takumi.mihoyo.com/binding/api/getUserGameRolesByCookie?game_biz=hk4e_global", headers: stamped() });
    const role = roles.data?.list?.find((r) => r.region === region);
    if (!role) throw new Error("This HoYoLAB login has no Genshin account on the server you picked. Check the server under the game's name.");
    const answer = await get<Notes>(ask, { method: "GET", url: `https://sg-public-api.hoyolab.com/event/game_record/genshin/api/dailyNote?role_id=${encodeURIComponent(role.game_uid)}&server=${region}`, headers: stamped() });
    if (!answer.data || typeof answer.data.current_resin !== "number") throw new Error("HoYoLAB sent no Resin number.");
    return read(answer.data, pack.stamina.find((s) => s.id === "resin")?.secondsPerPoint ?? 480, Date.now());
  },
};

const ALREADY = -5003;

const checkIn: Connection = {
  id: "hoyolab-check-in",
  login,
  everyMinutes: 60,
  untilDone: "check-in",
  async run(_pack, _server, ask) {
    const done: Reading = { done: [{ itemId: "check-in", count: 1 }] };
    const info = await get<{ is_sign: boolean }>(ask, { method: "GET", url: `${CHECK_IN}/info?${ACT}`, headers: FROM_SITE });
    if (info.data?.is_sign) return done;
    const signed = await get<{ gt_result?: { is_risk?: boolean; risk_code?: number } }>(ask, { method: "POST", url: `${CHECK_IN}/sign?${ACT}`, headers: FROM_SITE }, [0, ALREADY]);
    // It can say "fine" while holding the check-in back for a human check.
    if (signed.data?.gt_result?.is_risk) throw trouble(1034);
    return done;
  },
};

export default [notes, checkIn];
