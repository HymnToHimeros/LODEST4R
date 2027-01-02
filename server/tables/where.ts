import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { GameId } from "../source.ts";
import { fileAt } from "./kit.ts";

// Where the tables of a game's version lie. Others put them there after every update, usually within a day or two.
// Only the ones that are needed are fetched, into a folder that goes away again.

interface Repo { at: string; /** Each version has a branch of its own. */ branches?: true; /** Which version the name of the newest update speaks of. */ said: RegExp; files: string[] }
const words = (t: string) => t.trim().split(/\s+/);

export const REPOS: Partial<Record<GameId, Repo>> = {
  genshin: {
    at: "https://gitlab.com/Dimbreath/animegamedata2.git", said: /Win([\d.]+\d)/,
    files: ["/TextMap/TextMapEN.json", "/TextMap/TextMap_MediumEN.json", ...words(`
      Achievement AchievementGoal Avatar BattlePassReward BattlePassSchedule Chapter CityLevelup CoopReward DailyTaskReward DisplayItem Dungeon GCGLevel HomeWorldFurniture HomeworldLevel Investigation InvestigationTarget
      LeyLineChallenge LeyLineDifficulty LeyLineLevel MainQuest Material NewActivity NewActivityWatcher OfferingLevelUp OfferingOpenState PlayerLevel ProductCardDetail ProductMcoinDetail PushTips Reliquary Reward RewardPreview
      RoleCombatMedalReward RoleCombatOneoffReward RoleCombatReward RoleCombatSchedule ShopGoods TowerReward TowerSchedule TransPointReward TrialAvatarActivityData Weapon`).flatMap((t) => [`/ExcelBinOutput/${t}ExcelConfigData.json`, `/ExcelBinOutput/${t}ConfigData.json`])],
  },
  "star-rail": {
    at: "https://gitlab.com/Dimbreath/turnbasedgamedata.git", said: /Win([\d.]+\d)/,
    files: ["/TextMap/TextMapEN.json", "/TextMap/TextMapMainEN.json", ...words(`
      AchievementData AchievementSeries Activity* AvatarDemoConfig AvatarPromotionReward BattlePass* Challenge*GroupConfig Challenge*RewardLine Challenge*Tierce ChallengePeakReward CityShop* CycleQuest DailyActiveConfig GridFightScoreReward ItemConfig* MainMission
      MissionChapterConfig PlayerLevelConfig QuestData RewardData* Rogue*Reward ScheduleDataShop Shop*Config TrainPartyRewardConfig TutorialGuideGroup WorldDataConfig`).map((t) => `/ExcelOutput/${t}.json`)],
  },
  zenless: {
    at: "https://git.mero.moe/dimbreath/ZenlessData.git", said: /Win([\d.]+\d)/,
    files: ["/TextMap/TextMap_EN*.json", ...words(`
      AbyssReward* Achievement ArcadeAchievementConfig ArpeggioStaticReward AvatarLevelAdvance BabelTowerReward BossRewardInfo BPLevel BuddyLevelAdvance GeneralGameplayReward Item MiniscapeQuest OnceReward PartnerDateReward PermanentRewards QuestConfig
      Reward RewardInfo TraningReward TreasureRewardConfig VitalityReward WeeklyBingoReward YorozuyaLevel ZKResearchReward`).map((t) => `/FileCfg/${t}TemplateTb.json`)],
  },
  "wuthering-waves": {
    at: "https://github.com/Arikatsu/WutheringWaves_Data.git", branches: true, said: /GameVer ([\d.]+\d)/,
    files: ["/Textmaps/en/multi_text*/MultiText.json", ...words(`
      NewTower NewbieCourse QuestData QuestNodeData SevenDaySign ShipTower FragmentMemory LordGym achievement activity adventuretask area battle_pass calabash daily_activity drop explore_progress item monthCardContent payshop quest_chapter shop tower`).map((t) => `/BinData/${t}/`)],
  },
  "silver-palace": { at: "https://github.com/alt3ri/SilverPalace_Data.git", said: /release_([\d.]+\d)/, files: ["/TextMaps/en.json", "/BinData/p_*.json"] },
};
/** "7.3.0" belongs to 7.3. */
const fits = (said: string | undefined, version: string) => said === version || !!said?.startsWith(`${version}.`);

function git(...args: string[]): string {
  const { status, stdout, stderr } = spawnSync("git", args, { encoding: "utf8", timeout: 240_000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
  if (status) throw Object.assign(new Error(`git: ${stderr.trim().split("\n").at(-1) ?? "no answer"}`), { stderr });
  return stdout.trim();
}

/** Hands the place of the tables to `use`. Gives back nothing if nobody has put the tables of this version there yet. */
export async function withTables<T>(game: GameId, version: string, use: (root: string) => Promise<T>): Promise<T | undefined> {
  const repo = REPOS[game];
  if (!repo) {
    // Endfield's come one by one from AKEData, which has a folder for every update.
    const list = fileAt("https://data.akedata.wiki/manifest.json");
    if (!list) throw new Error("AKEData's list of its folders is gone.");
    const [newest] = (JSON.parse(list) as { versions: { gameVersion: string; tableCfgPath: string; publishedAt: string }[] }).versions.filter((v) => fits(v.gameVersion, version)).sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    return newest && use(`https://data.akedata.wiki/${newest.tableCfgPath}`);
  }
  const folder = mkdtempSync(join(tmpdir(), `tables-${game}-`));
  try {
    try { git("clone", "--quiet", "--depth", "1", "--filter=blob:none", "--no-checkout", ...(repo.branches ? ["--branch", version] : []), repo.at, folder); } catch (e) {
      if (/Remote branch .* not found/i.test((e as { stderr?: string }).stderr ?? "")) return undefined;
      throw e;
    }
    if (!fits(repo.said.exec(git("-C", folder, "log", "-1", "--format=%s"))?.[1], version)) return undefined;
    git("-C", folder, "sparse-checkout", "set", "--no-cone", ...repo.files);
    git("-C", folder, "checkout", "--quiet");
    return await use(folder);
  } finally { rmSync(folder, { recursive: true, force: true }); }
}
