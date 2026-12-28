// The website is in Chinese only. These are the names the game itself uses in English, for what neither of the two lists asked in map.ts knows.
// Whatever isn't known in English keeps its Chinese name, so that nothing gets a name we made up.

/** The large regions, and the maps apart from the main one, by the website's own numbers. */
export const REGIONS: Record<number, string> = { 1: "Huanglong", 900: "The Black Shores", 3: "Rinascita", 4: "Roya Frostlands", 5: "New Federation" };
export const MAPS: Record<string, string> = { 8: "Main map", 906: "Lahai-Roi", 909: "Dimmr Plains" };

export const FAMILIES: Record<string, string> = { 收集物: "Found once", 探索: "Exploration", BOSS: "Bosses", 强敌: "Strong enemies", 挑战: "Challenges", 敌人: "Enemies", 采集物: "Plants and ore", "NPC及服务点": "People and shops" };

export const AREAS: Record<string, string> = { 冰原运输港: "Frostlands Transit Port", 元林遗址: "Upphaf Forest Ruins" };

export const KINDS: Record<string, string> = {
  朴素奇藏箱: "Basic Supply Chest", 基准奇藏箱: "Standard Supply Chest", 精密奇藏箱: "Advanced Supply Chest", 辉光奇藏箱: "Premium Supply Chest",
  声匣: "Sonance Casket", "声匣·拉古那": "Sonance Casket: Ragunna", "声匣·七丘": "Sonance Casket: Septimont", 定风铎: "Windchimer", 飞猎手: "Blobfly", 观景点: "Viewpoint",
  伏霜虫: "Frostbug", 终声残卷: "Tape of Last Words", 无主的梁鸢: "Unclaimed Rafter Kite",
  "潮汐之遗·紫": "Tidal Heritage (purple)", "潮汐之遗·绿": "Tidal Heritage (green)", "潮汐之遗·金": "Tidal Heritage (gold)",
  中枢信标: "Resonance Nexus", 小型信标: "Resonance Beacon", 隐秘入口: "Secret Entrance", 贡多拉站台: "Gondola Platform", 溢彩画: "Overflowing Palette", 藏宝地: "Treasure Spot",
  三兄弟挑战: "The Three Fratellis' Challenge", 音乐飞萤: "Musicfly", 三重冠塔: "Thorncrown Rises", 染秽之梦: "Dream Contagion", 日灵: "Soliskin", 日灵流引: "Soliskin Guide",
  虚质磁暴区: "Void Storm Zone", 重启智造立方: "Smartprint Cube Reboot", 取偶匣: "Auto Casket", 危锁奇藏: "Treasures of Perilous Enclave", 引歧帘: "Elseway Shroud", 静心座: "Seat of Serenity",
  超级云帛机骑挑战: "Super Cloud Ride Challenge", 四鸣井: "Four Chime Shaftpost", 无音区: "Tacet Field", 梦魇聚落: "Nightmare Nest",
};
