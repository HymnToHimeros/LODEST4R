import type { Look, PictureSource } from "../../app/core/pictures";
import { ELEMENTS, HOST, open, type Growth, type Items, type Text } from "./tables";

// AKEData also shows the game's pictures, by the names its tables use. They only ever go to the person's own PC.

const PICTURES = `https://${HOST}/public/images/assets/beyond/dynamicassets/gameplay/ui/sprites`;
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

export function find(growth: Growth, items: Items, say: (t?: Text) => string) {
  const people = new Map<string, Look>();
  for (const [id, c] of Object.entries(growth)) {
    const name = plain(say(c.name));
    if (!name || people.has(name)) continue;
    const small = `${PICTURES}/charicon/icon_${id}.png`;
    people.set(name, { art: `${PICTURES}/characterportrait/${id}.png`, card: small, face: `${PICTURES}/charroundicon/icon_round_${id}.png`, skills: [], ranks: [], rarity: c.rarity, element: ELEMENTS[c.charTypeId] });
  }
  const all = new Map<string, string>();
  for (const i of Object.values(items)) {
    const name = plain(say(i.name));
    if (name && /^[\w-]+$/.test(i.iconId) && !all.has(name)) all.set(name, `${PICTURES}/itemicon/${i.iconId}.png`);
  }
  const thing = (name: string) => all.get(plain(name));
  // Gear pieces are looked up by their own name. The set has no picture.
  return { person: (name: string) => people.get(plain(name)), gear: thing, piece: (_: string, name: string) => thing(name), thing };
}

const source: PictureSource = {
  packId: "endfield",
  async load(get) {
    const { table, say } = await open(get);
    return find(await table<Growth[string]>("CharGrowthTable"), await table<Items[string]>("ItemTable"), say);
  },
};
export default source;
