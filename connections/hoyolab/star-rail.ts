import type { Connection, Reading } from "../../app/core/connection";
import type { About, Owned, Piece } from "../../app/core/types";
import { LIST_HOST, nameOf, pathNumber, setNames, skillsOf, slotOf } from "../star-rail/words";
import { checkInFor, cleared, get, historyFor, loginFor, maybe, mine, readMarks, NOTES_OFF, stamped, switchNotesOn, trouble, type Site } from "./site";

// What HoYoLAB knows about Honkai: Star Rail, turned into the names used in games/star-rail.
// Addresses and shapes follow genshin.py 1.7.32 (MIT) and what HoYoLAB's own record page reads, both looked at on 28 December 2026.

// Star Rail has a record page of its own. It asks people to sign in, and shows the Real-Time Notes switch once they are.
const base = loginFor("https://act.hoyolab.com/app/community-game-records-sea/rpg/index.html#/hsr/set", ["sg-public-api.hoyolab.com"]);
// The names of the relic sets come from a public list, which is never sent the login.
const login = { ...base, open: [LIST_HOST] };
export const site: Site = {
  name: "Star Rail", biz: "hkrpg_global", login,
  regions: { europe: "prod_official_eur", america: "prod_official_usa", asia: "prod_official_asia", "tw-hk-mo": "prod_official_cht" },
};

const RECORD = "https://bbs-api-os.hoyolab.com/game_record/hkrpg/api";

export interface Notes {
  current_stamina: number;
  max_stamina: number;
  /** Seconds until full. */
  stamina_recover_time: number | string;
  current_reserve_stamina: number;
  current_train_score: number;
  /** The weekly points, whichever mode they came from. Older answers only have the second pair. */
  period_score?: number;
  period_max_score?: number;
  current_rogue_score?: number;
  max_rogue_score?: number;
  rogue_tourn_weekly_cur?: number;
  rogue_tourn_weekly_max?: number;
  /** Echo of War rewards still left this week. */
  weekly_cocoon_cnt: number;
  weekly_cocoon_limit: number;
  /** The Assignments that are out, with the seconds each still takes. */
  expeditions?: { remaining_time: number | string }[];
}

export function readNotes(n: Notes, secondsPerPoint: number, now: number): Reading {
  const full = Number(n.stamina_recover_time) * 1000;
  // Working back from the full time keeps the minutes until the next point right.
  const at = n.current_stamina >= n.max_stamina || !Number.isFinite(full) ? now : Math.min(now, now + full - (n.max_stamina - n.current_stamina) * secondsPerPoint * 1000);
  const reached = (have = 0, most = 0) => (most > 0 && have >= most ? 1 : 0);
  const done = [
    { itemId: "training", count: Math.floor(n.current_train_score / 100) },
    { itemId: "echo", count: n.weekly_cocoon_limit - n.weekly_cocoon_cnt },
    { itemId: "points", count: !n.period_max_score && !n.max_rogue_score ? NaN : n.period_max_score ? reached(n.period_score, n.period_max_score) : reached(n.current_rogue_score, n.max_rogue_score) },
    { itemId: "synchronicity", count: !n.rogue_tourn_weekly_max ? NaN : reached(n.rogue_tourn_weekly_cur, n.rogue_tourn_weekly_max) },
  ].filter((d) => Number.isFinite(d.count));
  // They are worth collecting once the last one is back.
  const trips = (n.expeditions ?? []).map((e) => Number(e.remaining_time)).filter(Number.isFinite);
  return {
    ...(trips.length > 0 && { back: [{ itemId: "assignments", at: now + Math.max(...trips) * 1000 }] }),
    stamina: [
      { staminaId: "power", value: n.current_stamina, at },
      ...(typeof n.current_reserve_stamina === "number" ? [{ staminaId: "reserve", value: n.current_reserve_stamina, at: now }] : []),
    ],
    done,
  };
}

const notes: Connection = {
  id: "star-rail-notes",
  login,
  everyMinutes: 10,
  async run({ pack, server, ask }) {
    const { role, moved } = await mine(site, ask, server);
    const look = () => get<Notes>(ask, { method: "GET", url: `${RECORD}/note?${new URLSearchParams({ server: role.region, role_id: role.game_uid })}`, headers: stamped() }, [0, NOTES_OFF]);
    let answer = await look();
    if (answer.retcode === NOTES_OFF) {
      await switchNotesOn(ask, 6);
      answer = await look();
      if (answer.retcode === NOTES_OFF) throw trouble(NOTES_OFF);
    }
    if (typeof answer.data?.current_stamina !== "number") throw new Error("HoYoLAB sent no Power number.");
    return { ...readNotes(answer.data, pack.stamina.find((s) => s.id === "power")?.secondsPerPoint ?? 360, Date.now()), ...moved };
  },
};

const checkIn: Connection = { ...checkInFor(login, "https://sg-public-api.hoyolab.com/event/luna/hkrpg/os", "act_id=e202303301540311&lang=en-us", "hkrpg"), id: "star-rail-check-in" };

/** HoYoverse's numbers for the warps. The collaboration has a list of its own. */
const warps = historyFor("star-rail-warps", site, "public-operation-hkrpg-sg.hoyoverse.com", "common/gacha_record",
  { character: "11", "light-cone": "12", stellar: "1", "fate-character": "21", "fate-light-cone": "22" }, ["fate-character", "fate-light-cone"]);

interface Prop { property_type: number; value: string; times?: number }
interface Relic { id: number; pos: number; rarity: number; level: number; name: string; main_property: Prop | null; properties: Prop[] }
interface Skill { point_id: string; level: number }
export interface Avatars {
  avatar_list: {
    id: number; name: string; element: string; rarity: number; level: number; rank: number; base_type: number;
    equip: { name: string; rarity: number; level: number; rank: number } | null;
    relics?: Relic[]; ornaments?: Relic[]; skills?: Skill[]; servant_detail?: { servant_skills?: Skill[] } | null; special_skills?: Skill[] | null;
  }[];
  property_info: Record<string, { name: string; property_name_relic?: string }>;
}
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function readAvatars(d: Avatars, sets: Record<string, string>): Owned[] {
  const stat = (p: Prop): [string, string] => [(d.property_info[p.property_type]?.property_name_relic || d.property_info[p.property_type]?.name) ?? "Unknown", p.value];
  return d.avatar_list.map((a) => {
    const path = pathNumber(a.base_type);
    return {
      id: String(a.id), name: nameOf(a.id, a.name, path), rarity: a.rarity, level: a.level, rank: a.rank, element: capital(a.element), kind: path,
      skills: skillsOf([...(a.skills ?? []), ...(a.servant_detail?.servant_skills ?? []), ...(a.special_skills ?? [])].map((s) => ({ id: s.point_id, level: s.level }))),
      ...(a.equip && { gear: { name: a.equip.name, rarity: a.equip.rarity, level: a.equip.level, rank: a.equip.rank } }),
      pieces: [...(a.relics ?? []), ...(a.ornaments ?? [])].map((r): Piece => ({
        // Digits two to four of a relic's number are its set.
        slot: slotOf(r.pos), name: r.name, set: sets[String(r.id).slice(1, 4)] ?? r.name, rarity: r.rarity, level: r.level,
        main: r.main_property ? stat(r.main_property) : ["Unknown", ""], subs: r.properties.map((p) => [...stat(p), p.times ?? 0]),
      })),
    };
  });
}

const JADE = 1;
interface Time { start_ts?: string | number; end_ts: string | number }
interface Prize { item_name: string; rarity: string | number }
export interface Calendar {
  avatar_card_pool_list?: { name: string; time_info: Time; avatar_list?: Prize[]; equip_list?: Prize[] }[];
  equip_card_pool_list?: { name: string; time_info: Time; avatar_list?: Prize[]; equip_list?: Prize[] }[];
  act_list?: { name: string; time_info?: Time; reward_list?: { item_id: number; num: number }[]; all_finished?: boolean; act_status?: string }[];
  challenge_list?: { name_mi18n: string; challenge_type: string; current_progress: number; total_progress: number; time_info: Time }[];
}
/** What each endgame mode is called, and its item on the checklist. HoYoLAB only sends the name of the season. */
const MODES: Record<string, { name: string; item?: string }> = {
  ChallengeTypeChasm: { name: "Memory of Chaos", item: "chaos" }, ChallengeTypeStory: { name: "Pure Fiction", item: "fiction" }, ChallengeTypeBoss: { name: "Apocalyptic Shadow", item: "shadow" }, ChallengeTypePeak: { name: "Anomaly Arbitration" },
};
const FINISHED = ["SignStatusFinish", "OtherActStatusFinish", "DoubleRewardActStatusFinish", "RogueTournActStatusFinish"];

export function readCalendar(c: Calendar, now: number): { about: Pick<About, "events" | "trials" | "running">; done: NonNullable<Reading["done"]> } {
  const ends = (x: { time_info?: Time }) => Number(x.time_info?.end_ts ?? 0) * 1000;
  const open = <T extends { time_info?: Time }>(list: T[] = []) => list.filter((x) => ends(x) > now && Number(x.time_info?.start_ts ?? 0) * 1000 <= now);
  const trials = open(c.challenge_list);
  return {
    about: {
      events: open(c.act_list).map((a) => {
        const jade = (a.reward_list ?? []).filter((r) => Number(r.item_id) === JADE).reduce((n, r) => n + r.num, 0);
        return { name: a.name, ends: ends(a), done: a.all_finished || FINISHED.includes(a.act_status ?? ""), ...(jade && { pays: { currency: "jade", amount: jade } }) };
      }),
      trials: trials.map((t) => ({ name: [MODES[t.challenge_type]?.name, t.name_mi18n].filter(Boolean).join(": "), ends: ends(t), done: t.current_progress, of: t.total_progress, unit: "stars" })),
      running: open([...(c.avatar_card_pool_list ?? []), ...(c.equip_card_pool_list ?? [])]).map((p) => ({
        name: p.name, ends: ends(p), prizes: [...(p.avatar_list ?? []), ...(p.equip_list ?? [])].filter((x) => Number(x.rarity) === 5).map((x) => x.item_name),
      })),
    },
    done: trials.flatMap((t) => {
      const item = MODES[t.challenge_type]?.item;
      return item ? cleared(item, t.current_progress, t.total_progress) : [];
    }),
  };
}

const collection: Connection = {
  id: "star-rail-account",
  login,
  everyMinutes: 60,
  async run({ server, ask, pause }) {
    const { role, moved } = await mine(site, ask, server);
    const look = <T,>(what: string, more = {}) => get<T>(ask, { method: "GET", url: `${RECORD}/${what}?${new URLSearchParams({ server: role.region, role_id: role.game_uid, ...more })}`, headers: stamped() });
    // The address really is spelled like this.
    const calendar = (await look<Calendar>("get_act_calender")).data;
    await pause(400);
    const stats = (await maybe(look<{ stats?: Record<string, unknown> }>("index")))?.stats;
    const marks = stats && readMarks(stats, { "played on another day": /^active_days$/, "opened a chest": /^chest_num$/, "earned an achievement": /^achievement_num$/ });
    const { about, done } = calendar ? readCalendar(calendar, Date.now()) : { about: {} as About, done: [] };
    await pause(400);
    const avatars = (await look<Avatars>("avatar/info", { need_wiki: "true" })).data;
    const sets = await setNames(async <T,>(url: string) => JSON.parse(await ask({ method: "GET", url, headers: {} })) as T);
    return { about: { ...about, ...(marks && { marks }), ...(avatars?.avatar_list && { owned: readAvatars(avatars, sets) }) }, done, ...moved };
  },
};

export default [notes, checkIn, warps, collection];
