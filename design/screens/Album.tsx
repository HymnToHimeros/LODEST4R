import { useState } from "preact/hooks";
import { Form, Head, Line, Panel, Sure, useKept, type PageProps } from "./parts";
import { Picture } from "./Picture";


/** A collection to complete: what is still missing and where it is, then everything already found. */
export function Album({ game, offer }: PageProps) {
  const { name, album: a } = game.content;
  const [kind, pick] = useKept(`${name}/album`, "");
  const [find, look] = useState("");
  if (!a) return null;
  const word = find.trim().toLowerCase();
  const shown = a.items.filter((i) => (!kind || i.kind === kind) && `${i.name} ${i.where ?? ""}`.toLowerCase().includes(word));
  const missing = shown.filter((i) => !i.have);
  const found = shown.filter((i) => i.have);
  return (
    <>
      <Head title={a.name}>
        <div class="tools">
          <input class="find" type="search" aria-label="Search" placeholder="Search" value={find} onInput={(e) => look(e.currentTarget.value)} />
          <div class="chips plain" role="group" aria-label="Show only">{["", ...a.kinds].map((k) => <button key={k} type="button" aria-pressed={k === kind} onClick={() => pick(k)}>{k || "All"}</button>)}</div>
        </div>
      </Head>
      {offer}
      <div class="panels">
        {a.of > 0 && <section class="panel count">
          <p class="huge small">{a.found}<span>of {a.of} {a.many.toLowerCase()} found</span></p>
          <Line game={game} at={a.of ? a.found / a.of : 0} />
          {missing.length > 1 && !word && <button type="button" class="quiet small" onClick={() => game.act.own?.("album", `*${kind}`, 1)}>I have all of {kind || "them"}</button>}
        </section>}
        {a.luck && (
          <section class="panel count">
            <p class="huge small">{a.luck.left}<span>{a.luck.name}</span></p>
            <Line game={game} at={a.luck.left / a.luck.of} />
            <p class="note">{a.luck.note}</p>
            <button type="button" class="quiet small" disabled={a.luck.left === 0} onClick={() => game.act.tick(a.luck!.id, a.luck!.of - a.luck!.left + 1)}>Used one</button>
          </section>
        )}
        {missing.length > 0 && (
          <Panel title="Still missing" side={`${a.of - a.found}`} wide>
            <ul class="needs">{missing.map((i) => (
              <li key={i.name}>
                <Picture of={i.pic} width={64} class="round" />
                <p><strong>{i.name}</strong><small>{[i.kind, i.where].filter(Boolean).join(". ")}</small></p>
                <button type="button" class="quiet small" onClick={() => game.act.own?.("album", i.name, 1)}>Found it</button>
                {i.typed && <button type="button" class="link" onClick={() => game.act.drop?.("album", i.name)}>Remove</button>}
              </li>
            ))}</ul>
          </Panel>
        )}
        {found.length > 0 && <Panel title="Found" side={`${a.found}`} wide><ul class="stock">{found.map((i) => <li key={i.name}><Picture of={i.pic} width={76} class="round" /><small>{i.name}</small><button type="button" class="link" aria-label={`${i.name} is still missing`} onClick={() => game.act.own?.("album", i.name, 0)}>Undo</button></li>)}</ul></Panel>}
      </div>
      {!shown.length && a.of > 0 && <p class="note">Nothing here matches that.</p>}
      {a.of === 0 && <section class="start"><h2>No list of {a.many.toLowerCase()} yet</h2><p>A connection can bring it in, or you type in the ones you are after below.</p></section>}
      <details class="by-hand"><summary>Add one by hand</summary>
        <Form id="album" button="Add" fields={[{ name: "name", label: "Name" }, { name: "kind", label: "Kind", of: a.kinds.map((k) => [k, k]) }, { name: "where", label: "Where it is", free: true }]} send={(v) => game.act.keep?.("album", v)} />
      </details>
      <p class="note"><Sure>Ticked off by you, or read by a connection</Sure></p>
    </>
  );
}
