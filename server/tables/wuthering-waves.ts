import type { Gift } from "../../app/core/live.ts";
import { FRESH, LATER } from "../words.ts";
import { bare, checked, filled, folders, groupBy, open, parts, slug, sum, times, whole, type Lists, type Pays, type Row } from "./kit.ts";

// Wuthering Waves, from https://github.com/Arikatsu/WutheringWaves_Data (the game's own tables, one branch per version).
// The names of fields are plain words here. Only the goods of the shops are packed, see `goods`.
export const SOURCE = { name: "The game's own tables", url: "https://github.com/Arikatsu/WutheringWaves_Data" };

const MONEY: Record<number, string> = { 3: "astrite", 50001: "lustrous", 50002: "radiant", 50005: "forging", 50007: "dreamcatcher", 50008: "shadowforge" };
const QUESTS: Record<number, string> = { 1: "Main Quests", 15: "Main Quests", 2: "Side Quests", 3: "Companion Stories", 7: "Tutorial Quests", 9: "Exploration Quests", 10: "Event Quests", 11: "Little quests on the way", 16: "Episodic Quests", 17: "Tales Quests" };

export function read(root: string): Lists {
  const table = open(`${root}/BinData`), texts = open(`${root}/Textmaps/en`);
  const words = new Map<string, string>();
  for (const part of ["multi_text", "multi_text_1sthalf", "multi_text_2ndhalf"]) for (const r of texts(`${part}/MultiText`)) words.set(r.Id, r.Content);
  const say = (key: unknown) => bare(words.get(key as string) ?? "");
  const items = new Map<number, string>(table("item/iteminfo").map((i) => [i.Id, say(i.Name)]));
  const gift = (id: number, amount: number): Gift[] => { const name = items.get(id); return name ? [{ name, amount, ...(MONEY[id] && { currency: MONEY[id] }) }] : []; };
  const pairs = (list: { Key: number; Value: number }[] | undefined) => sum(...(list ?? []).map((x) => gift(x.Key, x.Value)));
  const bundles = new Map<number, Gift[]>(table("drop/droppackage").map((d) => [d.Id, pairs(d.DropPreview)]));
  const pays = (...ids: unknown[]) => sum(...ids.flat().map((id) => bundles.get(id as number)));

  const gives: Pays[] = [], achievements: Pays[] = [], quests: Pays[] = [], shops: Pays[] = [], events: Pays[] = [], missing: string[] = [];
  const made = (g: Omit<Pays, "sure">): Pays => ({ sure: "exact", ...g });
  const part = parts(missing);

  part("Activity Points", () => {
    const all = table("daily_activity/liveness").map((r) => ({ name: `${r.Goal} Activity Points`, gives: pays(r.DropId) }));
    gives.push(made({ id: "activity", group: "day", name: "Activity Points", how: "100 points.", every: "day", parts: all, gives: whole(all) }));
  });

  part("Towers", () => {
    const rows = table("tower/towerseasonreward"), group = Math.max(...rows.map((r) => r.RewardGroup)), of = (difficulty: number) => rows.find((r) => r.RewardGroup === group && r.Difficulty === difficulty)!.Reward.map((x: Row) => ({ name: `${x.Item1} ${x.Item1 === 1 ? "crest" : "crests"}`, gives: pays(x.Item2) }));
    gives.push(made({ id: "tower", group: "rounds", name: "Tower of Adversity, Hazard Zone", how: "All 36 crests.", every: 28, parts: of(3), gives: whole(of(3)) }));
    gives.push(made({ id: "tower-stable", group: "firsts", part: "Tower of Adversity", name: "Tower of Adversity, Stable Zone", how: "All crests, once only.", every: "once", parts: of(1), gives: whole(of(1)) }));
    gives.push(made({ id: "tower-experimental", group: "firsts", part: "Tower of Adversity", name: "Tower of Adversity, Experimental Zone", how: "All crests, once only.", every: "once", parts: of(2), gives: whole(of(2)) }));
  });

  part("Whimpering Wastes", () => {
    const rows = table("ShipTower/slashandtowerreward"), now = Math.max(...rows.map((r) => r.BelongToSeason)), of = (season: number) => rows.filter((r) => r.BelongToSeason === season).map((r) => ({ name: say(r.Desc).replace(/^Obtain a total of /, ""), gives: pays(r.RewardId) }));
    gives.push(made({ id: "wastes", group: "rounds", name: "Whimpering Wastes, Respawning Waters", how: "15,000 points in the Chasm and 4,500 in the Torrents.", every: 28, parts: of(now), gives: whole(of(now)) }));
    gives.push(made({ id: "wastes-once", group: "firsts", part: "Whimpering Wastes", name: "Whimpering Wastes, Forbidden Waters", how: "9,600 points, once only.", every: "once", parts: of(0), gives: whole(of(0)) }));
  });

  part("Endstate Matrix", () => {
    // Each round has two levels, Stability Accords and Singularity Expansion. The last two are running. A new round begins with every version.
    const rows = table("NewTower/newtowerscorereward"), levels = [...new Set(rows.map((r) => r.Level))].sort((a, b) => a - b).slice(-2);
    const all = rows.filter((r) => levels.includes(r.Level)).map((r) => ({ name: say(r.Desc), gives: pays(r.DropId) }));
    gives.push(made({ id: "matrix", group: "rounds", name: "Endstate Matrix", how: "Every goal of one phase, in both zones.", every: "version", parts: filled(all), gives: whole(all) }));
  });

  part("Achievements", () => {
    const groups = new Map(table("achievement/achievementgroup").map((g) => [g.Id, g])), kinds = new Map(table("achievement/achievementcategory").map((c) => [c.Id, say(c.Name)])), levels = new Map(table("achievement/achievementstarlevel").map((l) => [l.Level, l.DropId]));
    for (const a of table("achievement/achievement")) {
      const group = groups.get(a.GroupId), name = say(a.Name), got = pays(a.OverrideDropId || levels.get(a.Level));
      if (!group?.Enable || !name || !got.length) continue;
      achievements.push(made({ id: `achievement-${a.Id}`, group: "achievements", part: say(group.Name) || kinds.get(group.Category), name, how: say(a.Desc) || undefined, every: "once", gives: got }));
    }
    gives.push(made({ id: "achievements", group: "achievements", name: `All ${achievements.length.toLocaleString("en")} achievements`, every: "once", parts: folders(achievements, (a) => a.part!, "achievements"), gives: whole(achievements) }));
  });

  part("Quests", () => {
    // Long quests also pay on the way, not only at the end.
    const onTheWay = new Map<number, number[]>();
    for (const n of table("QuestNodeData/questnodedata")) if (n.Data.RewardId) { const id = Number(String(n.Key).split("_")[0]); onTheWay.set(id, [...(onTheWay.get(id) ?? []), n.Data.RewardId]); }
    const chapters = new Map(table("quest_chapter/questchapter").map((c) => [c.Id, say(c.ChapterName)]));
    let nameless = 0;
    for (const { QuestId: id, Data: q } of table("QuestData/questdata")) {
      const kind = QUESTS[q.Type], got = pays(q.RewardId, onTheWay.get(id) ?? []), name = say(q.TidName);
      if (!kind || !got.length) continue;
      if (!name) { nameless += Number(got.some((g) => g.currency)); continue; }
      const chapter = chapters.get(q.ChapterId);
      quests.push(made({ id: `quest-${id}`, group: "story", part: kind, name, how: chapter && chapter !== name ? chapter : undefined, every: "once", gives: got }));
    }
    for (const [kind, list] of groupBy(quests, (q) => q.part!)) gives.push(made({ id: `quests-${slug(kind)}`, group: "story", name: kind, how: `${list.length.toLocaleString("en")} in all${kind === "Event Quests" ? ", also those of past events" : ""}.`, every: "once", gives: whole(list) }));
    if (nameless) missing.push(`Quests: ${nameless} that give something for pulls have no name.`);
  });

  part("Exploring", () => {
    const areas = new Map(table("area/area").map((a) => [a.AreaId, a])), rows = table("explore_progress/exploreprogressreward");
    const regions = [...groupBy(rows, (r) => say(areas.get(r.Area)?.Title))].filter(([n]) => n).map(([name, l]) => ({ name: `${name}, 100%`, gives: sum(...l.map((r) => pays(r.DropReward))) }));
    gives.push(made({ id: "exploration", group: "exploring", name: "Exploration Progress", how: "A gift at 25%, 50%, 75% and 100% of every area.", every: "once", parts: filled(regions), gives: whole(regions) }));
    // The last digit of a chest's bundle says what kind it is, and each new region has the same kinds again.
    const chest = (no: number) => pays(1500 + no).map((g) => (g.currency ? g : { ...g, amount: 0 }));
    const kinds = ([[1, "Basic"], [2, "Standard"], [3, "Advanced"], [4, "Premium"]] as const).map(([no, name]) => ({ name: `${name} Supply Chest`, gives: chest(no) }));
    gives.push(made({ id: "chests", group: "exploring", name: "One Premium Supply Chest", how: "What a chest gives depends on its kind.", every: "once", times: 0, parts: filled(kinds), gives: kinds[3]!.gives }));
    const levels = table("explore_progress/explorereward").map((r) => ({ name: say(r.ScoreName), gives: pays(r.Drop) }));
    gives.push(made({ id: "pioneer", group: "exploring", name: "Pioneer levels of Huanglong", how: "Waiting at the Pioneer Association.", every: "once", parts: filled(levels), gives: whole(levels) }));
    const topics = new Map(table("FragmentMemory/photomemorytopic").map((t) => [t.Id, say(t.Title)])), shots = table("FragmentMemory/photomemorycollect");
    const places = [...groupBy(shots, (r) => topics.get(r.TopicID) ?? "")].filter(([n]) => n).map(([name, l]) => ({ name: `${name}, ${l.length} pieces`, gives: sum(...l.map((r) => pays(r.DropId))) }));
    gives.push(made({ id: "memories", group: "exploring", name: "Memories of the regions", how: "Every piece of the collection.", every: "once", parts: places, gives: whole(places) }));
  });

  part("Levels and firsts", () => {
    const bank = table("calabash/calabashlevel").map((r) => ({ name: `Data Bank Level ${r.Level}`, gives: pays(r.RewardId) }));
    gives.push(made({ id: "data-bank", group: "firsts", part: "Levels", name: "Data Bank", how: "Absorb new Echoes to raise its level.", every: "once", parts: filled(bank), gives: whole(bank) }));
    const guide = table("adventuretask/adventuretaskchapter").map((r) => ({ name: say(r.Name), gives: pays(r.DropIds) })).filter((r) => r.name);
    gives.push(made({ id: "milestones", group: "firsts", part: "Levels", name: "Pioneer milestones", how: "The goals of the guidebook.", every: "once", parts: filled(guide), gives: whole(guide) }));
    const start = table("NewbieCourse/newbiecourse").map((r) => ({ name: `Union Level ${r.Id}`, gives: pays(r.Reward) }));
    gives.push(made({ id: "start", group: "firsts", part: "Levels", name: "Gifts for new Rovers", how: "For reaching Union Levels.", every: "once", parts: filled(start), gives: whole(start) }));
    const bosses = [...groupBy(table("LordGym/lordgym").filter((r) => !r.IsDebug), (r) => say(r.NewGymTitle))].filter(([n]) => n).map(([name, l]) => ({ name: `${name}, all ${l.length} difficulties`, gives: sum(...l.map((r) => pays(r.RewardId))) }));
    gives.push(made({ id: "holograms", group: "firsts", part: "Holograms", name: "Tactical Holograms", how: "Every boss on every difficulty.", every: "once", parts: filled(bosses), gives: whole(bosses) }));
  });

  part("Events", () => {
    // Runs of the same event come one after another. The newest one counts.
    const seen = new Map<string, Pays>(), days = new Map<number, Row[]>(table("SevenDaySign/activitysign").map((s) => [s.Id, s.SignRewards]));
    for (const a of table("activity/activity")) {
      const name = say(a.Name), fresh = pays(a.PreviewDrop), stays = pays(a.PermanentPreviewDrop), logins = (days.get(a.Id) ?? []).map((d, i) => ({ name: `Day ${i + 1}`, gives: gift(d.ItemId, d.Count) }));
      // What stays for good names the same bundle twice, unless it pays less later than in its first weeks.
      const both = stays.length && fresh.length && a.PreviewDrop !== a.PermanentPreviewDrop ? [{ name: FRESH, gives: fresh }, { name: LATER, gives: stays }] : undefined;
      const got = logins.length ? whole(logins) : stays.length ? stays : fresh;
      if (name && got.some((g) => g.currency && g.amount)) seen.set(slug(name), made({ id: slug(name), group: "version", part: a.PermanentPreviewDrop ? "Events that stay" : undefined, name, how: say(a.Desc).slice(0, 400) || undefined, every: "once", parts: logins.length ? logins : both, gives: got }));
    }
    events.push(...seen.values());
  });

  part("Podcast", () => {
    const pass = table("battle_pass/battlepass").at(-1)!, rows = table("battle_pass/battlepassreward").filter((r) => r.BattlePassId === pass.BattlePassRewardId);
    const of = (side: "FreeReward" | "PayReward") => rows.map((r) => ({ name: `Level ${r.Level}`, gives: pairs(r[side]) }));
    gives.push(made({ id: "podcast", group: "version", name: "Pioneer Podcast, free half", how: `Up to level ${pass.LevelLimit}.`, every: "version", parts: filled(of("FreeReward")), gives: whole(of("FreeReward")) }));
    gives.push(made({ id: "podcast-paid", group: "passes", name: "Pioneer Podcast, Insider Channel", how: `Up to level ${pass.LevelLimit}.`, every: "version", parts: filled(of("PayReward")), gives: whole(of("PayReward")) }));
    const month = table("monthCardContent/monthcardcontent")[0]!;
    gives.push(made({ id: "subscription", group: "passes", name: "Lunite Subscription", how: `90 Astrite a day for ${month.Days} days, and the Lunites at once.`, every: 30, gives: sum(times(gift(3, 90), month.Days), gift(month.ItemId, month.Count)) }));
  });

  part("Shops", () => {
    const names = new Map(table("payshop/payshop").map((s) => [s.Id, say(s.Name)])), tabs = new Map(table("payshop/payshoptab").map((t) => [`${t.ShopId}-${t.TabId}`, say(t.Name)]));
    const newest = new Map<string, Pays>();
    for (const row of table("payshop/payshopgoods")) {
      const shop = names.get(row.ShopId), tab = tabs.get(`${row.ShopId}-${row.TabId}`), g = goods(row.BinData);
      // Only what is paid for with things from playing. Item 4 is the bought currency.
      if (!["Item Exchange", "Points Shop"].includes(shop ?? "") || !tab || !g.price || g.money === 4) continue;
      const what = gift(row.ItemId, g.amount), costs = gift(g.money, g.promo || g.price);
      if (!what.length || !costs.length) continue;
      // The tables say how many, but not when they come back. That part is what players report.
      const waveband = what[0]!.name.endsWith("Waveband"), turns = waveband && g.price === 55, back = g.limit > 0 && !waveband;
      newest.set(`${tab}-${row.ItemId}-${g.amount}`, made({ id: `shop-${row.Id}`, group: "shops", part: tab, name: what[0]!.name, how: turns ? "Two of the four-star ones each month, in turns." : back ? "Comes back each month, as players report." : undefined, every: turns || back ? "month" : "once", gives: what, costs, times: g.limit, ...((turns || back) && { sure: "estimated" as const }) }));
    }
    for (const row of table("shop/shopfixed")) {
      const shop = say(table("shop/shopinfo").find((s) => s.Id === row.ShopId)?.ShopName), what = gift(row.ItemId, row.ItemNum), costs = pairs(row.Price);
      if (shop && row.Show && what.length && costs.length) newest.set(`fixed-${row.Id}`, made({ id: `store-${row.Id}`, group: "shops", part: shop, name: what[0]!.name, every: "once", gives: what, costs, times: Math.max(0, row.LimitNum) }));
    }
    shops.push(...newest.values());
  });

  missing.push("Chests: how many there are in each area isn't in the tables, only what each kind gives.", "Thousand Gateways of the week: the gifts have no amounts in the tables.");
  return { lists: { gives: checked(gives), achievements: checked(achievements), quests: checked(quests), events: checked(events), shops: checked(shops) }, missing };
}

/** The goods of a shop are packed as FlatBuffers: the field with a number sits where the small table at the front says. */
export function goods(packed: string): { amount: number; limit: number; money: number; price: number; promo: number } {
  const b = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0)), view = new DataView(b.buffer);
  const start = view.getUint32(0, true), front = start - view.getInt32(start, true), size = view.getUint16(front, true);
  const at = (no: number) => { const o = 4 + 2 * no < size ? view.getUint16(front + 4 + 2 * no, true) : 0; return o ? view.getInt32(start + o, true) : 0; };
  return { amount: at(5), limit: at(8), money: at(10), price: at(11), promo: at(12) };
}
