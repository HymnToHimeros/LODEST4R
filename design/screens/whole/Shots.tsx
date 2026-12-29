import { useEffect, useRef, useState } from "preact/hooks";
import { Picture } from "../Picture";
import type { SessionView } from "./types";

const FEW = 6;

/** What was photographed in the game that evening. A press shows it large. */
export function Shots({ s, wallpaper }: { s: SessionView; wallpaper?: (game: string, name: string) => Promise<void> }) {
  const all = s.photos!;
  const [at, open] = useState(-1);
  const [every, more] = useState(false);
  return (
    <section aria-label="Your pictures">
      <ul class="shots">{(every ? all : all.slice(0, FEW)).map((p, i) => <li key={p.name}><button type="button" aria-label={`Picture taken at ${p.time}`} title={p.time} onClick={() => open(i)}><Picture of={p.url} width={280} height={158} /></button></li>)}</ul>
      <p class="note">{all.length === 1 ? "One picture" : `${all.length} pictures`} you took in the game. They stay where the game keeps them. {all.length > FEW && <button type="button" class="link" onClick={() => more(!every)}>{every ? "Show fewer" : "Show all"}</button>}</p>
      {all[at] && <Large s={s} at={at} go={open} wallpaper={wallpaper} />}
    </section>
  );
}

function Large({ s, at, go, wallpaper }: { s: SessionView; at: number; go: (at: number) => void; wallpaper?: (game: string, name: string) => Promise<void> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [said, say] = useState("");
  const all = s.photos!, p = all[at]!;
  useEffect(() => { dialog.current?.showModal(); }, []);
  const step = (by: number) => { say(""); go((at + by + all.length) % all.length); };
  return (
    <dialog class="shot" ref={dialog} aria-label={`Picture taken at ${p.time}`} onClose={() => go(-1)} onClick={(e) => e.target === dialog.current && dialog.current?.close()} onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}>
      <Picture key={p.url} of={p.url} width={1000} height={0} />
      <footer>
        <p role="status">{said || `${s.day}, ${p.time}. ${at + 1} of ${all.length}`}</p>
        <div class="buttons">
          {all.length > 1 && <><button type="button" class="quiet" onClick={() => step(-1)}>Before</button><button type="button" class="quiet" onClick={() => step(1)}>Next</button></>}
          {wallpaper && <button type="button" class="quiet" onClick={() => void wallpaper(s.game.content.id, p.name).then(() => say("It is on your desktop now."), (e: Error) => say(e.message))}>Put it on my desktop</button>}
          <button type="button" onClick={() => dialog.current?.close()}>Close</button>
        </div>
      </footer>
    </dialog>
  );
}
