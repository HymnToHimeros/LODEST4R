import { Ground, Hall } from "./Ground";
import { move } from "./move";
import { Form, useKept, type PageProps } from "./parts";

/** Challenges that pay once. Every group is a medal that fills, and the one that is open lists what is still to be cleared. */
export function Records({ game, offer }: PageProps) {
  const { name, records: r } = game.content;
  const [at, open] = useKept(`${name}/records`, r?.groups.find((g) => g.items.length)?.id ?? "");
  if (!r) return null;
  const { Dial, Mark } = game.skin, { act } = game;
  const all = r.groups.reduce((n, g) => n + g.of, 0), done = r.groups.reduce((n, g) => n + g.cleared, 0);
  const g = r.groups.find((x) => x.id === at) ?? r.groups[0];
  return (
    <>
      <Ground game={game} place="records" />
      <Hall game={game} title={r.name} share={all ? done / all : 0} now={done} of={`of ${all} cleared`}>
        <p class="say">{all === 0 ? "No stages known yet." : done === all ? "Every stage is cleared." : all - done === 1 ? "One stage is still open." : `${all - done} stages are still open.`}</p>
        {all === 0 && <p>A connection brings them in, or you add your own.</p>}
      </Hall>
      {offer}
      <div class="medals" role="group" aria-label={r.name}>
        {r.groups.map((x) => (
          <button key={x.id} type="button" aria-pressed={x === g} onClick={() => move(() => open(x.id))}>
            <Dial share={x.of ? x.cleared / x.of : 0}>{x.of ? <><b>{x.cleared}</b><span>of {x.of}</span></> : <i class="pin"><Mark /></i>}</Dial><strong>{x.name}</strong>
          </button>
        ))}
      </div>
      {g && (
        <section class="room-of feats" key={g.id}>
          <header><h2>{g.name}</h2><p>{[g.note, g.ends].filter(Boolean).join(". ")}</p></header>
          {g.items.length > 0 ? <ul>{g.items.map((i) => (
            <li key={i.id}><button type="button" class="tick" aria-pressed="false" onClick={() => act.own?.("records", i.id, 1)}><i style={{ "--at": 0 }} /><span>{i.name}<small>{i.note}</small></span>{i.worth && <b>{i.worth}</b>}</button></li>
          ))}</ul> : <p class="note">{g.of ? "Everything here is cleared." : "No stages known yet. A connection brings them in, or you add your own."}</p>}
          {g.back.length > 0 && <p class="note">Ticked off by hand: {g.back.map((i) => <button key={i.id} type="button" class="link" onClick={() => act.own?.("records", i.id, 0)}>{i.name}</button>)}. Press one to bring it back.</p>}
        </section>
      )}
      <details class="by-hand"><summary>Add a stage by hand</summary>
        <Form id="record" button="Add" fields={[{ name: "name", label: "Stage" }, { name: "group", label: "Part of", of: r.groups.map((x) => [x.id, x.name]) }, { name: "note", label: "Note", free: true }]} send={(v) => act.keep?.("records", v)} />
      </details>
    </>
  );
}
