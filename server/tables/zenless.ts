import type { Gift } from "../../app/core/live.ts";
import { bare, checked, field, filled, folders, groupBy, open, parts, sum, whole, type Lists, type Pays, type Row } from "./kit.ts";

// Zenless Zone Zero, from https://git.mero.moe/dimbreath/ZenlessData (the game's own tables, renewed with every version).
// All names of fields are scrambled, but the same name means the same thing in every table. So each is found once, by what it holds.
export const SOURCE = { name: "The game's own tables", url: "https://git.mero.moe/dimbreath/ZenlessData" };

const MONEY: Record<number, string> = { 100: "polychromes", 110: "master-tapes", 111: "encrypted-tapes", 112: "boopons" };

export function read(root: string): Lists {
  const files = open(`${root}/FileCfg`, ["TemplateTb.json"]), texts = open(`${root}/TextMap`);
  // Each file is a box with one list in it.
  const table = (name: string): Row[] => { const box = files<unknown>(name); return (Array.isArray(box) ? box : Object.values(box as object).find(Array.isArray) ?? []) as Row[]; };
  const words = { ...texts<Record<string, string>>("TextMap_ENTemplateTb"), ...texts<Record<string, string>>("TextMap_ENOverwriteTemplateTb") };
  const say = (key: unknown) => bare((typeof key === "string" && words[key]) || "").replace(/\{M#([^}]*)\}\{F#([^}]*)\}/g, (_, m: string, f: string) => (m === f ? m : `${m}/${f}`)).replace(/\{[^}]*\}/g, "");
  const key = (rows: Row[], looks: RegExp) => field(rows, (v) => typeof v === "string" && (v === "" || looks.test(v)));
  const number = (v: unknown): v is number => typeof v === "number";

  const items = table("Item"), itemId = Object.keys(items[0]!).find((k) => number(items[0]![k]) && new Set(items.map((i) => i[k])).size === items.length)!;
  const itemName = Object.keys(items[0]!).filter((k) => typeof items[0]![k] === "string").sort((a, b) => items.filter((i) => /name\d*$/i.test(i[b])).length - items.filter((i) => /name\d*$/i.test(i[a])).length)[0]!;
  const named = new Map<number, string>(items.map((i) => [i[itemId], say(i[itemName])]));
  /** Two tables of bundles: one for what is given once, one for what comes again. */
  const bundles = (name: string) => {
    const rows = table(name), list = Object.keys(rows[0]!).find((k) => Array.isArray(rows[0]![k]))!, lines = rows.flatMap((r) => r[list] as Row[]);
    const id = Object.keys(rows[0]!).filter((k) => number(rows[0]![k])).sort((a, b) => new Set(rows.map((r) => r[b])).size - new Set(rows.map((r) => r[a])).size)[0]!;
    const what = field(lines, (v) => number(v) && named.has(v)), much = Object.keys(lines[0]!).filter((k) => k !== what).sort((a, b) => lines.reduce((n, l) => n + l[b] - l[a], 0))[0]!;
    return { id, map: new Map<number, Gift[]>(rows.map((r) => [r[id], sum(...r[list].map((l: Row) => { const name = named.get(l[what]); return name && l[much] > 0 ? [{ name, amount: l[much], ...(MONEY[l[what]] && { currency: MONEY[l[what]] }) }] : []; }))])) };
  };
  const once = bundles("OnceReward").map, again = bundles("Reward").map;
  const pays = (ids: unknown, from = once) => sum(...[ids].flat().map((id) => from.get(id as number)));
  /** The field of a table with the numbers of bundles. */
  const bundle = (rows: Row[], from = once) => field(rows, (v) => [v].flat().some((x) => number(x) && x > 0 && from.has(x)), [], true);

  const gives: Pays[] = [], achievements: Pays[] = [], quests: Pays[] = [], missing: string[] = [];
  const made = (g: Omit<Pays, "sure">): Pays => ({ sure: "exact", ...g });
  const part = parts(missing);

  part("Daily errands", () => {
    const [row] = table("VitalityReward"), [points, got] = Object.values(row!).filter(Array.isArray).sort((a, b) => a[0] - b[0]) as [number[], number[]];
    const all = got.map((id, i) => ({ name: `${points[i]} Engagement`, gives: pays(id, again) }));
    gives.push(made({ id: "engagement", group: "day", name: "Daily errands", how: "400 Engagement.", every: "day", parts: filled(all), gives: whole(all) }));
  });

  part("Ridu Weekly", () => {
    const rows = table("WeeklyBingoReward"), pay = bundle(rows, again);
    // Each version has its own sheet. The last one is running.
    const sheet = Object.keys(rows[0]!).find((k) => number(rows[0]![k]) && rows[0]![k] > 1_000_000)!, now = rows.at(-1)![sheet], points = Object.keys(rows.at(-1)!).find((k) => number(rows.at(-1)![k]) && rows.at(-1)![k] >= 1000 && rows.at(-1)![k] < 10_000)!;
    const all = rows.filter((r) => r[sheet] === now && r[pay]).map((r) => ({ name: `${r[points].toLocaleString("en")} points`, gives: pays(r[pay], again) }));
    gives.push(made({ id: "ridu-weekly", group: "week", name: "Ridu Weekly", how: "All tasks of the week.", every: "week", parts: filled(all), gives: whole(all) }));
  });

  part("Shiyu Defense", () => {
    // One row per frontier, with one list for each of the ranks B, A and S.
    const rows = table("RewardInfo"), set = Object.keys(rows[0]!).find((k) => number(rows[0]![k]) && rows[0]![k] >= 100)!, no = Object.keys(rows[0]!).find((k) => number(rows[0]![k]) && k !== set)!;
    const of = (id: number, from: Map<number, Gift[]>) => rows.filter((r) => r[set] === id).map((r) => ({ name: `Frontier ${r[no]}`, gives: sum(...Object.values(r).filter(Array.isArray).map((l) => pays(l, from))) }));
    const now = of(Math.max(...rows.map((r) => r[set])), again);
    gives.push(made({ id: "shiyu", group: "rounds", name: "Shiyu Defense, Critical Node", how: "Rank S on every frontier.", every: 14, parts: filled(now), gives: whole(now) }));
    for (const [id, name] of [[101, "Stable Node"], [102, "Disputed Node"]] as const) { const all = of(id, once); if (whole(all).length) gives.push(made({ id: `shiyu-${id}`, group: "firsts", part: "Shiyu Defense", name: `Shiyu Defense, ${name}`, how: "Rank S on every frontier, once only.", every: "once", parts: filled(all), gives: whole(all) })); }
  });

  part("Deadly Assault", () => {
    const rows = table("BossRewardInfo"), pay = Object.keys(rows[0]!).find((k) => Array.isArray(rows[0]![k]) && again.has(rows[0]![k][0]))!, [set, no] = Object.keys(rows[0]!).filter((k) => number(rows[0]![k])).sort((a, b) => rows[0]![b] - rows[0]![a]);
    const all = rows.filter((r) => r[set!] === rows[0]![set!]).map((r) => ({ name: `${r[no!]} ${r[no!] === 1 ? "star" : "stars"}`, gives: pays(r[pay], again) }));
    gives.push(made({ id: "deadly-assault", group: "rounds", name: "Deadly Assault", how: "All nine stars. Polychromes are in the first six.", every: 14, parts: filled(all), gives: whole(all) }));
  });

  part("Achievements", () => {
    const rows = table("Achievement"), name = key(rows, /^AchievementName_/), how = key(rows, /^AchievementDes_/), book = field(rows, (v) => `Achievement_SecondClassName_${v}` in words), pay = bundle(rows);
    const target = field(rows, (v) => number(v) && v >= 1, [book, pay, ...Object.keys(rows[0]!).filter((k) => new Set(rows.map((r) => r[k])).size === rows.length)]);
    for (const a of rows) {
      const title = say(a[name]), got = pays(a[pay]);
      if (title && got.length) achievements.push(made({ id: `achievement-${String(a[name]).replace(/\D/g, "")}`, group: "achievements", part: say(`Achievement_SecondClassName_${a[book]}`), name: title, how: say(a[how]).replaceAll("{0}", String(a[target])) || undefined, every: "once", gives: got }));
    }
    part("Arcade", () => {
      const rows = table("ArcadeAchievementConfig"), name = key(rows, /^Arcade\w*Name/i), how = key(rows, /^Arcade\w*Des/i), pay = bundle(rows);
      for (const a of rows) { const title = say(a[name]), got = pays(a[pay]); if (title && got.length) achievements.push(made({ id: `arcade-${String(a[name]).replace(/\D/g, "")}`, group: "achievements", part: "Arcade games", name: title, how: say(a[how]) || undefined, every: "once", gives: got })); }
    });
    gives.push(made({ id: "achievements", group: "achievements", name: `All ${achievements.length.toLocaleString("en")} achievements`, every: "once", parts: folders(achievements, (a) => a.part!, "achievements"), gives: whole(achievements) }));
  });

  part("Commissions", () => {
    const rows = table("QuestConfig"), paid = rows.filter((r) => Object.values(r).some((v) => number(v) && v > 100_000 && once.has(v)));
    const id = Object.keys(rows[0]!).find((k) => number(rows[0]![k]) && new Set(rows.map((r) => r[k])).size === rows.length)!, pay = bundle(rows), kind = Object.keys(rows[0]!).find((k) => k !== id && rows.every((r) => number(r[k]) && r[k] >= 0 && r[k] < 100) && new Set(rows.map((r) => r[k])).size > 9)!;
    const name = Object.keys(rows[0]!).filter((k) => typeof rows[0]![k] === "string").sort((a, b) => paid.filter((r) => say(r[b])).length - paid.filter((r) => say(r[a])).length)[0]!;
    const KIND: Record<number, string> = { 3: "Commissions in the Hollows", 4: "Combat and special commissions", 5: "Around the city" };
    const MANY: Record<number, [string, string, string]> = { 6: ["targets", "Extra goals inside commissions", "Goals such as \"Complete the commission with no defeated characters\"."], 22: ["battle-trial", "Simulated Battle Trial, all floors", "Each floor cleared for the first time."], 8: ["training-goals", "Goals for new Proxies", "Goals such as \"Upgrade 3 Agents to Lv. 20\"."], 17: ["lessons", "Lessons in fighting", "Each lesson once."] };
    for (const r of paid) {
      const title = say(r[name]), got = pays(r[pay]);
      if (KIND[r[kind]] && title && got.length) quests.push(made({ id: `quest-${r[id]}`, group: "story", part: KIND[r[kind]]!, name: title, every: "once", gives: got }));
    }
    const areas = table("MiniscapeQuest"), mine = Object.keys(areas[0]!).find((k) => number(areas[0]![k]) && new Set(areas.map((r) => r[k])).size === areas.length)!, title = key(areas, /^QuestName_/), where = key(areas, /^Miniscape_AreaName/), pays2 = Object.keys(areas[0]!).find((k) => areas.every((r) => Array.isArray(r[k]) && r[k].every((v: unknown) => number(v) && once.has(v))) && areas.some((r) => r[k].length))!;
    for (const r of areas) { const got = pays(r[pays2]); if (say(r[title]) && got.length) quests.push(made({ id: `area-${r[mine]}`, group: "story", part: "Investigation Zones", name: say(r[title]), how: say(r[where]) || undefined, every: "once", gives: got })); }
    for (const [what, list] of groupBy(quests, (q) => q.part!)) gives.push(made({ id: `quests-${what.split(" ")[0]!.toLowerCase()}`, group: "story", name: what, how: `${list.length.toLocaleString("en")} in all, also those of past events.`, every: "once", parts: what === "Investigation Zones" ? folders(list, (q) => q.how ?? "Elsewhere", "commissions") : undefined, gives: whole(list) }));
    for (const [no, [slug, what, how]] of Object.entries(MANY)) { const got = sum(...paid.filter((r) => r[kind] === Number(no)).map((r) => pays(r[pay]))); if (got.length) gives.push(made({ id: slug, group: slug === "targets" ? "story" : "firsts", part: slug === "targets" ? undefined : "Training", name: what, how, every: "once", gives: got })); }
  });

  part("Hollow Zero", () => {
    const MODE: Record<number, string> = { 101001: "Hollow Zero, Withered Domain", 101002: "Hollow Zero, Lost Void" };
    const TABLES = [["AbyssRewardBar", "research level"], ["AbyssRewardQuestGroup", "goals"], ["AbyssRewardCumulateGroup", "sum of goals"]] as const;
    for (const [name, what] of TABLES) {
      const rows = table(name), pay = bundle(rows), mode = field(rows, (v) => number(v) && v in MODE);
      for (const [id, list] of groupBy(rows, (r) => r[mode] as number)) {
        const got = sum(...list.map((r) => pays(r[pay])));
        if (got.length) gives.push(made({ id: `${name.toLowerCase()}-${id}`, group: "firsts", part: "Hollow Zero", name: `${MODE[id]}, ${what}`, how: `All ${list.length} ${what === "research level" ? "levels" : "steps"}.`, every: "once", gives: got }));
      }
    }
  });

  part("Levels and firsts", () => {
    const ranks = table("YorozuyaLevel"), pay = bundle(ranks), all = ranks.map((r, i) => ({ name: `Inter-Knot Level ${i + 1}`, gives: pays(r[pay]) }));
    gives.push(made({ id: "inter-knot-level", group: "firsts", part: "Levels", name: "Inter-Knot Level", how: "Waiting at Random Play.", every: "once", parts: filled(all), gives: whole(all) }));
    for (const [name, title, what] of [["AvatarLevelAdvance", "Promoting one Agent", "Each Agent once."], ["BuddyLevelAdvance", "Promoting one Bangboo", "Each Bangboo once."]] as const) {
      const rows = table(name), pay = bundle(rows), first = rows.filter((r) => pays(r[pay]).length).slice(0, 12), who = Object.keys(first[0]!).find((k) => number(first[0]![k]) && first[0]![k] > 1000 && k !== pay)!;
      const mine = first.filter((r) => r[who] === first[0]![who]).map((r, i) => ({ name: `Promotion ${i + 1} with a gift`, gives: pays(r[pay]) }));
      gives.push(made({ id: name.toLowerCase(), group: "firsts", part: "Levels", name: title, how: what, every: "once", times: 0, parts: mine, gives: whole(mine) }));
    }
    part("Time with Agents", () => {
      const dates = table("PartnerDateReward"), pay = bundle(dates), whose = field(dates, (v) => number(v) && v > 100_000 && v < 1_000_000);
      // Every Agent gives the same, so the first one is enough. Names of Agents who aren't out yet stay out of it.
      const one = sum(...dates.filter((r) => r[whose] === dates[0]![whose]).map((r) => pays(r[pay])));
      gives.push(made({ id: "trust", group: "firsts", part: "Agents", name: "Time with one Agent", how: "Outings and events. Each Agent once.", every: "once", times: 0, gives: one }));
    });
    const MORE = [["TreasureRewardConfig", "treasures", "Exploring", "Treasures in the Hollows", "pieces"], ["TraningReward", "vr-levels", "Training", "VR Training, levels", "levels"], ["BabelTowerReward", "battle-trial-goals", "Training", "Simulated Battle Trial, goals", "goals"], ["PermanentRewards", "permanent-events", "Permanent events", "Events that stayed", "goals"], ["GeneralGameplayReward", "game-modes", "Permanent events", "Bosses and modes that stayed", "goals"], ["ArpeggioStaticReward", "arpeggio", "Permanent events", "Arpeggio Fault", "goals"], ["ZKResearchReward", "zero-key", "Permanent events", "Zero Key, research", "goals"]] as const;
    for (const [name, id, folder, title, what] of MORE) part(title, () => {
      const rows = table(name), got = sum(...rows.map((r) => pays(r[bundle(rows)])));
      gives.push(made({ id, group: folder === "Exploring" ? "exploring" : "firsts", part: folder === "Exploring" ? undefined : folder, name: title, how: `All ${rows.length} ${what}.`, every: "once", gives: got }));
    });
  });

  part("New Eridu City Fund", () => {
    const rows = table("BPLevel"), level = Object.keys(rows[0]!).find((k) => rows.slice(0, 50).every((r, i) => r[k] === i + 1))!;
    const pass = Object.keys(rows[0]!).filter((k) => k !== level && rows.every((r) => number(r[k]) && r[k] > 0 && r[k] < 1000)).sort((a, b) => new Set(rows.map((r) => r[b])).size - new Set(rows.map((r) => r[a])).size)[0]!;
    const now = rows.filter((r) => r[pass] === rows.at(-1)![pass]), fields = Object.keys(rows[0]!).filter((k) => now.some((r) => [r[k]].flat().some((v) => number(v) && v > 1000 && again.has(v))));
    const of = (k: string) => now.map((r) => ({ name: `Level ${r[level]}`, gives: pays([r[k]].flat().filter((v: unknown) => number(v) && again.has(v)), again) }));
    // The paid half has the Polychromes, the free half the Master Tapes. Lists are things to choose one from, so they are left out.
    const single = fields.filter((k) => !Array.isArray(now[0]![k])), has = (k: string, c: string) => whole(of(k)).some((g) => g.currency === c);
    const free = single.find((k) => has(k, "master-tapes"))!, paid = single.find((k) => has(k, "polychromes"))!;
    gives.push(made({ id: "city-fund", group: "version", name: "New Eridu City Fund, free half", how: "Up to level 60. Material to choose from comes on top.", every: "version", parts: filled(of(free)), gives: whole(of(free)) }));
    gives.push(made({ id: "city-fund-paid", group: "passes", name: "New Eridu City Fund, paid half", how: "Up to level 60. Material to choose from comes on top.", every: "version", parts: filled(of(paid)), gives: whole(of(paid)) }));
  });

  missing.push("Shops: the tables only have the numbers of the goods, not what they cost.");
  return { lists: { gives: checked(gives), achievements: checked(achievements), quests: checked(quests) }, missing };
}
