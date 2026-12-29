import { useState } from "preact/hooks";
import { ChangeArt } from "./ArtPicker";
import { Counted } from "./Helper";
import { move } from "./move";
import { Art, Cover, Doors, Glyph, Line, Panel, Scene, Sure, Toggle, TypeIn, enter, useKept, type Door, type PageProps } from "./parts";
import { Leaks } from "./Leaks";
import { Picture } from "./Picture";
import { Rehearse } from "./Rehearse";
import { Way } from "./Way";
import type { Banner, Count, Game, Saving, Wishlist } from "./types";

const FEW = 12;

/** One banner's count on the game's own clock. What else there is to know waits behind the doors. */
export function Pulls({ game, offer }: PageProps) {
  const { name, pulls: p } = game.content;
  const [id, choose] = useKept(`${name}/banner`, "");
  const b = p?.banners.find((x) => x.id === id) ?? p?.banners[0];
  if (!p || !b) return null;
  const { Dial } = game.skin;
  const open = (door: string) => enter(`${name}/pulls`, door);
  const prize = b === p.banners[0] ? p.running?.flatMap((r) => r.prizes).find((x) => x.art) : undefined;
  const more = b.also || b.gifts || b.note || b.run;
  const next = p.ahead?.find((a) => a.what === "begins") ?? p.ahead?.[0];
  const doors: Door[] = [
    ...(p.running?.length ? [{ id: "run", name: "Running now", note: `${p.running.length} ${p.running.length === 1 ? "banner" : "banners"}`, room: () => <><Running game={game} /><Along game={game} b={b} /></> }] : []),
    { id: "save", name: "Saving", note: `${b.saved} ${word(p, b.saved)} ready`, room: () => <Save game={game} b={p.banners[0]!} /> },
    { id: "past", name: "History", note: b.luck ? `Every ${b.luck.average} ${word(p, 2)} on average` : "Nothing on record yet", room: () => (b.last ? <History game={game} b={b} /> : <p class="note">No {b.prize} on record yet. Your history comes in through a connection.</p>) },
    ...(more && !p.running?.length ? [{ id: "also", name: "On this banner", note: b.gifts ? "Presents along the way" : "Good to know", room: () => <Along game={game} b={b} /> }] : []),
    ...(game.act.rehearse ? [{ id: "try", name: "Rehearse", note: "Pull for pretend", room: () => <Rehearse game={game} b={b} /> }] : []),
    { id: "next", name: "Coming up", note: next ? `${next.name} ${next.left}` : "Leaks", room: (open) => <Coming game={game} go={() => open("save")} /> },
  ];
  return (
    <>
      <header class="stage daily counter">
        <Scene game={game} />
        {prize && !game.content.choices?.pulls ? <Art key={prize.art} of={prize.art} face={prize.face} /> : <Cover game={game} place="pulls" />}
        <div class="counter-top">
          <h1>{p.title ?? p.many}</h1>
          {p.banners.length > 1 && <Kinds all={p.banners} b={b} pick={(x) => move(() => choose(x))} />}
        </div>
        <div class="hall">
          <Dial share={Math.min(1, b.since / b.hard)}><Glyph game={game} of={b.pays[0]?.id} size={44} /><b>{b.since}</b><span>of {b.hard}</span></Dial>
          <Counter key={b.id} game={game} b={b} />
        </div>
        <div class="have-line">
          <button type="button" class="have-now" onClick={() => open("save")}>
            <b>{b.saved}</b><span>{word(p, b.saved)} saved<small>{b.pays.map((c) => <span key={c.id}><Glyph game={game} of={c.id} size={20} label={c.name} />{c.have.toLocaleString("en-GB")}</span>)}</small></span>
          </button>
          {b.last ? (
            <button type="button" class="lately" aria-label={`Your last ${b.prize}s. Open the history`} onClick={() => open("past")}>
              {b.last.slice(0, 6).map((x, i) => <span key={i} title={`${x.name}, after ${x.pulls}${x.least ? " or more" : ""}${x.won === false ? ", not the featured one" : ""}`}><Picture of={x.face} width={52} class="round" /><b class={x.won === false ? "lost" : ""}>{x.pulls}{x.least && "+"}</b></span>)}
            </button>
          ) : <p class="note">No {b.prize} on record yet.</p>}
        </div>
        <ChangeArt game={game} spot={{ place: "pulls" }} />
      </header>
      {offer}
      <Doors id={`${name}/pulls`} label={p.title ?? p.many} doors={doors} />
    </>
  );
}

/** One line of names. Where a game has more banners than fit, the last ones wait in a list. */
function Kinds({ all, b, pick }: { all: Banner[]; b: Banner; pick: (id: string) => void }) {
  let room = 58;
  const fits = all.reduce((n, x) => n + x.name.length, 0) <= room ? all : all.filter((x) => (room -= x.name.length) >= 14);
  const rest = all.filter((x) => !fits.includes(x));
  return (
    <div class="kinds" role="group" aria-label="Banner">
      {fits.map((x) => <button key={x.id} type="button" aria-pressed={x === b} onClick={() => pick(x.id)}>{x.name}</button>)}
      {rest.length > 0 && (
        <select aria-label="More banners" class={rest.includes(b) ? "is-on" : ""} value={rest.includes(b) ? b.id : ""} onChange={(e) => pick(e.currentTarget.value)}>
          <option value="" disabled hidden>{rest.length} more</option>
          {rest.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      )}
    </div>
  );
}

function Running({ game }: { game: Game }) {
  return (
    <ul class="running">{game.content.pulls!.running!.map((r) => (
      <li key={r.name + r.prizes.map((x) => x.name).join()}>
        {r.prizes.find((x) => x.art) && <Art of={r.prizes.find((x) => x.art)!.art} face={r.prizes.find((x) => x.art)!.face} />}
        {!r.prizes.some((x) => x.art) && r.prizes.find((x) => x.pic) && <Picture of={r.prizes.find((x) => x.pic)!.pic} width={460} height={0} class="ware" />}
        {!r.prizes.some((x) => x.art || x.pic) && <div data-stand-in><Scene game={game} /></div>}
        <p><strong>{r.prizes.map((x) => x.name).join(", ") || r.name}</strong><small>{[r.prizes.length > 0 && r.name, r.ends].filter(Boolean).join(", ")}</small>{r.prizes.length > 0 && !r.prizes.some((x) => x.art || x.pic) && <small class="certain">No picture of {r.prizes[0]!.name} yet</small>}</p>
      </li>
    ))}</ul>
  );
}

function History({ game, b }: { game: Game; b: Banner }) {
  const p = game.content.pulls!;
  const [all, open] = useState(false);
  const { luck: l, months = [], last = [] } = b;
  const top = Math.max(1, ...months.map((m) => m.pulls));
  return (
    <div class="panels" key={b.id}>
      {l && (
        <section class="panel wide luck">
          <p class="huge">{l.better}%<span>of players needed more {p.many.toLowerCase()} for as many</span></p>
          <dl class="pairs four">
            <div><dt>{word(p, 2)} for each on average</dt><dd>{l.average}</dd><small>usual is {l.usual}</small></div>
            {l.won && <div><dt>times it was the featured one</dt><dd>{l.won}</dd><small>usual is {l.usualWon}, guaranteed ones left out</small></div>}
            <div><dt>quickest</dt><dd>{l.best}</dd></div>
            <div><dt>longest wait</dt><dd>{l.worst}</dd></div>
          </dl>
          <Sure>Estimated</Sure>
          {l.of < 5 && <p class="note">With only {l.of} on record this says little yet.</p>}
        </section>
      )}
      <Panel title={`${p.many} by month`} side={b.kept !== undefined ? `${b.kept.toLocaleString("en-GB")} on record` : undefined} wide>
        <ol class="months">{months.map((m, i) => <li key={i} title={`${m.name}: ${m.pulls}`} tabIndex={0} aria-label={`${m.name}, ${m.pulls}`}><b class={m.pulls === top ? "peak" : ""}>{m.pulls || ""}</b><i style={{ height: `${(m.pulls / top) * 100}%` }} /><small>{m.name}</small></li>)}</ol>
      </Panel>
      <Panel title={`Every ${b.prize}`} wide>
        <ul class="last two">
          {last.slice(0, all ? last.length : FEW).map((x, i) => (
            <li key={i}>
              <Picture of={x.face} width={52} class="round" />
              <span>{x.name}{x.won === false && <small>not the featured one</small>}</span>
              <span class="track" style={{ "--at": x.pulls / b.hard }} /><strong>{x.pulls}{x.least && "+"}</strong>
            </li>
          ))}
        </ul>
        {last.length > FEW && <button type="button" class="quiet drop" onClick={() => open(!all)}>{all ? "Show fewer" : `Show all ${last.length}`}</button>}
      </Panel>
    </div>
  );
}

function Save({ game, b }: { game: Game; b: Banner }) {
  const { act } = game;
  const p = game.content.pulls!;
  const w = p.wish;
  // Every kind of money the banners take, each once.
  const pays = [...new Map(p.banners.flatMap((x) => x.pays).map((x) => [x.id, x])).values()];
  const way = p.aims && act.setAim;
  return (
    <div class="panels">
      <Way game={game} />
      <Panel title="What you've saved">
        <div class="wallet">
          {pays.map((c) => (
            <div key={`${c.id} ${c.have}`}>
              <label for={`save-${c.id}`}><Glyph game={game} of={c.id} size={30} />{c.name}</label>
              <input id={`save-${c.id}`} type="number" inputMode="numeric" min="0" max="9999999" placeholder="0" defaultValue={c.have || ""}
                onChange={(e) => act.save(c.id, Number(e.currentTarget.value) || 0)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
            </div>
          ))}
        </div>
        {pays.filter((c) => c.other !== undefined).map((c) => (
          <div class="ask" key={c.id}>
            <p>The connection says <strong>{c.other!.toLocaleString("en-GB")}</strong> {c.name}. You typed something else, so nothing was replaced.</p>
            <button type="button" onClick={() => act.settleSaved(c.id, "import")}>Use {c.other!.toLocaleString("en-GB")}</button>
            <button type="button" class="quiet" onClick={() => act.settleSaved(c.id, "mine")}>Keep mine</button>
          </div>
        ))}
        <p class="huge small">{b.saved}<span>{word(p, b.saved)} you can pay for</span></p>
        {p.moves?.typed && <Sure>Estimated</Sure>}
      </Panel>
      {way ? null : w ? (
        <Panel title="What you want">
          <ul class="wants">
            {w.items.map((i) => (
              <li key={i.id}>
                <span>{i.name}<small>{i.prize}</small></span>
                <button type="button" class="quiet small" aria-label={`One fewer from ${i.name}`} disabled={i.copies === 0} onClick={() => act.setWish(i.id, i.copies - 1)}>−</button>
                <b>{i.copies}</b>
                <button type="button" class="quiet small" aria-label={`One more from ${i.name}`} disabled={i.copies >= i.most} onClick={() => act.setWish(i.id, i.copies + 1)}>+</button>
              </li>
            ))}
          </ul>
        </Panel>
      ) : <Panel title="Your odds"><dl class="pairs"><div><dt>Chance of {b.featured ?? "one"}</dt><dd>{b.chance}</dd><Sure>{b.chanceSure}</Sure></div><div><dt>{word(p, b.most)} at most</dt><dd>{b.most}</dd><small>{b.mostCost}</small></div></dl></Panel>}
      {!way && w && w.curve.length > 0 && (
        <section class="panel wide odds">
          <div>
            <p class="huge">{w.now.chance}<span>chance of {w.items.reduce((n, i) => n + i.copies, 0) > 1 ? "all of it" : "getting it"} with the {w.now.pulls} {word(p, w.now.pulls)} you have</span></p>
            {w.later && <p class="then"><strong>{w.later.chance}</strong> by {w.later.day}, with {w.later.pulls} {word(p, w.later.pulls)}</p>}
            <Sure>Estimated</Sure>
          </div>
          <Curve game={game} w={w} />
          <dl class="pairs three">{w.marks.map((m) => <div key={m.name}><dt>{m.name}</dt><dd>{m.pulls}</dd><small>{m.more}</small></div>)}</dl>
        </section>
      )}
      {p.moves && <Counted game={game} m={p.moves} />}
      {!way && p.saving && <Later game={game} s={p.saving} />}
    </div>
  );
}

/** How the chance grows with every pull. The game's own mark stands where the savings are. */
function Curve({ game, w }: { game: Game; w: Wishlist }) {
  const { Mark } = game.skin;
  const p = game.content.pulls!;
  const [at, point] = useState<number | null>(null);
  const n = w.curve.length - 1;
  const y = (share: number) => w.curve[Math.round(Math.min(1, share) * n)]!;
  const d = w.curve.map((c, i) => `${((i / n) * 1000).toFixed(1)} ${((1 - c) * 220).toFixed(1)}`).join("L");
  const place = (share: number) => ({ left: `${Math.min(1, share) * 100}%`, top: `${(1 - y(share)) * 100}%` });
  const now = w.now.pulls / w.most;
  return (
    <figure class="curve" aria-label={`Chance by ${p.many.toLowerCase()}, from none to ${w.most}`}>
      <div onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); point(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))); }} onPointerLeave={() => point(null)}>
        <svg viewBox="0 0 1000 220" preserveAspectRatio="none" aria-hidden="true">
          <path class="grid" d="M0 0H1000M0 110H1000M0 220H1000" />
          <path class="under" d={`M0 220L${d}L1000 220Z`} />
          <path class="edge" d={`M${d}`} />
        </svg>
        {w.later && <i class="dot" style={place(w.later.pulls / w.most)} />}
        <span class="pin" style={place(now)}><Mark /></span>
        {at !== null && <span class="tip" style={{ left: `${at * 100}%` }}><b>{Math.round(y(at) * 100)}%</b> with {Math.round(at * w.most)}</span>}
      </div>
      <figcaption><span>0</span><span>{Math.round(w.most / 2)}</span><span>{w.most} {word(p, w.most)}</span></figcaption>
    </figure>
  );
}

function Later({ game, s }: { game: Game; s: Saving }) {
  const { act, content } = game;
  const days = (content.pulls!.ahead ?? []).filter((a) => a.what !== "livestream").slice(0, 4);
  return (
    <Panel title="Saving until a day" side={s.days ? `${s.days} ${s.days === 1 ? "day" : "days"} to go` : undefined} wide>
      {days.length > 0 && <div class="chips many" role="group" aria-label="Pick a day">{days.map((a) => <button key={a.iso} type="button" aria-pressed={a.iso === s.until} onClick={() => act.setSaving({ until: a.iso })}>{a.name}{a.what === "second half" && ", second half"}</button>)}</div>}
      <div class="wallet">
        <div><label for="until">Until</label><input id="until" type="date" value={s.until} onChange={(e) => act.setSaving({ until: e.currentTarget.value })} /></div>
        <div><label for="extra">Extra {s.unit} you expect</label><input id="extra" type="number" inputMode="numeric" min="0" max="9999999" placeholder="0" defaultValue={s.extra || ""} onChange={(e) => act.setSaving({ extra: Number(e.currentTarget.value) || 0 })} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} /></div>
      </div>
      <div class="income">{s.income.map((i) => <Toggle key={i.id} id={`income-${i.id}`} label={`${i.name}, ${i.note}`} on={i.on} change={(on) => act.setIncome(i.id, on)} />)}</div>
      {!s.days && <p class="note">Pick a day to see what you will have by then.</p>}
    </Panel>
  );
}

/** The next versions in order, with what will be saved up by then. Leaks come after, on their own. */
function Coming({ game, go }: { game: Game; go: () => void }) {
  const { skin: { Mark }, content: { pulls } } = game;
  const p = pulls!;
  return (
    <>
      {p.ahead && p.ahead.length > 0 && (
        <section class="part">
          <h2>The next versions</h2>
          <p class="note">What you would have by then if you keep up everything that comes back, from dailies to endgame.{p.wish?.curve.length ? " The chance is for the one you save for." : ""} <Sure>Estimated</Sure></p>
          <ol class="ahead-list">
            {p.ahead.map((a) => (
              <li key={a.iso + a.what} class={a.what === "begins" ? "main" : ""}>
                <span class="pin"><Mark /></span>
                <time dateTime={a.iso}>{a.day}<small>{a.left}</small></time>
                <p>{a.name} {a.what}<Sure>{a.sure}</Sure></p>
                {a.pulls !== undefined && <p class="have"><strong>{a.pulls}</strong> {word(p, a.pulls)}{a.chance && <small>{a.chance === "100%" ? "certain" : `${a.chance} chance`}</small>}</p>}
              </li>
            ))}
          </ol>
          <button type="button" class="link" onClick={go}>Change what you save for</button>
        </section>
      )}
      <section class="part"><h2>Leaks</h2><Leaks game={game} /></section>
    </>
  );
}

const word = (p: { one: string; many: string }, n: number) => (n === 1 ? p.one : p.many).toLowerCase();

const Gifts = ({ items }: { items: (Count & { got?: boolean })[] }) => (
  <ul class="gifts">
    {items.map((g) => (
      <li key={g.id} class={g.got ? "got" : ""}>
        <b>{g.got ? "Yours" : <>{g.at}<span>/{g.of}</span></>}</b>
        <span class="track" style={{ "--at": g.got ? 1 : g.at / g.of }} />
        <strong>{g.name}</strong><small>{g.note}</small>
      </li>
    ))}
  </ul>
);

function Counter({ game, b }: { game: Game; b: Banner }) {
  const { act, content } = game;
  const [asking, ask] = useState<"" | "type" | "which">("");
  const add = (n: number) => (act.pulled ? act.pulled(b.id, n) : act.setPity(b.id, b.since + n));
  const got = (featured: boolean) => { ask(""); act.gotOne(b.id, featured); };
  return (
    <div class="hall-text">
      <div>
        <h2>{b.since === 1 ? content.pulls!.one : content.pulls!.many} since the last {b.prize}</h2>
        <p class="scale">{b.soft !== undefined && `Better odds from about ${b.soft}, `}certain at {b.hard}</p>
        {b.source && <p class={b.source.warn ? "warn" : "source-line"}>{b.source.text}</p>}
      </div>
      {b.other && (
        <div class="ask">
          <p>Your history says <strong>{b.other.since}</strong>{b.other.sure !== undefined && `, and the next one ${b.other.sure ? "is" : "isn't"} guaranteed`}. You typed something else, so nothing was replaced.</p>
          <button type="button" onClick={() => act.settlePity(b.id, "import")}>Use the history</button>
          <button type="button" class="quiet" onClick={() => act.settlePity(b.id, "mine")}>Keep mine</button>
        </div>
      )}
      {asking === "" && (
        <div class="buttons">
          <button type="button" class="quiet" onClick={() => add(1)}>+1</button>
          <button type="button" class="quiet" onClick={() => add(10)}>+10</button>
          <button type="button" class="quiet" onClick={() => ask("type")}>Change</button>
          <button type="button" onClick={() => (b.featured && !b.sure ? ask("which") : got(true))}>Got one</button>
        </div>
      )}
      {asking === "which" && (
        <div class="buttons">
          <button type="button" onClick={() => got(true)}>It was {b.featured}</button>
          <button type="button" class="quiet" onClick={() => got(false)}>It was another one</button>
          <button type="button" class="quiet" onClick={() => ask("")}>Cancel</button>
        </div>
      )}
      {asking === "type" && <TypeIn label={`${content.pulls!.many} since the last one`} max={b.hard - 1} set={(n) => act.setPity(b.id, n)} close={() => ask("")} />}
      {b.sure !== undefined && <Toggle id={`sure-${b.id}`} label={`The next one is guaranteed to be ${b.featured}`} on={b.sure} change={(on) => act.setSure(b.id, on)} />}
    </div>
  );
}

/** What else is counted on this banner, and presents along the way. */
function Along({ game, b }: { game: Game; b: Banner }) {
  const { act, content } = game;
  const [asking, ask] = useState(false);
  if (!b.also && !b.gifts && !b.note && !b.run) return null;
  return (
    <section class="along">
      {b.also && <div class="counts">{b.also.map((c) => (
        <div key={c.id}>
          <p class="huge small">{c.at}<span>{c.name}</span></p>
          <Line game={game} at={c.at / c.of} />
          <p class="scale">{c.note}</p>
        </div>
      ))}</div>}
      {b.gifts && <Gifts items={b.gifts} />}
      {b.run?.other !== undefined && (
        <div class="ask">
          <p>Your history says <strong>{b.run.other}</strong> {word(content.pulls!, b.run.other)} on this banner. You typed something else, so nothing was replaced.</p>
          <button type="button" onClick={() => act.settleRun?.(b.id, "import")}>Use the history</button>
          <button type="button" class="quiet" onClick={() => act.settleRun?.(b.id, "mine")}>Keep mine</button>
        </div>
      )}
      {b.run && !asking && (
        <div class="buttons">
          <button type="button" class="quiet" onClick={() => ask(true)}>Change {content.pulls!.many.toLowerCase()} on this banner</button>
          {b.run.next && b.run.at > 0 && <button type="button" class="quiet" onClick={() => act.newBanner?.(b.id)}>A new banner began</button>}
        </div>
      )}
      {asking && <TypeIn label={`${content.pulls!.many} on this banner, free ones left out`} max={9999} set={(n) => act.setRun?.(b.id, n)} close={() => ask(false)} />}
      {b.run?.had && <p class="note">You already got {b.featured} on this banner, so its own guarantee is used up.</p>}
      {b.note && <p class="note">{b.note}</p>}
    </section>
  );
}
