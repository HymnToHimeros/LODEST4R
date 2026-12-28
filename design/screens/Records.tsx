import { Head, type PageProps } from "./parts";
import "./own.css";

/** Challenges that pay once. Only what is still open is listed; the rest is a number. */
export function Records({ game, offer }: PageProps) {
  const { records: r } = game.content;
  if (!r) return null;
  const open = r.groups.reduce((n, g) => n + g.of - g.cleared, 0);
  return (
    <>
      <Head title={r.name} side={open ? `${open} not cleared yet` : "All cleared"} />
      {offer}
      {r.groups.map((g) => (
        <section class="part record" key={g.name}>
          <h2>{g.name}<small>{g.note}</small></h2>
          <div class="pips" aria-label={`${g.cleared} of ${g.of} cleared`}>{Array.from({ length: g.of }, (_, i) => <i key={i} class={i < g.cleared ? "on" : ""} />)}</div>
          <p class="record-line"><span>{g.cleared} of {g.of} cleared</span>{g.ends && <span>{g.ends}</span>}</p>
          <ul class="checks">
            {g.items.map((i) => (
              <li key={i.id}><button type="button" class="tick" aria-pressed="false" onClick={() => game.act.own?.("records", i.id, 1)}><i style={{ "--at": 0 }} /><span>{i.name}<small>{i.note}</small></span><small>{i.worth}</small></button></li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
