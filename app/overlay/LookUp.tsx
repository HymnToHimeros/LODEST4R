import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "../../design/screens/Icons";
import type { GuideNow, GuideWindow, Store } from "../core/host";
import { addressFor, clock, pressable, type Spoken } from "../core/lookup";
import type { AppState, Find, GamePack } from "../core/types";
import { Pick } from "../ui/parts";

type Place = { x: number; y: number; width: number; height: number };
/** Room for the line above the window. */
const TOP = 0.055;
const within = (p: Place): Place => {
  const width = Math.min(0.9, Math.max(0.2, p.width)), height = Math.min(0.85, Math.max(0.2, p.height));
  return { width, height, x: Math.min(1 - width, Math.max(0, p.x)), y: Math.min(1 - height, Math.max(TOP, p.y)) };
};

/** Something on the screen is pressed or typed, and a video or a page about it opens in a small window over the game. */
export function LookUp({ store, state, pack, guide, on, close }: { store: Store; state: AppState; pack: GamePack; guide: GuideWindow; /** The person is looking something up. Otherwise the game has the mouse, and only the window stays. */ on: boolean; close: () => void }) {
  const { guide: kept, hotkeys } = state.settings, def = pack.lookup;
  const [now, tell] = useState<GuideNow | null>(null);
  const [words, read] = useState<{ all: Spoken[]; width: number; height: number } | null>(null);
  const [text, type] = useState("");
  const [says, say] = useState("");
  const [open, opens] = useState(false);
  const [drag, move] = useState<Place | null>(null);
  const grab = useRef<{ size: boolean; x: number; y: number; from: Place } | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const at = within(drag ?? kept);

  useEffect(() => guide.watch((n) => { tell(n); opens(n !== null); }), [guide]);
  // The place in the video is kept every half minute and whenever it stops.
  const last = useRef<Find | null>(null);
  useEffect(() => {
    if (!now?.url || !now.title) return;
    const f: Find = { packId: pack.id, title: now.title, url: now.url, when: Date.now(), ...(now.long && now.at !== null && { at: now.at }) };
    const l = last.current;
    if (l && l.url === f.url && l.title === f.title && Math.abs((l.at ?? 0) - (f.at ?? 0)) < (now.plays ? 30 : 1)) return;
    last.current = f;
    void store.do({ do: "found", find: f });
  }, [now, pack.id, store]);

  useEffect(() => {
    if (!on) { read(null); say(""); move(null); return; }
    let here = true;
    guide.words().then((g) => here && read({ all: pressable(g.words), width: g.width, height: g.height }), (e: Error) => { if (here) { read({ all: [], width: 1, height: 1 }); say(e.message); } });
    return () => { here = false; };
  }, [on, guide]);

  if (!on || !def) return null;
  const go = (what: string, from?: number) => {
    if (!what.trim()) return;
    say("");
    type(what);
    guide.open(addressFor(what, def, kept.on), from, at, kept.solid).then(() => opens(true), (e: Error) => say(e.message));
  };
  const keep = (change: Partial<typeof kept>) => void store.do({ do: "settings", change: { guide: { ...kept, ...change } } });
  const finds = (state.finds ?? []).filter((f) => f.packId === pack.id).slice(0, 4);
  const pull = (size: boolean) => ({
    onPointerDown: (e: PointerEvent) => { if ((e.target as HTMLElement).closest("button")) return; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); grab.current = { size, x: e.clientX, y: e.clientY, from: at }; },
    onPointerMove: (e: PointerEvent) => {
      const g = grab.current;
      if (!g) return;
      const r = (e.currentTarget as HTMLElement).closest(".finding")!.getBoundingClientRect(), dx = (e.clientX - g.x) / r.width, dy = (e.clientY - g.y) / r.height;
      const next = within(g.size ? { ...g.from, width: Math.min(1 - g.from.x, g.from.width + dx), height: Math.min(1 - g.from.y, g.from.height + dy) } : { ...g.from, x: g.from.x + dx, y: g.from.y + dy });
      move(next);
      guide.place(next, kept.solid);
    },
    onPointerUp: () => { if (grab.current && drag) keep(at); grab.current = null; },
    onPointerCancel: () => { grab.current = null; },
  });
  const share = (n: number) => `${n * 100}%`;
  return (
    <div class="finding" onClick={(e) => e.target === e.currentTarget && close()}>
      {words?.all.map((w, i) => (
        <button key={i} type="button" class="word" title={`Look up "${w.text}"`} aria-label={`Look up "${w.text}"`} onClick={() => go(w.text)}
          style={{ left: share(w.x / words.width), top: share(w.y / words.height), width: share(w.w / words.width), height: share(w.h / words.height) }} />
      ))}
      <section class="find-bar" aria-label="Look something up">
        <form onSubmit={(e) => { e.preventDefault(); guide.type(false); field.current?.blur(); go(text); }}>
          <Icon of="find" />
          <input ref={field} value={text} aria-label="What to look for" placeholder="Press any words on the screen, or type here" autocomplete="off" spellcheck={false}
            onPointerDown={() => guide.type(true)} onInput={(e) => type(e.currentTarget.value)} onBlur={() => guide.type(false)}
            onKeyDown={(e) => { if (e.key === "Escape") { e.currentTarget.blur(); close(); } }} />
          <Pick label="Where to look" of={[["videos", "Videos"], ["wiki", "Wiki"]]} at={kept.on} set={(to) => { keep({ on: to }); if (text.trim() && open) guide.open(addressFor(text, def, to), undefined, at, kept.solid).catch((e: Error) => say(e.message)); }} />
          <button type="submit">Look up</button>
        </form>
        <p role="status">{says || (words === null ? "Reading the screen…" : open ? <>Back to the game with <kbd>{hotkeys.find}</kbd>. The window stays. <kbd>{hotkeys.play}</kbd> pauses, <kbd>{hotkeys.back}</kbd> goes back ten seconds.</> : <>Back to the game with <kbd>{hotkeys.find}</kbd> or a click beside the words.</>)}</p>
        {finds.length > 0 && !open && (
          <ul class="finds" aria-label="Looked up before">{finds.map((f) => <li key={f.url}><button type="button" onClick={() => { type(""); guide.open(f.url, f.at, at, kept.solid).then(() => opens(true), (e: Error) => say(e.message)); }}><span>{f.title}</span>{f.at ? <small>{clock(f.at)}</small> : null}</button></li>)}</ul>
        )}
      </section>
      {open && (
        <div class="guide-frame" style={{ left: share(at.x), top: share(at.y), width: share(at.width), height: share(at.height) }}>
          <header {...pull(false)}>
            <button type="button" aria-label="Back one page" title="Back one page" onClick={() => guide.tell("before")}><Icon of="back" /></button>
            <strong>{now?.title || "Opening…"}</strong>
            <button type="button" class="quiet small" onClick={() => { guide.close(); opens(false); tell(null); }}>Close</button>
          </header>
          <i class="size" title="Drag to change the size" {...pull(true)} />
        </div>
      )}
    </div>
  );
}

