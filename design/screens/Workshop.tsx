import { Amount, Form, Head, Panel, Sure, useKept, type PageProps } from "./parts";
import { Picture } from "./Picture";


/** Gear that is made, not found: what is left to make, what is left to raise, and what fits. */
export function Workshop({ game, offer }: PageProps) {
  const { name, workshop: w } = game.content;
  const [view, show] = useKept(`${name}/workshop`, "make");
  if (!w) return null;
  const { act } = game;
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
          {act.drop && <button type="button" class="link" aria-label={`Take ${m.name} off the list`} onClick={() => act.drop!("makes", m.id)}>Remove</button>}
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
          {w.make.length > 0 && <section class="panel wide">
            <p class="huge small">{w.make.length}<span>{w.make.length === 1 ? "piece" : "pieces"} left to make</span></p>
            {w.short && <p class="note">{w.short}</p>}
          </section>}
          {ready.length > 0 && <Panel title="Ready now" side={`${ready.length}`} wide>{list(ready)}</Panel>}
          {later.length > 0 && <Panel title="Short of something" side={`${later.length}`} wide>{list(later)}</Panel>}
          {w.stock.length > 0 && <Panel title="What you have" wide><div class="wallet">{w.stock.map((s) => <Amount key={s.name} id={`stock-${s.name}`} label={s.name} value={s.have} set={(n) => act.own?.("stock", s.name, n)} />)}</div></Panel>}
          <details class="by-hand wide" open={!w.make.length}><summary>Add a piece to make</summary>
            <Form id="make" button="Add" fields={[
              { name: "name", label: "Piece", hints: w.known }, { name: "who", label: "For", free: true, hints: w.people },
              ...(w.known.length ? [] : [1, 2, 3].flatMap((i) => [{ name: `need${i}`, label: i === 1 ? "Takes" : "And", free: true as const }, { name: `count${i}`, label: "How many", max: 99999, free: true as const }])),
            ]} send={(v) => act.keep?.("makes", v)} />
            {w.known.length > 0 && <p class="note">What each piece takes is known, so its name is enough.</p>}
          </details>
        </div>
      )}
      {view === "raise" && (<>
        <ul class="raising">
          {w.raise.map((r) => (
            <li key={r.id}>
              <Picture of={r.pic} width={64} class="tile" />
              <p><strong>{r.name}</strong><small>{r.note}</small></p>
              <div><small>{r.stat}</small><div class="pips" aria-label={`${r.step} of ${r.of}`}>{Array.from({ length: r.of }, (_, i) => <i key={i} class={i < r.step ? "on" : ""} />)}</div><small>{r.next}</small></div>
              {act.drop && <div class="buttons">
                {r.step < r.of && <><button type="button" class="small" onClick={() => act.own?.("raise", r.id, 1)}>It worked</button><button type="button" class="quiet small" onClick={() => act.own?.("raise", r.id, 0)}>It failed</button></>}
                <button type="button" class="link" aria-label={`Remove ${r.name}`} onClick={() => act.drop!("raises", r.id)}>Remove</button>
              </div>}
            </li>
          ))}
        </ul>
        <details class="by-hand" open={!w.raise.length}><summary>Add a piece you are raising</summary>
          <Form id="raise" button="Add" fields={[{ name: "name", label: "Piece", hints: w.known }, { name: "stat", label: "Stat" }, { name: "kind", label: "Kind of stat", of: w.kinds.map((k) => [k, k]) }, { name: "who", label: "For", free: true, hints: w.people }]} send={(v) => act.keep?.("raises", v)} />
        </details>
        <p class="note">A failed try brings the next step closer. <Sure>{w.raiseSure}</Sure></p>
      </>      )}
      {view === "match" && w.matches && (
        <>
          <p class="lede">{w.matches.note}</p>
          <ul class="matching">
            {w.matches.items.map((m) => (
              <li key={m.name}>
                <Picture of={m.pic} width={84} class="tile" />
                <p><strong>{m.name}</strong><small>{m.who}</small>{m.typed && <button type="button" class="link" onClick={() => act.drop?.("weapons", m.id!)}>Remove</button>}</p>
                <ul>{m.wants.map((x) => <li key={x.name} class={x.have ? "on" : ""}><button type="button" aria-pressed={x.have} onClick={() => act.own?.("trait", `${m.name}/${x.name}`, x.have ? 0 : 1)}>{x.name}</button></li>)}</ul>
                <small>{m.where}</small>
              </li>
            ))}
          </ul>
          <details class="by-hand" open={!w.matches.items.length}><summary>Add a weapon by hand</summary>
            <Form id="weapon" button="Add" fields={[{ name: "name", label: "Weapon", hints: w.matches.known }, { name: "who", label: "For", free: true, hints: w.people }, ...(w.matches.known.length ? [] : [1, 2, 3].map((i) => ({ name: `want${i}`, label: i === 1 ? "Wants" : "And", free: true as const })))]} send={(v) => act.keep?.("weapons", v)} />
          </details>
          <p class="note"><Sure>{w.matches.sure}</Sure></p>
        </>
      )}
    </>
  );
}
