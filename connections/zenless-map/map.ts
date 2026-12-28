import type { MapSource } from "../../app/map/source";

// There is no official map for Zenless Zone Zero (looked for on HoYoLAB, 2026-12-28), and the fan maps give no leave to use their pins.
// The areas you can walk around in and collect things are listed here; the person places the pins. The names are from Game8's list.

const WAIFEI = ["Failume Heights", "Sailume Bay", "Timesworn Hills", "Old Port Factory", "Porcelume Processing Base", "Lumite Mine"];

const source: MapSource = {
  packId: "zenless",
  note: "There is no official map to take pins from, so these start empty. Pins you place over the game show up here too.",
  words: { find: "Mini Cargo Truck", quick: ["Come back here", "Mini Cargo Truck", "Chest", "Puzzle", "Something odd"], landmark: "pin of yours" },
  sheets: [
    ...WAIFEI.map((name) => ({ id: name.toLowerCase().replaceAll(" ", "-"), name, group: "Waifei Peninsula" })),
    { id: "elsewhere", name: "Elsewhere in New Eridu" },
  ],
  load: async () => ({ kinds: [], areas: [], places: [] }),
};
export default source;
