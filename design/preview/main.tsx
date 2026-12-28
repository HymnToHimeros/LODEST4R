import { render } from "preact";
import { useMemo, useState } from "preact/hooks";
import "../look/style.css";
import "../screens/screens.css";
import { Frame } from "../screens/Frame";
import { GamePage } from "../screens/GamePage";
import { Home } from "../screens/Home";
import { FLOATS, Strip } from "../screens/Over";
import { dressed } from "../screens/art";
import { PictureLoader } from "../screens/Picture";
import { ToolsHere, type Tools } from "../screens/Prints";
import { Scene } from "../screens/parts";
import type { Actions, ArtChoice, Banner, Game, GameContent } from "../screens/types";
import { skins } from "../skins";
import "./preview.css";

const samples = import.meta.glob<{ content: GameContent }>("../samples/*.ts", { eager: true });
/** A page made for one person can bring other contents and the pictures they name. Without it, there are samples and no pictures. */
const brought = (globalThis as { LODEST4R?: { contents: GameContent[]; pictures: Record<string, string>; gallery?: string[] } }).LODEST4R;
const load = brought && ((url: string) => (url.startsWith("data:") ? Promise.resolve(url) : brought.pictures[url] ? Promise.resolve(brought.pictures[url]!) : Promise.reject(new Error("Not on this page."))));

const LOOKS = [["own", "Game colours"], ["midnight", "Midnight"], ["porcelain", "Porcelain"], ["emerald", "Emerald"]] as const;

/** Makes the samples answer to taps, so the design can be tried. The app does the real work elsewhere. */
/** Pictures brought into the preview live as long as the page is open. */
const tools: Tools = { savePicture: (picture) => new Promise((done, failed) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.onerror = () => failed(new Error("That picture can't be read.")); r.readAsDataURL(picture); }) };

function useGame(skin: (typeof skins)[number], gallery: string[], keep: (all: string[]) => void): Game {
  const [content, set] = useState(brought?.contents.find((c) => c.id === skin.id) ?? samples[`../samples/${skin.id}.ts`]!.content);
  const [choices, choose] = useState<Record<string, ArtChoice>>({});
  const act = useMemo<Actions>(() => {
    const energy = (id: string, f: (now: number) => number) => set((c) => ({ ...c, energies: c.energies.map((e) => (e.id === id ? { ...e, now: Math.min(e.cap, f(e.now ?? 0)) } : e)) }));
    const banners = (f: (b: Banner) => Partial<Banner>) => set((c) => ({ ...c, pulls: c.pulls && { ...c.pulls, banners: c.pulls.banners.map((b) => ({ ...b, ...f(b) })) } }));
    const banner = (id: string, f: (b: Banner) => Partial<Banner>) => banners((b) => (b.id === id ? f(b) : {}));
    return {
      spend: (id, n) => energy(id, (now) => now - n),
      setEnergy: (id, n) => energy(id, () => n),
      setArt: (key, choice) => choose(({ [key]: _, ...rest }) => (choice ? { ...rest, [key]: choice } : rest)),
      setWish: (id, copies) => set((c) => ({ ...c, pulls: c.pulls && { ...c.pulls, wish: c.pulls.wish && { ...c.pulls.wish, items: c.pulls.wish.items.map((i) => (i.id === id ? { ...i, copies } : i)) } } })),
      settleSaved: () => {}, settle: () => {},
      tick: (id, done) => set((c) => ({ ...c, lists: c.lists.map((l) => ({ ...l, items: l.items.map((i) => (i.id === id ? { ...i, done } : i)) })) })),
      setPity: (id, n) => banner(id, (b) => ({ since: Math.min(b.hard - 1, n) })),
      gotOne: (id, featured) => banner(id, (b) => ({ since: 0, sure: b.sure === undefined ? undefined : !featured })),
      setSure: (id, sure) => banner(id, () => ({ sure })),
      save: (id, have) => banners((b) => {
        const pays = b.pays.map((p) => (p.id === id ? { ...p, have } : p));
        return { pays, saved: Math.floor(pays[0]!.have / 160) + (pays[1]?.have ?? 0) };
      }),
      settlePity: () => {}, addPerson: () => {}, dropPerson: () => {}, setArea: () => {}, setGoal: () => {}, want: () => {}, addNeed: () => {}, gotNeed: () => {}, setSaving: () => {}, setIncome: () => {}, useAccount: () => {}, dropArea: () => {},
      showLeaks: (leaksOn) => set((c) => ({ ...c, leaksOn })),
    };
  }, []);
  const all = useMemo(() => dressed({ ...content, gallery, next: content.next.map((n) => ({ ...n, time: new Date(Date.now() + n.hours * 3600e3).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) })) }, choices), [content, choices, gallery]);
  return { skin, content: all, act: { ...act, keepArt: (a) => keep([a, ...gallery]), dropArt: (a) => keep(gallery.filter((x) => x !== a)) } };
}

function Preview() {
  const [gallery, keepAll] = useState<string[]>(brought?.gallery ?? []);
  const games = skins.map((s) => useGame(s, gallery, keepAll));
  const [at, go] = useState("");
  const [page, turn] = useState("today");
  const [side, setSide] = useState<"app" | "game">("app");
  const [look, setLook] = useState<string>("own");
  const [cards, setCards] = useState(true);
  const game = games.find((g) => g.skin.id === at);
  const playing = game ?? games[0]!;
  const own = look === "own";
  const dress = (g?: Game) => `${own ? "own" : ""} ${g ? `skin-${g.skin.id}` : ""}`;
  const style = own ? "midnight" : look;
  return (
    <PictureLoader.Provider value={load ?? null}><ToolsHere.Provider value={tools}><div class="preview">
      <header>
        <div class="seg" role="group" aria-label="Which side">
          <button type="button" aria-pressed={side === "app"} onClick={() => setSide("app")}>The app</button>
          <button type="button" aria-pressed={side === "game"} onClick={() => setSide("game")}>Over the game</button>
        </div>
        <select aria-label="Colours" value={look} onChange={(e) => setLook(e.currentTarget.value)}>
          {LOOKS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </header>
      {side === "app" ? (
        <Frame settings mine={game?.content.helper ? [{ id: "manager", name: "Account manager" }] : []} games={games} at={game ? { game: at, page } : { page: "home" }} go={(to) => { if (to.page === "settings") return; go(to.game ?? ""); turn(to.page); }} look={dress(game)} style={style}>
          {game ? <GamePage key={at} game={game} page={page} go={turn} /> : <Home games={games} day="Sunday" date="27 December" open={(id, to = "today") => { go(id); turn(to); }} />}
          <p class="sample">Sample numbers</p>
        </Frame>
      ) : (
        <div class={`over-stage ${dress(playing)}`} data-style={style}>
          <Scene game={playing} />
          <div class="over"><Strip game={playing} />{cards && <div class="cards">{([FLOATS.stamina, FLOATS.checklist, FLOATS.pulls]).map((Float, i) => <section class="float" key={i}><Float game={playing} /></section>)}</div>}</div>
          <footer>
            {games.map((g) => <button key={g.skin.id} type="button" class={`skin-${g.skin.id}`} aria-label={g.content.name} aria-pressed={g === playing} onClick={() => go(g.skin.id)}><span class="pin"><g.skin.Mark /></span></button>)}
            <button type="button" onClick={() => setCards(!cards)}>{cards ? "Only the bar" : "Bar and cards"}</button>
          </footer>
        </div>
      )}
    </div></ToolsHere.Provider></PictureLoader.Provider>
  );
}
render(<Preview />, document.getElementById("root")!);
