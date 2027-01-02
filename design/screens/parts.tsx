import type { ComponentChildren, RefObject } from "preact";
import { useContext, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { Icon } from "./Icons";
import { move } from "./move";
import { framed, framingOf, loaded, type Framing } from "./face";
import { keyOf, Picture, PictureLoader, remember, unpack, type LoadPicture } from "./Picture";
import type { ArtAt, Energy, Game, Item, Place } from "./types";

const kept = new Map<string, unknown>();
/** Remembers which page or tab was open. Never used for anything typed in. */
export function useKept<T>(key: string, first: T): [T, (v: T) => void] {
  const [value, set] = useState<T>(() => (kept.has(key) ? (kept.get(key) as T) : first));
  return [value, (v) => { kept.set(key, v); set(v); }];
}

/** Decides beforehand which tab will be open. */
export const keep = (key: string, value: unknown) => void kept.set(key, value);

export interface PageProps { game: Game; go: (page: string) => void; map?: () => ComponentChildren; offer?: ComponentChildren }

/** The few views a page has, side by side. */
export const Tabs = ({ label, of, at, go }: { label: string; of: [id: string, name: string][]; at?: string; go: (id: string) => void }) => <div class="tabs" role="group" aria-label={label}>{of.map(([id, name]) => <button key={id} type="button" aria-pressed={id === at} onClick={() => go(id)}>{name}</button>)}</div>;

/** The top of a page: its name, the few views it has, and what helps to find things. */
export function Head({ title, side, tabs, at, go, children }: { title: string; side?: string; tabs?: [id: string, name: string][]; at?: string; go?: (id: string) => void; children?: ComponentChildren }) {
  return (
    <header class="page-head">
      <h1>{title}{side && <small>{side}</small>}</h1>
      {tabs && <Tabs label={title} of={tabs} at={at} go={go!} />}
      {children}
    </header>
  );
}

/** The way back, one step at a time. */
export const Crumbs = ({ of, here }: { of: [name: string, go: () => void][]; here?: string }) => (
  <nav class="crumbs" aria-label="Back">{of.map(([name, go]) => <button key={name} type="button" onClick={go}><Icon of="back" />{name}</button>)}{here && <span>{here}</span>}</nav>
);

export interface Door { id: string; name: string; note?: string; /** `open` leads on to another room of the same page. */ room: (open: (id: string) => void) => ComponentChildren }

/** Opens one of a page's doors, or a leaf of its book, from elsewhere on that page. */
const doorways = new Map<string, (to: string) => void>();
export const enter = (id: string, door: string) => doorways.get(id)?.(door);

/** Somebody's portrait, softly squared, with a fine line running round it as far as they have got. Without a `share` it takes the one of whatever it stands in. */
export const Around = ({ share, children }: { share?: number; children: ComponentChildren }) => <i class="around" style={share === undefined ? undefined : { "--at": Math.max(0, Math.min(1, share)) }}>{children}</i>;

/** The row of doors by itself. Where it is too narrow for all of them it fades out at that edge, and the open one is always brought into sight. */
export function DoorRow({ label, doors, here, open, line }: { label: string; doors: { id: string; name: string; note?: string | undefined }[]; here?: string | undefined; open: (id: string) => void; line?: RefObject<HTMLDivElement | null> }) {
  const own = useRef<HTMLDivElement>(null), row = line ?? own;
  useLayoutEffect(() => {
    const r = row.current, b = r?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (r && b && r.scrollWidth > r.clientWidth) r.scrollTo({ left: b.offsetLeft - r.offsetLeft - (r.clientWidth - b.offsetWidth) / 2 });
  }, [here]);
  return <div class="doors" role="group" aria-label={label} ref={row}>{doors.map((d) => <button key={d.id} type="button" aria-pressed={d.id === here} onClick={() => open(d.id)}><strong>{d.name}</strong>{d.note && <small>{d.note}</small>}</button>)}</div>;
}

/** A few large doors side by side, and only one room open behind them. So a page never shows everything at once. `seen` hears which one it is. */
export function Doors({ id, label, doors, seen }: { id: string; label: string; doors: Door[]; seen?: (id: string) => void }) {
  const [at, open] = useKept(id, "");
  const line = useRef<HTMLDivElement>(null);
  const here = doors.find((d) => d.id === at) ?? doors[0];
  // The new room and the way to it are one movement: the page is already in its place when it comes up.
  const enter = (to: string) => move(() => { open(to); setTimeout(() => line.current?.scrollIntoView({ block: "start" }), 0); });
  useEffect(() => { doorways.set(id, enter); return () => void doorways.delete(id); });
  useLayoutEffect(() => { if (here) seen?.(here.id); }, [here?.id]);
  if (!here) return null;
  return (
    <>
      <DoorRow label={label} doors={doors} here={here.id} open={enter} line={line} />
      <div class="room-of" key={here.id}>{here.room(enter)}</div>
    </>
  );
}

/** Which leaf is open. Anything else on the page can open another one through `enter`. */
export function useLeaf<P extends { id: string }>(id: string, pages: P[]) {
  const [at, open] = useKept(id, ""), here = pages.find((p) => p.id === at) ?? pages[0], leaf = useRef<HTMLDivElement>(null);
  useEffect(() => { doorways.set(id, (to) => move(() => open(to))); return () => void doorways.delete(id); });
  // A new leaf begins at its first line, however far down the one before was read.
  useLayoutEffect(() => { const l = leaf.current; if (l && l.getBoundingClientRect().top < 0) l.closest("main")?.scrollTo(0, 0); }, [here?.id]);
  return { here, leaf, to: (p: P) => { if (p !== here) move(() => open(p.id)); } };
}

/** A list of names on the left, and the one that is open on the right. */
export function Book({ id, label, pages }: { id: string; label: string; pages: { id: string; name: string; /** How it stands, in a few words. */ note?: string; leaf: () => ComponentChildren }[] }) {
  const { here, leaf, to } = useLeaf(id, pages);
  if (!here) return null;
  return (
    <div class="book">
      <nav class="parts" aria-label={label}>{pages.map((p) => <button key={p.id} type="button" aria-current={p === here ? "true" : undefined} onClick={() => to(p)}><span>{p.name}{p.note && <small>{p.note}</small>}</span></button>)}</nav>
      <div class="leaf" ref={leaf} key={here.id}>{here.leaf()}</div>
    </div>
  );
}

/** What fills up, on the game's own clock. */
export const Clock = ({ game, energy: e }: { game: Game; energy: Energy }) => {
  const { Dial } = game.skin;
  return <Dial share={Math.min(1, (e.now ?? 0) / e.cap)}><Glyph game={game} of={e.id} size={44} /><b class={String(e.now).length > 3 ? "long" : ""}>{e.now ?? "–"}</b><span>of {e.cap}</span></Dial>;
};

/** The game's own small icon for something, or the skin's drawn one until it is there. */
export function Glyph({ game, of, size = 24, label }: { game: Game; of?: string; size?: number; label?: string }) {
  const { Sign, Mark } = game.skin;
  const url = of && game.content.signs?.[of];
  return (
    <span class="glyph" style={{ "--size": `${size}px` }} {...(label ? { role: "img", "aria-label": label, title: label } : { "aria-hidden": true })}>
      {url && <Picture of={url} width={size} class="real" />}
      <span class="spare">{of && Sign && <Sign of={of} />}<i class="pin"><Mark /></i></span>
    </span>
  );
}

/** A few things that are seldom done, tucked away behind one round button. */
export const Tucked = ({ label, icon, children }: { label: string; icon: string; children: ComponentChildren }) => (
  <details class="tucked" onFocusOut={(e) => { const d = e.currentTarget; if (!d.contains(e.relatedTarget as Node | null) && !d.querySelector("dialog[open]")) d.open = false; }} onKeyDown={(e) => { if (e.key === "Escape" && !e.currentTarget.querySelector("dialog[open]")) { e.currentTarget.open = false; e.currentTarget.querySelector("summary")!.focus(); } }}>
    <summary title={label} aria-label={label}><Icon of={icon} /></summary>
    <div>{children}</div>
  </details>
);

/** A small tile with the game's own picture of something, or the game's sign where there is none. */
export function Token({ game, of, size = 64 }: { game: Game; of?: string; size?: number }) {
  const { Mark } = game.skin;
  const [lost, lose] = useState("");
  return <span class="token">{of && of !== lost ? <Picture key={of} of={of} width={size} failed={() => lose(of)} /> : <span class="pin"><Mark /></span>}</span>;
}

/** How rare something is, as the game shows it. */
export const Stars = ({ of, name }: { of: number; name: string }) => <span class={`stars r${of}`} role="img" aria-label={name}>{Array.from({ length: Math.min(6, of) }, (_, i) => <i key={i} />)}</span>;

export const Sure = ({ children }: { children: string }) => <small class="certain">{children}</small>;

/** A thin line with the game's own mark standing where things are now. */
export function Line({ game, at, soft }: { game: Game; at: number; soft?: number }) {
  const { Mark } = game.skin;
  return (
    <div class="line" aria-hidden="true" style={{ "--at": Math.min(1, at) }}>
      {soft !== undefined && <i class="soft" style={{ left: `${soft * 100}%` }} />}
      <i class="gone" />
      <span class="pin"><Mark /></span>
    </div>
  );
}

export function Panel({ title, side, wide, children }: { title: string; side?: string; wide?: boolean; children: ComponentChildren }) {
  return (
    <section class={`panel ${wide ? "wide" : ""}`}>
      <header class="panel-head"><h2>{title}</h2>{side && <p>{side}</p>}</header>
      {children}
    </section>
  );
}

export function Ticks({ game, items }: { game: Game; items: Item[] }) {
  return (
    <ul class="checks">
      {items.map(({ id, name, times = 1, done = 0, note }) => (
        <li key={id}>
          <button type="button" class="tick" aria-pressed={done === times} onClick={() => game.act.tick(id, done === times ? 0 : done + 1)}>
            <i style={{ "--at": done / times }} />
            <span>{name}{note && <small>{note}</small>}</span>
            {times > 1 && <small>{done} of {times}</small>}
          </button>
        </li>
      ))}
    </ul>
  );
}

const focus = (el: HTMLInputElement | null) => el?.focus();

/** One number typed in by hand. Escape or an empty box changes nothing. */
export function TypeIn({ label, max, set, close }: { label: string; max: number; set: (n: number) => void; close: () => void }) {
  return (
    <form class="inline" onSubmit={(e) => {
      e.preventDefault();
      const { value } = e.currentTarget.elements.namedItem("n") as HTMLInputElement;
      if (value !== "") set(Number(value));
      close();
    }}>
      <label for="type-in">{label}</label>
      <input id="type-in" name="n" type="number" inputMode="numeric" min="0" max={max} ref={focus} onKeyDown={(e) => e.key === "Escape" && close()} />
      <button type="submit">Set</button>
      <button type="button" class="quiet" onClick={close}>Cancel</button>
    </form>
  );
}

/** A few boxes filled in together. */
export function Form({ id, fields, button, send }: { id: string; fields: { name: string; label: string; max?: number; first?: number; of?: [string, string][]; /** May stay empty. */ free?: true; /** Names to pick from, though anything may be typed. */ hints?: string[]; /** A day. */ date?: true }[]; button: string; send: (v: Record<string, string>) => void }) {
  return (
    <form class="boxes" onSubmit={(e) => {
      e.preventDefault();
      const form = e.currentTarget;
      send(Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()])));
      form.reset();
    }}>
      {fields.map((f) => (
        <div key={f.name} class={f.of ? "one-of" : f.max === undefined && !f.date ? "long" : ""}>
          <label for={`${id}-${f.name}`}>{f.label}</label>
          {f.of ? <select id={`${id}-${f.name}`} name={f.name}>{f.of.map(([v, name]) => <option key={v} value={v}>{name}</option>)}</select> : f.date ? <input id={`${id}-${f.name}`} name={f.name} type="date" required={!f.free} /> : f.max === undefined
            ? <><input id={`${id}-${f.name}`} name={f.name} required={!f.free} maxLength={60} list={f.hints?.length ? `${id}-${f.name}-hints` : undefined} autocomplete="off" />{f.hints && f.hints.length > 0 && <datalist id={`${id}-${f.name}-hints`}>{f.hints.map((h) => <option key={h} value={h} />)}</datalist>}</>
            : <input id={`${id}-${f.name}`} name={f.name} type="number" inputMode="numeric" required={!f.free} min="0" max={f.max} defaultValue={f.first} />}
        </div>
      ))}
      <button type="submit">{button}</button>
    </form>
  );
}

/** A number that is simply changed where it stands. */
export function Amount({ id, label, value, max = 9999999, set }: { id: string; label: string; value: number; max?: number; set: (n: number) => void }) {
  return (
    <div>
      <label for={id}>{label}</label>
      <input id={id} key={value} type="number" inputMode="numeric" min="0" max={max} placeholder="0" defaultValue={value || ""} onChange={(e) => set(Math.min(max, Number(e.currentTarget.value) || 0))} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
    </div>
  );
}

export function Toggle({ id, label, on, change }: { id: string; label: string; on: boolean; change: (on: boolean) => void }) {
  return (
    <div class="toggle">
      <label for={id}>{label}</label>
      <button id={id} type="button" role="switch" aria-checked={on} aria-label={label} class="switch" onClick={() => change(!on)}><i /></button>
    </div>
  );
}

/** Several things to switch on side by side. */
export function Chips({ label, items, change }: { label: string; items: { id: string; name: string; on: boolean }[]; change: (id: string, on: boolean) => void }) {
  return <div class="chips many" role="group" aria-label={label}>{items.map((i) => <button key={i.id} type="button" aria-pressed={i.on} onClick={() => change(i.id, !i.on)}>{i.name}</button>)}</div>;
}

/** Half of the longest side artwork is asked for with. The largest there is has 2800 dots, so all of them come as they are. */
const ART = 1500;
export const WHOLE = ART * 2;
/** Artwork is never drawn larger than this against its own dots, because past it anybody sees that it is stretched. */
const STRETCH = 1.25;
/** On a screen as fine as a phone's nobody sees that a picture has fewer dots than the glass, so it may stand as large there as on a PC. */
const FINE = 1.4;
/** Somebody's artwork, large enough to stand on a stage, framed by where the face is. `at` is where the person put it, and then that counts. */
export function Art({ of, face, at }: { of?: string; face?: string; at?: ArtAt }) {
  const load = useContext(PictureLoader);
  const [is, frame] = useState<Framing | null>(() => (of && framed(of)) || null);
  const style = at ? { "--x": `${at.x}%`, "--y": `${at.y}%`, "--zoom": at.zoom }
    : is ? { "--fx": is.x, "--fy": is.y, "--fw": is.size, "--tall": is.tall, "--most": `${Math.round((is.dots * STRETCH) / Math.min(FINE, globalThis.devicePixelRatio || 1))}px`, "--cut-top": Number(is.cut.top), "--cut-foot": Number(is.cut.bottom) } : undefined;
  const sides = is && !at ? `${is.cut.left ? "cut-left" : ""} ${is.cut.right ? "cut-right" : ""}` : "";
  return (
    <span class={`art-at ${at ? "placed" : "framed"} ${sides}`} style={style}>
      <Picture of={of} width={ART} height={0} class="art" ready={at || !of ? undefined : async (img) => frame(await framingOf(of, img, face && load ? () => load(face, 96, 96) : undefined))} />
    </span>
  );
}

/** Fetches and frames an artwork before anybody opens the page it stands on. */
async function warm(load: LoadPicture, of: string, face?: string) {
  if (framed(of)) return;
  const src = await load(of, WHOLE, 0);
  await framingOf(of, await loaded(src), face ? () => load(face, 96, 96) : undefined);
  remember(keyOf(of, ART, 0), src);
}

/** Gets the large pictures of a game ready while its first page is being looked at, one after the other. */
export function useWarm(game: Game) {
  const load = useContext(PictureLoader);
  const { cover, covers, pulls, roster } = game.content;
  const all = [covers?.today ?? cover, covers?.pulls, roster?.people[0], ...(pulls?.running?.flatMap((r) => r.prizes) ?? [])].filter((x) => !!x?.art).map((x) => [x!.art!, x!.face] as const);
  const key = all.map(([art]) => art).join(" ");
  useEffect(() => {
    if (!load) return;
    let here = true;
    const t = setTimeout(async () => { for (const [art, face] of all) if (here) await warm(load, art, face).catch(() => {}); }, 900);
    return () => { here = false; clearTimeout(t); };
  }, [load, key]);
}

/** Somebody points at the way to a page: its artworks are made ready. */
export const nearly = (games: Game[], place: Place) => unpack(games.flatMap(({ content: { covers, cover } }) => { const art = (covers ? covers[place] : cover)?.art; return art ? [keyOf(art, ART, 0)] : []; }));

/** Whoever was chosen for this page, standing in the scene on the right. */
export function Cover({ game, place }: { game: Game; place: Place }) {
  const { covers, cover } = game.content;
  const c = covers ? covers[place] : cover;
  // A poster is tall and the page it was placed on is wide. So only a picture of one's own keeps its place there, and a character is framed by the face.
  const at = place === "start" && !/^(own|data):/.test(c?.art ?? "") ? undefined : c?.at;
  return c?.art ? <Art key={c.art} of={c.art} face={c.face} at={at} /> : null;
}

export function Scene({ game }: { game: Game }) {
  return <img class="scene" src={game.skin.scene} alt="" style={{ objectPosition: `${game.skin.focus}% 40%` }} />;
}

/** "an operator", "a resonator". */
export const an = (one: string) => `${/^[aeiou]/i.test(one) ? "an" : "a"} ${one.toLowerCase()}`;
