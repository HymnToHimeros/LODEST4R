import { useState } from "preact/hooks";
import { Doors, Form, Head, Line, Sure, useKept, type PageProps } from "./parts";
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
  // A list nobody has pictures for is a list of names. Empty frames would only look as if something failed to load.
  const drawn = a.items.some((i) => i.pic);
  return (
    <>
      <Head title={a.name}>
        <div class="tools">
          <input class="find" type="search" aria-label="Search" placeholder="Search" value={find} onInput={(e) => look(e.currentTarget.value)} />
          <div class="chips plain" role="group" aria-label="Show only">{["", ...a.kinds].map((k) => <button key={k} type="button" aria-pressed={k === kind} onClick={() => pick(k)}>{k || "All"}</button>)}</div>
        </div>
      </Head>
      {offer}
      {a.of === 0 && <section class="start"><h2>No {a.many.toLowerCase()} here yet</h2><p>Turn on the list under Connections, or type in the ones you want.</p></section>}
      {(a.of > 0 || a.luck) && <div class="tally">
        {a.of > 0 && <section>
          <p class="huge">{a.found}<span>of {a.of} {a.many.toLowerCase()} found</span></p>
          <Line game={game} at={a.found / a.of} />
          {missing.length > 1 && !word && <button type="button" class="quiet small" onClick={() => game.act.own?.("album", `*${kind}`, 1)}>I have all of {kind || "them"}</button>}
        </section>}
        {a.luck && <section>
          <p class="huge">{a.luck.left}<span>{a.luck.name}</span></p>
          <Line game={game} at={a.luck.left / a.luck.of} />
          <button type="button" class="quiet small" disabled={a.luck.left === 0} onClick={() => game.act.tick(a.luck!.id, a.luck!.of - a.luck!.left + 1)}>Used one</button>
          <p class="note">{a.luck.note}</p>
        </section>}
      </div>}
      <Doors id={`${name}/album/room`} label={a.name} doors={[
        ...(a.of > 0 ? [{ id: "missing", name: "Still missing", note: missing.length ? `${missing.length} to find` : "Nothing", room: () => missing.length ? (
          <ul class={`needs ${drawn ? "" : "bare"}`}>{missing.map((i) => (
            <li key={i.name}>
              {drawn && <Picture of={i.pic} width={76} class="round" />}
              <p><strong>{i.name}</strong><small>{[i.kind, i.where].filter(Boolean).join(". ")}</small></p>
              <button type="button" class="quiet small" onClick={() => game.act.own?.("album", i.name, 1)}>Found it</button>
              {i.typed && <button type="button" class="link" onClick={() => game.act.drop?.("album", i.name)}>Remove</button>}
            </li>
          ))}</ul>
        ) : <p class="note">{word ? "Nothing here matches that." : "You have all of them."}</p> },
        { id: "found", name: "Found", note: `${a.found}`, room: () => found.length ? <ul class={`stock ${drawn ? "" : "bare"}`}>{found.map((i) => <li key={i.name}>{drawn && <Picture of={i.pic} width={90} class="round" />}<small>{i.name}</small><button type="button" class="link" aria-label={`${i.name} is still missing`} onClick={() => game.act.own?.("album", i.name, 0)}>Undo</button></li>)}</ul> : <p class="note">{word ? "Nothing here matches that." : "None yet."}</p> }] : []),
        { id: "own", name: "Your own", note: "Add one by hand", room: () => <Form id="album" button="Add" fields={[{ name: "name", label: "Name" }, { name: "kind", label: "Kind", of: a.kinds.map((k) => [k, k]) }, { name: "where", label: "Where it is", free: true }]} send={(v) => game.act.keep?.("album", v)} /> },
      ]} />
      <p class="note"><Sure>Ticked off by you, or read by a connection</Sure></p>
    </>
  );
}
