import { Form, Head, type PageProps } from "./parts";
import "./own.css";

/** Challenges that pay once. Only what is still open is listed; the rest is a number. */
export function Records({ game, offer }: PageProps) {
  const { records: r } = game.content;
  if (!r) return null;
  const open = r.groups.reduce((n, g) => n + g.of - g.cleared, 0);
  return (
    <>
      <Head title={r.name} side={open ? `${open} not cleared yet` : r.groups.some((g) => g.of) ? "All cleared" : undefined} />
      {offer}
      {r.groups.map((g) => (
        <section class="part record" key={g.name}>
          <h2>{g.name}<small>{g.note}</small></h2>
          <div class="pips" aria-label={`${g.cleared} of ${g.of} cleared`}>{Array.from({ length: Math.min(24, g.of) }, (_, i) => <i key={i} class={i < Math.floor((g.cleared / g.of) * Math.min(24, g.of)) ? "on" : ""} />)}</div>
          <p class="record-line"><span>{g.of ? `${g.cleared} of ${g.of} cleared` : "Nothing on the list yet"}</span>{g.ends && <span>{g.ends}</span>}</p>
          <ul class="checks">
            {g.items.map((i) => (
              <li key={i.id}><button type="button" class="tick" aria-pressed="false" onClick={() => game.act.own?.("records", i.id, 1)}><i style={{ "--at": 0 }} /><span>{i.name}<small>{i.note}</small></span><small>{i.worth}</small></button></li>
            ))}
          </ul>
          {g.back.length > 0 && <p class="note">Ticked off by hand: {g.back.map((i) => <button key={i.id} type="button" class="link" onClick={() => game.act.own?.("records", i.id, 0)}>{i.name}</button>)}. Tap one to bring it back.</p>}
        </section>
      ))}
      <details class="by-hand"><summary>Add a stage by hand</summary>
        <Form id="record" button="Add" fields={[{ name: "name", label: "Stage" }, { name: "group", label: "Part of", of: r.groups.map((g) => [g.id, g.name]) }, { name: "note", label: "Note", free: true }]} send={(v) => game.act.keep?.("records", v)} />
      </details>
    </>
  );
}
