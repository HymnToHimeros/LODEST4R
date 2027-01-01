import type { Connection } from "../../app/core/connection";

// How much stamina is left, off the game's own screen: the one way that needs no website, and the only one for a game that has none.
// The Windows side reads the top right of the game's window now and then (app/shell/src/look/top.rs), and app/core/panel.ts finds the number in it.
const games = ["genshin", "star-rail", "zenless", "wuthering", "endfield", "silver-palace"];
export default games.map((game): Connection => ({ id: `${game}-screen`, everyMinutes: Infinity, screen: true }));
