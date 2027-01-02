import type { Gift } from "../../app/core/live.ts";
import { amountOf, bare, checked, field, filled, folders, groupBy, open, parts, slug, sum, times, whole, type Lists, type Pays, type Row } from "./kit.ts";

// Genshin Impact, from https://gitlab.com/Dimbreath/animegamedata2 (the game's own tables, renewed with every version).
export const SOURCE = { name: "The game's own tables", url: "https://gitlab.com/Dimbreath/animegamedata2" };

const MONEY: Record<number, string> = { 201: "primogems", 223: "intertwined", 224: "acquaint" };
const NAMED: Record<number, string> = { 201: "Primogem", 202: "Mora", 203: "Genesis Crystal", 102: "Adventure EXP", 105: "Companionship EXP", 204: "Realm Currency", 104: "Reputation EXP" };
const REGIONS: Record<number, string> = { 1: "Mondstadt", 2: "Liyue", 3: "Inazuma", 4: "Sumeru", 5: "Fontaine", 6: "Natlan", 7: "Nod-Krai", 8: "Snezhnaya" };
/** Leftovers the makers never show to anybody. */
const NEVER = /\(test\)|\$HIDDEN|\$UNRELEASED|^test|（test）/i;
/** What is only counted while an event runs, such as how much is going on at a festival. It is gone afterwards, so it isn't a gift. */
const COUNTED = (id: number) => (id > 108 && id < 200) || (id > 399 && id < 500);
const DATE = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/;

export function read(root: string, _version: string, today = new Date().toISOString().slice(0, 10)): Lists {
  const table = open(`${root}/ExcelBinOutput`, ["ExcelConfigData.json", "ConfigData.json", ".json"]);
  const texts = open(`${root}/TextMap`);
  const words = { ...texts<Record<string, string>>("TextMap_MediumEN"), ...texts<Record<string, string>>("TextMapEN") };
  const say = (hash?: number) => plain(words[String(hash ?? 0)] ?? "");

  const named = new Map<number, string>();
  for (const t of ["Material", "Weapon", "HomeWorldFurniture", "Reliquary", "DisplayItem"]) for (const r of table(t)) named.set(r.id, say(r.nameTextMapHash));
  for (const [id, name] of Object.entries(NAMED)) named.set(Number(id), name);
  const gift = (id: number, amount: number, most?: number): Gift[] => {
    const name = COUNTED(id) ? "" : named.get(id);
    return name ? [{ name, amount, ...(most !== undefined && most > amount && { most }), ...(MONEY[id] && { currency: MONEY[id] }) }] : [];
  };
  const bundles = new Map<number, Gift[]>(table("Reward").map((r) => [r.rewardId, sum(
    ...[["hcoin", 201], ["mcoin", 203], ["scoin", 202], ["playerExp", 102], ["avatarExp", 105]].map(([k, id]) => (r[k!] ? gift(id as number, r[k!]) : [])),
    ...(r.rewardItemList ?? []).map((x: Row) => (x.itemId && x.itemCount ? gift(x.itemId, x.itemCount) : [])),
  )]));
  const pays = (...ids: (number | undefined)[]) => sum(...ids.map((id) => bundles.get(id ?? 0)));
  /** What the game shows as the reward before one starts. An amount like "1;3" means one to three. */
  const shown = new Map<number, Gift[]>(table("RewardPreview").map((r) => [r.id ?? 0, sum(...(r.previewItems ?? []).map((x: Row) => {
    const [least, most] = String(x.count ?? "").split(";").map(Number);
    return x.id && Number.isFinite(least) ? gift(x.id, least!, most) : [];
  }))]));
  const tasks = new Map<number, Row>(table("NewActivityWatcher").map((w) => [w.id, w]));

  const gives: Pays[] = [], achievements: Pays[] = [], quests: Pays[] = [], shops: Pays[] = [], events: Pays[] = [], missing: string[] = [];
  const made = (g: Omit<Pays, "sure"> & Partial<Pays>): Pays => ({ sure: "exact", ...g });
  const part = parts(missing);

  part("Daily commissions", () => {
    // The last column is for the highest Adventure Ranks. Each of the four is the same, Katheryne adds the second row once.
    const [one, , ,] = table("DailyTaskReward"), last = one!.dropVec.filter((x: Row) => x.previewRewardId).at(-1);
    const each = shown.get(last.previewRewardId)!;
    gives.push(made({ id: "commissions", group: "day", name: "Daily commissions", how: "Four commissions, or the same points from adventures in the world. Then Katheryne.", every: "day", needs: "Adventure Rank 12",
      parts: [{ name: "Four commissions", gives: times(each, 4) }, { name: "Katheryne", gives: gift(201, 20) }], gives: sum(times(each, 4), gift(201, 20)) }));
  });

  part("Spiral Abyss", () => {
    const rounds = table("TowerSchedule").filter((s) => s.schedules?.some((x: Row) => x.openTime)), now = rounds.at(-1)!;
    const floors = table("TowerReward").filter((r) => r.rewardGroup === now.rewardGroup).sort((a, b) => a.floor - b.floor);
    const stars = (f: Row) => [3, 6, 9].map((n) => ({ name: `Floor ${f.floor}, ${n} stars`, gives: pays(f[`rewardId${n}Stars`]) }));
    const rooms = (f: Row) => ({ name: `Floor ${f.floor}, the three chambers`, gives: pays(...f.rewardIdRoom) });
    const moon = floors.filter((f) => f.floor >= 9).flatMap((f) => [...stars(f), rooms(f)]), first = floors.filter((f) => f.floor < 9).flatMap((f) => [...stars(f), rooms(f)]);
    gives.push(made({ id: "abyss", group: "rounds", name: "Spiral Abyss, floors 9 to 12", how: "All 36 stars. Starts anew on the 16th of each month.", every: "month", parts: filled(moon), gives: whole(moon) }));
    gives.push(made({ id: "abyss-corridor", group: "firsts", part: "Spiral Abyss", name: "Spiral Abyss, floors 1 to 8", how: "All 72 stars, once only.", every: "once", parts: filled(first), gives: whole(first) }));
  });

  part("Imaginarium Theater", () => {
    const rows = table("RoleCombatReward"), seasons = table("RoleCombatSchedule"), once = table("RoleCombatOneoffReward"), medals = table("RoleCombatMedalReward");
    const both = (a: Row[], b: Row[]) => Object.keys(a[0]!).filter((k) => b.some((r) => k in r));
    const act = both(rows, once).find((k) => rows.every((r) => r[k] >= 1 && r[k] <= 12))!, pay = both(rows, once).find((k) => k !== act)!;
    const set = Object.keys(rows[0]!).find((k) => k !== act && k !== pay)!;
    const season = seasons.filter((s) => s.beginTimeStr < "2090" && s.beginTimeStr.slice(0, 10) <= today).at(-1)!;
    const acts = rows.filter((r) => r[set] === season[set]).map((r, i, all) => ({ name: `Act ${r[act]}${all[i - 1]?.[act] === r[act] ? `, extra stage ${all.slice(0, i).filter((x) => x[act] === r[act]).length}` : ""}`, gives: pays(r[pay]) }));
    const stars = Object.keys(medals[0]!).find((k) => k !== set && k !== "rewardId")!;
    const marks = medals.filter((m) => m[set] === Math.max(...medals.map((x) => x[set]))).map((m) => ({ name: `${m[stars]} stars`, gives: pays(m.rewardId) }));
    gives.push(made({ id: "theater", group: "rounds", name: "Imaginarium Theater", how: "All acts on the highest difficulty, with every star. Starts anew on the 1st of each month.", every: "month", parts: filled([...acts, ...marks]), gives: whole([...acts, ...marks]) }));
    const firsts = once.map((r) => ({ name: `Act ${r[act]} for the first time`, gives: pays(r[pay]) }));
    gives.push(made({ id: "theater-first", group: "firsts", part: "Imaginarium Theater", name: "Imaginarium Theater, first time", how: "Every act once, over all seasons together.", every: "once", parts: filled(firsts), gives: whole(firsts) }));
  });

  part("Stygian Onslaught", () => {
    const rounds = table("LeyLineChallenge"), levels = new Map(table("LeyLineLevel").map((l) => [l.id, l])), names = table("LeyLineDifficulty").map((d) => say(d.nameTextMapHash));
    const start = field(rounds, (v, r) => typeof v === "string" && DATE.test(v) && Object.values(r).every((o) => !DATE.test(String(o)) || String(o) >= v));
    const now = rounds.filter((r) => r[start].slice(0, 10) <= today).at(-1)!;
    const all = (now.levelIdList as number[]).map((id, i) => ({ name: names[i] ?? `Step ${i + 1}`, gives: pays(...levels.get(id)!.watcherList.map((w: number) => tasks.get(w)?.rewardID)) }));
    gives.push(made({ id: "stygian", group: "rounds", name: "Stygian Onslaught", how: "Every difficulty up to Dire. Primogems are only in the first three.", every: "version", parts: filled(all), gives: whole(all) }));
  });

  part("Achievements", () => {
    const books = new Map(table("AchievementGoal").map((g) => [g.id ?? 0, say(g.nameTextMapHash)]));
    for (const a of table("Achievement")) {
      const name = say(a.titleTextMapHash);
      if (a.isDisuse || !name || NEVER.test(name)) continue;
      achievements.push(made({ id: `achievement-${a.id}`, group: "achievements", part: books.get(a.goalId ?? 0) ?? "Others", name, how: say(a.descTextMapHash).replaceAll("{param0}", String(a.progress ?? 1)), every: "once", gives: pays(a.finishRewardId) }));
    }
    gives.push(made({ id: "achievements", group: "achievements", name: `All ${achievements.length.toLocaleString("en")} achievements`, every: "once", parts: folders(achievements, (a) => a.part!, "achievements"), gives: whole(achievements) }));
  });

  part("Quests", () => {
    const chapters = new Map(table("Chapter").map((c) => [c.id, c])), known = new Set(shown.keys());
    const KIND: Record<string, string> = { AQ: "Archon Quests", LQ: "Story Quests", WQ: "World Quests", EQ: "Event quests", IQ: "Commissions" };
    // The newest quests name their reward in a scrambled field, as the number of a preview.
    const rows = table("MainQuest"), later = rows.filter((m) => !m.rewardIdList?.some(Boolean));
    const extra = Object.keys(Object.assign({}, ...later)).find((k) => /^[A-Z]{11}$/.test(k) && later.filter((m) => Array.isArray(m[k]) && m[k].length && m[k].every((v: unknown) => known.has(v as number) && (v as number) > 20_000)).length > 50);
    let unnamed = 0;
    for (const m of rows) {
      const got = sum(pays(...(m.rewardIdList ?? [])), ...(extra ? (m[extra] ?? []) : []).map((id: number) => shown.get(id)));
      if (!got.length) continue;
      const name = say(m.titleTextMapHash), kind = m.activityId ? "EQ" : m.type ?? "AQ";
      if (!name) { unnamed += amountOf(got, "primogems") ? 1 : 0; continue; }
      if (NEVER.test(name) || kind === "IQ") continue;
      const c = chapters.get(m.chapterId), no = say(c?.chapterNumTextMapHash), title = say(c?.chapterTitleTextMapHash), where = REGIONS[c?.cityId];
      quests.push(made({ id: `quest-${m.id}`, group: "story", part: KIND[kind] ?? "World Quests", name, how: [where, no, title].filter(Boolean).join(", ") || undefined, every: m.repeatable ? "day" : "once", gives: got }));
    }
    if (unnamed) missing.push(`Quests: ${unnamed} with Primogems have no name in the tables and are left out.`);
    for (const [kind, list] of groupBy(quests, (q) => q.part!)) {
      if (kind === "Event quests") continue;
      const chapter = folders(list, (q) => q.how ?? "Without a chapter", "quests"), region = folders(list, (q) => Object.values(REGIONS).find((r) => q.how?.startsWith(r)) ?? "Others", "quests");
      gives.push(made({ id: `quests-${slug(kind)}`, group: "story", name: `All ${kind}`, how: `${list.length.toLocaleString("en")} quests.`, every: "once", parts: chapter.length <= 60 ? chapter : region, gives: whole(list) }));
    }
  });

  part("Events", () => {
    const during = groupBy(table("MainQuest").filter((m) => m.activityId), (m) => m.activityId as number);
    // Newest first, so an event that came back is there once, as it was the last time.
    for (const a of [...table("NewActivity")].reverse()) {
      const name = say(a.nameTextMapHash), id = slug(name);
      if (!id || NEVER.test(name) || events.some((e) => e.id === id)) continue;
      const goals = (a.watcherId ?? []).map((w: number) => tasks.get(w)).filter(Boolean).map((w: Row) => {
        const told = say(w.activitychallengetipsTextMapHash).replace(/^#/, "").replace(/\{NON_BREAK_SPACE\}/g, " ").replace(/\{param(\d)\}/g, (_, n: string) => (n === "0" ? Number(w.progress ?? 1).toLocaleString("en") : w.triggerConfig.paramList[Number(n) - 1] ?? "")).trim();
        return { name: told || (/QUEST/.test(w.triggerConfig.triggerType) ? "A quest of the event" : "A goal of the event"), gives: pays(w.rewardID) };
      });
      const all = filled([...(during.get(a.activityId) ?? []).map((m) => ({ name: `Quest: ${say(m.titleTextMapHash) || "without a name"}`, gives: pays(...(m.rewardIdList ?? [])) })), ...goals]);
      if (all.length) events.push(made({ id, group: "version", name, every: "once", parts: all, gives: whole(all) }));
    }
  });

  part("Hangouts", () => {
    const chapters = new Map(table("Chapter").map((c) => [c.id, c]));
    for (const [id, rows] of groupBy(table("CoopReward"), (r) => r.chapterId as number)) {
      const all = rows.map((r) => ({ name: say(r.condTipTextMapHash), gives: pays(r.rewardId) })), c = chapters.get(Math.floor(id / 100) === 0 ? id : id) ?? chapters.get(Math.floor(id / 10));
      gives.push(made({ id: `hangout-${id}`, group: "story", part: "Hangouts", name: say(c?.chapterTitleTextMapHash) || `Hangout ${id}`, how: [say(c?.chapterNumTextMapHash), "all endings"].filter(Boolean).join(", "), every: "once", parts: all, gives: whole(all) }));
    }
  });

  part("Exploring", () => {
    const levels = groupBy(table("CityLevelup").filter((r) => r.rewardID), (r) => r.cityId as number);
    for (const [city, rows] of levels) {
      const all = rows.map((r) => ({ name: `Level ${r.level + 1}`, gives: pays(r.rewardID) }));
      gives.push(made({ id: `statue-${city}`, group: "exploring", part: REGIONS[city] ?? `Region ${city}`, name: "Statue of The Seven", how: "Every level, with the oculi found in this region.", every: "once", parts: all, gives: whole(all) }));
    }
    const points = table("TransPointReward").filter((r) => r.rewardId);
    gives.push(made({ id: "waypoints", group: "exploring", part: "Everywhere", name: `All ${points.length} waypoints and domains`, how: "Each one unlocked for the first time.", every: "once", gives: pays(...points.map((r) => r.rewardId)) }));
    const names = new Map(table("OfferingOpenState").map((o) => [o.offeringId, say(o.nameTextMapHash) || Object.values(o).map((v) => (typeof v === "number" ? say(v).match(/^(.+?) (?:Offering|Upgrade)\(s\) Available$/)?.[1] : "")).find(Boolean)]));
    for (const [id, rows] of groupBy(table("OfferingLevelUp").filter((r) => r.rewardId), (r) => r.offeringId as number)) {
      const all = rows.map((r) => ({ name: `Level ${r.level}`, gives: pays(r.rewardId) })), name = names.get(id);
      if (!name) { missing.push(`Offering ${id} has no name in the tables and is left out.`); continue; }
      gives.push(made({ id: `offering-${id}`, group: "exploring", part: "Offerings", name, how: `All ${rows.length} levels.`, every: "once", parts: filled(all), gives: whole(all) }));
    }
  });

  part("First clears", () => {
    const halls = table("Dungeon").filter((d) => d.firstPassRewardPreviewID && d.type === "DUNGEON_FIGHT" && say(d.nameTextMapHash) && !NEVER.test(say(d.nameTextMapHash)));
    const all = halls.map((d) => ({ name: say(d.nameTextMapHash), gives: shown.get(d.firstPassRewardPreviewID) ?? [] }));
    gives.push(made({ id: "domains-first", group: "firsts", part: "Domains", name: "One-time domains", how: "Each one cleared for the first time.", every: "once", parts: filled(all), gives: whole(all) }));
  });

  part("Levels", () => {
    const ranks = table("PlayerLevel").filter((r) => r.rewardId).map((r) => ({ name: `Adventure Rank ${r.level}`, gives: pays(r.rewardId) }));
    gives.push(made({ id: "adventure-rank", group: "firsts", part: "Levels", name: "Adventure Rank", how: "Katheryne hands them out.", every: "once", parts: ranks, gives: whole(ranks) }));
    const trust = table("HomeworldLevel").filter((r) => r.rewardId).map((r) => ({ name: `Trust Rank ${r.level}`, gives: pays(r.rewardId) }));
    gives.push(made({ id: "trust-rank", group: "firsts", part: "Levels", name: "Serenitea Pot, Trust Rank", every: "once", parts: trust, gives: whole(trust) }));
    const cards = table("GCGLevel").filter((r) => r.rewardId).map((r) => ({ name: `Player Level ${r.level}`, gives: pays(r.rewardId) }));
    gives.push(made({ id: "card-level", group: "firsts", part: "Levels", name: "Genius Invokation TCG, Player Level", every: "once", parts: cards, gives: whole(cards) }));
    const rises = (table("Avatar").find((a) => a.avatarPromoteRewardIdList?.length)?.avatarPromoteRewardIdList as number[]).map((id, i) => ({ name: `Phase ${[1, 3, 5][i]}`, gives: pays(id) }));
    gives.push(made({ id: "ascension", group: "firsts", part: "Levels", name: "Ascending one character", how: "Each character once.", every: "once", times: 0, parts: filled(rises), gives: whole(rises) }));
    const marks = table("InvestigationTarget");
    for (const i of table("Investigation").filter((x) => x.rewardId)) {
      const name = say(i.titleTextMapHash), all = [...marks.filter((m) => m.investigationId === i.id && m.rewardId).map((m) => ({ name: say(m.infoDesTextMapHash), gives: pays(m.rewardId) })), { name: "The whole page", gives: pays(i.rewardId) }];
      const book = i.id < 20_000 ? "Adventurer Handbook" : i.id < 30_000 ? "Serenitea Pot" : "Genius Invokation TCG";
      gives.push(made({ id: `handbook-${i.id}`, group: "firsts", part: "Handbook", name: `${book}, ${name}`, every: "once", parts: filled(all), gives: whole(all) }));
    }
    const tips = table("PushTips").filter((p) => p.rewardId);
    gives.push(made({ id: "tutorials", group: "firsts", part: "Reading", name: `All ${tips.length} tutorials and enemy notes`, how: "Open each one in the Archive once.", every: "once", gives: pays(...tips.map((p) => p.rewardId)) }));
  });

  part("Battle Pass", () => {
    const rows = table("BattlePassReward"), passes = table("BattlePassSchedule"), now = passes.filter((p) => p.beginDateStr.slice(0, 10) <= today && p.beginDateStr > "2020").at(-1)!;
    const lists = Object.keys(rows[0]!).filter((k) => Array.isArray(rows[0]![k])), set = field(rows, (v) => typeof v === "number" && v >= 1 && v < 10, ["level"]);
    const mine = rows.filter((r) => r[set] === (now.levelRewardIndexId ?? 1)), of = (k: string) => mine.map((r) => ({ name: `Level ${r.level}`, gives: pays(...r[k].filter(Boolean)) }));
    // The free half has Acquaint Fates, the paid one Intertwined Fates.
    const free = lists.find((k) => amountOf(whole(of(k)), "acquaint"))!, paid = lists.find((k) => k !== free)!;
    gives.push(made({ id: "battle-pass", group: "version", name: "Battle Pass, free half", how: `"${say(now.titleNameTextMapHash)}", up to level 50.`, every: "version", needs: "Adventure Rank 20", parts: filled(of(free)), gives: whole(of(free)) }));
    gives.push(made({ id: "gnostic-hymn", group: "passes", name: "Gnostic Hymn", how: "The paid half of the Battle Pass, up to level 50.", every: "version", parts: filled(of(paid)), gives: whole(of(paid)) }));
  });

  part("Passes and crystals", () => {
    const [card] = table("ProductCardDetail");
    gives.push(made({ id: "welkin", group: "passes", name: "Blessing of the Welkin Moon", how: `${card!.days} days. The Primogems come by logging in each day.`, every: card!.days, gives: sum(gift(201, card!.hcoinPerDay * card!.days), gift(203, card!.mcoinBase)) }));
    const packs = table("ProductMcoinDetail"), size = field(packs, (v) => typeof v === "number" && v >= 60 && v <= 6480 && v % 20 === 0, ["mcoinNonFirst"]);
    for (const p of [...packs].sort((a, b) => a[size] - b[size])) gives.push(made({ id: `crystals-${p[size]}`, group: "passes", name: `${p[size].toLocaleString("en")} Genesis Crystals`, how: `Each crystal can be made into a Primogem. The first time it gives ${(p[size] * 2).toLocaleString("en")}.`, every: "once", times: 0, gives: gift(203, p[size] + (p.mcoinNonFirst ?? 0)) }));
  });

  part("Shops", () => {
    const COIN: Record<string, string> = { "Masterless Stardust": "Stardust Exchange", "Masterless Starglitter": "Starglitter Exchange", "Realm Currency": "Realm Depot", "Anemo Sigil": "Souvenir shop, Mondstadt", "Geo Sigil": "Souvenir shop, Liyue", "Electro Sigil": "Souvenir shop, Inazuma", "Dendro Sigil": "Souvenir shop, Sumeru", "Hydro Sigil": "Souvenir shop, Fontaine", "Pyro Sigil": "Souvenir shop, Natlan", "Luna Sigil": "Souvenir shop, Nod-Krai", Primogem: "Primogems" };
    const often: Record<string, Pays["every"]> = { SHOP_REFRESH_DAILY: "day", SHOP_REFRESH_WEEKLY: "week", SHOP_REFRESH_MONTHLY: "month" };
    const clock = `${today} 12:00:00`, pots = new Set(table("HomeWorldFurniture").map((f) => f.id));
    for (const g of table("ShopGoods")) {
      if ((g.beginTime && g.beginTime > clock) || (g.endTime && g.endTime < clock) || !g.itemId || pots.has(g.itemId)) continue;
      const costs = sum(...g.costItems.map((c: Row) => (c.id ? gift(c.id, c.count) : [])), g.costHcoin ? gift(201, g.costHcoin) : [], g.costScoin ? gift(202, g.costScoin) : []);
      const shop = COIN[costs.find((c) => COIN[c.name])?.name ?? ""], got = gift(g.itemId, g.itemCount ?? 1);
      if (!shop || !got.length || (shop === "Primogems" && !got[0]!.currency)) continue;
      shops.push(made({ id: `shop-${g.goodsId}`, group: "shops", part: shop, name: got[0]!.name, every: g.buyLimit ? often[g.refreshType] ?? "once" : "once", gives: got, costs, ...(g.buyLimit > 1 && { times: g.buyLimit }), ...(!g.buyLimit && { times: 0 }) }));
    }
    const fates = shops.filter((s) => s.part === "Stardust Exchange" && s.every === "month" && s.gives[0]!.currency);
    if (fates.length) gives.push(made({ id: "stardust-fates", group: "version", name: "Fates from the Stardust Exchange", how: `${fates.map((f) => `${f.times} × ${f.name}`).join(" and ")}, each for ${fates[0]!.costs![0]!.amount} Masterless Stardust. New on the 1st of each month.`, every: "month", gives: sum(...fates.map((f) => times(f.gives, f.times ?? 1))), costs: sum(...fates.map((f) => times(f.costs!, f.times ?? 1))) }));
    const tests = table("TrialAvatarActivityData").at(-1)!;
    gives.push(made({ id: "test-run", group: "version", name: "One character test run", how: "Each character on a running banner has one.", every: "version", gives: pays(tests.firstPassReward) }));
  });

  return { lists: { gives: checked(gives), achievements: checked(achievements), quests: checked(quests), shops: checked(shops), events: checked(events) }, missing };
}

/** The player's own name becomes "Traveler". */
const plain = (text: string) => bare(text.replace(/\{NICKNAME\}/g, "Traveler").replace(/\{M#([^}]*)\}\{F#([^}]*)\}/g, (_, m: string, f: string) => (m === f ? m : `${m}/${f}`)).replace(/^#/, ""));
