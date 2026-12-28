import { useState } from "preact/hooks";
import { Head, Line, Panel, Sure, Toggle, TypeIn, useKept, type PageProps } from "./parts";
import "./own.css";
import { Leaks } from "./Leaks";
import { Picture } from "./Picture";
import type { Banner, Count, Game, Saving } from "./types";

export function Pity({ game, banner: b }: { game: Game; banner: Banner }) {
  return <Line game={game} at={b.since / b.hard} soft={b.soft === undefined ? undefined : b.soft / b.hard} />;
}

export function Pulls({ game, offer }: PageProps) {
  const { name, pulls: p } = game.content;
  const [id, choose] = useKept(`${name}/banner`, "");
  const [view, show] = useKept(`${name}/pulls`, "now");
  const b = p?.banners.find((x) => x.id === id) ?? p?.banners[0];
  if (!p || !b) return null;
  return (
    <>
      <Head title={p.title ?? p.many} tabs={[["now", "Counter"], ["past", "History"], ["save", "Saving"], ["next", "Coming up"]]} at={view} go={show} />
      {view !== "next" && offer}
      {view !== "next" && p.banners.length > 1 && (
        <div class="chips" role="group" aria-label="Banner">
          {p.banners.map((x) => <button key={x.id} type="button" aria-pressed={x === b} onClick={() => choose(x.id)}>{x.name}</button>)}
        </div>
      )}
      {view === "now" && (
        <div class="panels" key={b.id}>
          <Counter game={game} b={b} />
          {p.running && p.running.length > 0 && (
            <Panel title="Running now" wide>
              <ul class="running">{p.running.map((r) => (
                <li key={r.name + r.prizes.map((x) => x.name).join()}>
                  {r.prizes.some((x) => x.card) ? <span class="cards">{r.prizes.filter((x) => x.card).slice(0, 2).map((x) => <Picture key={x.name} of={x.card} width={250} height={340} />)}</span> : <Picture of={r.prizes.find((x) => x.art)?.art} {...(game.skin.standing ? { width: 300, height: 476, class: "art standing" } : { width: 420, height: 190, class: "art" })} />}
                  {!r.prizes.some((x) => x.art) && <span class="pair">{r.prizes.map((x) => <Picture key={x.name} of={x.pic} width={84} />)}</span>}
                  <p><strong>{r.prizes.map((x) => x.name).join(", ") || r.name}</strong><small>{r.name}, {r.ends}</small></p>
                </li>
              ))}</ul>
            </Panel>
          )}
        </div>
      )}
      {view === "past" && (b.last ? (
        <section class="part">
          <h2>Your last {b.prize}s{b.kept !== undefined && <small>{b.kept.toLocaleString("en-GB")} {word(p, b.kept)} on record</small>}</h2>
          <ul class="last">
            {b.last.map((l, i) => (
              <li key={i}>
                <Picture of={l.face} width={52} class="round" />
                <span>{l.name}{l.won === false && <small>not the featured one</small>}</span>
                <span class="track" style={{ "--at": l.pulls / b.hard }} /><strong>{l.pulls}{l.least && "+"}</strong>
              </li>
            ))}
          </ul>
        </section>
      ) : <p class="note">No {b.prize} on record yet.</p>)}
      {view === "save" && (
        <div class="panels" key={b.id}>
          <Panel title="What you've saved">
            <div class="wallet">
              {b.pays.map((c) => (
                <div key={`${c.id} ${c.have}`}>
                  <label for={`save-${c.id}`}>{c.name}</label>
                  <input id={`save-${c.id}`} type="number" inputMode="numeric" min="0" max="9999999" placeholder="0" defaultValue={c.have || ""}
                    onChange={(e) => game.act.save(c.id, Number(e.currentTarget.value) || 0)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
                </div>
              ))}
            </div>
            {b.pays.filter((c) => c.other !== undefined).map((c) => (
              <div class="ask" key={c.id}>
                <p>The connection says <strong>{c.other!.toLocaleString("en-GB")}</strong> {c.name}. You typed something else, so nothing was replaced.</p>
                <button type="button" onClick={() => game.act.settleSaved(c.id, "import")}>Use {c.other!.toLocaleString("en-GB")}</button>
                <button type="button" class="quiet" onClick={() => game.act.settleSaved(c.id, "mine")}>Keep mine</button>
              </div>
            ))}
            <p class="huge small">{b.saved}<span>{word(p, b.saved)} you can pay for</span></p>
          </Panel>
          <Panel title="Your odds">
            <dl class="pairs">
              <div><dt>Chance of {b.featured ?? "one"} {b.saved ? "with all you've saved" : `in the next ${b.tries}`}</dt><dd>{b.chance}</dd><Sure>{b.chanceSure}</Sure></div>
              <div><dt>{word(p, b.most)} at most for {b.featured ?? "one"}</dt><dd>{b.most}</dd><small>{b.mostCost}</small></div>
            </dl>
          </Panel>
          {p.saving && <Later game={game} b={b} s={p.saving} />}
        </div>
      )}
      {view === "next" && <Leaks game={game} />}
    </>
  );
}

function Later({ game, b, s }: { game: Game; b: Banner; s: Saving }) {
  const { act, content } = game;
  return (
    <Panel title="Saving until a day" wide>
      <div class="wallet">
        <div><label for="until">Until</label><input id="until" type="date" value={s.until} onChange={(e) => act.setSaving({ until: e.currentTarget.value })} /></div>
        <div><label for="extra">Extra {s.unit} you expect</label><input id="extra" type="number" inputMode="numeric" min="0" max="9999999" placeholder="0" defaultValue={s.extra || ""} onChange={(e) => act.setSaving({ extra: Number(e.currentTarget.value) || 0 })} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} /></div>
      </div>
      <div class="income">{s.income.map((i) => <Toggle key={i.id} id={`income-${i.id}`} label={`${i.name}, ${i.note}`} on={i.on} change={(on) => act.setIncome(i.id, on)} />)}</div>
      {b.later
        ? <dl class="pairs"><div><dt>{word(content.pulls!, b.later.tries)} in {s.days} {s.days === 1 ? "day" : "days"}</dt><dd>{b.later.tries}</dd></div><div><dt>Chance of {b.featured ?? "one"} by then</dt><dd>{b.later.chance}</dd><Sure>Estimated</Sure></div></dl>
        : <p class="note">Pick a day to see what you will have by then.</p>}
    </Panel>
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
  const [asking, ask] = useState<"" | "type" | "which" | "run">("");
  const add = (n: number) => (act.pulled ? act.pulled(b.id, n) : act.setPity(b.id, b.since + n));
  const got = (featured: boolean) => { ask(""); act.gotOne(b.id, featured); };
  return (
    <section class="panel wide pity">
      <div class={b.also ? "counts" : undefined}>
        <div>
          <p class="huge">{b.since}<span>{word(content.pulls!, b.since)} since the last {b.prize}</span></p>
          <Pity game={game} banner={b} />
          <p class="scale">{b.soft !== undefined && `Better odds from about ${b.soft}, `}certain at {b.hard}</p>
        </div>
        {b.also?.map((c) => (
          <div key={c.id}>
            <p class="huge">{c.at}<span>{c.name}</span></p>
            <Line game={game} at={c.at / c.of} />
            <p class="scale">{c.note}</p>
          </div>
        ))}
      </div>
      {b.other && (
        <div class="ask">
          <p>Your history says <strong>{b.other.since}</strong>{b.other.sure !== undefined && `, and the next one ${b.other.sure ? "is" : "isn't"} guaranteed`}. You typed something else, so nothing was replaced.</p>
          <button type="button" onClick={() => act.settlePity(b.id, "import")}>Use the history</button>
          <button type="button" class="quiet" onClick={() => act.settlePity(b.id, "mine")}>Keep mine</button>
        </div>
      )}
      {asking === "" && (
        <div class="steps">
          <button type="button" onClick={() => add(1)}>+1</button>
          <button type="button" onClick={() => add(10)}>+10</button>
          <button type="button" onClick={() => ask("type")}>Change</button>
          <button type="button" onClick={() => (b.featured && !b.sure ? ask("which") : got(true))}>Got one</button>
          {b.run && <button type="button" class="quiet" onClick={() => ask("run")}>Change pulls on this banner</button>}
          {b.run?.next && b.run.at > 0 && <button type="button" class="quiet" onClick={() => act.newBanner?.(b.id)}>A new banner began</button>}
        </div>
      )}
      {asking === "which" && (
        <div class="steps">
          <button type="button" onClick={() => got(true)}>It was {b.featured}</button>
          <button type="button" onClick={() => got(false)}>It was another one</button>
          <button type="button" onClick={() => ask("")}>Cancel</button>
        </div>
      )}
      {asking === "type" && <TypeIn label={`${content.pulls!.many} since the last one`} max={b.hard - 1} set={(n) => act.setPity(b.id, n)} close={() => ask("")} />}
      {asking === "run" && <TypeIn label={`${content.pulls!.many} on this banner, free ones left out`} max={9999} set={(n) => act.setRun?.(b.id, n)} close={() => ask("")} />}
      {b.run?.other !== undefined && (
        <div class="ask">
          <p>Your history says <strong>{b.run.other}</strong> {word(content.pulls!, b.run.other)} on this banner. You typed something else, so nothing was replaced.</p>
          <button type="button" onClick={() => act.settleRun?.(b.id, "import")}>Use the history</button>
          <button type="button" class="quiet" onClick={() => act.settleRun?.(b.id, "mine")}>Keep mine</button>
        </div>
      )}
      {b.run?.had && <p class="note">You already got {b.featured} on this banner, so its own guarantee is used up.</p>}
      {b.sure !== undefined && <Toggle id={`sure-${b.id}`} label={`The next one is guaranteed to be ${b.featured}`} on={b.sure} change={(on) => act.setSure(b.id, on)} />}
      {b.gifts && <Gifts items={b.gifts} />}
      {b.note && <p class="note">{b.note}</p>}
    </section>
  );
}
