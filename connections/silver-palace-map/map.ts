import type { MapSource } from "../../app/map/source";

// Nobody offers pins for Silver Palace that may be used: there is no official map, and the fan maps found keep their data to themselves.
// So the person places every pin, on as many maps of their own as they like.

const source: MapSource = {
  packId: "silver-palace",
  note: "There is no official map to take pins from yet, so this one starts empty. Pins you place over the game show up here too.",
  words: { find: "Chest", quick: ["Come back here", "Chest", "Puzzle", "Shop", "Something odd"], landmark: "pin of yours" },
  sheets: [{ id: "city", name: "The city" }],
  load: async () => ({ kinds: [], areas: [], places: [] }),
};
export default source;
