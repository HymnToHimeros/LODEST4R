import type { Connection, LoginPlan } from "../../app/core/connection";
import type { Earned } from "../../app/core/types";
import { site as genshin } from "./genshin";
import { account, get, maybe, mine, stamped, type Site } from "./site";
import { site as starRail } from "./star-rail";
import { site as zenless } from "./zenless";

// What came in each month, from the record every one of these games keeps on HoYoLAB: Traveler's Diary, Trailblaze Monthly Calendar and Inter-Knot Monthly Report.
// Addresses and shapes follow genshin.py 1.7.32 (MIT), read on 28 December 2026. HoYoLAB remembers only the last few months, so LODEST4R keeps what it once read.

const pad = (n: number) => String(n).padStart(2, "0");
const key = (y: number, m: number) => `${y}-${pad(m)}`;

interface Part { action?: string; action_name?: string; num: number }
export interface GenshinMonth { data_month?: number; optional_month?: number[]; month_data?: { current_primogems?: number; group_by?: Part[] | null } | null }
export interface StarRailMonth { data_month?: string | number; optional_month?: (string | number)[]; month_data?: { current_hcoin?: number; current_rails_pass?: number; group_by?: Part[] | null } | null }
export interface ZenlessMonth { data_month?: string; optional_month?: string[]; month_data?: { list?: { data_type: string; count: number; data_name?: string }[] | null; income_components?: Part[] | null } | null }

const parts = (list?: Part[] | null): [string, number][] => (list ?? []).filter((p) => p.num > 0).map((p) => [p.action_name || p.action || "Other", p.num]);

export const readGenshin = (d: GenshinMonth): Earned[] =>
  typeof d.month_data?.current_primogems === "number" ? [{ currency: "primogems", amount: d.month_data.current_primogems, parts: parts(d.month_data.group_by) }] : [];

export const readStarRail = (d: StarRailMonth): Earned[] => {
  const m = d.month_data;
  if (typeof m?.current_hcoin !== "number") return [];
  // It counts both kinds of passes together.
  return [{ currency: "jade", amount: m.current_hcoin, parts: parts(m.group_by) }, ...(m.current_rails_pass ? [{ currency: "special-pass", amount: m.current_rails_pass, name: "Passes of both kinds" }] : [])];
};

const SOURCES: Record<string, string> = {
  daily_activity_rewards: "Daily activity", growth_rewards: "Development", shiyu_rewards: "Shiyu Defense", mail_rewards: "Mail", hollow_rewards: "Hollow Zero", event_rewards: "Events", other_rewards: "Other",
};
export const readZenless = (d: ZenlessMonth): Earned[] => {
  const of = (type: string) => d.month_data?.list?.find((x) => x.data_type === type);
  const [money, tapes] = [of("PolychromesData"), of("MatserTapeData")];
  if (!money) return [];
  return [
    { currency: "polychromes", amount: money.count, parts: parts(d.month_data?.income_components).map(([n, x]) => [SOURCES[n] ?? n, x]) },
    ...(tapes?.count ? [{ currency: "encrypted-tapes", amount: tapes.count, name: tapes.data_name || "Master Tapes of both kinds" }] : []),
  ];
};

/** `month` is written as 202612. Genshin only wants the number of the month, and its record never goes back a whole year. */
const diary = <T extends { optional_month?: (string | number)[] }>(id: string, site: Site, url: string, short: boolean, read: (d: T) => Earned[], login: LoginPlan = site.login): Connection => ({
  id,
  login,
  everyMinutes: 360,
  async run({ uid, others, server, ask, pause }) {
    const { role, moved } = await mine(site, ask, server, uid, others);
    const look = (month: string) => get<T>(ask, { method: "GET", url: `${url}?${new URLSearchParams({ uid: role.game_uid, region: role.region, month, lang: "en-us" })}`, headers: stamped() });
    // HoYoLAB's months follow the clock in China.
    const today = new Date(Date.now() + 8 * 3_600_000);
    const [year, now] = [today.getUTCFullYear(), today.getUTCMonth() + 1];
    const earned: Record<string, Earned[]> = {};
    const first = (await look(short ? String(now) : `${year}${pad(now)}`)).data;
    if (!first) throw new Error("HoYoLAB sent no record of this month.");
    const keep = (month: string, d: T) => { const got = read(d); if (got.length) earned[month] = got; };
    keep(key(year, now), first);
    for (const m of first.optional_month ?? []) {
      const text = String(m);
      const month = short || text.length < 6 ? key(Number(m) > now ? year - 1 : year, Number(m)) : key(Number(text.slice(0, 4)), Number(text.slice(4)));
      if (earned[month] || month === key(year, now)) continue;
      await pause(400);
      const d = await maybe(look(text));
      if (d) keep(month, d);
    }
    return { earned, ...moved };
  },
});

export default [
  diary<GenshinMonth>("hoyolab-diary", genshin, "https://sg-hk4e-api.hoyolab.com/event/ysledgeros/month_info", true, readGenshin),
  diary<StarRailMonth>("star-rail-diary", starRail, "https://sg-public-api.hoyolab.com/event/srledger/month_info", false, readStarRail,
    // Unlike the other two, Star Rail's record wants the account part of the login (seen in genshin.py and its issue 151).
    account(starRail, "hoyolab-record", ["sg-public-api.hoyolab.com"])),
  diary<ZenlessMonth>("zenless-diary", zenless, "https://sg-public-api.hoyolab.com/event/nap_ledger/month_info", false, readZenless),
];
