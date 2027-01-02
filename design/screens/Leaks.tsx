import { useContext, useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "./Icons";
import { Sure, Toggle, Token, useKept } from "./parts";
import { Poster } from "./Poster";
import { ToolsHere } from "./Prints";
import type { Cover, Game, LeakedVersion, LeakView } from "./types";

const TRIES = 5;

/** A picture straight from the web. One in five fails at first, so it is asked for again a few times, each time a little later. */
function Shot({ of, name, lost }: { of: string; name: string; lost?: () => void }) {
  const [tried, again] = useState(0);
  const [ready, show] = useState(false);
  const wait = useRef(0);
  useEffect(() => () => clearTimeout(wait.current), []);
  // What stands after the # never leaves this PC. It only keeps the failed answer from being used again.
  return <img class={`leak-shot ${ready ? "ready" : ""}`} src={tried ? `${of}#${tried}` : of} alt={name} loading="lazy" decoding="async" referrerPolicy="no-referrer" onLoad={() => show(true)}
    onError={() => { if (tried < TRIES) wait.current = window.setTimeout(() => again(tried + 1), 500 * (tried + 1)); else lost?.(); }} />;
}

/** All pictures of one leak, one at a time and as large as the window allows. */
function Shots({ leak: l, at: first, close }: { leak: LeakView; at: number; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { openPage } = useContext(ToolsHere);
  const all = l.pictures!, [at, to] = useState(first);
  const step = (n: number) => to((at + n + all.length) % all.length);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog class="leak-shots" ref={dialog} aria-label={l.name} onClose={close} onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      onKeyDown={(e) => { if (all.length > 1 && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { e.preventDefault(); step(e.key === "ArrowRight" ? 1 : -1); } }}>
      <Shot key={all[at]} of={all[at]!} name={`${l.name}, picture ${at + 1}`} />
      <footer>
        <p>{l.name}{all.length > 1 && <small>{at + 1} of {all.length}</small>}</p>
        <div class="buttons">
          {all.length > 1 && <><button type="button" class="quiet small" aria-label="The picture before" onClick={() => step(-1)}><Icon of="back" /></button><button type="button" class="quiet small" aria-label="The next picture" onClick={() => step(1)}><Icon of="on" /></button></>}
          {l.page && openPage && <button type="button" class="quiet small" onClick={() => openPage(l.page!)}>Open the post</button>}
          <button type="button" class="small" onClick={() => dialog.current?.close()}>Close</button>
        </div>
      </footer>
    </dialog>
  );
}

/** One thing that is said, with its first picture beside it. What gives away the story stays under a veil until somebody lifts it. */
function Leak({ game, leak: l }: { game: Game; leak: LeakView }) {
  const { Mark } = game.skin;
  const { openPage } = useContext(ToolsHere);
  const [open, uncover] = useKept(`leak ${l.id}`, !l.spoiler);
  const [large, enlarge] = useState(-1);
  const [lost, lose] = useState<string[]>([]);
  const pictures = l.pictures?.filter((p) => !lost.includes(p)) ?? [], [first] = pictures;
  return (
    <li class={`leak ${open && first ? "with-picture" : ""}`}>
      {open && first && <button type="button" class="leak-view" aria-label={pictures.length > 1 ? `${pictures.length} pictures, larger` : "The picture, larger"} onClick={() => enlarge(l.pictures!.indexOf(first))}><span class="pin"><Mark /></span><Shot key={first} of={first} name="" lost={() => lose((all) => [...all, first])} />{pictures.length > 1 && <b><Icon of="picture" />{pictures.length}</b>}</button>}
      <div>
        <p class="leak-kind">{l.kind}{l.fresh && <em>New</em>}</p>
        <h3>{l.name}</h3>
        {open ? <p>{l.note}</p> : <button type="button" class="quiet small" onClick={() => uncover(true)}>Gives away the story. Show it</button>}
        {open && l.plain && <p class="note">Only sorted so far. What it shows is described later the same day.</p>}
        <footer><small>{[l.by, l.when, l.more && `${l.more} in the post`].filter(Boolean).join(", ")}</small>{l.page && openPage && <button type="button" class="link" onClick={() => openPage(l.page!)}>Open the post</button>}</footer>
      </div>
      {large >= 0 && <Shots leak={l} at={large} close={() => enlarge(-1)} />}
    </li>
  );
}

/** Whoever is new in a version hangs there as a poster, things stand below them, and then comes everything else that is said. */
function Version({ game, of: v, kind, at, show }: { game: Game; of: LeakedVersion; kind: string; at?: string; show?: (c: Cover) => void }) {
  const people = v.people.filter((p) => !kind || p.kind === kind), items = v.items.filter((i) => !kind || i.kind === kind);
  const who = people.filter((p) => p.kind === "Character"), things = people.filter((p) => p.kind !== "Character");
  if (!people.length && !items.length) return null;
  return (
    <section class="leaked">
      <header><h3>{v.version}</h3>{v.begins && <p>{v.begins.day}, {v.begins.left} <Sure>{v.begins.sure}</Sure></p>}</header>
      {who.length > 0 && <ul class="posters">{who.map((p) => <li key={p.id}><Poster game={game} of={p} on={p.name === at} press={show && (() => show(p))}><small>{p.about[0]}</small><small>{p.about.slice(1).join(", ")}</small></Poster></li>)}</ul>}
      {things.length > 0 && <ul class="leaked-things">{things.map((p) => <li key={p.id}><Token game={game} of={p.face ?? p.art} /><p><strong>{p.name}</strong><small>{p.about.join(", ")}</small></p></li>)}</ul>}
      {items.length > 0 && <ul class="leak-list">{items.map((i) => <Leak key={i.id} game={game} leak={i} />)}</ul>}
    </section>
  );
}

/** What is said about the next versions. Nothing of it is announced, and each line says who it comes from. `show` puts somebody onto the page, `at` is who stands there. */
export function Leaks({ game, at, show }: { game: Game; at?: string; show?: (c: Cover) => void }) {
  const { content: { id, leaksOn: on, leaks, leaksFrom, name }, act } = game;
  const [kind, pick] = useKept(`leaks ${id}`, "");
  const all = leaks.flatMap((v) => [...v.people, ...v.items].map((x) => x.kind)), kinds = [...new Set(all)];
  const here = kinds.includes(kind) ? kind : "";
  return (
    <section class="leaks">
      <header><h2>Leaks</h2><Toggle id="leaks" label="Show leaks" on={on} change={act.showLeaks} /></header>
      {!on ? <p class="note">Leaks are hidden everywhere, the overlay included. Turn this on to see upcoming versions, characters and banners here, always marked as leaked.</p> : (
        <>
          <p class="note">{leaks.length ? "Everything here is leaked and unconfirmed. It can change or never come." : `Nothing is leaked about ${name} at the moment.`}{leaksFrom && ` ${leaksFrom}`}</p>
          {kinds.length > 1 && all.length > 6 && <div class="topics" role="group" aria-label="Show only">{["", ...kinds].map((k) => <button key={k} type="button" aria-pressed={k === here} onClick={() => pick(k)}>{k || "Everything"}</button>)}</div>}
          {leaks.map((v) => <Version key={v.version} game={game} of={v} kind={here} at={at} show={show} />)}
        </>
      )}
    </section>
  );
}
