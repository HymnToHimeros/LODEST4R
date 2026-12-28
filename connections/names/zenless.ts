// Zenless Zone Zero's own numbers for things, and the words the app uses for them. Several connections share this list.
// The numbers follow genshin.py 1.7.32 and Enka.Network's API-docs (both MIT), read on 28 December 2026.

/** The app counts rarity upwards to 5, so that S, A and B stand where other games have 5, 4 and 3 stars. */
export const RARITY: Record<string, number> = { S: 5, A: 4, B: 3 };

export const ELEMENTS: Record<number, string> = { 200: "Physical", 201: "Fire", 202: "Ice", 203: "Electric", 204: "Wind", 205: "Ether", 300: "Lumiflux" };
export const SPECIALTIES: Record<number, string> = { 1: "Attack", 2: "Stun", 3: "Anomaly", 4: "Support", 5: "Defense", 6: "Rupture", 7: "Armorer" };
export const SKILLS: Record<number, string> = { 0: "Basic Attack", 2: "Dodge", 6: "Assist", 1: "Special Attack", 3: "Chain Attack", 5: "Core Skill" };
/** The order the game shows them in. */
export const SKILL_ORDER = [0, 2, 6, 1, 3, 5];
export const CORE = 5;

/** Keyed by a stat's number without its last two digits, which only say how it is added up. */
const STATS: Record<number, string> = {
  111: "HP", 121: "ATK", 122: "Impact", 131: "DEF", 201: "CRIT Rate", 211: "CRIT DMG", 231: "PEN Ratio", 232: "PEN", 305: "Energy Regen", 312: "Anomaly Proficiency", 314: "Anomaly Mastery",
  315: "Physical DMG Bonus", 316: "Fire DMG Bonus", 317: "Ice DMG Bonus", 318: "Electric DMG Bonus", 319: "Ether DMG Bonus", 323: "Wind DMG Bonus",
};
export const statName = (id: number): string | undefined => STATS[Math.floor(id / 100)];
/** These are always a share. The others only when their number ends in 02. */
const SHARES = [201, 211, 231, 315, 316, 317, 318, 319, 323];
export const isShare = (id: number) => id % 100 === 2 || SHARES.includes(Math.floor(id / 100));

/** From the third copy on, and again from the fifth, every skill but the core one counts as two levels higher than it was raised to. */
export const freeLevels = (rank: number) => (rank >= 5 ? 4 : rank >= 3 ? 2 : 0);
