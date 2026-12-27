import { render } from "preact";
import { useState } from "preact/hooks";
import "../look/style.css";
import "../screens/screens.css";
import { GamePage } from "../screens/GamePage";
import { Home } from "../screens/Home";
import { Over } from "../screens/Over";
import { Scene } from "../screens/parts";
import type { Game, GameContent } from "../screens/types";
import { skins } from "../skins";
import "./preview.css";

const samples = import.meta.glob<{ content: GameContent }>("../samples/*.ts", { eager: true });
const games: Game[] = skins.map((skin) => ({ skin, content: samples[`../samples/${skin.id}.ts`]!.content }));
const LOOKS = [["own", "Own colours"], ["midnight", "Midnight"], ["porcelain", "Porcelain"], ["emerald", "Emerald"]] as const;

function Preview() {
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
            {games.map(({ skin }) => (
              <button key={skin.id} type="button" class={`skin-${skin.id}`} aria-current={skin.id === at ? "page" : undefined} onClick={() => go(skin.id)}><span class="pin"><skin.Mark /></span><span>{skin.name.replace("Honkai: ", "").replace(/ (Impact|Zone Zero)/, "")}</span></button>
            ))}
            <p class="sample">Sample numbers</p>
          </nav>
          <main key={at}>{game ? <GamePage game={game} /> : <Home games={games} day="Sunday" date="27 December" open={go} />}<p class="sample small">Sample numbers</p></main>
        </div>
      ) : (
        <div class={`over-stage ${dress(playing)}`} data-style={style}>
          <Scene game={playing} />
          <Over key={playing.skin.id} game={playing} cards={cards} />
          <footer>
            {games.map((g) => <button key={g.skin.id} type="button" class={`skin-${g.skin.id}`} aria-label={g.skin.name} aria-pressed={g === playing} onClick={() => go(g.skin.id)}><span class="pin"><g.skin.Mark /></span></button>)}
            <button type="button" onClick={() => setCards(!cards)}>{cards ? "Only the bar" : "Bar and cards"}</button>
          </footer>
        </div>
      )}
    </div>
  );
}
render(<Preview />, document.getElementById("root")!);
