import { useEffect, useRef, useState } from "preact/hooks";
import { Glyph, Sure } from "./parts";
import { Picture } from "./Picture";
import type { Banner, Game, Rehearsal } from "./types";

type Pulled = { n: number; hit?: { name: string; pulls: number; won?: boolean; sure: boolean } };
const MOST = 2000;

/** Pulling for pretend, from where the account really stands. Nothing here is ever saved. */
export function Rehearse({ game, b }: { game: Game; b: Banner }) {
  const r = game.act.rehearse?.(b.id);
  return r ? <Stage key={b.id} game={game} b={b} r={r} /> : null;
}

function Stage({ game, b, r }: { game: Game; b: Banner; r: Rehearsal }) {
  const { Dial, Mark } = game.skin;
  const p = game.content.pulls!;
  const word = (n: number) => (n === 1 ? p.one : p.many).toLowerCase();
  // Where it all begins stays the same, even if something is read in the meantime.
  const first = useRef(r).current;
  const [stand, move] = useState(first.stand);
  const [pulled, add] = useState<Pulled[]>([]);
  const [who, choose] = useState(first.wanted[0] ?? "");
  const [fresh, light] = useState(0);
  const line = useRef<HTMLOListElement>(null);
  useEffect(() => { const el = line.current; if (el) el.scrollLeft = el.scrollWidth; }, [pulled.length]);
  const name = (h: { won?: boolean }) => (h.won === false ? "" : who || b.featured || b.prize);
  const pull = (count: number, until = false) => {
    let s = stand; const got: Pulled[] = [];
    for (let i = 0; i < count && pulled.length + got.length < MOST; i++) {
      const { next, hit } = r.pull(s);
      s = next;
      got.push({ n: pulled.length + got.length + 1, ...(hit && { hit: { ...hit, name: name(hit) || r.other() || "Another one" } }) });
      if (until && hit && hit.won !== false) break;
    }
    light(got.length); move(s); add([...pulled, ...got]);
  };
  const hits = pulled.filter((x) => x.hit), last = hits.at(-1);
  const just = last && last.n > pulled.length - fresh ? last.hit : undefined;
  const face = (n: string) => { const x = [...(game.content.roster?.people ?? []), ...(game.content.anyone ?? [])].find((y) => y.name === n); return x?.face ?? r.face(n); };
  const left = first.saved - pulled.length;
  const chance = first.chance < 1 ? Math.min(99, Math.round(first.chance * 100)) : 100;
  return (
    <div class="rehearse">
      <section class="hall pretend">
        <Dial share={stand.since / b.hard}><Glyph game={game} of={b.pays[0]?.id} size={44} /><b class={String(stand.since).length > 2 ? "long" : ""}>{stand.since}</b><span>of {b.hard}</span></Dial>
        <div class="pretend-text">
          <p class="where">Only pretend<span>Your real count stays as it is</span></p>
          <div class={`shown ${just ? (just.won === false ? "lost" : "won") : ""}`} key={pulled.length} role="status">
            {just ? <>{face(just.name) && <Picture of={face(just.name)} width={110} class="round" />}<div><h2>{just.name}</h2><p>after {just.pulls} {word(just.pulls)}{just.won === false ? ", not the one you wanted" : just.sure ? ", because it had to be" : ""}</p></div></>
              : <div><h2>{pulled.length ? `Nothing in ${fresh === 1 ? "that one" : `those ${fresh}`}` : `See how it could go`}</h2><p>{pulled.length ? `${b.hard - stand.since} at most until the next ${b.prize}.` : `It starts where you are now, at ${stand.since} of ${b.hard}${stand.sure ? `, and the next ${b.prize} is guaranteed to be the featured one` : ""}.`}</p></div>}
          </div>
          <div class="buttons">
            <button type="button" class="enter" onClick={() => pull(1)}>One</button>
            <button type="button" class="enter" onClick={() => pull(10)}>Ten</button>
            <button type="button" class="quiet" onClick={() => pull(MOST, true)}>Until {b.featured ? "I get it" : "one comes"}</button>
            {pulled.length > 0 && <button type="button" class="quiet" onClick={() => { move(first.stand); add([]); light(0); }}>Start over</button>}
          </div>
          {first.wanted.length > 1 && <div class="chips" role="group" aria-label="Who you pull for">{first.wanted.map((w) => <button key={w} type="button" aria-pressed={w === who} onClick={() => choose(w)}>{w}</button>)}</div>}
        </div>
      </section>
      {pulled.length > 0 && <ol class="string" ref={line} aria-label="What came">{pulled.slice(-300).map((x) => <li key={x.n} class={`${x.hit ? (x.hit.won === false ? "hit lost" : "hit") : ""} ${x.n > pulled.length - fresh ? "new" : ""}`} style={{ "--i": Math.min(30, x.n - (pulled.length - fresh)) }} title={x.hit ? `${x.hit.name}, after ${x.hit.pulls}` : undefined}>{x.hit ? <Mark /> : <i />}{x.hit && <small>{x.hit.name}<br />{x.hit.pulls}</small>}</li>)}</ol>}
      <dl class="pairs three">
        <div><dt>{p.many} made for pretend</dt><dd>{pulled.length}</dd><small>{left >= 0 ? `${left} of your ${first.saved} would be left` : `${-left} more than you have`}</small></div>
        <div><dt>{b.prize}</dt><dd>{hits.length}</dd><small>{b.featured && hits.length > 0 ? `${hits.filter((x) => x.hit!.won !== false).length} of them the one you wanted` : `at least one every ${b.hard}`}</small></div>
        <div><dt>Out of 100 players like you</dt><dd>{first.saved ? chance : "–"}</dd><small>{first.saved ? <>would get {who || b.featured || "one"} with your {first.saved} {word(first.saved)}. <Sure>{b.chanceSure}</Sure></> : "Type in what you have saved to see this"}</small></div>
      </dl>
      <p class="note">It follows the same odds as the counter. Only {b.prize}s are drawn, because the odds of everything below are not part of LODEST4R.</p>
    </div>
  );
}
