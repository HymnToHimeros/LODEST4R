import { LinkOver, NeedsPerson, type Connection, type Job, type Reading } from "../../app/core/connection";
import type { About, Area, Owned, Piece, PullRecord } from "../../app/core/types";
import { calendar } from "./notices";
import { get, HISTORY, history, historyKey, login, mine, SERVERS } from "./site";

// What SKPORT knows about Arknights: Endfield, turned into the names used in games/endfield.
// Shapes follow akef (MIT, Copyright (c) 2026 Vaibhav Shresth) and its made-up samples, read on 28 December 2026. games/endfield/README.md says how sure each part is.

type Count = { count: number; total: number };
interface Named { key: string; value: string }
interface Gear { equipData: { name: string; type: Named; level?: Named; rarity?: Named; suit?: { name: string } | null }; enhance?: Record<string, number> | null }
interface Operator {
  id: string; level: number; potentialLevel: number;
  charData: { name: string; rarity: Named; property: Named; profession: Named; skills?: { id: string; name: string }[] };
  userSkills?: Record<string, { level: number }>;
  bodyEquip?: Gear | null; armEquip?: Gear | null; firstAccessory?: Gear | null; secondAccessory?: Gear | null;
  weapon?: { weaponData: { name: string; rarity: Named }; level: number; refineLevel: number; gem?: { terms?: { name: string }[] | null } | null } | null;
}
type Stage = { name: string; isPass: boolean } | null;
export interface Card {
  /** The last sign-in to the game and the last time it was saved, in seconds. */
  base?: { lastLoginTime?: string | number; saveTime?: string | number };
  dungeon?: { curStamina: string | number; maxStamina: string | number; maxTs: string | number };
  dailyMission?: { dailyActivation: number; maxDailyActivation: number };
  weeklyMission?: { score: number; total: number };
  chars?: Operator[];
  domain?: { domainId: string; name: string; levels?: ({ levelId: string; name: string } & Record<string, Count | string>)[] }[];
  warEchoes?: { seasons?: { name: string; endTs: string; weeks?: { name: string; endTs: string; dungeonGroups?: { name: string; star: number; plusTask: boolean }[] }[] }[] };
  indieHard?: { indieHardGroups?: { name: string; dungeonGroups?: { normalDungeon?: Stage; hardDungeon?: Stage }[] }[] };
  crisisContract?: { name: string; gameplayEndAtTs: string; weeklyMission?: Count; indicatorMission?: Count; stageMission?: Count }[];
}

const card = async (job: Job) => {
  const { role, moved } = await mine(job);
  const got = await get<{ detail?: Card }>(job, "/api/v1/game/endfield/card/detail", { query: { roleId: role.roleId, serverId: role.serverId }, role });
  if (!got.data?.detail) throw new Error("SKPORT sent nothing about your account. Open your Endfield card there once and look whether it shows.");
  return { detail: got.data.detail, moved };
};

export function readNotes(c: Card, secondsPerPoint: number, now: number): Reading {
  const value = Number(c.dungeon?.curStamina ?? NaN), cap = Number(c.dungeon?.maxStamina ?? NaN), full = Number(c.dungeon?.maxTs) * 1000;
  if (!Number.isFinite(value) || !(cap > 0)) throw new Error("SKPORT sent no Sanity number.");
  // Working back from the full time keeps the minutes until the next point right.
  const at = value >= cap || !(full > now) ? now : Math.min(now, full - (cap - value) * secondsPerPoint * 1000);
  const done: Record<string, boolean | undefined> = {
    activity: !c.dailyMission?.maxDailyActivation ? undefined : c.dailyMission.dailyActivation >= c.dailyMission.maxDailyActivation,
    routine: !c.weeklyMission?.total ? undefined : c.weeklyMission.score >= c.weeklyMission.total,
  };
  return { stamina: [{ staminaId: "sanity", value, at }], caps: { sanity: cap }, done: Object.entries(done).flatMap(([itemId, yes]) => (yes === undefined ? [] : [{ itemId, count: yes ? 1 : 0 }])) };
}

/** The game was open at least from the sign-in to the last save after it. */
export function readPlayed({ base }: Card): Reading["played"] {
  const from = Number(base?.lastLoginTime) * 1000, saved = Number(base?.saveTime) * 1000;
  return from > 0 ? { from, to: Math.max(from, saved || 0), sign: "signed in to the game" } : undefined;
}

const GOLD = 5;
const piece = (g: Gear): Piece => {
  const raised = Object.entries(g.enhance ?? {}).sort(([a], [b]) => Number(a) - Number(b)).map(([, n]) => n);
  return {
    slot: g.equipData.type.value, name: g.equipData.name, set: g.equipData.suit?.name ?? "", rarity: Number(g.equipData.rarity?.key.match(/\d$/)?.[0]) || GOLD,
    level: Number(g.equipData.level?.value) || 0, main: ["", ""], subs: raised.some((n) => n > 0) ? [["Raised", raised.join(", "), 0]] : [],
  };
};

export function readPeople(list: Operator[]): Pick<About, "owned" | "traits"> {
  const traits: NonNullable<About["traits"]> = {};
  const owned = list.map((c): Owned => {
    const { weapon: w, charData: d } = c;
    if (w?.gem?.terms?.length) traits[w.weaponData.name] = [...new Set([...(traits[w.weaponData.name] ?? []), ...w.gem.terms.map((t) => t.name)])];
    return {
      id: c.id, name: d.name, rarity: Number(d.rarity.value) || 4, level: c.level, rank: c.potentialLevel, element: d.property.value, kind: d.profession.value,
      skills: (d.skills ?? []).flatMap((s) => (c.userSkills?.[s.id] ? [{ name: s.name, level: c.userSkills[s.id]!.level }] : [])),
      ...(w && { gear: { name: w.weaponData.name, rarity: Number(w.weaponData.rarity.value) || 3, level: w.level, rank: w.refineLevel } }),
      pieces: [c.bodyEquip, c.armEquip, c.firstAccessory, c.secondAccessory].flatMap((g) => (g ? [piece(g)] : [])),
    };
  });
  return { owned, traits };
}

/** Everything that is counted in an area, taken together. */
export function readAreas(list: NonNullable<Card["domain"]>): Area[] {
  const isCount = (x: unknown): x is Count => typeof x === "object" && x !== null && Number((x as Count).total) > 0;
  const sum = (levels: NonNullable<Card["domain"]>[number]["levels"] = []) => levels.flatMap((l) => Object.values(l).filter(isCount)).reduce((a, b) => ({ count: a.count + Math.min(b.count, b.total), total: a.total + b.total }), { count: 0, total: 0 });
  return list.flatMap((d) => [{ id: d.domainId, name: d.name, of: sum(d.levels), parent: undefined as string | undefined }, ...(d.levels ?? []).map((l) => ({ id: l.levelId, name: l.name, of: sum([l]), parent: d.domainId as string | undefined }))])
    .filter((a) => a.name && a.of.total > 0).map(({ id, name, of, parent }) => ({ id, name, share: of.count / of.total, ...(parent && { parent }) }));
}

/** Three stages a round, and nine stars at most by the game's own files. */
const STARS = 3;
export function readRecords(c: Card, now: number): NonNullable<About["records"]> {
  const out: NonNullable<About["records"]> = [];
  for (const s of c.warEchoes?.seasons ?? []) {
    if (Number(s.endTs) * 1000 <= now) continue;
    out.push({
      group: "Echoes of War", note: s.name, ends: Number(s.endTs) * 1000,
      items: (s.weeks ?? []).flatMap((w) => (w.dungeonGroups ?? []).map((g) => ({ id: `echoes-${s.name}-${w.name}-${g.name}`, name: g.name, note: `${w.name}, ${g.star} of ${STARS} stars${g.plusTask ? "" : ", extra task open"}`, done: g.star >= STARS }))),
    });
  }
  const groups = c.indieHard?.indieHardGroups ?? [];
  if (groups.length) out.push({
    group: "Umbral Monument", note: "Stays for good",
    items: groups.flatMap((g) => (g.dungeonGroups ?? []).flatMap((d) => [d.normalDungeon, d.hardDungeon]).flatMap((x) => (x ? [{ id: `monument-${g.name}-${x.name}`, name: x.name, note: g.name, done: x.isPass }] : []))),
  });
  for (const e of c.crisisContract ?? []) {
    const ends = Number(e.gameplayEndAtTs) * 1000;
    if (ends <= now) continue;
    const parts: [string, Count | undefined][] = [["Weekly tasks", e.weeklyMission], ["Score tasks", e.indicatorMission], ["Stage tasks", e.stageMission]];
    out.push({ group: "Contingency Contract", note: e.name, ends, items: parts.flatMap(([name, n]) => (n && n.total > 0 ? [{ id: `contract-${e.name}-${name}`, name, note: `${n.count} of ${n.total}`, done: n.count >= n.total }] : [])) });
  }
  return out;
}

interface Pool { name: string; poolEndAtTs?: string; endAtTs?: string; europePoolEndAtTs?: string; chars?: Prize[]; weapons?: Prize[] }
interface Prize { id: string; name?: string; dotType?: string }
/** The website's list of everything, where a thing's number in the game leads to its name. */
interface Wiki { catalog?: { typeSub?: { items?: { name: string; brief?: { associate?: { id?: string } | null } }[] }[] }[] }

export function readBanners(pools: Pool[], wikis: Wiki[], europe: boolean, now: number): NonNullable<About["running"]> {
  const names = new Map(wikis.flatMap((w) => w.catalog ?? []).flatMap((c) => c.typeSub ?? []).flatMap((s) => s.items ?? []).flatMap((i) => (i.brief?.associate?.id ? [[i.brief.associate.id, i.name] as const] : [])));
  return pools.flatMap((p) => {
    const ends = Number((europe && p.europePoolEndAtTs) || p.poolEndAtTs || p.endAtTs) * 1000;
    const prizes = [...(p.chars ?? []), ...(p.weapons ?? [])].filter((x) => x.dotType === "label_type_up").flatMap((x) => x.name || names.get(x.id) || []);
    return ends > now && prizes.length ? [{ name: p.name, ends, prizes }] : [];
  });
}

/** Nice to have, so a problem here doesn't cost the person the rest of the account. */
async function banners(job: Job, server: string) {
  const look = async <T,>(path: string, query?: Record<string, string>) => { await job.pause(400); return (await get<T>(job, path, { query })).data; };
  try {
    const pools = [await look<{ list?: Pool[] }>("/web/v1/wiki/char-pool"), await look<{ list?: Pool[] }>("/web/v1/wiki/weapon-pool")].flatMap((x) => x?.list ?? []);
    const wikis = [await look<Wiki>(CATALOG, { typeMainId: "1", typeSubId: "1" }), await look<Wiki>(CATALOG, { typeMainId: "1", typeSubId: "2" })];
    return { running: readBanners(pools, wikis.flatMap((w) => w ?? []), server === "america-europe", Date.now()) };
  } catch (e) { if (e instanceof NeedsPerson) throw e; return {}; }
}
const CATALOG = "/web/v1/wiki/item/catalog";

const notes: Connection = {
  id: "endfield-notes",
  login,
  everyMinutes: 10,
  async run(job) {
    const { detail, moved } = await card(job);
    const played = readPlayed(detail);
    return { ...(played && { played }), ...readNotes(detail, job.pack.stamina.find((s) => s.id === "sanity")?.secondsPerPoint ?? 432, Date.now()), ...moved };
  },
};

const account: Connection = {
  id: "endfield-account",
  login,
  everyMinutes: 60,
  async run(job) {
    const { detail, moved } = await card(job);
    return {
      about: {
        ...(detail.chars && readPeople(detail.chars)), ...(detail.domain && { areas: readAreas(detail.domain) }),
        records: readRecords(detail, Date.now()), ...(await banners(job, moved.server ?? job.server)),
      },
      ...moved,
    };
  },
};

const MAP = "/web/v1/game/endfield/map";
/** The website's families of things that are found once: crates and the like, places, and papers. */
const ONCE = ["maintype_2", "maintype_3", "maintype_11"];
interface MapList { marks?: { id: string; templateId: string; isObtained?: boolean }[] }
export function readFound(families: { id: string; subTypes: { templateIds: string[] }[] }[], lists: MapList[]): string[] {
  const once = new Set(families.filter((f) => ONCE.includes(f.id)).flatMap((f) => f.subTypes.flatMap((s) => s.templateIds)));
  return lists.flatMap((l) => (l.marks ?? []).filter((m) => m.isObtained && once.has(m.templateId)).map((m) => m.id));
}

const map: Connection = {
  id: "endfield-map",
  login,
  everyMinutes: 60,
  async run(job) {
    const { role, moved } = await mine(job);
    const { data: tree } = await get<{ maps?: { id: string }[] }>(job, `${MAP}/tree`, { role });
    const { data: families } = await get<{ mainTypes?: Parameters<typeof readFound>[0] }>(job, `${MAP}/catalog`, { role });
    if (!tree?.maps || !families?.mainTypes) throw new Error("SKPORT didn't show its map.");
    const lists: MapList[] = [];
    for (const m of tree.maps) {
      await job.pause(400);
      lists.push((await get<MapList>(job, `${MAP}/mark/list`, { query: { mapId: m.id }, role })).data ?? {});
    }
    return { found: readFound(families.mainTypes, lists), ...moved };
  },
};

const SIGN_IN = "/web/v1/game/endfield/attendance";
const signIn: Connection = {
  id: "endfield-sign-in",
  login,
  everyMinutes: 60,
  untilDone: "sign-in",
  async run(job) {
    const { role, moved } = await mine(job);
    const done: Reading = { done: [{ itemId: "sign-in", count: 1 }], ...moved };
    // Today's reward is the one that can be taken. If there is none, it was taken already.
    const { data } = await get<{ calendar?: { available: boolean; done: boolean }[] }>(job, SIGN_IN, { role });
    if (!data?.calendar) throw new Error("SKPORT didn't show its sign-in page.");
    if (data.calendar.some((x) => x.available && !x.done)) await get(job, SIGN_IN, { body: {}, role });
    return done;
  },
};

/** The kinds of banner in the game file, and what the history calls them. */
const BANNERS: Record<string, string> = { chartered: "Special", factor: "Rerun", special: "Joint", basic: "Standard", beginner: "Beginner" };
interface Row { kind?: string; poolId: string; charName?: string; weaponName?: string; nameText?: string; rarity: number | null; isFree?: boolean; gachaTs: string; seqId: string }

export const readRow = (r: Row, featured?: string): PullRecord | undefined => {
  // Presents that came with a pull are in the same list.
  if ((r.kind ?? "draw") !== "draw" || !r.rarity) return undefined;
  const name = r.charName || r.weaponName || r.nameText || "Unknown";
  const sign = r.isFree ? "free" : featured && r.rarity >= 6 ? (name === featured ? "won" : "lost") : "";
  return [r.seqId, Number(r.gachaTs), name, r.rarity, r.poolId, sign];
};

/** Everything behind a key to the history, back to the newest pull already saved. */
async function allPulls({ ask, pause, newest }: Job, who: { token: string; server_id: string }): Promise<Record<string, PullRecord[]>> {
  const featured = new Map<string, string | undefined>();
  /** Who a banner is for. Gryphline only says so while it runs. */
  const prize = async (pool: string) => {
    if (!featured.has(pool)) {
      await pause(400);
      featured.set(pool, (await history<{ pool?: { up6_name?: string } }>(ask, "content", { pool_id: pool, server_id: who.server_id }).catch(() => undefined))?.pool?.up6_name || undefined);
    }
    return featured.get(pool);
  };
  const all = async (what: string, query: Record<string, string>, known: number, onePrize: boolean) => {
    const found: PullRecord[] = [];
    let next = "";
    // Only stops an endless loop.
    for (let page = 0; page < 2000; page++) {
      await pause(400);
      const got = await history<{ list?: Row[]; hasMore?: boolean }>(ask, what, { ...who, ...query, ...(next && { seq_id: next }) });
      const list = got.list ?? [];
      for (const r of list) {
        if (Number(r.seqId) <= known) continue;
        const row = readRow(r, onePrize && r.rarity === 6 ? await prize(r.poolId) : undefined);
        if (row) found.push(row);
      }
      if (!got.hasMore || !list.length || list.some((r) => Number(r.seqId) <= known)) break;
      next = list.at(-1)!.seqId;
    }
    return found;
  };
  const known = (banner: string) => Number(newest(banner) ?? 0);
  const found: Record<string, PullRecord[]> = {};
  for (const [banner, type] of Object.entries(BANNERS)) {
    // Only these two have a single featured operator that becomes certain.
    found[banner] = await all("record/char", { pool_type: `E_CharacterGachaPoolType_${type}` }, known(banner), banner === "chartered" || banner === "factor");
  }
  await pause(400);
  const boxes = await history<{ poolId: string }[] | null>(ask, "record/weapon/pool", who);
  // The numbers go on from one weapon banner to the next, so anything lower than the newest one saved is known.
  found.arsenal = [];
  for (const { poolId } of boxes ?? []) found.arsenal.push(...(await all("record/weapon", { pool_id: poolId }, known("arsenal"), true)));
  return found;
}

const pulls: Connection = {
  id: "endfield-pulls",
  login,
  everyMinutes: 180,
  async run(job) {
    const { role, moved } = await mine(job);
    return { pulls: await allPulls(job, { token: await historyKey(job, role), server_id: role.serverId }), ...moved };
  },
};

/** The same history without a login, by the link the game writes down when the history is opened in it. */
const byLink: Connection = {
  id: "endfield-history",
  open: [new URL(HISTORY).host, "u8.gryphline.com"],
  everyMinutes: Infinity,
  trail: "endfield",
  files: ".log",
  paste: "Or paste the link, if you have it",
  async readFile(text, job) {
    const link = [...text.matchAll(/https:\/\/ef-webview\.gryphline\.com[^\s"'<>]+/g)].map(([l]) => new URLSearchParams(l.split("?")[1]?.split("#")[0] ?? "")).find((q) => q.get("u8_token") ?? q.get("token"));
    if (!link) throw new Error("There is no link to a headhunting history in it.");
    const who = { token: (link.get("u8_token") ?? link.get("token"))!, server_id: link.get("server") ?? link.get("server_id") ?? SERVERS[job.server] ?? "" };
    // The history wants to hear first which server the key is for. If that fails, it says so itself.
    await job.ask({ method: "POST", url: "https://u8.gryphline.com/game/role/v1/confirm_server", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: who.token, serverId: who.server_id }) }).catch(() => {});
    const there = Object.keys(SERVERS).find((id) => SERVERS[id] === who.server_id);
    const found = await allPulls(job, who).catch((e: Error) => { throw /40100|token/i.test(e.message) ? new LinkOver("The link was found, but it has run out. Open the headhunting history in the game once more, and it is read by itself.") : e; });
    return { pulls: found, ...(there && there !== job.server && { server: there }) };
  },
};

export default [notes, signIn, account, map, pulls, byLink, calendar];
