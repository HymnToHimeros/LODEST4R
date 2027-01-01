import type { Newcomer } from "../../app/core/live";
import { ELEMENTS as ZZZ_ELEMENTS, SPECIALTIES } from "../../connections/names/zenless";
import { ELEMENTS as WW_ELEMENTS, picture as wwPicture, WEAPONS as WW_WEAPONS } from "../../connections/wuthering/tables";
import type { Found, GameId, Source } from "../source";

// Who stands in a game's test version and not in the live one yet, and which version is live. Nanoka (https://nanoka.cc) publishes both.
// These are leaks: nothing about them is settled before the day they come out.

const DATA = "https://static.nanoka.cc";
const FROM = { name: "Nanoka", url: "https://nanoka.cc" };

interface Row { en?: string; icon?: string; background?: string; rank?: number | string; element?: number | string; weapon?: number | string; type?: number | string; baseType?: string; damageType?: string; skin?: unknown }
type Rows = Record<string, Row>;

/** The games' own paths, as they are written inside Star Rail's files. */
const PATHS: Record<string, string> = { Warrior: "Destruction", Rogue: "Hunt", Mage: "Erudition", Shaman: "Harmony", Warlock: "Nihility", Knight: "Preservation", Priest: "Abundance", Memory: "Remembrance", Elation: "Elation", Finality: "Finality" };
const WEAPONS: Record<string, string> = { WEAPON_SWORD_ONE_HAND: "Sword", WEAPON_CLAYMORE: "Claymore", WEAPON_POLE: "Polearm", WEAPON_CATALYST: "Catalyst", WEAPON_BOW: "Bow" };

/** What kind of somebody it is, in the game's own words. Whatever isn't known is left out. */
export const ABOUT: Record<string, (r: Row) => (string | undefined)[]> = {
  gi: (r) => [r.rank === "QUALITY_ORANGE" || r.rank === 5 ? "5-star" : r.rank === "QUALITY_PURPLE" || r.rank === 4 ? "4-star" : undefined, r.element ? String(r.element) : undefined, WEAPONS[String(r.weapon ?? r.type)]],
  hsr: (r) => [/(\d)$/.exec(String(r.rank))?.[1]?.concat("-star"), r.damageType === "Thunder" ? "Lightning" : r.damageType, PATHS[r.baseType ?? ""]],
  ww: (r) => [typeof r.rank === "number" ? `${r.rank}-star` : undefined, WW_ELEMENTS[Number(r.element)], WW_WEAPONS[Number(r.weapon ?? r.type)]],
  zzz: (r) => [r.rank === 4 ? "S-rank" : r.rank === 3 ? "A-rank" : undefined, ZZZ_ELEMENTS[Number(r.element)], SPECIALTIES[Number(r.type)]].map((x) => x && String(x)),
};

/** Where Nanoka has the pictures: the small one, and the large one if there is any. Only file names that look like one are used. */
const at = (key: string, file: string) => (/^[\w/]+$/.test(file) ? `${DATA}/assets/${key}/${file}.webp` : undefined);
const PICTURES: Record<string, (kind: Newcomer["kind"], id: string, r: Row) => (string | undefined)[]> = {
  gi: (kind, _, { icon = "" }) => [at("gi", icon), kind === "character" ? at("gi", icon.replace("UI_AvatarIcon_", "UI_Gacha_AvatarImg_")) : undefined],
  hsr: (kind, id) => (kind === "character" ? ["avatarroundicon", "avatardrawcard"] : ["lightconemediumicon", "lightconemaxfigures"]).map((folder) => at("hsr", `${folder}/${id}`)),
  zzz: (kind, _, { icon = "" }) => (kind === "character" ? [at("zzz", icon.replace("IconRole", "IconRoleCircle")), at("zzz", icon)] : [at("zzz", icon)]),
  ww: (_, __, r) => [wwPicture(r.icon), wwPicture(r.background)],
};

/** Somebody without a name of their own yet, or the hero who is called what the player is called. */
const nameless = (n?: string) => !n || n === "..." || /[{}]/.test(n);

export function newIn(test: Rows, live: Rows, key: string, kind: Newcomer["kind"], version: string): Omit<Newcomer, "since">[] {
  // Another look for a weapon isn't a new one.
  return Object.entries(test).filter(([id, r]) => !live[id] && !nameless(r.en) && r.skin !== true).map(([id, r]) => {
    const [face, art] = PICTURES[key]!(kind, id, r);
    return { id: `${kind}-${id}`, kind, name: r.en!, version, about: ABOUT[key]!(r).filter((x): x is string => Boolean(x)), ...(face && { face }), ...(art && art !== face && { art }), sources: [FROM] };
  });
}

/** "7.3.52" is a test of what comes after 7.3. Zenless writes the coming version itself: "3.5.12". */
export const versionOf = (test: string, live: string): string => {
  const [a, b] = [test, live].map((v) => v.split("+")[0]!.split(".").slice(0, 2).join("."));
  return a === b ? `after ${b}` : a!;
};

const game = (id: GameId, key: string, weapons: string): Source => ({
  id: `nanoka-${id}`,
  game: id,
  from: FROM,
  everyHours: 3,
  mayBeEmpty: ["newcomers"],
  async read(ask) {
    const all = JSON.parse(await ask(`${DATA}/manifest.json`)) as Record<string, { live?: string; latest?: string }>;
    const { live, latest } = all[key] ?? {};
    if (!live || !latest || ![live, latest].every((v) => /^[\w.+]{1,40}$/.test(v))) throw new Error("Nanoka doesn't say which version is live.");
    const found: Found = { version: [{ id: "live", name: live.split(".").slice(0, 2).join("."), sources: [FROM] } as { id: string; name: string }], newcomers: [] };
    if (live === latest) return found;
    const list = async (version: string, what: string) => JSON.parse(await ask(`${DATA}/${key}/${encodeURIComponent(version)}/${what}.json`)) as Rows;
    for (const [what, kind] of [["character", "character"], [weapons, "weapon"]] as const)
      found.newcomers!.push(...newIn(await list(latest, what), await list(live, what), key, kind, versionOf(latest, live)));
    return found;
  },
});

export default [game("genshin", "gi", "weapon"), game("star-rail", "hsr", "lightcone"), game("zenless", "zzz", "weapon"), game("wuthering-waves", "ww", "weapon")];
