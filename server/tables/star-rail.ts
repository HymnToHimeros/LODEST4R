import { readdirSync } from "node:fs";
import type { Gift } from "../../app/core/live.ts";
import { bare, checked, filled, folders, groupBy, open, parts, slug, sum, times, whole, type Lists, type Pays, type Row } from "./kit.ts";

// Honkai: Star Rail, from https://gitlab.com/Dimbreath/turnbasedgamedata (the game's own tables, renewed with every version).
export const SOURCE = { name: "The game's own tables", url: "https://gitlab.com/Dimbreath/turnbasedgamedata" };

const MONEY: Record<number, string> = { 1: "jade", 101: "pass", 102: "special-pass" };
const NEVER = /\(test\)|^test\b|\$HIDDEN|\$UNRELEASED/i;

export function read(root: string, _version: string, today = new Date().toISOString().slice(0, 10)): Lists {
  // The numbers of the texts are longer than JavaScript can count.
  const table = open(`${root}/ExcelOutput`, [".json"], /("Hash":\s*)(-?\d+)/g), texts = open(`${root}/TextMap`);
  const words = { ...texts<Record<string, string>>("TextMapMainEN"), ...texts<Record<string, string>>("TextMapEN") };
  const say = (text?: { Hash: string }, values?: { Value: number }[]) => plain(words[text?.Hash ?? ""] ?? "", values);

  const named = new Map<number, string>();
  for (const file of readdirSync(`${root}/ExcelOutput`)) {
    const [, t] = file.match(/^(ItemConfig\w*?)(?<!LD)\.json$/) ?? [];
    if (t) for (const r of table<(Row | null)[]>(t)) if (r?.ItemName && !named.has(r.ID)) named.set(r.ID, say(r.ItemName));
  }
  const gift = (id: number, amount: number): Gift[] => { const name = named.get(id); return name && amount ? [{ name, amount, ...(MONEY[id] && { currency: MONEY[id] }) }] : []; };
  const bundles = new Map<number, Gift[]>([...table("RewardDataLD"), ...table("RewardData")].map((r) => [r.RewardID, sum(r.Hcoin ? gift(1, r.Hcoin) : [], ...[1, 2, 3, 4, 5, 6].map((i) => (r[`ItemID_${i}`] ? gift(r[`ItemID_${i}`], r[`Count_${i}`] ?? 1) : [])))]));
  const pays = (...ids: (number | undefined)[]) => sum(...ids.map((id) => bundles.get(id ?? 0)));
  const worlds = new Map<number, string>(table("WorldDataConfig").map((w) => [w.ID, say(w.WorldName)]));
  const tasks = new Map<number, Row>(table("QuestData").map((q) => [q.QuestID, q]));
  const task = (id: number) => pays(tasks.get(id)?.RewardID);

  const gives: Pays[] = [], achievements: Pays[] = [], quests: Pays[] = [], shops: Pays[] = [], events: Pays[] = [], missing: string[] = [];
  const made = (g: Omit<Pays, "sure">): Pays => ({ sure: "exact", ...g });
  const part = parts(missing);

  part("Daily training", () => {
    const rows = table("DailyActiveConfig"), top = Math.max(...rows.map((r) => r.WorldLevel ?? 0));
    const all = rows.filter((r) => (r.WorldLevel ?? 0) === top).map((r) => ({ name: `${r.DailyActivePoint} points`, gives: pays(r.DailyActiveReward) }));
    gives.push(made({ id: "training", group: "day", name: "Daily Training", how: `500 points. Amounts are for Equilibrium Level ${top}.`, every: "day", parts: filled(all), gives: whole(all) }));
  });

  part("Weekly points", () => {
    const pools = groupBy(table("RogueScoreReward"), (r) => r.RewardPoolID as number), best = pools.get(Math.max(...pools.keys()))!;
    const all = best.map((r) => ({ name: `${r.Score.toLocaleString("en")} points`, gives: pays(r.Reward) }));
    gives.push(made({ id: "points", group: "week", name: "Weekly Points in the Simulated Universe or Divergent Universe", how: "Once a week. Points from the Currency Wars count for the same weekly Stellar Jade.", every: "week", parts: filled(all), gives: whole(all) }));
    const wars = table("GridFightScoreReward").map((r) => ({ name: `${r.Score.toLocaleString("en")} points`, gives: pays(r.Reward) }));
    gives.push(made({ id: "points-wars", group: "week", name: "Weekly Points in the Currency Wars", how: "Instead of the Simulated Universe, with a little other material.", every: "week", insteadOf: "points", parts: filled(wars), gives: whole(wars) }));
  });

  part("Endgame", () => {
    const MODES = [
      { id: "chaos", name: "Memory of Chaos", lines: "ChallengeMazeRewardLine", groups: "ChallengeGroupConfig", extra: "ChallengeMazeTierce" },
      { id: "fiction", name: "Pure Fiction", lines: "ChallengeStoryRewardLine", groups: "ChallengeStoryGroupConfig", extra: "ChallengeStoryMazeTierce" },
      { id: "shadow", name: "Apocalyptic Shadow", lines: "ChallengeBossRewardLine", groups: "ChallengeBossGroupConfig", extra: "ChallengeBossMazeTierce" },
    ];
    for (const m of MODES) {
      const now = table(m.groups).at(-1)!, all = table(m.lines).filter((l) => l.GroupID === now.RewardLineGroupID).map((l) => ({ name: `${l.StarCount} stars`, gives: pays(l.RewardID) }));
      // The row about the extra stage is scrambled. Its reward is the one number that names a bundle with Stellar Jade.
      const row = table(m.extra).at(-1), last = row && Object.values(row).filter((v): v is number => typeof v === "number" && v > 100_000 && v < 110_000).map((v) => pays(v)).find((g) => g.some((x) => x.currency === "jade"));
      if (last) all.push({ name: "The extra stage with a third team", gives: last });
      gives.push(made({ id: m.id, group: "rounds", name: m.name, how: "Every star in all stages.", every: 42, parts: filled(all), gives: whole(all) }));
    }
    const KIND: Record<string, string> = { MOB_PASS_REWARD: "Knights cleared", MOB_STAR_REWARD: "Stars against the knights", BOSS_STAR_REWARD: "Stars against the king", BOSS_STAR_LIMIT_REWARD: "Stars against the king, this round only", BOSS_COLOR_TARGET_REWARD: "The king on the highest difficulty" };
    const peak = table("ChallengePeakReward").map((r) => ({ name: `${KIND[r.RewardType] ?? "Another goal"}${r.TypeValue ? `: ${r.TypeValue}` : ""}`, gives: pays(r.RewardID) }));
    gives.push(made({ id: "anomaly-arbitration", group: "rounds", name: "Anomaly Arbitration", how: "Every goal. It gives no Stellar Jade.", every: 42, parts: filled(peak), gives: whole(peak) }));
    const FIRST: Record<number, string> = { 1: "Forgotten Hall, The Last Vestiges of Towering Citadel", 21: "Forgotten Hall, The Voyage of Navis Astriger" };
    for (const [id, rows] of groupBy(table("ChallengeMazeRewardLine"), (r) => (r.GroupID ?? 0) as number)) if (FIRST[id]) {
      const all = rows.map((l) => ({ name: `${l.StarCount} stars`, gives: pays(l.RewardID) }));
      gives.push(made({ id: `hall-${id}`, group: "firsts", part: "Forgotten Hall", name: FIRST[id]!, how: "Every star, once only.", every: "once", parts: filled(all), gives: whole(all) }));
    }
  });

  part("Achievements", () => {
    const books = new Map(table("AchievementSeries").map((s) => [s.SeriesID, say(s.SeriesTitle)]));
    for (const a of table("AchievementData")) {
      const name = say(a.AchievementTitle), got = task(a.QuestID);
      if (!name || NEVER.test(name) || !got.length) continue;
      achievements.push(made({ id: `achievement-${a.AchievementID}`, group: "achievements", part: books.get(a.SeriesID) ?? "Others", name, how: say(a.AchievementDesc, a.ParamList), every: "once", gives: got }));
    }
    gives.push(made({ id: "achievements", group: "achievements", name: `All ${achievements.length.toLocaleString("en")} achievements`, every: "once", parts: folders(achievements, (a) => a.part!, "achievements"), gives: whole(achievements) }));
  });

  part("Missions", () => {
    const KIND: Record<string, string> = { Main: "Trailblaze Missions", Gap: "Trailblaze Continuances", Companion: "Companion Missions", Branch: "Adventure Missions" };
    const chapters = new Map(table("MissionChapterConfig").map((c) => [c.ID, c]));
    let unnamed = 0;
    for (const m of table("MainMission")) {
      const kind = KIND[m.Type], got = pays(m.RewardID, ...(m.SubRewardList ?? [])), name = say(m.Name);
      if (!kind || !got.length || NEVER.test(name)) continue;
      if (!name) { unnamed += got.some((g) => g.currency) ? 1 : 0; continue; }
      const c = chapters.get(m.ChapterID), where = worlds.get(m.WorldID);
      quests.push(made({ id: `quest-${m.MainMissionID}`, group: "story", part: kind, name, how: [...new Set([where, say(c?.ChapterName), say(c?.StageName)])].filter(Boolean).join(", ") || undefined, every: "once", gives: got }));
    }
    if (unnamed) missing.push(`Missions: ${unnamed} with Stellar Jade have no name in the tables and are left out.`);
    for (const [kind, list] of groupBy(quests, (q) => q.part!)) gives.push(made({ id: `quests-${slug(kind)}`, group: "story", name: `All ${kind}`, how: `${list.length.toLocaleString("en")} missions.`, every: "once", parts: folders(list, (q) => [...worlds.values()].find((w) => w && q.how?.startsWith(w)) ?? "Elsewhere", "missions"), gives: whole(list) }));
  });

  part("Exploring", () => {
    for (const shop of table("CityShopConfig")) {
      const all = table("CityShopRewardList").filter((r) => r.GroupID === shop.RewardListGroupID).map((r) => ({ name: `Level ${r.Level}, ${r.TotalItem ?? r.ItemNeed ?? 0} ${named.get(shop.ItemID) ?? ""}`, gives: pays(r.RewardID) }));
      gives.push(made({ id: `exchange-${shop.ShopID}`, group: "exploring", part: worlds.get(shop.WorldID) ?? "Elsewhere", name: say(shop.Name), how: `All ${shop.MaxLevel} levels, paid with ${named.get(shop.ItemID) ?? "what lies in its chests"}.`, every: "once", parts: filled(all), gives: whole(all) }));
    }
  });

  part("Levels and firsts", () => {
    const ranks = table("PlayerLevelConfig").map((r) => ({ name: `Trailblaze Level ${r.Level}`, gives: pays(r.LevelRewardID) }));
    gives.push(made({ id: "trailblaze-level", group: "firsts", part: "Levels", name: "Trailblaze Level", every: "once", parts: filled(ranks), gives: whole(ranks) }));
    const rises = table("AvatarPromotionReward").map((r) => ({ name: `Ascension ${r.Promotion}`, gives: pays(r.PromotionRewardId) }));
    gives.push(made({ id: "ascension", group: "firsts", part: "Levels", name: "Ascending one character", how: "Each character once.", every: "once", times: 0, parts: filled(rises), gives: whole(rises) }));
    const tips = table("TutorialGuideGroup").filter((g) => pays(g.RewardID).length);
    gives.push(made({ id: "tutorials", group: "firsts", part: "Reading", name: `All ${tips.length} tutorials`, how: "Open each one once.", every: "once", gives: pays(...tips.map((g) => g.RewardID)) }));
    const party = table("TrainPartyRewardConfig").map((r) => ({ name: say(r.Name) || `Level ${r.Level}`, gives: pays(r.RewardID) }));
    gives.push(made({ id: "express-party", group: "firsts", part: "Astral Express", name: "The party car of the Astral Express", how: `All ${party.length} levels.`, every: "once", parts: filled(party), gives: whole(party) }));
    for (const [season, rows] of groupBy(table("RogueTournExpReward"), (r) => (r.MainTournID ?? 0) as number)) {
      const all = rows.map((r) => ({ name: `Level ${r.Level}`, gives: pays(r.RewardID) }));
      gives.push(made({ id: `divergent-${season}`, group: "firsts", part: "Divergent Universe", name: `Divergent Universe, synchronicity of season ${season}`, how: `All ${rows.length} levels.`, every: "once", parts: filled(all), gives: whole(all) }));
    }
    const WHICH = [["RogueDLCEndGameReward", "Swarm Disaster, endings"], ["RogueDLCMainStoryReward", "Swarm Disaster, story"], ["RogueNousEndGameReward", "Gold and Gears, endings"], ["RogueNousMissionReward", "Gold and Gears, tasks"], ["RogueNousStoryReward", "Gold and Gears, story"]] as const;
    for (const [name, title] of WHICH) {
      const ids = new Set(table(name).flatMap((r) => [...(r.QuestList ?? []), r.QuestID].filter(Boolean) as number[]));
      const got = sum(...[...ids].map(task));
      if (got.length) gives.push(made({ id: slug(title), group: "firsts", part: "Simulated Universe", name: title, how: `All ${ids.size} goals.`, every: "once", gives: got }));
    }
  });

  part("Nameless Honor", () => {
    const now = table("BattlePassConfig").at(-1)!, rows = table("BattlePassLevel").filter((r) => r.GroupID === now.GroupID);
    const free = rows.map((r) => ({ name: `Level ${r.Level}`, gives: pays(r.FreeReward) }));
    const paid = [{ name: "At once", gives: pays(now.Purchase68) }, ...rows.map((r) => ({ name: `Level ${r.Level}`, gives: pays(r.PremiumFixedReward1, r.PremiumFixedReward2) }))];
    gives.push(made({ id: "nameless-honor", group: "version", name: "Nameless Honor, free half", how: "Up to level 70.", every: "version", parts: filled(free), gives: whole(free) }));
    gives.push(made({ id: "nameless-glory", group: "passes", name: "Nameless Glory", how: "The paid half of the Nameless Honor, up to level 70.", every: "version", parts: filled(paid), gives: whole(paid) }));
  });

  part("Test runs", () => {
    gives.push(made({ id: "test-run", group: "version", name: "One character test run", how: "Each character on a running banner has one.", every: "version", gives: pays(table("AvatarDemoConfig").at(-1)!.RewardID) }));
  });

  part("Shops", () => {
    const often: Record<string, Pays["every"]> = { DAILY: "day", WEEK: "week", MONTH: "month", CYCLE: "version" }, clock = `${today} 12:00:00`;
    const sales = new Map(table("ScheduleDataShop").map((s) => [s.ID, s])), names = new Map(table("ShopConfig").map((s) => [s.ShopID, s]));
    for (const g of table("ShopGoodsConfig")) {
      const when = sales.get(g.ScheduleDataID), open = sales.get(names.get(g.ShopID)?.ScheduleDataID);
      if ([when, open].some((w) => w && ((w.BeginTime && w.BeginTime > clock) || (w.EndTime && w.EndTime < clock)))) continue;
      const costs = sum(...(g.CurrencyList ?? []).map((id: number, i: number) => gift(id, g.CurrencyCostList[i])));
      const got = gift(g.ItemID, g.ItemCount ?? 1);
      // Shops that only take Credits are left out: nothing in them is rare.
      if (!got.length || !costs.length || costs.every((c) => c.name === "Credit")) continue;
      shops.push(made({ id: `shop-${g.GoodsID}`, group: "shops", part: say(names.get(g.ShopID)?.ShopName) || costs[0]!.name, name: got[0]!.name, every: g.LimitTimes ? often[g.RefreshType] ?? "once" : "once", gives: got, costs, times: g.LimitTimes ?? 0 }));
    }
    const passes = shops.filter((s) => s.every === "month" && s.costs!.some((c) => c.name === "Undying Embers") && s.gives[0]!.currency);
    if (passes.length) gives.push(made({ id: "ember-passes", group: "version", name: "Passes from the Embers Exchange", how: `${passes.map((f) => `${f.times} × ${f.name}`).join(" and ")}, each for ${passes[0]!.costs![0]!.amount} Undying Embers. New on the 1st of each month.`, every: "month", gives: sum(...passes.map((f) => times(f.gives, f.times || 1))), costs: sum(...passes.map((f) => times(f.costs!, f.times || 1))) }));
  });

  part("Events", () => {
    // Each event has one or more modules, and the tasks say which module they belong to.
    const of = new Map<number, Set<number>>(), add = (module: number, ids: (number | undefined)[]) => { for (const id of ids) if (id) of.set(module, (of.get(module) ?? new Set()).add(id)); };
    for (const c of table("CycleQuest")) add(c.ActivityModuleID, c.QuestList ?? []);
    for (const q of table("ActivityQuestRewardData")) add(q.ActivityModuleID, q.QuestList ?? []);
    for (const q of table("ActivityQuestRewardConfig")) add(q.ActivityModule, [q.FinalRewardQuest]);
    const logins = groupBy(table("ActivityLoginConfig"), (l) => l.ActivityModuleID as number), modules = new Map(table("ActivityConfig").map((c) => [c.ActivityPanelID ?? c.ActivityID, c.ActivityModuleIDList as number[]]));
    const seen = new Map<string, Pays>();
    for (const p of table("ActivityPanel")) {
      const name = say(p.TitleName) || say(p.TabName), list = modules.get(p.PanelID) ?? [];
      const all = [...list.flatMap((m) => [...(of.get(m) ?? [])].map((id) => ({ name: say(tasks.get(id)?.QuestTitle, tasks.get(id)?.ParamList) || "One more task", gives: task(id) }))), ...list.flatMap((m) => (logins.get(m) ?? []).flatMap((l) => l.RewardList.map((id: number, i: number) => ({ name: `Day ${i + 1}`, gives: pays(id) }))))];
      const got = whole(all), id = slug(name);
      if (id && got.length) seen.set(id, made({ id, group: "version", name, how: say(p.PanelDesc) || undefined, every: "once", parts: filled(all), gives: got }));
    }
    events.push(...seen.values());
  });

  return { lists: { gives: checked(gives), achievements: checked(achievements), quests: checked(quests), shops: checked(shops), events: checked(events) }, missing };
}

/** "#1[i]" stands for the first value, with a percent sign behind it for a share. */
const plain = (text: string, values: { Value: number }[] = []) => bare(text.replace(/#(\d+)(?:\[(\w+)\])?(%?)/g, (_, n: string, kind = "i", percent: string) => {
  const v = values[Number(n) - 1]?.Value;
  return v === undefined ? "" : `${percent ? +(v * 100).toFixed(2) : kind === "i" ? Math.round(v) : v}${percent}`;
}).replace(/\{NICKNAME\}/g, "Trailblazer").replace(/\{F#([^}]*)\}\{M#([^}]*)\}|\{M#([^}]*)\}\{F#([^}]*)\}/g, (_, a, b, c, d) => (a === b && c === d ? (a ?? c) : `${b ?? c}/${a ?? d}`)).replace(/\{[^}]*\}/g, ""));
