import type { Gift } from "../../app/core/live.ts";
import { bare, checked, filled, folders, groupBy, open, parts, sum, times, whole, type Lists, type Pays, type Row } from "./kit.ts";

// Silver Palace, from https://github.com/alt3ri/SilverPalace_Data, folders BinData and TextMaps (the game's own tables).
// A reward is written "770002=50". The name of a thing is the text "11" and its number in eight digits.
export const SOURCE = { name: "The game's own tables", url: "https://github.com/alt3ri/SilverPalace_Data" };

const MONEY: Record<string, string> = { 770002: "crystals", 21100002: "judgement", 21100005: "deduction", 21100001: "simulation" };
const SCENE = /^(Act [IVX]+, Scene [IVX]+|Act [IVX]+)$/;
const TO_DO = /^(Advertise|Arrive|Ask|Await|Cancel|Capture|Catch|Chase|Check|Choose|Collect|Continue|Deduce|Defeat|Enter|Escape|Examine|Explore|Find|Follow|Go|Head|Help|Inquire|Inspect|Interact|Investigate|Learn|Leave|Look|Meet|Observe|Open|Pick|Pursue|Reach|Read|Report|Reset|Return|Search|Select|Speak|Stop|Submit|Take|Talk|Tell|Try|Use|Wait)\b/;
const OFTEN: Record<number, Pays["every"]> = { 1: "day", 2: "week", 3: "month", 4: "once" };
// The store counts its limits with other numbers than the shops of the city. So far everything limited in it comes back with the month.
const STORE: Record<number, Pays["every"]> = { 4: "month" };
// What the store sold before the release, with other prices. Its real offers have a table of their own.
const OLD = /^(197|198|199|9999)/;

export function read(root: string, _version: string, today = new Date().toISOString().slice(0, 10)): Lists {
  const table = open(`${root}/BinData`), words = open(`${root}/TextMaps`)<Record<string, string | null>>("en");
  const text = (id: unknown) => bare(words[String(id)] ?? "").replace(/^"(.*)"$/, "$1");
  // The coin of the Curio Exchange has its name only where the exchange itself shows it.
  const item = (id: number | string) => text(String(id) === "21100008" ? "1890000006" : `11${String(id).padStart(8, "0")}`);
  const gift = (id: number | string, amount: number): Gift[] => { const name = item(id); return name ? [{ name, amount, ...(MONEY[id] && { currency: MONEY[id] }) }] : []; };
  const list = (all?: string[]) => sum(...(all ?? []).map((x) => { const [id, n] = String(x).split("="); return id && n ? gift(id, Number(n)) : []; }));
  const drops = new Map<number, Gift[]>();
  // Where a bundle stands in several tables, the game takes the one of the system. The first table still holds amounts from before the release.
  for (const t of ["p_droptable", "p_droptable_mono", "p_droptable_system"]) for (const d of table(t)) drops.set(d.ID, list(d.FixedDrop ?? d.RewardShow));
  const drop = (...ids: (number | undefined)[]) => sum(...ids.map((id) => drops.get(id ?? 0)));

  // A few partners hide their real name in the first text, then the second has the one they go by.
  const partner = (id: string) => text(`160${id}001`) || text(`160${id}002`);
  /** What a task of an event asks for. Some are only told by whom they are about, others by a number. */
  const task = (t: Row) => {
    const who = t.Param?.map((x: string) => /^CharacterID:(\d+)$/.exec(x)?.[1]).find(Boolean), title = text(t.Title);
    if (title) return title;
    if (t.SubType === 10 && who) return `Try out ${partner(who)}`;
    if (t.SubType === 3) return `Reputation ${t.NeedCount}`;
    return text(t.Desc).replace(/\{0\}\|plural\(one=(\w+),other=(\w+)\)/g, (_, one: string, many: string) => (t.NeedCount === 1 ? one : many)).replace(/\{0\}/g, String(t.NeedCount))
      .replace("{1}", t.SubType === 144 && who ? partner(who) : String(t.Args?.[0] ?? ""));
  };

  const gives: Pays[] = [], achievements: Pays[] = [], quests: Pays[] = [], events: Pays[] = [], shops: Pays[] = [], missing: string[] = [];
  const made = (g: Omit<Pays, "sure"> & Partial<Pays>): Pays => ({ sure: "exact", ...g });
  const part = parts(missing);

  part("Every day and every week", () => {
    const day = table("p_dailymissionrewardtable").map((r) => ({ name: `${r.NeedActivePoint} steps`, gives: list(r.Items) }));
    gives.push(made({ id: "roaming", group: "day", name: "City Roaming", how: "100 steps.", every: "day", parts: day, gives: whole(day) }));
    // The second half belongs to higher reputations and is given in place of the first.
    const week = table("p_wpcreditawardtable"), group = Math.max(...week.map((r) => r.GroupID)), steps = week.filter((r) => r.GroupID === group).map((r) => ({ name: `${r.Target.toLocaleString("en")} Merits`, gives: list(r.Award) }));
    gives.push(made({ id: "hotel", group: "week", name: "Hilbert's Hotel, Weekly Merits", how: "3,000 Merits.", every: "week", parts: steps, gives: whole(steps) }));
  });

  part("Thought Experiment", () => {
    const rounds = table("p_abysstable"), of = (id: number) => table("p_abyssrewardtable").filter((r) => r.AbyssID === id).map((r) => ({ name: `${r.Star} stars`, gives: drop(r.Drop) }));
    for (const a of rounds.filter((r) => !r.StartTime)) gives.push(made({ id: "thought-ongoing", group: "firsts", part: "Thought Experiment", name: "Thought Experiment, Ongoing Project", how: `All ${of(a.ID).length} rewards, once only.`, every: "once", parts: of(a.ID), gives: whole(of(a.ID)) }));
    const now = rounds.filter((r) => r.StartTime?.slice(0, 10) <= today).at(-1), then = rounds.find((r) => r.StartTime === now?.EndTime.replace("03:59:59", "04:00:00"));
    const days = (r: Row) => Math.round((Date.parse(`${r.EndTime.replace(" ", "T")}Z`) - Date.parse(`${r.StartTime.replace(" ", "T")}Z`)) / 86_400_000);
    if (now) gives.push(made({ id: "thought", group: "rounds", name: "Thought Experiment, Brainstorm", how: `All 21 stars. This round ends on ${now.EndTime.slice(0, 10)}${then ? `, the next one on ${then.EndTime.slice(0, 10)}` : ""}.`, every: days(now), parts: of(now.ID), gives: whole(of(now.ID)) }));
  });

  part("Achievements", () => {
    // The games' own name of a group isn't in the tables, its kind of task is.
    const kinds = ["", "Story", "City", "Challenges", "Partners", "Others"], groups = new Map(table("p_achievementgrouptable").map((g) => [g.ID, g.CategoryID as number]));
    for (const a of table("p_achievementtable")) {
      const name = text(`19630${a.ID}`), got = list(a.Reward);
      if (name && got.length) achievements.push(made({ id: `achievement-${a.ID}`, group: "achievements", part: kinds[groups.get(a.GroupID) ?? 5] ?? "Others", name, how: text(`19640${a.ID}`) || undefined, every: "once", gives: got }));
    }
    gives.push(made({ id: "achievements", group: "achievements", name: `All ${achievements.length} achievements`, every: "once", parts: folders(achievements, (a) => a.part!, "achievements"), gives: whole(achievements) }));
  });

  part("Quests", () => {
    const KINDS: [RegExp, string][] = [[/^1\d{4}$/, "Main quests"], [/^(2\d{4}|70100)$/, "Character quests"], [/^3\d{4}$/, "Side quests"], [/^4\d{4}$/, "Getting to know the city"], [/^8\d{4}$/, "Red Herring Society cases"]];
    const unnamed = new Map<string, Gift[][]>(), all = new Map(table("p_taskslist_questmain").map((q) => [q.ID as number, q]));
    // The events name some quests by what they ask for.
    const told = new Map<number, string>(table("p_activitytasktable").filter((t) => t.SubType === 4).flatMap((t) => [Number(t.Args[0]), t.UnlockTaskID as number].map((id) => [id, text(t.Title)] as [number, string])));
    // Where a text says "after Act II, Scene III: All Becomes Clear", it has the full title of a scene.
    const scenes = new Map(Object.values(words).flatMap((t) => [...(t ?? "").matchAll(/(Act [IVX]+(?:, Scene [IVX]+)?): ([A-Z][^<.\n]+)/g)].map((m) => [m[1]!, m[2]!.trim()] as [string, string])));
    const texts = (id: number) => Array.from({ length: 1000 }, (_, i) => text(`15${id}${String(i).padStart(3, "0")}`)).filter(Boolean);
    for (const q of all.values()) {
      const got = drop(q.reward_id), kind = KINDS.find(([form]) => form.test(String(q.ID)))?.[1];
      if (!got.length || !kind) continue;
      // A quest in several parts gives its reward with the last one, and has its texts at the first.
      let first = q.ID as number;
      while (!texts(first).length && all.has(first - 1) && !all.get(first - 1)!.reward_id) first--;
      const near = texts(first), act = near.findIndex((t) => SCENE.test(t));
      const title = (t?: string) => t && t.length < 60 && !TO_DO.test(t) && t.split(" ").every((w) => w.length < 4 || /^[^a-z]/.test(w)) ? t : undefined;
      // The title stands before "Act I, Scene II", after "Deduce", or first where a longer text says what it is about.
      const name = (kind !== "Main quests" && told.get(q.ID)) || scenes.get(near[act] ?? "") || (act > 0 && (title(near[act - 1]) ?? title(near[act - 2]))) || title(near.find((t) => /^Deduce [A-Z]/.test(t))?.slice(7).replace(/^the /, "")) || (near.some((t) => t.length > 60) && title(near[0])) || near[act];
      if (!name) unnamed.set(kind, [...(unnamed.get(kind) ?? []), got]);
      else quests.push(made({ id: `quest-${q.ID}`, group: "story", part: kind, name, how: act >= 0 && near[act] !== name ? near[act] : undefined, every: "once", gives: got }));
    }
    for (const [kind, all] of unnamed) quests.push(made({ id: `quests-more-${kind.toLowerCase().replace(/\W+/g, "-")}`, group: "story", part: kind, name: `${all.length} more`, how: "Their names aren't in the open texts.", every: "once", gives: sum(...all) }));
    for (const [kind, all] of groupBy(quests, (q) => q.part!)) gives.push(made({ id: `quests-${kind.toLowerCase().replace(/\W+/g, "-")}`, group: "story", name: kind, how: `${all.length + (unnamed.get(kind)?.length ?? 1) - 1} quests with a reward.`, every: "once", parts: all.map((q) => ({ name: q.name, gives: q.gives })), gives: whole(all) }));
    const errands = table("p_taskslist_poiquest").map((q) => drop(q.reward_id)).filter((g) => g.some((x) => x.currency));
    gives.push(made({ id: "quests-city", group: "exploring", name: "City Errands and other small quests", how: `${errands.length} quests out in the city.`, every: "once", parts: [...groupBy(errands, (g) => g.find((x) => x.currency)!.amount)].sort((a, b) => b[0] - a[0]).map(([n, all]) => ({ name: `${all.length} with ${n} Reactor Crystals each`, gives: sum(...all) })), gives: sum(...errands) }));
    if (unnamed.size) missing.push(`Quests: the names of ${[...unnamed.values()].flat().length} aren't in the open texts. They are given as a sum.`);
    missing.push("City Errands: their names aren't in the open texts, only what they give.");
  });

  part("Exploring", () => {
    const steps = new Map(table("p_regionrewarddatatable").map((r) => [r.ID, r])), areas = new Map(table("p_subregiontable").map((a) => [a.ID, text(a.SubRegionName)]));
    const region = new Map<number, string>(table("p_regiontable").flatMap((r) => r.SubRegionID.map((id: number) => [id, text(r.RegionName)] as [number, string])));
    for (const a of table("p_regionrewardtable")) {
      const all = a.Reward.map((id: number) => steps.get(id)!).map((s: Row) => ({ name: `${s.PrograssValue}%`, gives: sum(drop(s.DropID), ...s.RewardlD.map((id: number, i: number) => (drops.get(s.DropID)?.length ? [] : gift(id, s.RewardNum[i])))) }));
      gives.push(made({ id: `area-${a.ID}`, group: "exploring", part: region.get(a.ID) ?? "Others", name: areas.get(a.ID) || text(a.SubRegionName), how: "City Exploration Progress up to 80%.", every: "once", parts: all, gives: whole(all) }));
    }
    const pins = table("p_urbanmemorylevelgrouptable").map((r) => ({ name: `Level ${r.UrbanMemoryLevel}`, gives: list(r.LevelRewardItem) }));
    gives.push(made({ id: "recollections", group: "exploring", part: "High Peers", name: "Urban Recollections", how: "All ten levels.", every: "once", parts: pins, gives: whole(pins) }));
  });

  part("First clears", () => {
    const names = new Map(table("p_wantedpostertable").map((w) => [w.ID, text(w.Name)]));
    for (const [id, all] of groupBy(table("p_wantedposterentrytable"), (e) => e.WantedPosterID as number)) {
      const steps = all.map((e) => ({ name: `Difficulty ${e.Difficulty}, recommended level ${e.RecommendLevel}`, gives: drop(e.FirstAward) }));
      gives.push(made({ id: `hotel-${id}`, group: "firsts", part: "Hilbert's Hotel", name: `Hilbert's Hotel, ${names.get(id)}`, how: "Every difficulty for the first time.", every: "once", parts: steps, gives: whole(steps) }));
    }
    const halls = table("p_repeatabledungeonstable").filter((d) => d.FirstPassRewardDrop).map((d) => drop(d.FirstPassRewardDrop));
    gives.push(made({ id: "gauntlet", group: "firsts", part: "Detective's Gauntlet", name: "Detective's Gauntlet", how: `${halls.length} stages for the first time.`, every: "once", gives: sum(...halls) }));
    const tides = table("p_hordetable").flatMap((h) => h.FirstDrop ?? []);
    gives.push(made({ id: "tide", group: "firsts", part: "City", name: "Corrupting Tide", how: "Every goal in all seven places.", every: "once", gives: drop(...tides) }));
    const cards = table("p_balatropveleveltable").map((l) => ({ name: text(l.Name) || `Table ${l.ID}`, gives: list(l.Reward) }));
    gives.push(made({ id: "scarlet-gambit", group: "firsts", part: "City", name: "Scarlet Gambit", how: `${cards.length} tables won once.`, every: "once", parts: cards, gives: whole(cards) }));
    const coffee = table("p_coffeestage").filter((s) => s.RankRewardS).map((s) => ({ name: text(s.Name), gives: sum(list(s.RankRewardB), list(s.RankRewardA), list(s.RankRewardS)) }));
    gives.push(made({ id: "coffeehouse", group: "firsts", part: "City", name: "Coffeehouse", how: "Rank S in every shift.", every: "once", parts: coffee, gives: whole(coffee) }));
    const races = table("p_horseracetrack").filter((r) => r.Reward1st).map((r) => sum(list(r.Reward1st), list(r.Reward2nd), list(r.Reward3rd)));
    gives.push(made({ id: "races", group: "firsts", part: "City", name: "Royal Equestrian Tournament", how: `First place on ${races.length} tracks.`, every: "once", gives: sum(...races) }));
  });

  part("Levels", () => {
    const zone = filled(table("p_intellevel").map((l) => ({ name: `Level ${l.IntelLevel}`, gives: list(l.Reward) })));
    gives.push(made({ id: "intel", group: "firsts", part: "City", name: "Intel Zone", how: "All ten levels.", every: "once", parts: zone, gives: whole(zone) }));
    const houses = table("p_housegrouptable").map((h) => list(h.ItemReward)).filter((g) => g.length);
    gives.push(made({ id: "property", group: "firsts", part: "City", name: "City Property, collections", how: `${houses.length} groups of houses.`, every: "once", gives: sum(...houses) }));
    for (const [, all] of [...groupBy(table("p_affinitylevel"), (l) => l.CharacterID as number)].slice(0, 1)) {
      const trust = filled(all.map((l) => ({ name: `Trust ${l.Level}`, gives: list(l.Reward) })));
      gives.push(made({ id: "trust", group: "firsts", part: "Partners", name: "Trust with one Partner", how: "All ten levels. Each Partner gives the same.", every: "once", times: 0, parts: trust, gives: whole(trust) }));
    }
    const stages = new Map(table("p_newbiestagetable").map((s) => [s.ID, s])), tasks = groupBy(table("p_newbietable"), (t) => t.StageID as number);
    const guide = [...stages.values()].map((s) => ({ name: text(s.Name) || `Part ${s.ID}`, gives: sum(list(s.Reward), ...(tasks.get(s.ID) ?? []).map((t) => list(t.Reward))) }));
    gives.push(made({ id: "beginners-guide", group: "firsts", part: "Reading", name: "Beginner's Guide", how: "All eight parts with every task.", every: "once", parts: guide, gives: whole(guide) }));
    const pages = table("p_graphicguidetable").map((g) => drop(g.DropID));
    gives.push(made({ id: "tutorials", group: "firsts", part: "Reading", name: `All ${pages.length} tutorials`, how: "Open each one once.", every: "once", gives: sum(...pages) }));
  });

  part("Passes", () => {
    const names = new Map(table("p_battlepass").map((b) => [b.ID, b]));
    for (const [id, all] of groupBy(table("p_battlepasslevel"), (l) => l.BP as number)) {
      const pass = names.get(id)!, steps = all.sort((a, b) => a.Level - b.Level).map((l) => ({ name: `Level ${l.Level}`, gives: list(l.Award) }));
      gives.push(made({ id: `exchange-${id}`, group: "version", name: text(pass.Name), how: `All ${all.length} levels.${pass.EndTime ? ` Until ${pass.EndTime.slice(0, 10)}.` : ""}`, every: "once", parts: steps, gives: whole(steps) }));
    }
    const [card] = table("p_monthcardtable");
    gives.push(made({ id: "monthly-pass", group: "passes", name: "Monthly Pass", how: `${card!.ChargeDays} days. The Reactor Crystals come by logging in each day.`, every: card!.ChargeDays, gives: sum(times(list(card!.DailyRewards), card!.ChargeDays), list(card!.OnceRewards)) }));
    for (const p of table("p_newchargemoneytable")) gives.push(made({ id: `stones-${p.BaseNum}`, group: "passes", part: "Philosopher's Stones", name: text(p.Name), how: `The first time it gives ${(p.BaseNum + p.DoubleBonusNum).toLocaleString("en")}.`, every: "once", times: 0, gives: gift(p.ItemId, p.BaseNum + (p.BonusNum ?? 0)) }));
  });

  part("Events", () => {
    const tasks = groupBy(table("p_activitytasktable"), (t) => t.GroupId as number), groups = groupBy(table("p_activitytaskgrouptable"), (g) => g.ActivityId as number), days = groupBy(table("p_signinactivityrewardtable"), (d) => d.ActivityID as number);
    const seen = new Map<string, number>();
    for (const a of table("p_newactivitytable")) {
      const name = text(a.Name), steps = filled([...(days.get(a.ID) ?? []).map((d) => ({ name: `Day ${d.Day}`, gives: list(d.Items) })), ...(groups.get(a.ID) ?? []).flatMap((g) => tasks.get(g.ID) ?? []).map((t, i) => ({ name: task(t) || `Goal ${i + 1}`, gives: list(t.Reward) }))]);
      if (!name || !steps.length) continue;
      const key = name.toLowerCase().replace(/['’]/g, "").replace(/\W+/g, "-"), n = (seen.get(key) ?? 0) + 1;
      seen.set(key, n);
      events.push(made({ id: n > 1 ? `${key}-${n}` : key, group: "version", part: "Version 1.0", name, how: /\{|placeholder|.{140}/i.test(text(a.Desc)) ? undefined : text(a.Desc) || undefined, every: "once", parts: steps, gives: whole(steps) }));
    }
  });

  part("Shops", () => {
    const store = table("p_storetable_item").filter((s) => !s.Is_Hide).map((s) => ({ id: s.ID, item: s.Item_Id, n: s.Item_num, coin: s.Currency_Param, price: s.Original_Price, limit: s.Limit_Count, every: STORE[s.Limit_Type], until: undefined as string | undefined }));
    const city = table("p_shopgoodstable").filter((s) => !OLD.test(String(s.Group))).map((s) => ({ id: s.ID, item: s.ItemID, n: s.ItemNum, coin: s.CostID, price: s.CostNum, limit: s.LimitNum, every: OFTEN[s.LimitType], until: s.EndTime as string | undefined }));
    for (const g of [...store, ...city]) {
      const got = gift(g.item, g.n), costs = gift(g.coin, g.price), limited = g.limit > 0;
      if (!got.length || !costs.length) continue;
      if (limited && !g.every) throw new Error(`The offer ${g.id} has a kind of limit that isn't known yet.`);
      shops.push(made({ id: `shop-${g.id}`, group: "shops", part: `For ${costs[0]!.name}`, name: got[0]!.name, ...(g.until && { how: `Until ${g.until.slice(0, 10)}.` }), every: limited ? g.every! : "once", gives: got, costs, ...(limited ? g.limit > 1 && { times: g.limit } : { times: 0 }) }));
    }
  });

  return { lists: { gives: checked(gives), achievements: checked(achievements), quests: checked(quests), events: checked(events), shops: checked(shops) }, missing };
}
