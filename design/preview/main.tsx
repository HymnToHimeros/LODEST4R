import { render } from "preact";
import { useMemo, useState } from "preact/hooks";
import "../look/style.css";
import "../screens/screens.css";
import { GamePage } from "../screens/GamePage";
import { Home } from "../screens/Home";
import { FLOATS, Strip } from "../screens/Over";
import { Scene } from "../screens/parts";
import type { Actions, Banner, Game, GameContent } from "../screens/types";
import { skins } from "../skins";
import "./preview.css";

const samples = import.meta.glob<{ content: GameContent }>("../samples/*.ts", { eager: true });
const LOOKS = [["own", "Game colours"], ["midnight", "Midnight"], ["porcelain", "Porcelain"], ["emerald", "Emerald"]] as const;

/** Makes the samples answer to taps, so the design can be tried. The app does the real work elsewhere. */
function useGame(skin: (typeof skins)[number]): Game {
  const [content, set] = useState(samples[`../samples/${skin.id}.ts`]!.content);
  const act = useMemo<Actions>(() => {
    const energy = (id: string, f: (now: number) => number) => set((c) => ({ ...c, energies: c.energies.map((e) => (e.id === id ? { ...e, now: Math.min(e.cap, f(e.now ?? 0)) } : e)) }));
    const banners = (f: (b: Banner) => Partial<Banner>) => set((c) => ({ ...c, pulls: c.pulls && { ...c.pulls, banners: c.pulls.banners.map((b) => ({ ...b, ...f(b) })) } }));
    const banner = (id: string, f: (b: Banner) => Partial<Banner>) => banners((b) => (b.id === id ? f(b) : {}));
    return {
      spend: (id, n) => energy(id, (now) => now - n),
      setEnergy: (id, n) => energy(id, () => n),
      settle: () => {},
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
  return { skin, content, act };
}

function Preview() {
  const games = skins.map(useGame);
  const [at, go] = useState("");
  const [side, setSide] = useState<"app" | "game">("app");
  const [look, setLook] = useState<string>("own");
  const [cards, setCards] = useState(true);
  const game = games.find((g) => g.skin.id === at);
  const playing = game ?? games[0]!;
  const own = look === "own";
  const dress = (g?: Game) => `${own ? "own" : ""} ${g ? `skin-${g.skin.id}` : ""}`;
  const style = own ? "midnight" : look;
  return (
    <div class="preview">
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
        <div class={`app ${dress(game)}`} data-style={style}>
          <nav aria-label="Games">
            <span class="brand" aria-label="LODEST4R"><b>LODEST4R</b></span>
            <button type="button" aria-current={!game ? "page" : undefined} onClick={() => go("")}><span class="pin all"><i /><i /><i /></span><span>All games</span></button>
            {games.map(({ skin, content }) => (
              <button key={skin.id} type="button" class={`skin-${skin.id}`} aria-current={skin.id === at ? "page" : undefined} onClick={() => go(skin.id)}><span class="pin"><skin.Mark /></span><span>{content.short}</span></button>
            ))}
            <p class="sample">Sample numbers</p>
          </nav>
          <main key={at}>{game ? <GamePage game={game} /> : <Home games={games} day="Sunday" date="27 December" open={go} />}<p class="sample small">Sample numbers</p></main>
        </div>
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
    </div>
  );
}
render(<Preview />, document.getElementById("root")!);
