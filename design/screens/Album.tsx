import { useState } from "preact/hooks";
import { Case, usePicked, type Shelf } from "./Case";
import { Ground, Nothing } from "./Ground";
import { Form, Head, Sure, useKept, type PageProps } from "./parts";

const SHOW = [["all", "All"], ["missing", "Missing"], ["found", "Found"]] as const;
/** "Code 2026. Meadow, Morgue St." says two things: what to turn the lock to, and where it is. */
const codeOf = (where = "") => /^Code ([^.\s]+)\.?\s*(.*)$/.exec(where);

/** A collection in its case: what was found shines, what is missing is only a shape, and the one that was picked says where it is. */
export function Album({ game, offer }: PageProps) {
  const { name, album: a } = game.content;
  const [kind, pickKind] = useKept(`${name}/album`, "");
  const [show, see] = useKept<string>(`${name}/album/show`, "all");
  const [find, look] = useState("");
  const { own, keep, drop } = game.act;
  const word = find.trim().toLowerCase();
  const shelves: Shelf[] = (a?.kinds ?? []).filter((k) => !kind || k === kind).flatMap((k) => {
    const all = a!.items.filter((i) => i.kind === k);
    const items = all.filter((i) => (show === "all" || i.have === (show === "found")) && `${i.name} ${i.where ?? ""}`.toLowerCase().includes(word));
    return items.length ? [{ name: k, side: `${all.filter((i) => i.have).length} of ${all.length}`, items: items.map((i) => { const code = codeOf(i.where); return { id: i.name, name: i.name, pic: i.pic, dark: !i.have, note: code ? code[2] : i.where }; }) }] : [];
  });
  const [at, pick] = usePicked(`${name}/album`, shelves);
  if (!a) return null;
  const one = a.items.find((i) => i.name === at?.id), code = codeOf(one?.where), { luck } = a;
  const missing = a.items.filter((i) => !i.have && (!kind || i.kind === kind)).length;
  const typing = (
    <details class="by-hand" open={a.of === 0}><summary>Add one by hand</summary>
      <Form id="album" button="Add" fields={[{ name: "name", label: "Name" }, { name: "kind", label: "Kind", of: a.kinds.map((k) => [k, k]) }, { name: "where", label: "Where it is", free: true }]} send={(v) => keep?.("album", v)} />
    </details>
  );
  const head = (
    <>
      <Head title={a.name} side={a.of > 0 ? `${a.found} of ${a.of} found` : undefined}>
        {luck && <p class="luck-line"><span class="pearls" aria-hidden="true">{Array.from({ length: luck.of }, (_, i) => <i key={i} class={i < luck.left ? "on" : ""} />)}</span><span title={luck.note}>{luck.left} {luck.name}</span><button type="button" class="link" disabled={luck.left === 0} onClick={() => game.act.tick(luck.id, luck.of - luck.left + 1)}>Used one</button></p>}
        {a.of > 0 && <div class="tools">
          <input class="find" type="search" aria-label="Search" placeholder="Search" value={find} onInput={(e) => look(e.currentTarget.value)} />
          <div class="kinds" role="group" aria-label="Show">{SHOW.map(([id, label]) => <button key={id} type="button" aria-pressed={show === id} onClick={() => see(id)}>{label}</button>)}</div>
          {a.kinds.length > 1 && <select class="end" aria-label="Kind" value={kind} onChange={(e) => pickKind(e.currentTarget.value)}><option value="">Every kind</option>{a.kinds.map((k) => <option key={k} value={k}>{k}</option>)}</select>}
        </div>}
      </Head>
      {offer}
    </>
  );
  return (
    <>
      <Ground game={game} place="album" quiet={a.of > 0} />
      {a.of === 0 ? <>{head}<Nothing game={game} title={`No ${a.many.toLowerCase()} here yet`}><p>Turn on the list under Connections, or type in the ones you want.</p>{typing}</Nothing></> : (
        <Case game={game} label={a.name} head={head} shelves={shelves} at={at} pick={pick} share={a.found / a.of}
          face={one && code ? <><small>Code</small><b class="code">{code[1]}</b></> : undefined}
          locket={one && <>
            <p class="set-kind">{one.kind}</p>
            <h2>{one.name}</h2>
            {(code ? code[2] : one.where) && <p>{code ? code[2] : one.where}</p>}
            <div class="buttons">
              {one.have ? <button type="button" class="quiet" onClick={() => own?.("album", one.name, 0)}>Not found after all</button> : <button type="button" onClick={() => own?.("album", one.name, 1)}>{code ? "Opened it" : "Found it"}</button>}
              {one.typed && <button type="button" class="link" onClick={() => drop?.("album", one.name)}>Remove</button>}
            </div>
          </>}>
          {!shelves.length && <p class="note">{word ? "Nothing here matches that." : show === "missing" ? "You have all of them." : "None yet."}</p>}
          <footer class="shelf-foot">
            {missing > 1 && !word && <button type="button" class="link" onClick={() => own?.("album", `*${kind}`, 1)}>I have all of {kind || "them"}</button>}
            {typing}
            <p class="note"><Sure>Ticked off by you, or read by a connection</Sure></p>
          </footer>
        </Case>
      )}
    </>
  );
}
