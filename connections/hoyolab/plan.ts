import type { Connection } from "../../app/core/connection";
import type { Need } from "../../app/core/types";
import { site } from "./genshin";
import { get, mine, stamped } from "./site";

// HoYoLAB's own "Enhancement Progression Calculator" for Genshin. It knows what each step costs and what is in the bag.
// Shapes follow genshin.py 1.7.32 (MIT) and the notes in KeyPJ/seelieEx, both read on 27 December 2026.

const CALC = "https://sg-public-api.hoyolab.com/event/e20200928calculate";
const SYNC_OFF = -502002;

interface Skill { group_id: number; max_level: number; level_current: number }
interface Mine { id: number; name: string; element_attr_id: number; level_current: number; promote_level?: number; max_level: number; skill_list: Skill[]; weapon?: { id: number; name: string; level_current: number; max_level: number } }
interface Material { id: number; name: string; num: number; lack_num?: number }
interface Group { consume?: Material[]; avatars?: { id: number }[]; weapons?: { id: number }[]; monster?: { monster_name: string } | null; dungeon_calendar?: { dungeon_name: string; drop_day: (string | number)[] } | null }
export interface Costs { overall_consume?: Material[]; overall_material_consume?: Record<string, Group[] | undefined>; has_user_info?: boolean }

/** HoYoLAB's weekdays as 0 for Sunday. Its numbers aren't documented, but every such place is open on Sundays, which gives the way of counting away. */
export function weekdays(raw: (string | number)[]): number[] | undefined {
  const d = raw.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 7);
  if (d.length === 0 || d.length >= 7) return undefined;
  if (d.includes(7)) return d.map((n) => n % 7);
  return d.includes(0) && !d.includes(6) ? d : d.map((n) => (n + 1) % 7);
}

export function readCosts(c: Costs, names: Map<number, string>): Need[] {
  const groups = Object.values(c.overall_material_consume ?? {}).flatMap((g) => g ?? []);
  return (c.overall_consume ?? []).map((m) => {
    const where = groups.filter((g) => g.consume?.some((x) => x.id === m.id));
    const place = where.find((g) => g.dungeon_calendar?.dungeon_name)?.dungeon_calendar;
    const from = place?.dungeon_name ?? where.find((g) => g.monster?.monster_name)?.monster?.monster_name;
    const days = place && weekdays(place.drop_day ?? []);
    const who = [...new Set(where.flatMap((g) => [...(g.avatars ?? []), ...(g.weapons ?? [])]).flatMap((x) => names.get(x.id) ?? []))];
    return { id: String(m.id), name: m.name, amount: m.num, left: c.has_user_info ? Math.max(0, m.lack_num ?? m.num) : m.num, ...(from && { from }), ...(days && { days }), ...(who.length && { who }) };
  });
}

const plan: Connection = {
  id: "hoyolab-plan",
  login: site.login,
  everyMinutes: 60,
  forGoals: true,
  async run({ server, ask, goals }) {
    if (!goals.length) return { about: { needs: [] } };
    const { role, moved } = await mine(site, ask, server);
    const post = <T,>(what: string, body: object, fine?: number[]) => get<T>(ask, {
      method: "POST", url: `${CALC}/${what}`, headers: { ...stamped(), "content-type": "application/json", referer: "https://act.hoyolab.com/" }, body: JSON.stringify({ ...body, lang: "en-us" }),
    }, fine);
    const who = { uid: role.game_uid, region: role.region };
    const look = (fine?: number[]) => post<{ list: Mine[] }>("v1/sync/avatar/list", { ...who, element_attr_ids: [], weapon_cat_ids: [], page: 1, size: 200 }, fine);
    let list = await look([0, SYNC_OFF]);
    // The calculator has a switch of its own for reading the account. The warning says it is turned on.
    if (list.retcode === SYNC_OFF) { await post("v1/avatar/auth", { avatar_auth: 1 }); list = await look(); }

    const names = new Map<number, string>();
    const up = (now: number, to: number, most: number) => Math.max(now, Math.min(to, most));
    const items = goals.flatMap((g) => {
      const c = list.data?.list.find((x) => String(x.id) === g.id || x.name.toLowerCase() === g.name.toLowerCase());
      if (!c) return [];
      names.set(c.id, c.name);
      if (c.weapon) names.set(c.weapon.id, c.weapon.name);
      return [{
        avatar_id: c.id, avatar_level_current: c.level_current, avatar_level_target: up(c.level_current, g.level, c.max_level), element_attr_id: c.element_attr_id,
        ...(c.promote_level !== undefined && { avatar_promote_level: c.promote_level }), from_user_sync: true,
        skill_list: c.skill_list.filter((s) => s.max_level > 1).map((s) => {
          const now = Math.min(s.level_current, s.max_level);
          return { id: s.group_id, level_current: now, level_target: up(now, g.skills, s.max_level) };
        }),
        ...(c.weapon && { weapon: { id: c.weapon.id, level_current: c.weapon.level_current, level_target: up(c.weapon.level_current, g.gear, c.weapon.max_level) } }),
      }];
    });
    if (!items.length) return { about: { needs: [] }, ...moved };
    const costs = await post<Costs>("v3/batch_compute", { items, ...who });
    return { about: { needs: readCosts(costs.data ?? {}, names) }, ...moved };
  },
};

export default plan;
