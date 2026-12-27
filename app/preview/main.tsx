import { render } from "preact";
import { useState } from "preact/hooks";
import { Store, type Host, type OverlayMode } from "../core/host";
import { Overlay } from "../overlay/Overlay";
import { available, bundledLeaks } from "../ui/catalog";
import { useStore } from "../ui/hooks";
import "../../design/look/style.css";
import scene from "../../design/look/scene.svg?url&inline";
import { App } from "../window/App";
import { STYLES } from "../window/Settings";
import "./preview.css";

// The same screens as the Windows app. Only saving is different: it stays in this browser.
const KEY = "lodest4r-preview";
let memory: string | null = null;
try { memory = localStorage.getItem(KEY); } catch { /* The page still works, it just forgets. */ }
const host: Host = {
  load: async () => ({ text: memory, previous: null }),
  save: async (text) => {
    memory = text;
    try { localStorage.setItem(KEY, text); } catch { /* as above */ }
    return true;
  },
  onOtherSave: () => {},
  setTitles: async () => {},
  setHotkeys: async () => {},
  keepLogin: async () => {},
  forgetLogin: async () => {},
};

const store = new Store(host);
await store.start();

const example = async () => {
  const first = available.find((p) => p.checklist.length);
  const second = available.find((p) => !p.checklist.length);
  if (!first || !second) return;
  const accountId = `${first.id}-main`;
  await store.do(
    { do: "addPack", pack: first },
    { do: "addPack", pack: second },
    { do: "typeStamina", accountId: `${second.id}-main`, staminaId: second.stamina[0]!.id, value: 214 },
    { do: "typeStamina", accountId: `${second.id}-main`, staminaId: second.stamina[1]!.id, value: 2 },
    { do: "setLeaks", leaks: bundledLeaks },
    { do: "typeStamina", accountId, staminaId: first.stamina[0]!.id, value: 112 },
    { do: "check", accountId, itemId: first.checklist[0]!.id, on: true },
    { do: "setCounter", accountId, key: `${first.banners[0]!.id}/${first.banners[0]!.counters[0]!.id}`, pulls: 61 },
  );
};
if (memory === null) await example();
else {
  // Someone who opened an earlier preview gets the second game once, so the game rings have something to show.
  try {
    if (!localStorage.getItem(`${KEY}-rings`)) for (const pack of available) await store.do({ do: "addPack", pack });
  } catch { /* Nothing was saved before, so there is nothing to top up. */ }
}
try { localStorage.setItem(`${KEY}-rings`, "1"); } catch { /* as above */ }

function Preview() {
  const state = useStore(store);
  const [side, setSide] = useState<"app" | "game">("app");
  const [game, setGame] = useState("");
  const [mode, setMode] = useState<"play" | "deck" | "move">("play");
  const on = Object.values(state.packs).filter((p) => p.enabled).map((p) => p.pack);
  const current = on.find((p) => p.id === game) ?? on[0];
  const overlay: OverlayMode = { game: current?.windowTitles[0] ?? null, deck: mode === "deck", moving: mode === "move" };
  return (
    <div class="preview">
      <header>
        <div class="seg" role="group" aria-label="Which side">
          <button type="button" aria-pressed={side === "app"} onClick={() => setSide("app")}>The app</button>
          <button type="button" aria-pressed={side === "game"} onClick={() => setSide("game")}>Over the game</button>
        </div>
        <label for="look">Look
          <select id="look" value={state.settings.style} onChange={(e) => store.do({ do: "settings", change: { style: e.currentTarget.value as (typeof STYLES)[number][0] } })}>
            {STYLES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
      </header>
      {side === "app" ? <App store={store} host={host} /> : (
        <div class="play">
          <div class="stage">
            <img src={scene} alt="A made-up harbour at night, standing in for a game" />
            {current ? <Overlay store={store} mode={overlay} done={() => setMode("play")} /> : <p class="none">No game is switched on, so the overlay draws nothing. Add one in My games.</p>}
          </div>
          <footer>
            <button type="button" disabled={!current} onClick={() => setMode(mode === "deck" ? "play" : "deck")}>Full-screen view</button>
            <button type="button" disabled={!current} onClick={() => setMode(mode === "move" ? "play" : "move")}>Move the cards</button>
            {on.length > 1 && <button type="button" onClick={() => setGame(on[(on.indexOf(current!) + 1) % on.length]!.id)}>Switch game</button>}
          </footer>
        </div>
      )}
    </div>
  );
}
render(<Preview />, document.getElementById("root")!);
