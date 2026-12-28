import { useContext, useState } from "preact/hooks";
import { Head, useKept, type PageProps } from "./parts";
import { ToolsHere } from "./Prints";
import type { Game, GuideView } from "./types";

type Note = GuideView["topics"][number]["notes"][number];

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** Every word typed has to be somewhere. Titles go first. */
export function search(topics: GuideView["topics"], find: string): Note[] {
  const words = plain(find).split(" ").filter(Boolean);
  if (!words.length) return [];
  const all = topics.flatMap((t) => t.notes).map((n) => ({ n, title: plain(n.title), text: plain(n.text) }));
  const score = (x: (typeof all)[number]) => words.reduce((s, w) => (x.title.includes(w) ? s + 2 : x.text.includes(w) ? s + 1 : -99), 0);
  return all.map((x) => ({ n: x.n, s: score(x) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.n);
}

/** Titles to open, one under the other. */
export function Notes({ list, drop }: { list: Note[]; drop?: (id: string) => void }) {
  return (
    <ul class="notes">
      {list.map((n) => (
        <li key={n.id}>
          <details>
            <summary>{n.title}</summary>
            {n.text.split(/\n+/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}
            <small>{n.sure}</small>
            {n.mine && drop && <button type="button" class="link" onClick={() => drop(n.id)}>Remove</button>}
          </details>
        </li>
      ))}
    </ul>
  );
}

/** Explanations about the machines of the blueprint that lies over the game. */
export function forPrint(g: GuideView, game: Game): Note[] {
  const parts = game.content.works?.pinned?.parts.map((p) => plain(p.name)) ?? [];
  return g.topics.flatMap((t) => t.notes).filter((n) => parts.some((p) => plain(n.title).startsWith(p)));
}

/** The rule book in the app window. */
export function Guide({ game, offer }: PageProps) {
  const g = game.content.guide;
  const { openPage } = useContext(ToolsHere);
  const [topic, show] = useKept(`${game.content.name}/guide`, g?.topics[0]?.id ?? "");
  const [find, setFind] = useState("");
  if (!g) return null;
  const at = g.topics.find((t) => t.id === topic) ?? g.topics[0]!;
  const hits = search(g.topics, find);
  const drop = (id: string) => game.act.drop?.("notes", id);
  return (
    <>
      <Head title={g.name}>
        <input type="search" class="guide-find" aria-label="Search the guide" placeholder="Search, such as belt or power" value={find} onInput={(e) => setFind(e.currentTarget.value)} />
        {!plain(find) && <div class="chips" role="group" aria-label="Topic">{g.topics.map((t) => <button key={t.id} type="button" aria-pressed={t === at} onClick={() => show(t.id)}>{t.name}</button>)}</div>}
      </Head>
      {offer}
      {plain(find) ? <><p class="note" role="status">{hits.length ? `${hits.length} found` : "Nothing in here says that. The guides below may know more."}</p><Notes list={hits} drop={drop} /></> : <Notes key={at.id} list={at.notes} drop={drop} />}
      <section>
        <h2>Good guides by others</h2>
        <ul class="rows">{g.links.map((l) => <li key={l.url}><span>{l.name}<small>{l.note} By {l.by}.</small></span>{openPage && <button type="button" class="quiet small" onClick={() => openPage(l.url)}>Open</button>}</li>)}</ul>
      </section>
      <details class="by-hand"><summary>Write a note of your own</summary>
        <form class="boxes" onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          game.act.keep?.("notes", { name: String(f.get("name")).trim(), text: String(f.get("text")).trim() });
          e.currentTarget.reset();
        }}>
          <div class="long"><label for="note-name">Title</label><input id="note-name" name="name" required maxLength={80} autocomplete="off" /></div>
          <div class="full"><label for="note-text">Text</label><textarea id="note-text" name="text" rows={4} required /></div>
          <button type="submit">Keep it</button>
        </form>
      </details>
    </>
  );
}
