import { createContext } from "preact";
import { useContext, useEffect, useRef, useState } from "preact/hooks";

/** Gives a picture's address, cut to this many dots. Whoever shows a screen decides where it comes from. */
export type LoadPicture = (url: string, width: number, height: number) => Promise<string>;
export const PictureLoader = createContext<LoadPicture | null>(null);

/** What was shown once stands there at once the next time, so a screen never comes up without its pictures. The newest are kept. */
const shown = new Map<string, string>();
const MOST = 300;
export const keyOf = (of: string, width: number, height: number) => `${width}x${height} ${of}`;
export function remember(key: string, src: string) {
  shown.delete(key);
  shown.set(key, src);
  if (shown.size > MOST) shown.delete(shown.keys().next().value!);
}

/** Unpacks pictures that are at hand already, while somebody is still on the way to the button. So the page they stand on comes up at once. */
export function unpack(keys: string[]) {
  for (const key of keys) {
    const src = shown.get(key);
    if (src) Object.assign(new Image(), { src }).decode().catch(() => { /* It is unpacked with the page then. */ });
  }
}

/** Fetched once it is nearly in sight, then faded in. Until then, or without one, the place stays calm and empty. */
export function Picture({ of, width, height = width, class: name = "", alt = "", ready: before, failed }: { of?: string; width: number; height?: number; class?: string; alt?: string; /** Runs once it is loaded and before it shows. */ ready?: (img: HTMLImageElement) => Promise<void>; /** It can't be had. */ failed?: () => void }) {
  const load = useContext(PictureLoader);
  const place = useRef<HTMLSpanElement>(null);
  const key = of && load ? keyOf(of, width, height) : "";
  const had = shown.get(key) ?? "";
  const [near, setNear] = useState(!!had);
  const [again, retry] = useState(0);
  const [got, setGot] = useState({ key, src: had, ready: !!had });
  // Another picture was asked for in the same place.
  const now = got.key === key ? got : { key, src: had, ready: !!had };
  useEffect(() => {
    if (near) return;
    const look = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setNear(true); look.disconnect(); } }, { rootMargin: "400px" });
    look.observe(place.current!);
    return () => look.disconnect();
  }, [near]);
  useEffect(() => {
    if (!near || !of || !load) return;
    // The same picture may have come in elsewhere on the screen since this place was drawn.
    const meanwhile = shown.get(key);
    if (meanwhile) { if (now.src !== meanwhile) setGot({ key, src: meanwhile, ready: false }); return; }
    let here = true;
    // Twice the size, so it stays sharp on a fine screen.
    load(of, width * 2, height * 2).then((src) => here && setGot({ key, src, ready: false }), () => { /* The page is complete without it. */ if (here) failed?.(); });
    return () => { here = false; };
  }, [near, load, key, again]);
  const show = () => { remember(key, now.src); setGot({ key, src: now.src, ready: true }); };
  return (
    <span ref={place} class={`picture ${name} ${now.ready ? "ready" : ""} ${had && had === now.src ? "there-already" : ""}`}>
      {now.src && <img src={now.src} alt={alt} decoding={had ? "sync" : "auto"} onLoad={(e) => { if (now.ready) return; before ? void before(e.currentTarget).finally(show) : show(); }} onError={() => { setGot({ key, src: "", ready: false }); /* Its address may simply have run out. */ if (shown.delete(key)) retry(again + 1); else failed?.(); }} />}
    </span>
  );
}
