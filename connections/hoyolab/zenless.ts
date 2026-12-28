import { type Connection, type Job, type Reading } from "../../app/core/connection";
import type { About, Owned, PullRecord } from "../../app/core/types";
import { ELEMENTS, RARITY, SKILL_ORDER, SKILLS, SPECIALTIES, statName } from "../names/zenless";
import { checkInFor, cleared, get, loginFor, maybe, mine, NOTES_OFF, readMarks, stamped, switchNotesOn, trouble, type Role, type Site } from "./site";

// What HoYoLAB knows about Zenless Zone Zero, turned into the names used in games/zenless.
// Shapes follow genshin.py 1.7.32 (MIT) and what other open projects have written down. games/zenless/README.md lists them.

const HOST = "sg-act-public-api.hoyolab.com";
const RECORD = `https://${HOST}/event/game_record_zzz/api/zzz`;
const STATISTICS = `https://${HOST}/event/nap_gacha_record/api/zzz`;

// HoYoLAB's own page for Zenless records. It asks people to sign in.
const login = loginFor("https://act.hoyolab.com/app/zzz-game-record/index.html#/zzz", [HOST, "sg-public-api.hoyolab.com"]);
export const site: Site = {
  name: "Zenless", biz: "nap_global", login,
  regions: { europe: "prod_gf_eu", america: "prod_gf_us", asia: "prod_gf_jp", "tw-hk-mo": "prod_gf_sg" },
};

/** The two ways its addresses want to be told whose account it is. */
const asRole = (r: Role) => ({ role_id: r.game_uid, server: r.region });
const asUid = (r: Role) => ({ uid: r.game_uid, region: r.region });
const look = <T,>(ask: Job["ask"], base: string, what: string, query: Record<string, string>, fine?: number[]) =>
  get<T>(ask, { method: "GET", url: `${base}/${what}?${new URLSearchParams(query)}`, headers: stamped() }, fine);

const offsetOf = ({ pack, server }: Job, moved?: string) => pack.servers.find((s) => s.id === (moved ?? server))?.utcOffset ?? 0;
interface Clock { year: number; month: number; day: number; hour: number; minute: number; second: number }
/** A moment written on the game server's own clock. */
const moment = (c: Clock, offset: number) => Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute, c.second) - offset * 3_600_000;

interface Notes {
  energy: { progress: { max: number; current: number }; restore: number };
  vitality?: { current: number; max: number };
  card_sign?: string;
  vhs_sale?: { sale_state?: string };
  bounty_commission?: { num: number; total: number } | null;
  weekly_task?: { cur_point: number; max_point: number } | null;
}

export function readNotes(n: Notes, secondsPerPoint: number, now: number): Reading {
  const { current, max } = n.energy.progress;
  // Working back from the full time keeps the minutes until the next point right.
  const at = current >= max || !Number.isFinite(n.energy.restore) ? now : Math.min(now, now + n.energy.restore * 1000 - (max - current) * secondsPerPoint * 1000);
  const full = (have?: number, of?: number) => (have === undefined || !of ? undefined : have >= of);
  const done: Record<string, boolean | undefined> = {
    engagement: full(n.vitality?.current, n.vitality?.max),
    "scratch-card": n.card_sign ? n.card_sign === "CardSignDone" : undefined,
    // "Done" means yesterday's sales are waiting to be collected. Only "Doing" says the store is open today.
    "video-store": n.vhs_sale?.sale_state ? n.vhs_sale.sale_state === "SaleStateDoing" : undefined,
    bounty: full(n.bounty_commission?.num, n.bounty_commission?.total),
    "ridu-weekly": full(n.weekly_task?.cur_point, n.weekly_task?.max_point),
  };
  return { stamina: [{ staminaId: "battery", value: current, at }], done: Object.entries(done).flatMap(([itemId, yes]) => (yes === undefined ? [] : [{ itemId, count: yes ? 1 : 0 }])) };
}

/** HoYoLAB's number for Zenless. */
const GAME = 8;

const notes: Connection = {
  id: "zenless-notes",
  login,
  everyMinutes: 10,
  async run({ pack, server, ask }) {
    const { role, moved } = await mine(site, ask, server);
    const read = () => look<Notes>(ask, RECORD, "note", asRole(role), [0, NOTES_OFF]);
    let answer = await read();
    if (answer.retcode === NOTES_OFF) {
      await switchNotesOn(ask, GAME);
      answer = await read();
      if (answer.retcode === NOTES_OFF) throw trouble(NOTES_OFF);
    }
    if (typeof answer.data?.energy?.progress?.current !== "number") throw new Error("HoYoLAB sent no Battery number.");
    return { ...readNotes(answer.data, pack.stamina.find((s) => s.id === "battery")?.secondsPerPoint ?? 360, Date.now()), ...moved };
  },
};

const checkIn: Connection = { ...checkInFor(login, "https://sg-public-api.hoyolab.com/event/luna/zzz/os", "act_id=e202406031448091&lang=en-us", "zzz"), id: "zenless-check-in" };

interface Prop { property_name: string; property_id: number; base: string; add?: number }
interface Agent {
  id: number; level: number; name_mi18n: string; element_type: number; avatar_profession: number; rarity: string; rank: number;
  equip?: { equipment_type: number; name: string; level: number; rarity: string; main_properties: Prop[]; properties: Prop[]; equip_suit: { name: string } }[] | null;
  weapon?: { name: string; level: number; star: number; rarity: string } | null;
  skills?: { level: number; skill_type: number }[] | null;
}

export function readAgent(a: Agent): Owned {
  const name = (p: Prop) => statName(p.property_id) ?? p.property_name;
  return {
    id: String(a.id), name: a.name_mi18n, rarity: RARITY[a.rarity] ?? 4, level: a.level, rank: a.rank, element: ELEMENTS[a.element_type], kind: SPECIALTIES[a.avatar_profession],
    skills: SKILL_ORDER.flatMap((type) => (a.skills ?? []).filter((s) => s.skill_type === type).map((s) => ({ name: SKILLS[type]!, level: s.level }))),
    ...(a.weapon && { gear: { name: a.weapon.name, rarity: RARITY[a.weapon.rarity] ?? 3, level: a.weapon.level, rank: a.weapon.star } }),
    pieces: (a.equip ?? []).toSorted((x, y) => x.equipment_type - y.equipment_type).map((d) => ({
      slot: `Slot ${d.equipment_type}`, name: d.name, set: d.equip_suit.name, rarity: RARITY[d.rarity] ?? 3, level: d.level,
      main: d.main_properties[0] ? [name(d.main_properties[0]), d.main_properties[0].base] : ["Unknown", ""],
      subs: d.properties.map((p) => [name(p), p.base, p.add ?? 0]),
    })),
  };
}

interface Index { stats?: Record<string, unknown>; buddy_list?: { name: string }[] | null; area_collections?: { name: string; collection_progress: number | string }[] | null }
export const readAreas = (i: Index): NonNullable<About["areas"]> =>
  (i.area_collections ?? []).flatMap((a) => {
    const share = parseFloat(String(a.collection_progress)) / 100;
    return a.name && Number.isFinite(share) ? [{ id: `area-${a.name.toLowerCase()}`, name: a.name, share: Math.min(1, Math.max(0, share)) }] : [];
  });

interface Activities { activity_list?: { state: string; name: string; monochrome_got_cnt?: number; monochrome_cnt?: number; end_ts?: number | string; left_end_ts?: number | string }[] | null }
export const readEvents = (c: Activities, now: number): NonNullable<About["events"]> =>
  (c.activity_list ?? []).filter((a) => a.state !== "STATE_NOT_START").flatMap((a) => {
    const ends = Number(a.end_ts) > 0 ? Number(a.end_ts) * 1000 : now + Number(a.left_end_ts) * 1000;
    if (!(ends > now)) return [];
    const all = a.monochrome_cnt ?? 0;
    const left = Math.max(0, all - (a.monochrome_got_cnt ?? 0));
    return [{ name: a.name, ends, done: a.state === "STATE_COMPLETED" || (all > 0 && left === 0), ...(left > 0 && { pays: { currency: "polychromes", amount: left } }) }];
  });

interface Channel { gacha_type?: string; gacha_state?: string; end_ts?: number | string; avatar_list?: { avatar_name?: string; rarity?: string }[] | null; weapon_list?: { talent_title?: string; weapon_name?: string; rarity?: string }[] | null }
interface Channels { avatar_gacha_schedule_list?: Channel[] | null; weapon_gacha_schedule_list?: Channel[] | null }
export function readChannels(c: Channels, now: number): NonNullable<About["running"]> {
  const read = (list: Channel[] | null | undefined, name: string, again: string) =>
    (list ?? []).filter((x) => !x.gacha_state || x.gacha_state === "GACHA_STATE_IN_PROGRESS").flatMap((x) => {
      const prizes = [...(x.avatar_list ?? []).map((p) => [p.avatar_name, p.rarity]), ...(x.weapon_list ?? []).map((p) => [p.weapon_name ?? p.talent_title, p.rarity])]
        .filter(([, rarity]) => rarity === undefined || rarity === "S").flatMap(([n]) => (n ? [n] : []));
      const ends = Number(x.end_ts) * 1000;
      return ends > now && prizes.length ? [{ name: x.gacha_type?.endsWith("_RETURN") ? again : name, ends, prizes }] : [];
    });
  return [...read(c.avatar_gacha_schedule_list, "Exclusive", "Exclusive Rescreening"), ...read(c.weapon_gacha_schedule_list, "W-Engine", "W-Engine Reverberation")];
}

interface Shiyu { hadal_info_v2?: { end_time?: string; brief?: { score?: number; max_score?: number } | null } | null }
interface Assault { end_time?: Clock | null; total_star?: number }
interface LostVoid { abyss_task?: { cur_task: number; max_task: number } | null; refresh_time?: number | string }
type Trials = NonNullable<About["trials"]>;
export const readShiyu = ({ hadal_info_v2: h }: Shiyu): Trials =>
  h?.end_time && h.brief?.max_score ? [{ name: "Shiyu Defense", ends: Number(h.end_time) * 1000, done: h.brief.score ?? 0, of: h.brief.max_score, unit: "points" }] : [];
/** Three bosses with three stars each. */
export const readAssault = (d: Assault, offset: number): Trials =>
  d.end_time?.year ? [{ name: "Deadly Assault", ends: moment(d.end_time, offset), done: Math.min(9, d.total_star ?? 0), of: 9, unit: "stars" }] : [];
export const readLostVoid = (d: LostVoid, now: number): Trials =>
  d.abyss_task?.max_task && Number(d.refresh_time) > 0 ? [{ name: "Lost Void", ends: now + Number(d.refresh_time) * 1000, done: d.abyss_task.cur_task, of: d.abyss_task.max_task, unit: "points" }] : [];

const collection: Connection = {
  id: "zenless-account",
  login,
  everyMinutes: 180,
  async run(job) {
    const { server, ask, pause } = job;
    const { role, moved } = await mine(site, ask, server);
    const offset = offsetOf(job, moved.server);
    const now = Date.now();
    const about: About = {};
    const part = async <T,>(what: string, query: Record<string, string>) => {
      await pause(400);
      return maybe(look<T>(ask, RECORD, what, query));
    };
    const index = await part<Index>("index", asRole(role));
    if (index?.stats) about.marks = readMarks(index.stats, { "played on another day": /^active_days$/, "earned an achievement": /^achievement_count$/ });
    if (index?.buddy_list) about.got = index.buddy_list.map((b) => b.name);
    if (index?.area_collections) about.areas = readAreas(index);
    const events = await part<Activities>("activity_calendar", asUid(role));
    if (events) about.events = readEvents(events, now);
    const channels = await part<Channels>("gacha_calendar", asUid(role));
    if (channels) about.running = readChannels(channels, now);
    const shiyu = await part<Shiyu>("hadal_info_v2", { ...asRole(role), schedule_type: "1" });
    const assault = await part<Assault>("hadal_mem_detail_v2", { ...asUid(role), schedule_type: "1" });
    const lost = await part<LostVoid>("abysss2_abstract", asUid(role));
    if (shiyu || assault || lost) about.trials = [...readShiyu(shiyu ?? {}), ...readAssault(assault ?? {}, offset), ...readLostVoid(lost ?? {}, now)];
    const done = (about.trials ?? []).flatMap((t) => (t.name === "Shiyu Defense" ? cleared("shiyu", t.done, t.of) : t.name === "Deadly Assault" ? cleared("deadly-assault", t.done, t.of) : []));
    await pause(400);
    const known = (await look<{ avatar_list?: Agent[] }>(ask, RECORD, "avatar/basic", asRole(role))).data?.avatar_list ?? [];
    about.owned = [];
    for (const a of known) {
      await pause(400);
      // It answers about one at a time only.
      const full = await look<{ avatar_list?: Agent[] }>(ask, RECORD, "avatar/info", { "id_list[]": String(a.id), need_wiki: "false", ...asRole(role) });
      about.owned.push(readAgent(full.data?.avatar_list?.[0] ?? a));
    }
    return { about, done, ...moved };
  },
};

/** HoYoLAB's words and numbers for the channels. */
const CHANNELS: Record<string, { type: string; number: string }> = {
  exclusive: { type: "GACHA_TYPE_CHARACTER_UP", number: "2" },
  "w-engine": { type: "GACHA_TYPE_WEAPON_UP", number: "3" },
  "exclusive-rescreening": { type: "GACHA_TYPE_CHARACTER_RETURN", number: "102" },
  "w-engine-reverberation": { type: "GACHA_TYPE_WEAPON_RETURN", number: "103" },
  stable: { type: "GACHA_TYPE_PERMANENT", number: "1" },
  bangboo: { type: "GACHA_TYPE_BANGBOO", number: "5" },
};
const SAVINGS: Record<string, string> = {
  GACHA_TICKET_TYPE_POLYCHROME: "polychromes", GACHA_TICKET_TYPE_ENCRYPTED_MASTER_TAPE: "encrypted-tapes", GACHA_TICKET_TYPE_MASTER_TAPE: "master-tapes", GACHA_TICKET_TYPE_BOOPON: "boopons",
};
interface Sum { gacha_type: string; next_s_cur_times?: number | string; has_data_vers?: string[] | null }
interface Statistics { cur_tickets?: { ticket_type: string; ticket_cnt: number | string }[] | null; type_stats?: Sum[] | null }
interface Period { cur_records?: { sort: number | string; is_up: boolean }[] | null }

export const readSavings = (s: Statistics): Record<string, number> =>
  Object.fromEntries((s.cur_tickets ?? []).flatMap((t) => (SAVINGS[t.ticket_type] && Number.isFinite(Number(t.ticket_cnt)) ? [[SAVINGS[t.ticket_type]!, Number(t.ticket_cnt)]] : [])));

/** Whether the newest S-rank was the featured one. `sort` counts every search of a channel from the first on. */
export function lastWon(periods: Period[]): boolean | undefined {
  const all = periods.flatMap((p) => p.cur_records ?? []);
  return all.length ? all.reduce((a, b) => (Number(b.sort) > Number(a.sort) ? b : a)).is_up : undefined;
}

const searches: Connection = {
  id: "zenless-searches",
  login,
  everyMinutes: 180,
  async run(job) {
    const { pack, server, ask, pause, newest } = job;
    const { role, moved } = await mine(site, ask, server);
    const offset = offsetOf(job, moved.server);
    const who = { ...asUid(role), lang: "en-us" };

    const pulls: Record<string, PullRecord[]> = {};
    for (const [banner, { type }] of Object.entries(CHANNELS)) {
      const known = newest(banner);
      const found: PullRecord[] = (pulls[banner] = []);
      let end = "";
      // Only stops an endless loop.
      for (let page = 0; page < 1000; page++) {
        await pause(400);
        const got = (await look<{ has_more?: boolean; gacha_item_list?: { id: string; item_name: string; rarity: string; date: Clock }[] | null }>(ask, RECORD, "gacha_record", { ...who, gacha_type: type, ...(end && { end_id: end }) })).data;
        const list = got?.gacha_item_list ?? [];
        for (const s of list) if (s.id !== known) found.push([s.id, moment(s.date, offset), s.item_name, RARITY[s.rarity] ?? 3]);
        const last = list.at(-1)?.id;
        if (!last || last === end || !got?.has_more || list.some((s) => s.id === known)) break;
        end = last;
      }
    }

    // HoYoLAB's own statistics know the savings, the exact counters and whether the last one was featured.
    await pause(400);
    const sums = await maybe(look<Statistics>(ask, STATISTICS, "index", who));
    const counts: NonNullable<Reading["counts"]> = {};
    for (const [banner, { type, number }] of Object.entries(CHANNELS)) {
      const sum = sums?.type_stats?.find((t) => t.gacha_type === type);
      const counter = pack.banners.find((b) => b.id === banner)?.counters[0];
      if (!sum || !counter || !Number.isFinite(Number(sum.next_s_cur_times))) continue;
      let won: boolean | undefined;
      if (counter.featured) {
        await pause(400);
        won = lastWon((await maybe(look<{ list?: Period[] }>(ask, STATISTICS, "cur_pool_stat", { ...who, gacha_type: number })))?.list ?? []);
        // Nothing in this version yet, so the versions before it. It takes eight at a time, newest first.
        if (won === undefined && sum.has_data_vers?.length) {
          await pause(400);
          won = lastWon((await maybe(look<{ list?: Period[] }>(ask, STATISTICS, "hist_pool_stat", { ...who, gacha_type: number, vers: sum.has_data_vers.slice(0, 8).join(",") })))?.list ?? []);
        }
      }
      counts[`${banner}/${counter.id}`] = { since: Math.min(counter.hard - 1, Number(sum.next_s_cur_times)), ...(won !== undefined && { sure: !won }) };
    }
    return { pulls, counts, ...(sums && { wallet: readSavings(sums) }), ...moved };
  },
};

export default [notes, checkIn, collection, searches];
