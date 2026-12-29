import { useContext, useEffect, useRef, useState } from "preact/hooks";
import { artOf, PLACES, still } from "./art";
import { framed, framingOf } from "./face";
import { Icon } from "./Icons";
import { WHOLE } from "./parts";
import { Picture, PictureLoader } from "./Picture";
import { ToolsHere } from "./Prints";
import type { ArtAt, ArtChoice, Game, Place } from "./types";

/** What is being chosen: whoever fills a page, one character's artwork, one character's portrait, or the icon of the game. */
export type ArtSpot = { place: Place } | { art: string } | { face: string } | { icon: true };

const SMALL = 512, START: ArtAt = { x: 50, y: 50, zoom: 1 };
const nameOf = (spot: ArtSpot) => ("place" in spot ? PLACES.find((p) => p.id === spot.place)!.name : "art" in spot ? spot.art : "face" in spot ? spot.face : "");

/** Draws the cut-out as a small picture of its own, so every place that shows this portrait simply shows that one. */
function cutOut(img: HTMLImageElement, at: ArtAt): Promise<Blob> {
  const paper = document.createElement("canvas");
  paper.width = paper.height = SMALL;
  const k = Math.min(SMALL / img.naturalWidth, SMALL / img.naturalHeight) * at.zoom, w = img.naturalWidth * k, h = img.naturalHeight * k;
  paper.getContext("2d")!.drawImage(img, (at.x / 100) * (SMALL - w), (at.y / 100) * (SMALL - h), w, h);
  return new Promise((done, failed) => paper.toBlob((b) => (b ? done(b) : failed(new Error("That picture couldn't be cut."))), "image/webp", 0.92));
}

function Picker({ game, spot, close }: { game: Game; spot: ArtSpot; close: () => void }) {
  const { content: c, act } = game;
  const { savePicture, dropPicture } = useContext(ToolsHere);
  const load = useContext(PictureLoader);
  const dialog = useRef<HTMLDialogElement>(null), stand = useRef<HTMLDivElement>(null), image = useRef<HTMLImageElement>(null);
  const place = "place" in spot ? spot.place : undefined, small = "face" in spot || "icon" in spot;
  const own = place ? (c.choices?.[place] ? place : "all") : "art" in spot ? artOf("art", spot.art) : "face" in spot ? artOf("face", spot.face) : "icon";
  const now: ArtChoice | undefined = c.choices?.[own];
  const everybody = [...new Map([...(c.roster?.people ?? []), ...(c.anyone ?? [])].filter((p) => p.art).reverse().map((p) => [p.name, p])).values()].reverse();
  const person = "art" in spot || "face" in spot ? everybody.find((p) => p.name === nameOf(spot)) : undefined;
  const original = place ? undefined : "icon" in spot ? c.signs?.game : person?.gameArt ?? person?.art;
  const [tab, turn] = useState<"who" | "own">(place && !now?.pic ? "who" : "own");
  const [who, choose] = useState(now?.who ?? (now?.pic ? "" : c.covers?.[place ?? "today"]?.name ?? ""));
  const [pic, take] = useState(now?.pic ? now.from ?? now.pic : "");
  const [only, narrow] = useState(place !== undefined && c.choices?.[place] !== undefined);
  const [find, look] = useState("");
  const [trouble, say] = useState("");
  const [over, drag] = useState(false);
  const [src, show] = useState("");
  const drawn = place ? everybody.find((p) => p.name === who) : person;
  const shown = pic || (place ? drawn?.art : original);
  const [at, stay] = useState<ArtAt | undefined>(() => still(now, shown));
  // Until somebody moves it, a character's own artwork is framed by the face, on every page as that page needs it.
  const [moved, touch] = useState(!!at);

  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    show("");
    if (!shown || !load) return;
    let here = true;
    load(shown, WHOLE, 0).then((s) => here && show(s), () => here && say("That picture couldn't be loaded just now."));
    return () => { here = false; };
  }, [shown, load]);

  /** How large the picture must be to leave no gap, and where a new one stands first. */
  const measure = () => {
    const box = stand.current!, img = image.current!;
    const [w, h] = [box.clientWidth, box.clientHeight], whole = Math.min(w / img.naturalWidth, h / img.naturalHeight);
    return { w, h, iw: img.naturalWidth * whole, ih: img.naturalHeight * whole, full: Math.max(w / img.naturalWidth, h / img.naturalHeight) / whole };
  };
  const first = (): ArtAt => {
    const { full, iw, ih } = measure();
    const f = !small && !pic && shown && framed(shown);
    if (f) {
      const { w, h } = measure(), zoom = Math.max(1, Math.min(6, (0.1 * h) / (f.size * iw)));
      const put = (goal: number, room: number, size: number, share: number) => (Math.abs(room - size) < 2 ? 50 : Math.max(0, Math.min(100, ((goal * room - share * size) / (room - size)) * 100)));
      return { x: put(0.74, w, iw * zoom, f.x), y: put(0.3, h, ih * zoom, f.y), zoom };
    }
    // An upright picture stands whole on the right, where the words don't reach. A wide one fills the page.
    return small ? { x: 50, y: 20, zoom: full } : ih > iw ? { x: 88, y: 50, zoom: 1.12 } : { x: 60, y: 25, zoom: full };
  };
  const put = at ?? START;
  const change = (p: Partial<ArtAt>) => { const b = { ...put, ...p }; touch(true); stay({ x: Math.max(0, Math.min(100, b.x)), y: Math.max(0, Math.min(100, b.y)), zoom: Math.max(1, Math.min(6, b.zoom)) }); };
  const slide = (dx: number, dy: number) => {
    const { w, h, iw, ih } = measure();
    const free = (room: number, size: number) => (Math.abs(room - size) < 2 ? 0 : 100 / (room - size));
    change({ x: put.x + dx * free(w, iw * put.zoom), y: put.y + dy * free(h, ih * put.zoom) });
  };
  const other = (next: { who?: string; pic?: string }) => { say(""); touch(false); stay(undefined); choose(next.who ?? ""); take(next.pic ?? ""); };
  const bring = async (file?: Blob | null) => {
    if (!file || !savePicture) return;
    say("");
    try { const address = await savePicture(file); act.keepArt?.(address); other({ pic: address }); turn("own"); } catch (e) { say((e as Error).message); }
  };
  const save = async (choice: ArtChoice | null) => {
    const key = place ? (only ? place : "all") : own;
    try {
      if (choice && small) {
        if (!image.current) return;
        choice = { pic: await savePicture!(await cutOut(image.current, choice.at ?? START)), from: shown, at: choice.at };
      }
      // Choosing for the whole game also ends an exception made here before.
      if (place && !only && c.choices?.[place]) act.setArt?.(place, null);
      act.setArt?.(key, choice);
      if (small && now?.pic) dropPicture?.(now.pic);
      dialog.current?.close();
    } catch (e) { say((e as Error).message); }
  };
  const list = everybody.filter((p) => p.name.toLowerCase().includes(find.trim().toLowerCase()));
  const title = place ? `Who fills ${nameOf(spot)}` : "icon" in spot ? `The icon of ${c.name}` : "art" in spot ? `Artwork of ${spot.art}` : `Portrait of ${nameOf(spot)}`;
  return (
    <dialog class="art-picker" ref={dialog} aria-label={title} onClose={close} onPaste={(e) => void bring([...(e.clipboardData?.files ?? [])][0])}
      onDragOver={(e) => { e.preventDefault(); drag(true); }} onDragLeave={() => drag(false)} onDrop={(e) => { e.preventDefault(); drag(false); void bring(e.dataTransfer?.files[0]); }}>
      <div class={`easel ${small ? "cut" : ""} ${over ? "over" : ""}`}>
        <div class="view" ref={stand} style={small ? undefined : { aspectRatio: `${innerWidth} / ${innerHeight}` }}
          onPointerDown={(e) => { if (src) e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) slide(e.movementX, e.movementY); }}
          onWheel={(e) => { e.preventDefault(); if (src) change({ zoom: put.zoom * (e.deltaY < 0 ? 1.06 : 1 / 1.06) }); }}>
          {src && <img key={src} ref={image} src={src} alt="" draggable={false} style={{ "--x": `${put.x}%`, "--y": `${put.y}%`, "--zoom": put.zoom }} onLoad={(e) => { if (at) return; const img = e.currentTarget, face = drawn?.gameFace ?? drawn?.face; void (small || pic || !shown ? Promise.resolve() : framingOf(shown, img, face && load ? () => load(face, 96, 96) : undefined)).then(() => { if (image.current === img) stay((b) => b ?? first()); }); }} />}
          {!small && <i class="shade" />}
        </div>
        {src && <div class="tune"><label for="art-zoom">Size</label><input id="art-zoom" type="range" min="1" max="6" step="0.01" value={put.zoom} onInput={(e) => change({ zoom: Number(e.currentTarget.value) })} /><button type="button" class="link" onClick={() => { touch(false); stay(first()); }}>Centre it again</button></div>}
        <p class="note">{src ? "Pull the picture to where you want it." : trouble || "Pick somebody, or bring a picture of your own."}</p>
      </div>
      <div class="choice">
        <header><h2>{title}</h2><button type="button" class="link" onClick={() => dialog.current?.close()}>Cancel</button></header>
        {place && <div class="tabs" role="group" aria-label="From where"><button type="button" aria-pressed={tab === "who"} onClick={() => turn("who")}>Characters</button><button type="button" aria-pressed={tab === "own"} onClick={() => turn("own")}>My pictures</button></div>}
        {tab === "who" ? (
          <>
            {everybody.length > 12 && <input class="find" type="search" aria-label="Search" placeholder="Search" value={find} onInput={(e) => look(e.currentTarget.value)} />}
            <ul class="who">{list.map((p) => <li key={p.name}><button type="button" aria-pressed={!pic && p.name === who} onClick={() => other({ who: p.name })}><Picture of={p.face ?? p.card ?? p.art} width={92} class="round" /><span>{p.name}</span></button></li>)}</ul>
            {!list.length && <p class="note">{everybody.length ? "Nobody is called that." : "Nobody to choose from yet. The list comes with the game's pictures."}</p>}
          </>
        ) : (
          <>
            <label class="bring"><input type="file" accept="image/*" onChange={(e) => { void bring(e.currentTarget.files?.[0]); e.currentTarget.value = ""; }} /><Icon of="add" /><strong>Bring a picture</strong><small>Choose a file, drop one here, or paste it. It stays on this PC.</small></label>
            <ul class="mine">
              {original && <li><button type="button" aria-pressed={!pic} onClick={() => other({})}><Picture of={original} width={150} class="tile" /></button><small>The game's own</small></li>}
              {(c.gallery ?? []).map((a) => <li key={a}><button type="button" aria-label="Picture of your own" aria-pressed={pic === a} onClick={() => other({ pic: a })}><Picture of={a} width={150} class="tile" /></button><button type="button" class="link" onClick={() => { if (pic === a) other({}); act.dropArt?.(a); dropPicture?.(a); }}>Delete</button></li>)}
            </ul>
          </>
        )}
        {trouble && src && <p class="note wrong">{trouble}</p>}
        <footer>
          {place && <div class="toggle"><label for="art-only">Only on {nameOf(spot)}</label><button id="art-only" type="button" role="switch" aria-checked={only} aria-label={`Only on ${nameOf(spot)}`} class="switch" onClick={() => narrow(!only)}><i /></button></div>}
          <div class="buttons"><button type="button" disabled={!src} onClick={() => void save(pic || small ? { ...(pic && { pic }), ...(place && !pic && { who }), at: put } : !place && !moved ? null : { ...(place && { who }), ...(moved && { at: put, from: shown }) })}>Use it</button><button type="button" class="quiet" onClick={() => void save(null)}>Back to the original</button>{place && <button type="button" class="quiet" onClick={() => void save({ none: true })}>Nobody</button>}</div>
        </footer>
      </div>
    </dialog>
  );
}

/** Stands right on the picture it changes. Where no picture can be taken in, such as over the game, it isn't there. */
export function ChangeArt({ game, spot, label = "Change picture" }: { game: Game; spot: ArtSpot; label?: string }) {
  const { savePicture } = useContext(ToolsHere);
  const [open, set] = useState(false);
  if (!savePicture || !game.act.setArt) return null;
  return <><button type="button" class="change-art" onClick={() => set(true)}><Icon of="picture" />{label}</button>{open && <Picker game={game} spot={spot} close={() => set(false)} />}</>;
}
