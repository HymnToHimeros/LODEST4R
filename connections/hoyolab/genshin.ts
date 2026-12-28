import type { Connection, Reading } from "../../app/core/connection";
import { checkInFor, cleared, get, readMarks, historyFor, loginFor, mine, NOTES_OFF, stamped, switchNotesOn, trouble, type Site } from "./site";
import type { About, Owned } from "../../app/core/types";

// What HoYoLAB knows about Genshin Impact, turned into the names used in games/genshin.

// Asks people to sign in straight away. Signed in, it is the page with the Real-Time Notes switch.
const login = loginFor("https://act.hoyolab.com/app/community-game-records-sea/index.html#/ys/set", ["sg-public-api.hoyolab.com", "sg-hk4e-api.hoyolab.com"]);
export const site: Site = {
  name: "Genshin", biz: "hk4e_global", login,
  regions: { europe: "os_euro", america: "os_usa", asia: "os_asia", "tw-hk-mo": "os_cht" },
};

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
  /** Empty until somebody is sent out. */
  expeditions?: { remained_time: string }[];
  /** Left out of the answer by accounts that don't have it yet. */
  transformer?: { obtained: boolean; recovery_time?: { Day: number; Hour: number; Minute: number; Second: number; reached: boolean } };
  max_home_coin?: number;
  home_coin_recovery_time?: string;
}

export function read(n: Notes, secondsPerPoint: number, now: number): Reading {
  const full = Number(n.resin_recovery_time) * 1000;
  // Working back from the full time keeps the minutes until the next point right.
  const at = n.current_resin >= n.max_resin || !Number.isFinite(full) ? now : Math.min(now, now + full - (n.max_resin - n.current_resin) * secondsPerPoint * 1000);
  const done: NonNullable<Reading["done"]> = [];
  done.push({ itemId: "commissions", count: n.is_extra_task_reward_received ? 1 : 0 });
  const bosses = n.resin_discount_num_limit - n.remain_resin_discount_num;
  if (Number.isFinite(bosses)) done.push({ itemId: "bosses", count: Math.max(0, bosses) });
  const back: NonNullable<Reading["back"]> = [];
  // They are worth collecting once the last one is back.
  const trips = (n.expeditions ?? []).map((e) => Number(e.remained_time)).filter(Number.isFinite);
  if (trips.length) back.push({ itemId: "expeditions", at: now + Math.max(...trips) * 1000 });
  const wait = n.transformer?.obtained ? n.transformer.recovery_time : undefined;
  if (wait) back.push({ itemId: "transformer", at: wait.reached ? now : now + (((wait.Day * 24 + wait.Hour) * 60 + wait.Minute) * 60 + wait.Second) * 1000 });
  const realm = Number(n.home_coin_recovery_time);
  if (n.max_home_coin && Number.isFinite(realm)) back.push({ itemId: "realm", at: now + realm * 1000 });
  return { stamina: [{ staminaId: "resin", value: n.current_resin, at }], done, ...(back.length > 0 && { back }) };
}

const RECORD = "https://sg-public-api.hoyolab.com/event/game_record/genshin/api";

const notes: Connection = {
  id: "hoyolab-notes",
  login,
  everyMinutes: 10,
  async run({ pack, server, ask }) {
    const { role, moved } = await mine(site, ask, server);
    const look = () => get<Notes>(ask, { method: "GET", url: `${RECORD}/dailyNote?role_id=${encodeURIComponent(role.game_uid)}&server=${role.region}`, headers: stamped() }, [0, NOTES_OFF]);
    let answer = await look();
    if (answer.retcode === NOTES_OFF) {
      await switchNotesOn(ask, 2);
      answer = await look();
      if (answer.retcode === NOTES_OFF) throw trouble(NOTES_OFF);
    }
    if (!answer.data || typeof answer.data.current_resin !== "number") throw new Error("HoYoLAB sent no Resin number.");
    return { ...read(answer.data, pack.stamina.find((s) => s.id === "resin")?.secondsPerPoint ?? 480, Date.now()), ...moved };
  },
};

const checkIn = checkInFor(login, "https://sg-hk4e-api.hoyolab.com/event/sol", "act_id=e202102251931481&lang=en-us", "hk4e");

const HISTORY = "public-operation-hk4e-sg.hoyoverse.com";
/** HoYoverse's numbers for the banners. 301 holds both character banners. */
const BANNERS: Record<string, string> = { character: "301", weapon: "302", chronicled: "500", standard: "200" };

const wishes = historyFor("hoyolab-wishes", site, HISTORY, "gacha_info", BANNERS);

const WEAPONS: Record<number, string> = { 1: "Sword", 10: "Catalyst", 11: "Claymore", 12: "Bow", 13: "Polearm" };
const PRIMOGEM = 201;
/** One name per stat, whatever HoYoLAB calls it. Its own name is used for the rest. */
const STATS: Record<number, string> = { 2: "HP", 3: "HP", 5: "ATK", 6: "ATK", 8: "DEF", 9: "DEF", 20: "CRIT Rate", 22: "CRIT DMG", 23: "Energy Recharge", 26: "Healing Bonus", 28: "Elemental Mastery" };
interface Prop { property_type: number; value: string; times?: number }
interface Detail {
  property_map: Record<string, { name: string }>;
  list: {
    base: { id: number; name: string; element: string; rarity: number; level: number; actived_constellation_num: number; weapon_type: number };
    weapon: { name: string; rarity: number; level: number; affix_level: number };
    relics: { pos: number; pos_name: string; name: string; rarity: number; level: number; set: { name: string }; main_property: Prop; sub_property_list: Prop[] }[];
    skills: { skill_type: number; name: string; level: number }[];
  }[];
}
interface Index { stats?: Record<string, unknown>; world_explorations: { id: number; parent_id: number; name: string; exploration_percentage: number; area_exploration_list?: { name: string; exploration_percentage: number }[] }[] }
interface Act {
  name: string; countdown_seconds: number; is_finished: boolean;
  reward_list?: { item_id: number; num: number }[];
  tower_detail?: { max_star: number; total_star: number };
  role_combat_detail?: { max_round_id: number };
  hard_challenge_detail?: { difficulty: number };
}
interface Pool { pool_name: string; countdown_seconds: number; pool_status: number; avatars?: { name: string; rarity: number }[]; weapon?: { name: string; rarity: number }[] }
interface Calendar { avatar_card_pool_list?: Pool[]; weapon_card_pool_list?: Pool[]; mixed_card_pool_list?: Pool[]; act_list?: Act[]; fixed_act_list?: Act[] }

export function readDetail(d: Detail): Owned[] {
  const name = (p: Prop) => STATS[p.property_type] ?? d.property_map[p.property_type]?.name ?? "Unknown";
  return d.list.map(({ base: b, weapon: w, relics, skills }) => ({
    id: String(b.id), name: b.name, rarity: b.rarity > 5 ? 5 : b.rarity, level: b.level, rank: b.actived_constellation_num, element: b.element, kind: WEAPONS[b.weapon_type],
    skills: skills.filter((s) => s.skill_type === 1).map((s) => ({ name: s.name, level: s.level })),
    gear: { name: w.name, rarity: w.rarity, level: w.level, rank: w.affix_level },
    pieces: relics.map((r) => ({ slot: r.pos_name, name: r.name, set: r.set.name, rarity: r.rarity, level: r.level, main: [name(r.main_property), r.main_property.value], subs: r.sub_property_list.map((p) => [name(p), p.value, p.times ?? 0]) })),
  }));
}

export function readAreas(d: Index): NonNullable<About["areas"]> {
  const share = (n: number) => Math.min(1, n / 1000);
  return d.world_explorations.flatMap((w) => {
    const parent = d.world_explorations.find((p) => p.id === w.parent_id && p.id !== w.id);
    return [
      { id: String(w.id), name: w.name, share: share(w.exploration_percentage), ...(parent && { parent: String(parent.id) }) },
      ...(w.area_exploration_list ?? []).map((a, i) => ({ id: `${w.id}-${i}`, name: a.name, share: share(a.exploration_percentage), parent: String(w.id) })),
    ];
  });
}

/** The three challenges that stand on the checklist. */
export const readCleared = (c: Calendar): NonNullable<Reading["done"]> => (c.fixed_act_list ?? []).flatMap((a) =>
  a.tower_detail ? cleared("abyss", Math.min(a.tower_detail.max_star, a.tower_detail.total_star), 36)
    : a.role_combat_detail ? cleared("theater", a.role_combat_detail.max_round_id, a.role_combat_detail.max_round_id > 10 ? 12 : 10)
      // The first three levels hold everything that pays pulls.
      : a.hard_challenge_detail ? cleared("stygian", Math.min(a.hard_challenge_detail.difficulty, 3), 3) : []);

export function readCalendar(c: Calendar, now: number): Pick<About, "events" | "trials" | "running"> {
  const ends = (x: { countdown_seconds: number }) => now + x.countdown_seconds * 1000;
  const trials: NonNullable<About["trials"]> = [];
  for (const a of c.fixed_act_list ?? []) {
    const add = (done: number, of: number, unit: string) => trials.push({ name: a.name, ends: ends(a), done, of, unit });
    // HoYoLAB doesn't say which of its two star numbers is yours, but yours can't be the bigger one.
    if (a.tower_detail) add(Math.min(a.tower_detail.max_star, a.tower_detail.total_star), 36, "stars");
    else if (a.role_combat_detail) add(a.role_combat_detail.max_round_id, a.role_combat_detail.max_round_id > 10 ? 12 : 10, "acts");
    else if (a.hard_challenge_detail) add(a.hard_challenge_detail.difficulty, 6, "levels");
  }
  return {
    trials,
    events: (c.act_list ?? []).filter((a) => a.countdown_seconds > 0).map((a) => {
      const gems = (a.reward_list ?? []).filter((r) => r.item_id === PRIMOGEM).reduce((n, r) => n + r.num, 0);
      return { name: a.name, ends: ends(a), done: a.is_finished, ...(gems && { pays: { currency: "primogems", amount: gems } }) };
    }),
    running: [...(c.avatar_card_pool_list ?? []), ...(c.weapon_card_pool_list ?? []), ...(c.mixed_card_pool_list ?? [])].filter((p) => p.countdown_seconds > 0).map((p) => ({
      name: p.pool_name, ends: ends(p), prizes: [...(p.avatars ?? []), ...(p.weapon ?? [])].filter((x) => x.rarity === 5).map((x) => x.name),
    })),
  };
}

const collection: Connection = {
  id: "hoyolab-account",
  login,
  everyMinutes: 60,
  async run({ server, ask, pause }) {
    const { role, moved } = await mine(site, ask, server);
    const who = { role_id: role.game_uid, server: role.region };
    const post = <T,>(what: string, more = {}) => get<T>(ask, { method: "POST", url: `${RECORD}/${what}`, headers: { ...stamped(), "content-type": "application/json" }, body: JSON.stringify({ ...who, ...more }) });
    const about: About = {};
    const index = await get<Index>(ask, { method: "GET", url: `${RECORD}/index?${new URLSearchParams(who)}`, headers: stamped() });
    if (index.data?.stats) about.marks = readMarks(index.data.stats, { "played on another day": /^active_day_number$/, "opened a chest": /_chest_number$/, "found an oculus": /oculus_number$|^iceculus_number$/, "earned an achievement": /^achievement_number$/ });
    if (index.data?.world_explorations) about.areas = readAreas(index.data);
    await pause(400);
    const calendar = await post<Calendar>("act_calendar");
    if (calendar.data) Object.assign(about, readCalendar(calendar.data, Date.now()));
    await pause(400);
    const ids = (await post<{ list: { id: number }[] }>("character/list")).data?.list.map((c) => c.id) ?? [];
    await pause(400);
    const detail = ids.length ? await post<Detail>("character/detail", { character_ids: ids }) : undefined;
    if (detail?.data) about.owned = readDetail(detail.data);
    return { about, done: calendar.data ? readCleared(calendar.data) : [], ...moved };
  },
};

export default [notes, checkIn, wishes, collection];
