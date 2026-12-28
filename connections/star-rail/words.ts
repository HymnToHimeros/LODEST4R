// The game's own words, for every place that reads Star Rail.

/** The files' names for the paths, and the names on screen. */
const PATHS: Record<string, string> = {
  Warrior: "Destruction", Rogue: "The Hunt", Mage: "Erudition", Shaman: "Harmony", Warlock: "Nihility", Knight: "Preservation", Priest: "Abundance", Memory: "Remembrance", Elation: "Elation",
};
export const pathOf = (raw: string) => PATHS[raw] ?? raw;
/** HoYoLAB counts the paths instead of naming them, from 1. */
export const pathNumber = (n: number) => Object.values(PATHS)[n - 1] ?? "";

export const elementOf = (raw: string) => (raw === "Thunder" ? "Lightning" : raw);

const SLOTS = ["Head", "Hands", "Body", "Feet", "Planar Sphere", "Link Rope"];
export const slotOf = (n: number) => SLOTS[n - 1] ?? "Relic";

/** The hero carries the player's own name, and two people exist once per path. Their path keeps them apart. */
export function nameOf(id: string | number, name: string, path: string): string {
  const who = Number(id) >= 8000 ? "Trailblazer" : name.replace(/<[^>]+>/g, "");
  return who === "Trailblazer" || who === "March 7th" ? `${who} (${path})` : who;
}

/** The last three digits of a trace, for the ones that have levels. The Technique has none. */
const TRACES: Record<number, [name: string, max: number]> = {
  1: ["Basic ATK", 6], 2: ["Skill", 10], 3: ["Ultimate", 10], 4: ["Talent", 10], 301: ["Memosprite Skill", 6], 302: ["Memosprite Talent", 6], 420: ["Elation Skill", 10],
};
export const traceOf = (pointId: string | number) => TRACES[Number(pointId) % 1000];
export const skillsOf = (list: { id: string | number; level: number }[]) =>
  Object.keys(TRACES).flatMap((k) => {
    const s = list.find((x) => Number(x.id) % 1000 === Number(k));
    return s ? [{ name: TRACES[Number(k)]![0], level: s.level }] : [];
  });

type Read = <T>(url: string) => Promise<T>;
export const ENKA_LIST = "https://raw.githubusercontent.com/EnkaNetwork/API-docs/master/store/hsr";
export const LIST_HOST = "raw.githubusercontent.com";

let sets: { at: number; names: Promise<Record<string, string>> } | undefined;
/** The relic sets by number, from a public list. Asked for once a day at most. Without it, a relic goes by its own name. */
export function setNames(read: Read, now = Date.now()): Promise<Record<string, string>> {
  if (sets && now - sets.at < 86_400_000) return sets.names;
  const names = (async () => {
    const { Sets } = await read<{ Sets: Record<string, { Name: string }> }>(`${ENKA_LIST}/relics.json`);
    const { en } = await read<{ en: Record<string, string> }>(`${ENKA_LIST}/hsr.json`);
    return Object.fromEntries(Object.entries(Sets).flatMap(([id, s]) => (en[s.Name] ? [[id, en[s.Name]!]] : [])));
  })().catch(() => { sets = undefined; return {}; });
  sets = { at: now, names };
  return names;
}
