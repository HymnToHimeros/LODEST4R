import { useState } from "preact/hooks";
import { Head, Line, Panel, Sure, useKept, type PageProps } from "./parts";
import { Picture } from "./Picture";
import "./own.css";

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
        <section class="panel count">
          <p class="huge small">{a.found}<span>of {a.of} {a.many.toLowerCase()} found</span></p>
          <Line game={game} at={a.found / a.of} />
        </section>
        {a.luck && (
          <section class="panel count">
            <p class="huge small">{a.luck.left}<span>{a.luck.name}</span></p>
            <Line game={game} at={a.luck.left / a.luck.of} />
            <p class="note">{a.luck.note}</p>
          </section>
        )}
        {missing.length > 0 && (
          <Panel title="Still missing" side={`${a.of - a.found}`} wide>
            <ul class="needs">{missing.map((i) => (
              <li key={i.name}>
                <Picture of={i.pic} width={64} class="round" />
                <p><strong>{i.name}</strong><small>{[i.kind, i.where].filter(Boolean).join(". ")}</small></p>
                <button type="button" class="quiet small" onClick={() => game.act.own?.("album", i.name, 1)}>Found it</button>
              </li>
            ))}</ul>
          </Panel>
        )}
        {found.length > 0 && <Panel title="Found" side={`${a.found}`} wide><ul class="stock">{found.map((i) => <li key={i.name}><Picture of={i.pic} width={76} class="round" /><small>{i.name}</small></li>)}</ul></Panel>}
      </div>
      {!shown.length && <p class="note">Nothing here matches that.</p>}
      <p class="note"><Sure>Ticked off by you, or read by a connection</Sure></p>
    </>
  );
}
