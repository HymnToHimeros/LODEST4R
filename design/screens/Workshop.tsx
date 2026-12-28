import { Head, Panel, Sure, useKept, type PageProps } from "./parts";
import { Picture } from "./Picture";
import "./own.css";

/** Gear that is made, not found: what is left to make, what is left to raise, and what fits. */
export function Workshop({ game, offer }: PageProps) {
  const { name, workshop: w } = game.content;
  const [view, show] = useKept(`${name}/workshop`, "make");
  if (!w) return null;
  const ready = w.make.filter((m) => m.needs.every((n) => n.have >= n.need));
  const later = w.make.filter((m) => !ready.includes(m));
  const list = (items: typeof w.make) => (
    <ul class="making">
      {items.map((m) => (
        <li key={m.id}>
          <Picture of={m.pic} width={64} class="tile" />
          <p><strong>{m.name}</strong><small>{m.note}</small></p>
          <ul>{m.needs.map((n) => <li key={n.name} class={n.have < n.need ? "short" : ""}><Picture of={n.pic} width={34} class="tile" /><span><b>{n.have.toLocaleString("en-GB")}</b>/{n.need.toLocaleString("en-GB")}<small>{n.name}</small></span></li>)}</ul>
          <button type="button" class={ready.includes(m) ? "small" : "quiet small"} onClick={() => game.act.own?.("workshop", m.id, 1)}>Made it</button>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <Head title={w.name} tabs={[["make", "To make"], ["raise", "To raise"], ...(w.matches ? [["match", w.matches.name] as [string, string]] : [])]} at={view} go={show} />
      {offer}
      {view === "make" && (
        <div class="panels">
          <section class="panel wide">
            <p class="huge small">{w.make.length}<span>pieces left to make for your team</span></p>
            {w.short && <p class="note">{w.short}</p>}
          </section>
          {ready.length > 0 && <Panel title="Ready now" side={`${ready.length}`} wide>{list(ready)}</Panel>}
          {later.length > 0 && <Panel title="Short of something" side={`${later.length}`} wide>{list(later)}</Panel>}
        </div>
      )}
      {view === "raise" && (
        <ul class="raising">
          {w.raise.map((r) => (
            <li key={r.id}>
              <Picture of={r.pic} width={64} class="tile" />
              <p><strong>{r.name}</strong><small>{r.note}</small></p>
              <div><small>{r.stat}</small><div class="pips" aria-label={`${r.step} of ${r.of}`}>{Array.from({ length: r.of }, (_, i) => <i key={i} class={i < r.step ? "on" : ""} />)}</div><small>{r.next}</small></div>
            </li>
          ))}
        </ul>
      )}
      {view === "match" && w.matches && (
        <>
          <p class="lede">{w.matches.note}</p>
          <ul class="matching">
            {w.matches.items.map((m) => (
              <li key={m.name}>
                <Picture of={m.pic} width={84} class="tile" />
                <p><strong>{m.name}</strong><small>{m.who}</small></p>
                <ul>{m.wants.map((x) => <li key={x.name} class={x.have ? "on" : ""}>{x.name}</li>)}</ul>
                <small>{m.where}</small>
              </li>
            ))}
          </ul>
          <p class="note"><Sure>{w.matches.sure}</Sure></p>
        </>
      )}
    </>
  );
}
