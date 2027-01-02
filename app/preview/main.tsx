import "../../design/look/style.css";
import "../../design/screens/screens.css";
import { render } from "preact";
import { useState } from "preact/hooks";
import { Store, type FoundGame, type Host, type Newer, type OverlayMode, type Versions } from "../core/host";
import { Overlay } from "../overlay/Overlay";
import { here } from "../ui/advisor.work";
import { available, homeServer } from "../ui/catalog";
import { useStore } from "../ui/hooks";
import { Lists } from "../ui/lists";
import { Teams } from "../ui/teams";
import { skinFor } from "../../design/skins";
import { App } from "../window/App";
import { STYLES } from "../window/settings/Look";
import { pageReader, Piece } from "./Piece";
import { pageGuide, pageSpeaker, Talk } from "./Talk";
import "./preview.css";

// The same screens as the Windows app. Only saving is different: it stays in this browser.
const KEY = "lodest4r-app";
let along = false;
let memory: string | null = null;
try { memory = localStorage.getItem(KEY); } catch { /* The page still works, it just forgets. */ }
/** What there would be to find on a PC, made up to try the pages with. */
const made = (): { found?: Record<string, FoundGame>; newest?: Record<string, Versions>; photos?: Record<string, { name: string; at: number }[]>; open?: string[]; newer?: Newer } => { try { return JSON.parse(localStorage.getItem("lodest4r-pc") ?? "{}"); } catch { return {}; } };
const host: Host = {
  speaker: pageSpeaker,
  forgetGuide: async () => {},
  load: async () => ({ text: memory, previous: null }),
  save: async (text) => {
    memory = text;
    try { localStorage.setItem(KEY, text); } catch { /* as above */ }
    return true;
  },
  onOtherSave: () => {},
  setTitles: async () => {},
  setHotkeys: async () => {},
  lookLogin: async () => "closed" as const,
  closeLogin: async () => {},
  openLogin: async () => { throw new Error("Signing in only works in the Windows app."); },
  signIn: async () => { throw new Error("Signing in only works in the Windows app."); },
  ask: async () => { throw new Error("This only works in the Windows app."); },
  forgetLogin: async () => {},
  forgetBrowser: async () => {},
  kept: async () => { throw new Error("This only works in the Windows app."); },
  askOpen: async () => { throw new Error("This only works in the Windows app."); },
  // Here it is put into the saved text itself, because there is no folder to keep it in.
  savePicture: (picture) => new Promise((done, failed) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.onerror = () => failed(new Error("That picture couldn't be read.")); r.readAsDataURL(picture); }),
  dropPicture: async () => {},
  saveImage: async (picture, name) => { const a = document.createElement("a"); a.href = URL.createObjectURL(picture); a.download = `${name}.png`; a.click(); return a.download; },
  copy: (text) => navigator.clipboard.writeText(text),
  openPage: async (url) => void open(url, "_blank", "noopener"),
  startHelper: async () => { throw new Error("This only works in the Windows app."); },
  lookHelper: async () => ({ state: "off", text: "", files: 0 }),
  findGame: async (id) => made().found?.[id] ?? { by: "game", path: "", maker: "its launcher", version: null, photos: false },
  startGame: async () => { throw new Error("Starting a game only works in the Windows app."); },
  chooseGame: async () => { throw new Error("Choosing a file only works in the Windows app."); },
  newestGame: async (id) => made().newest?.[id] ?? null,
  photosOf: async (id, since) => (made().photos?.[id] ?? []).filter((p) => p.at >= since),
  onOpen: (cb) => cb(made().open ?? []),
  stopHelper: async () => {},
  ...(made().newer && { update: {
    look: async () => made().newer!,
    go: async (share: (n: number) => void) => { for (let n = 0; n <= 100; n += 4) { share(n); await new Promise((r) => setTimeout(r, 120)); } throw new Error("Updating only works in the Windows app."); },
    was: async () => null,
  } }),
  zoom: async (share) => { document.documentElement.style.setProperty("--size", String(share)); },
  startsAlong: async () => along,
  startAlong: async (on) => { along = on; },
  saveBackup: async (text, name) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = `${name}.json`; a.click(); return a.download; },
  remind: async (title, text) => { console.log(`${title}: ${text}`); },
  setLink: async () => {},
};

const store = new Store(host);
await store.start();
// In the app this happens beside the window. This page is a single file, so it has to think for itself and stands still for a moment.
const advisor = here(), teams = new Teams(store, host, advisor, true), lists = new Lists(store, host);

// Every real game is slotted in at the start, with nothing typed in yet.
if (memory === null) for (const pack of available.filter((p) => !p.madeUp)) await store.do({ do: "addPack", pack, server: homeServer(pack) });

function Preview() {
  const state = useStore(store);
  const [side, setSide] = useState<"app" | "game">("app");
  const [game, setGame] = useState("");
  const [mode, setMode] = useState<"play" | "deck" | "move" | "desk" | "look" | "find">("play");
  const [voice, setVoice] = useState(false);
  const [piece, setPiece] = useState(0);
  const on = Object.values(state.packs).filter((p) => p.enabled).map((p) => p.pack);
  const current = on.find((p) => p.id === game) ?? on[0];
  const overlay: OverlayMode = { game: current?.windowTitles[0] ?? null, deck: mode === "deck", moving: mode === "move", map: false, desk: mode === "desk", look: mode === "look", find: mode === "find", voice, bare: false };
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
      {side === "app" ? <App store={store} host={host} advisor={advisor} /> : (
        <div class="play">
          <div class="monitor">
            <img src={skinFor(current?.id ?? "").scene} alt="A drawn scene, standing in for the running game" />
            {mode === "look" && current?.collection?.panel && <Piece col={current.collection} at={piece} />}
            {(voice || mode === "find") && <Talk />}
            <div class="stand-in-guide" />
            {current ? <Overlay store={store} mode={overlay} done={() => setMode("play")} copy={host.copy} reader={pageReader} guide={pageGuide} speaker={pageSpeaker} teams={teams} lists={lists} /> : <p class="none">No game is switched on, so the overlay draws nothing. Add one in Settings, Games.</p>}
          </div>
          <footer>
            <button type="button" disabled={!current} onClick={() => setMode(mode === "deck" ? "play" : "deck")}>Full-screen view</button>
            <button type="button" disabled={!current} onClick={() => setMode(mode === "move" ? "play" : "move")}>Move the cards</button>
            {current?.pages?.guide && <button type="button" onClick={() => setMode(mode === "desk" ? "play" : "desk")}>Guide</button>}
            {current?.collection?.bag && <button type="button" onClick={() => setMode(mode === "look" ? "play" : "look")}>Look at gear</button>}
            <button type="button" onClick={() => setMode(mode === "find" ? "play" : "find")}>Look something up</button>
            <button type="button" aria-pressed={voice} onClick={() => setVoice(!voice)}>Read aloud</button>
            {mode === "look" && <button type="button" onClick={() => setPiece(1 - piece)}>Next piece</button>}
            {on.length > 1 && <button type="button" onClick={() => setGame(on[(on.indexOf(current!) + 1) % on.length]!.id)}>Switch game</button>}
          </footer>
        </div>
      )}
    </div>
  );
}
render(<Preview />, document.getElementById("root")!);
