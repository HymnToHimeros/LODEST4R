import { Doors, Form, Head, type Door, type PageProps } from "./parts";

/** Challenges that pay once, one door for each. Only what is still open is listed; the rest is a number. */
export function Records({ game, offer }: PageProps) {
  const { records: r } = game.content;
  if (!r) return null;
  const open = r.groups.reduce((n, g) => n + g.of - g.cleared, 0);
  return (
    <>
      <Head title={r.name} side={open ? `${open} not cleared yet` : r.groups.some((g) => g.of) ? "All cleared" : undefined} />
      {offer}
      <Doors id={`${game.content.name}/records`} label={r.name} doors={[
        ...r.groups.map((g): Door => ({ id: g.name, name: g.name, note: g.of ? `${g.cleared} of ${g.of} cleared` : g.note, room: () => (
          <section class="record">
            <div class="record-top">{g.of > 0 && <p class="huge">{g.cleared}<span>of {g.of} cleared</span></p>}<p>{g.note}{g.ends && <><br />{g.ends}</>}</p></div>
            <div class="pips" aria-hidden="true">{Array.from({ length: Math.min(24, g.of) }, (_, i) => <i key={i} class={i < Math.floor((g.cleared / g.of) * Math.min(24, g.of)) ? "on" : ""} />)}</div>
            <ul class="checks">
              {g.items.map((i) => (
                <li key={i.id}><button type="button" class="tick" aria-pressed="false" onClick={() => game.act.own?.("records", i.id, 1)}><i style={{ "--at": 0 }} /><span>{i.name}<small>{i.note}</small></span><small>{i.worth}</small></button></li>
              ))}
            </ul>
            {!g.of && <p class="note">No stages known yet. A connection brings them in, or you add your own.</p>}
            {g.back.length > 0 && <p class="note">Ticked off by hand: {g.back.map((i) => <button key={i.id} type="button" class="link" onClick={() => game.act.own?.("records", i.id, 0)}>{i.name}</button>)}. Tap one to bring it back.</p>}
          </section>
        ) })),
        { id: "own", name: "Your own", note: "Add a stage by hand", room: () => <Form id="record" button="Add" fields={[{ name: "name", label: "Stage" }, { name: "group", label: "Part of", of: r.groups.map((g) => [g.id, g.name]) }, { name: "note", label: "Note", free: true }]} send={(v) => game.act.keep?.("records", v)} /> },
      ]} />
    </>
  );
}
