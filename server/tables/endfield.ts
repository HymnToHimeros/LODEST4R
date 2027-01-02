import type { Gift } from "../../app/core/live.ts";
import { bare, checked, filled, groupBy, open, parts, slug, sum, whole, type Lists, type Pays, type Row } from "./kit.ts";

// Arknights: Endfield, from AKEData, which asks to be named. https://data.akedata.wiki/manifest.json names the newest folder.
// Every reward has an id that speaks for itself, such as "reward_eco_map01_lv002_int_77" for a crate in Valley Pass.
export const SOURCE = { name: "AKEData", url: "https://data.akedata.wiki" };

const MONEY: [RegExp, string][] = [[/^item_diamond$/, "oroberyl"], [/^item_gachabyproducts_weapongold$/, "arsenal"], [/^item_ticketgacha_standard/, "basic-permit"], [/^(item_)?ticketgacha_(special|joint)/, "chartered-permit"], [/^item_ticketgacha_beginner/, "new-permit"]];
const SANITY: Record<string, string> = { exp: "Operator EXP", charbreak: "Operator promotion", skill: "Operator skills", wpexp: "Weapon EXP", wpbreak: "Weapon tuning", gold: "T-Creds" };

export function read(root: string, version: string): Lists {
  // The ids of texts are longer than JavaScript can count.
  const table = open(root, [".json"], /("id"\s*:\s*)(-?\d{12,})(?=\s*[,}])/g), rows = (name: string) => Object.values(table<Record<string, Row>>(name));
  const words = table<Record<string, string>>("I18nTextTable_EN");
  const say = (t?: { id: string; text: string }) => bare(words[t?.id ?? ""] ?? t?.text ?? "");
  const items = new Map(rows("ItemTable").map((i) => [i.id as string, say(i.name)]));
  const gift = (id: string, amount: number): Gift[] => {
    const name = items.get(id), currency = MONEY.find(([form]) => form.test(id))?.[1];
    // A permit for ten pulls is ten permits.
    return name ? [{ name: name.replace(/(?: |-)10×Permit$/, " Permit").replace(/^(.*?)(?: HH)? Permit$/, (all, n: string) => (currency ? `${n} HH Permit` : all)), amount: currency && /10×/.test(name) ? amount * 10 : amount, ...(currency && { currency }) }] : [];
  };
  const bundles = new Map<string, Gift[]>(Object.entries(table<Record<string, Row>>("RewardTable")).map(([id, r]) => [id, sum(...r.itemBundles.map((b: Row) => gift(b.id, b.count)))]));
  const pays = (...ids: (string | undefined)[]) => sum(...ids.map((id) => bundles.get(id ?? "")));
  const like = (form: RegExp) => [...bundles.keys()].filter((id) => form.test(id)).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const areas = new Map(Object.entries(table<Record<string, Row>>("LevelDescTable")).map(([id, l]) => [id, say(l.showName)]));
  const regions = rows("DomainDataTable").map((d) => ({ name: say(d.domainName), areas: d.levelGroup as string[], no: d.domainId.replace(/\D/g, ""), ...d }) as Row);

  const gives: Pays[] = [], events: Pays[] = [], shops: Pays[] = [], achievements: Pays[] = [], missing: string[] = [];
  const made = (g: Omit<Pays, "sure"> & Partial<Pays>): Pays => ({ sure: "exact", ...g });
  const part = parts(missing);
  /** Many rewards of one kind as one record, each a step of its own if it has a name. */
  const all = (ids: string[], name: (id: string, i: number) => string) => filled(ids.map((id, i) => ({ name: name(id, i), gives: pays(id) })));

  part("Every day and every week", () => {
    const day = rows("DailyActivationRewardTable").map((r) => ({ name: `${r.activation} points`, gives: pays(r.rewardId) }));
    gives.push(made({ id: "activity", group: "day", name: "Daily activity", how: "100 points.", every: "day", parts: day, gives: whole(day) }));
    const week = all(like(/^reward_weekly_mission_\d+$/), (_, i) => `Step ${i + 1}`);
    gives.push(made({ id: "routine", group: "week", name: "Weekly Routine", how: "Every step.", every: "week", needs: "Authority Level 15", parts: week, gives: whole(week) }));
  });

  part("Protocol Pass", () => {
    const now = rows("BattlePassSeasonTable").at(-1)!, levels = Object.values(rows("BattlePassLevelTable").find((l) => l.levelGroupId === now.levelGroupId)!.levelInfos) as Row[], name = say(now.name);
    const of = (k: string) => filled(levels.filter((l) => !l.isRecurring).map((l) => ({ name: `Level ${l.level}`, gives: pays(l[k]) })));
    gives.push(made({ id: "pass", group: "version", name: "Protocol Pass, free part", how: `"${name.replace(/^Protocol Pass: /, "")}", up to level ${now.maxLevel}.`, every: "version", parts: of("freeRewardId"), gives: whole(of("freeRewardId")) }));
    gives.push(made({ id: "pass-originium", group: "passes", name: "Protocol Pass, Originium part", how: `Bought with Origeometry. Up to level ${now.maxLevel}.`, every: "version", parts: of("originiumRewardId"), gives: whole(of("originiumRewardId")) }));
    gives.push(made({ id: "pass-customized", group: "passes", name: "Protocol Customized", how: `Bought with money. Up to level ${now.maxLevel}.`, every: "version", parts: of("payRewardId"), gives: sum(whole(of("payRewardId")), pays("reward_bp_pay")) }));
  });

  part("Packs", () => {
    for (const g of rows("CashShopGoodsTable")) {
      const name = say(g.goodsName), got = pays(g.rewardId);
      if (!got.length || !g.priceUSD || !name || !["originium_recharge", "MCard", "Permanent_pack", "Newbie_pack"].includes(g.cashShopId) || /^resetid|mycard/.test(g.cashGoodsId)) continue;
      gives.push(made({ id: `pack-${slug(g.cashGoodsId)}`, group: "passes", part: g.cashShopId === "originium_recharge" ? "Origeometry" : g.cashShopId === "MCard" ? "Monthly Pass" : "Packs", name, how: g.cashShopId === "MCard" ? "30 days. 200 Oroberyl come on top each day." : undefined, every: g.cashShopId === "MCard" ? 30 : "once", gives: g.cashShopId === "MCard" ? sum(gift("item_diamond", 6000), got) : got, costs: [{ name: "US dollars", amount: g.priceUSD }] }));
    }
  });

  part("Levels", () => {
    const levels = filled(rows("AdventureLevelTable").sort((a, b) => a.level - b.level).map((l) => ({ name: `Authority Level ${l.level}`, gives: pays(l.rewardId) })));
    gives.push(made({ id: "authority", group: "firsts", part: "Levels", name: "Authority Level", how: "Every level up to 60.", every: "once", parts: levels, gives: whole(levels) }));
    const extra = all(like(/^reward_activity_level_stage\d+$/), (_, i) => `Step ${i + 1}`);
    gives.push(made({ id: "authority-event", group: "firsts", part: "Levels", name: "Authority Level Rewards", how: "The page under Events that stays until everything is claimed.", every: "once", parts: extra, gives: whole(extra) }));
    const tasks = groupBy(rows("AdventureTaskTable"), (t) => t.adventureBookStage as number);
    const book = rows("AdventureBookStageRewardTable").sort((a, b) => a.adventureBookStage - b.adventureBookStage).map((s) => ({ name: `Stage ${s.adventureBookStage}, ${s.taskIds.length} missions`, gives: pays(s.rewardId, ...(tasks.get(s.adventureBookStage) ?? []).map((t) => t.rewardId)) }));
    gives.push(made({ id: "manual", group: "firsts", part: "Levels", name: "Operational Manual", how: "Every mission of all stages.", every: "once", parts: book, gives: whole(book) }));
    for (const r of regions) {
      const steps = filled(r.domainDevelopmentLevel.map((l: Row) => ({ name: `Level ${l.domainDevelopmentLevel}`, gives: pays(l.rewardId) })));
      gives.push(made({ id: `development-${slug(r.name)}`, group: "exploring", part: r.name, name: "Regional Development", how: `Up to level ${r.domainDevelopmentLevel.length}.`, every: "once", parts: steps, gives: whole(steps) }));
    }
  });

  part("Out in the world", () => {
    for (const r of regions) for (const area of r.areas as string[]) {
      const found = like(new RegExp(`^reward_eco_${area}_int_\\d+$`)).map((id) => pays(id)), name = areas.get(area);
      if (!found.length || !name) continue;
      const kinds = [...groupBy(found, (g) => g.find((x) => x.currency === "oroberyl")?.amount ?? 0)].sort((a, b) => b[0] - a[0]);
      gives.push(made({ id: `area-${slug(name)}`, group: "exploring", part: r.name, name, how: `${found.length} crates and other finds.`, every: "once", sure: "estimated", parts: kinds.map(([n, l]) => ({ name: n ? `${l.length} with ${n} Oroberyl each` : `${l.length} without Oroberyl`, gives: sum(...l) })), gives: sum(...found) }));
    }
    for (const dungeon of ["indie_dg016", "indie_dg007", "dung01_wrdg001"]) {
      const found = like(new RegExp(`^reward_eco_${dungeon}_int_\\d+$`)).map((id) => pays(id)), name = areas.get(dungeon);
      if (found.length && name) gives.push(made({ id: `area-${slug(name)}`, group: "exploring", part: "Places of their own", name, how: `${found.length} crates and other finds.`, every: "once", sure: "estimated", gives: sum(...found) }));
    }
  });

  part("Missions", () => {
    const KINDS: [string, string, RegExp, string][] = [
      ["main", "Main Missions", /^reward_mission_m\d+m\d+$/, "Permits instead of Oroberyl."],
      ["operator", "Operator Missions", /^reward_mission_c\d+m\d+$/, "The last one of each Operator's story gives 600 Oroberyl."],
      ["side", "Side Missions and everything else", /^reward_mission_(?!m\d+m|c\d+m|db)[a-z]+\d.*$/, "Side, key and exploration missions."],
    ];
    for (const [id, name, form, how] of KINDS) { const ids = like(form); gives.push(made({ id: `missions-${id}`, group: "story", name, how: `${ids.length} rewards. ${how}`, every: "once", sure: "estimated", gives: pays(...ids) })); }
    missing.push("The names of single missions aren't in the open tables, so missions are only given as a sum.");
  });

  part("Challenges", () => {
    const series = new Map(Object.entries(table<Record<string, Row>>("DungeonSeriesTable")).map(([id, s]) => [id, say(s.name)])), dungeons = table<Record<string, Row>>("DungeonTable");
    const KINDS: Record<string, [string, string, string?]> = {
      dungeon_challenge: ["Puzzles", "Puzzle stages"], dungeon_bossrush: ["Umbral Monument and bosses", "Crisis and Fragment Reflections"], dungeon_ss: ["Stages for Sanity", "Hazardous material stages, first time"], dungeon_takestwo: ["Arena", "MEGA ARENA, first time"],
      dungeon_factory: ["Automated Industry Complex", "Simulations"], settlement_defence: ["Outposts", "Defending the Outposts"], dungeon_chartutorial: ["Learning", "Operator Guides"], dungeon_train: ["Learning", "Combat practice"], world_challenge_race: ["Races", "Athletic Races"], dungeon_wuling_racing: ["Races", "Runners' Steeplechase"], dungeon_highdifficulty: ["Umbral Monument and bosses", "Umbral Monument, first time"],
    };
    const settlements = new Map(rows("SettlementBasicDataTable").map((s) => [s.settlementId, say(s.settlementName) || areas.get(s.domainLevelId)]));
    for (const [kind, list] of groupBy(Object.entries(table<Record<string, Row>>("GameMechanicTable")), ([, g]) => g.gameCategory as string)) {
      const [where, name] = KINDS[kind] ?? [];
      if (!where || !name) continue;
      const each = filled(list.map(([id, g]) => ({ name: say(g.gameName) || (kind === "settlement_defence" ? `${[...settlements].find(([s]) => id.startsWith(s))?.[1] ?? "Outpost"}, ${id.split("_").at(-2)}` : series.get(dungeons[id]?.dungeonSeriesId) ?? id), gives: pays(g.firstPassRewardId, g.extraRewardId, ...(g.starRewardIds ?? []), kind === "settlement_defence" ? g.rewardId : undefined) })));
      if (each.length) gives.push(made({ id: `first-${slug(kind)}`, group: "firsts", part: where, name, how: `${each.length} in all, each once.`, every: "once", parts: each.sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true })), gives: whole(each) }));
    }
    const points = like(/^reward_world_energy_point\d+$/), files = like(/^reward_prts_research_/);
    gives.push(made({ id: "energy-points", group: "firsts", part: "Stages for Sanity", name: "Energy Alluviums, first time", how: `${points.length} places.`, every: "once", gives: pays(...points) }));
    gives.push(made({ id: "research", group: "firsts", part: "Reading", name: "Research Commissions", how: `${files.length} collections of files found in the world.`, every: "once", gives: pays(...files) }));
    const tiers = all(like(/^reward_weekraid_mission_tier_\d+$/), (_, i) => `Level ${i + 1}`), jobs = like(/^reward_weekraid_mission_(?!tier)/);
    gives.push(made({ id: "salvage", group: "firsts", part: "Etchspace Salvage", name: "Etchspace Salvage, all levels", how: "Valley's Aberrants.", every: "once", parts: tiers, gives: whole(tiers) }));
    gives.push(made({ id: "salvage-commissions", group: "firsts", part: "Etchspace Salvage", name: "Etchspace Salvage, commissions", how: `${jobs.length} commissions.`, every: "once", gives: pays(...jobs) }));
  });

  part("Echoes of War", () => {
    const names = table<Record<string, Row>>("GameMechanicTable"), groups = groupBy(like(/^reward_season_tower_achievement_\d+_\d+$/), (id) => id.split("_")[4]!);
    const each = [...groups].map(([no, ids]) => ({ no, name: say(names[`indie_battletower${no}`]?.gameName).replace(/[:-]? *(Normal|Agony)$/, "").trim(), gives: pays(...ids) })).filter((x) => x.name);
    const seasons = Object.values(table<Record<string, Row>>("SeasonTowerTable")).map((s) => ({ name: say(s.name), stages: new Set((Object.values(s.weeks) as Row[]).flatMap((w) => w.includeGameIdList.map((g: string) => g.replace(/\D/g, "")))) }));
    // Every stage pays once. A season brings three new ones and lets six older ones return.
    const now = seasons.at(-1)!, mine = each.filter((e) => now.stages.has(e.no)).map((e) => ({ name: e.name, gives: e.gives, fresh: !seasons.slice(0, -1).some((s) => s.stages.has(e.no)) })).sort((a, b) => Number(b.fresh) - Number(a.fresh)), fresh = mine.filter((e) => e.fresh);
    gives.push(made({ id: "echoes", group: "rounds", name: "Echoes of War", how: `The ${fresh.length} new stages of a season. The older ones that return pay too if you haven't done them yet.`, every: 21, needs: "Authority Level 40", parts: mine.map(({ name, gives: g, fresh: f }) => ({ name: f ? `${name} (new)` : name, gives: g })), gives: whole(fresh) }));
  });

  part("Events", () => {
    const stages = table<Record<string, Row>>("ActivityConditionalMultiStageTable"), signs = table<Record<string, Row>>("CheckInRewardTable");
    const KIND: Record<number, string> = { 2: "Sign-ins", 9: "Trying out Operators", 10: "Operator stories", 29: "Sanity back", 8: "Umbral Monument", 30: "Contingency Contract" };
    const taken = new Map<string, number>();
    for (const [id, a] of Object.entries(table<Record<string, Row>>("ActivityTable"))) {
      const name = say(a.name);
      // Left out are pages without anything to do, and those for people who come back after a long break.
      if (!name || /returnback|pullback|activity_more|benefits_display|gacha_beginner|level_rewards|newplayer_mission|weekly_task|seasontower/.test(id)) continue;
      // The free monthly pass can be claimed 30 times, although its table goes on for a few days more.
      const day = (signs[id]?.stageList ?? []).slice(0, /pristine_access/.test(id) ? 30 : undefined).map((s: Row) => ({ name: `Day ${s.day}`, gives: pays(s.rewardId) }));
      const step = Object.values((stages[id]?.stageList ?? {}) as Record<string, Row>).sort((x, y) => x.sortId - y.sortId).map((s, i) => ({ name: say(s.name) || `Stage ${i + 1}`, gives: pays(s.rewardId) }));
      // An overview only shows which things there are, with a 1 for each. How many is known for what counts toward pulls.
      const only = pays(a.rewardId).map((g) => (g.amount === 1 ? { ...g, amount: 0 } : g));
      const steps = filled(day.length ? day : step), got = steps.length && whole(steps).some((g) => g.amount) ? whole(steps) : only;
      if (!got.length) continue;
      const v = /v1d(\d)/.exec(id)?.[1] ?? /special_1_(\d)/.exec(a.timeId)?.[1] ?? /1_(\d)_\d/.exec(a.timeId)?.[1], key = slug(name), n = (taken.get(key) ?? 0) + 1;
      taken.set(key, n);
      events.push(made({ id: n > 1 ? `${key}-${n}` : key, group: "version", part: /timeunlimited/.test(id) ? "Events that stay" : v ? `Version 1.${v}` : KIND[a.type] ?? "Others", name, how: say(a.desc).slice(0, 300) || undefined, needs: a.conditions.map((c: Row) => say(c.desc)).filter(Boolean).join(". ") || undefined, every: "once", parts: steps.length ? steps : undefined, gives: got }));
    }
  });

  part("Engraved Medals", () => {
    const groups = new Map<string, string>(rows("AchievementTypeTable").flatMap((t) => t.achievementGroupData.map((g: Row) => [g.groupId, [say(t.categoryName), say(g.groupName)].filter(Boolean).join(", ")] as [string, string])));
    for (const a of rows("AchievementTable")) {
      const name = say(a.name), steps = Object.values(a.levelInfos as Record<string, Row>).map((l) => l.conditions.map((c: Row) => say(c.desc)).filter(Boolean).join(", ")).filter(Boolean);
      if (name) achievements.push(made({ id: `medal-${slug(a.achieveId)}`, group: "achievements", part: groups.get(a.groupId) ?? "Others", name, how: steps.join(" / ") || undefined, every: "once", gives: [{ name: "Engraved Medal", amount: 1 }] }));
    }
    gives.push(made({ id: "achievements", group: "achievements", name: `All ${achievements.length} Engraved Medals`, how: "They give nothing but the medal itself.", every: "once", gives: [{ name: "Engraved Medal", amount: achievements.length }] }));
  });

  part("Shops", () => {
    const CYCLE: Record<number, Pays["every"]> = { 1: "day", 2: "week" }, now = new RegExp(`_${version.replace(".", "_")}(_\\d+)?$`);
    const groups = rows("ShopGroupTable"), all = new Map(rows("ShopTable").map((s) => [s.shopId as string, s]));
    // 0.2 means that one pays a fifth. Where the price before is there as well, the other one is already the lower one.
    const price = (g: Row) => (g.cnDiscount > 0 && g.cnDiscount < 1 && !(g.randomGoodsStandardPrice > 0) ? Math.floor((g.price * Math.round(g.cnDiscount * 100)) / 100) : g.price);
    // The staple goods of an area come with the upgrades of its redistributors, which also say how many.
    const brought = new Map<string, { n: number; how: string }>();
    for (const c of rows("ShopChannelDevelopmentTable")) for (const [level, l] of Object.entries<Row>(c.channelLevelMap)) l.newGoodsList.forEach((id: string, i: number) => brought.set(id, { n: (brought.get(id)?.n ?? 0) + l.newGoodsNum[i], how: `Comes with the ${say(c.channelName)}, level ${level}.` }));
    const offers = new Map<string, Pays>();
    for (const g of rows("ShopGoodsTable")) {
      const s = all.get(g.shopId), got = pays(g.rewardId), costs = gift(g.moneyId, price(g)), by = brought.get(g.goodsId);
      if (!s || !got.length || !costs.length || g.shopId.startsWith("shop_activity_") || g.price < 0) continue;
      // What is sold for one version only carries its number at the end: "_1_7", or "_1_7_2" for its second banner. Offers of other versions still stand in the table.
      const passing = /^shop_pay_(green|yellow)/.test(g.shopId) ? g.limitCount > 0 : g.shopId === "shop_pay_weapon_gacha" || /_wpn_5_\d+_\d+_\d+$/.test(g.goodsId);
      if (passing && !now.test(g.goodsId)) continue;
      const shop = [say(groups.find((x) => x.shopIds.includes(s.shopId))?.shopGroupName), say(s.shopName)].filter(Boolean).join(", ");
      const elastic = s.shopId.startsWith("domainshop_page_rand"), picks = s.shopRefreshType === 1 || s.shopId === "shop_pay_weapon_weekly";
      const every = CYCLE[g.limitCountRefreshType] ?? CYCLE[s.shopRefreshCycleType] ?? (passing ? "version" : "once"), limit = by?.n ?? g.limitCount, same = JSON.stringify([shop, got, picks || costs, every, limit > 0]), had = offers.get(same);
      if (had) {
        // The same thing for the same price is one line, with all there is of it. Where the day decides on the price, the line says from where to where.
        if (by) Object.assign(had, { times: (had.times ?? 1) + limit, how: "Comes with the upgrades of the redistributors." });
        else { const [c] = had.costs!, all = [c!.amount, c!.most ?? c!.amount, costs[0]!.amount], least = Math.min(...all), most = Math.max(...all); c!.amount = least; if (most > least) c!.most = most; if (had.times && limit > had.times) had.times = limit; }
        continue;
      }
      const how = by?.how ?? (elastic ? "To sell again elsewhere. The price is another one every day, this is where it starts." : picks ? `Some of these goods are there each ${every}, not all.` : undefined);
      if (shop) offers.set(same, made({ id: `shop-${slug(g.goodsId)}`, group: "shops", part: shop, name: got[0]!.name, how, every, gives: got, costs, ...(elastic && { sure: "estimated" as const }), ...(limit > 1 ? { times: limit } : limit <= 0 && { times: 0 }) }));
    }
    shops.push(...offers.values());
  });

  part("Sanity", () => {
    for (const [id, g] of Object.entries(table<Record<string, Row>>("GameMechanicTable"))) {
      const name = say(g.gameName), got = pays(g.rewardId);
      if (g.gameCategory === "dungeon_resource" && name && got.length) gives.push(made({ id: `sanity-${slug(id)}`, group: "stamina", part: SANITY[/_([a-z]+)\d+$/.exec(id)?.[1] ?? ""] ?? "Others", name, every: "once", times: 0, gives: got, costs: [{ name: "Sanity", amount: g.costStamina }] }));
    }
  });

  return { lists: { gives: checked(gives), events: checked(events), achievements: checked(achievements), shops: checked(shops) }, missing };
}
