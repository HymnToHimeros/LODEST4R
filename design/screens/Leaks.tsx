import { useContext, useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "./Icons";
import { Sure, Toggle, useKept } from "./parts";
import { Picture } from "./Picture";
import { ToolsHere } from "./Prints";
import type { Game, LeakedVersion, LeakView } from "./types";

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

function Leak({ leak: l }: { leak: LeakView }) {
  const { openPage } = useContext(ToolsHere);
  const [open, uncover] = useKept(`leak ${l.id}`, !l.spoiler);
  const [large, enlarge] = useState(-1);
  const [lost, lose] = useState<string[]>([]);
  const pictures = l.pictures?.filter((p) => !lost.includes(p)) ?? [];
  return (
    <li class={`panel leak ${open ? "" : "covered"}`}>
      <p class="leak-kind"><span>{l.kind}</span>{l.fresh && <em>New</em>}</p>
      <h3>{l.name}</h3>
      {!open ? <button type="button" class="quiet small" onClick={() => uncover(true)}>Gives away the story. Show it</button> : (
        <>
          <p>{l.note}</p>
          {pictures.length > 0 && <div class="leak-pictures">{pictures.slice(0, 3).map((p, i) => (
            <button key={p} type="button" aria-label={`Picture ${i + 1} of ${pictures.length}, larger`} onClick={() => enlarge(l.pictures!.indexOf(p))}>
              <Shot of={p} name="" lost={() => lose((all) => [...all, p])} />{i === 2 && pictures.length > 3 && <b>+{pictures.length - 3}</b>}
            </button>
          ))}</div>}
          {l.plain && <p class="note">Only sorted so far. What it shows is described later the same day.</p>}
        </>
      )}
      <footer><small>{[l.by, l.when, l.more && `${l.more} in the post`].filter(Boolean).join(", ")}</small>{l.page && openPage && <button type="button" class="link" onClick={() => openPage(l.page!)}>Open the post</button>}</footer>
      {large >= 0 && <Shots leak={l} at={large} close={() => enlarge(-1)} />}
    </li>
  );
}

function Version({ game, of: v, kind }: { game: Game; of: LeakedVersion; kind: string }) {
  const { Mark } = game.skin;
  const people = v.people.filter((p) => !kind || p.kind === kind), items = v.items.filter((i) => !kind || i.kind === kind);
  if (!people.length && !items.length) return null;
  return (
    <li>
      <header><span class="pin"><Mark /></span><h2>{v.version}</h2>{v.begins && <p>{v.begins.day}, {v.begins.left} <Sure>{v.begins.sure}</Sure></p>}</header>
      {people.length > 0 && <ul class="leak-people">{people.map((p) => (
        <li key={p.id}><Picture of={p.face ?? p.art} width={72} class={p.kind === "Character" ? "round" : "tile"} /><p><strong>{p.name}</strong><small>{p.about.join(", ")}</small></p></li>
      ))}</ul>}
      {items.length > 0 && <ul class="leak-list">{items.map((i) => <Leak key={i.id} leak={i} />)}</ul>}
    </li>
  );
}

/** What is said about the next versions. Nothing of it is announced, and each line says who it comes from. */
export function Leaks({ game }: { game: Game }) {
  const { content: { id, leaksOn: on, leaks, leaksFrom, name }, act } = game;
  const [kind, pick] = useKept(`leaks ${id}`, "");
  const all = leaks.flatMap((v) => [...v.people, ...v.items].map((x) => x.kind)), kinds = [...new Set(all)];
  const here = kinds.includes(kind) ? kind : "";
  return (
    <>
      <Toggle id="leaks" label="Show leaks" on={on} change={act.showLeaks} />
      {!on ? <p class="quiet-line">Leaks are hidden everywhere, the overlay included. Turn this on to see upcoming versions, characters and banners here, always marked as leaked.</p> : (
        <>
          <p class="note">{leaks.length ? "Everything here is leaked and unconfirmed. It can change or never come." : `Nothing is leaked about ${name} at the moment.`}{leaksFrom && ` ${leaksFrom}`}</p>
          {kinds.length > 1 && all.length > 6 && <div class="chips many" role="group" aria-label="Show only">{["", ...kinds].map((k) => <button key={k} type="button" aria-pressed={k === here} onClick={() => pick(k)}>{k || "Everything"}</button>)}</div>}
          <ol class="coming">{leaks.map((v) => <Version key={v.version} game={game} of={v} kind={here} />)}</ol>
        </>
      )}
    </>
  );
}
