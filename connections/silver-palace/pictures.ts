import type { Look, PictureSource } from "../../app/core/pictures";
import { plainName } from "../../app/core/state";
import { markOf } from "../names/mark";

// A players' wiki offers the pictures of Silver Palace by the number of whoever is on them (https://sp.csxylic.com, read on 28 December 2026).
// Its list of names is ten megabytes long, so the few that matter here are written down: number, stars, element and class.
// Somebody newer than this list simply has no picture yet.

const HOST = "https://sp.csxylic.com/icons";
const ELEMENTS: [name: string, file: string][] = [["Ignis", "fire"], ["Glacies", "ice"], ["Fulmen", "thunder"], ["Gravitas", "gravity"], ["Radiatio", "radiation"], ["Alba", "burst"], ["Ferrugo", "corrosion"]];
const CLASSES = ["Hero", "Guardian", "Outlaw", "Victim", "Saviour", "Witness"];
const WHO: Record<string, [id: number, stars: number, element: number, job: number]> = {
  "Munin": [1001, 5, 4, 1], "Hugin": [1002, 5, 4, 1], "Firtho": [1003, 4, 5, 2], "Alf": [1004, 4, 1, 1],
  "Grimm": [1005, 4, 3, 6], "Lorin": [1006, 4, 3, 2], "Argos": [1007, 4, 2, 6], "Bentham": [1008, 4, 2, 3],
  "Captain Kaboom": [1009, 4, 5, 5], "Skink": [1010, 4, 5, 3], "Cordelia": [1011, 4, 1, 4], "Susan": [1013, 4, 4, 2],
  "Feys": [1014, 4, 4, 2], "Gucia": [1016, 4, 6, 5], "Ashley": [1501, 5, 1, 3], "Gratia": [1502, 5, 2, 2],
  "Rex": [1503, 5, 3, 1], "Red Rose": [1504, 5, 1, 5], "Cynthia II": [1505, 5, 6, 6], "Morgane": [1507, 5, 7, 4],
  "Tinsley": [1509, 5, 6, 2],
};

const item = (file: string) => `${HOST}/Item_L/${file}.webp`;
const SIGNS = {
  ...Object.fromEntries(ELEMENTS.map(([name, file]) => [name, `${HOST}/Character/CharacterElement/icon_character_element_${file}.webp`])),
  ...Object.fromEntries([5, 1, 4, 3, 2, 6].map((file, i) => [CLASSES[i]!, `${HOST}/Character/CharacterType/icon_character_charactertype_0${file}.webp`])),
  vitality: item("icon_item_770003"), "free-time": item("T_ItemLarge_SatietyAttr_21100011"), crystals: item("icon_item_770002"),
  judgement: item("T_ItemLarge_Currency_21100002"), deduction: item("T_ItemLarge_Currency_21100005"), simulation: item("T_ItemLarge_Currency_21100001"),
};

const people = new Map(Object.entries(WHO).map(([name, [id, rarity, element, job]]): [string, Look] => [plainName(name), {
  art: `${HOST}/Character/TransparentIllustration/T_TransparentIllustration_${id}-full.webp`, face: `${HOST}/Character/CharacterBust/T_Character_Bust_${id}.webp`,
  skills: [], ranks: [], rarity, element: ELEMENTS[element - 1]![0], kind: CLASSES[job - 1],
}]));

const source: PictureSource = {
  packId: "silver-palace",
  signs: SIGNS,
  load: async (get) => ({ everyone: Object.keys(WHO), person: (name) => people.get(plainName(name)), gear: () => undefined, piece: () => undefined, thing: () => undefined, signs: await markOf(get, 6758292278) }),
};
export default source;
