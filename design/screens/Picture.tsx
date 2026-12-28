import { createContext } from "preact";
import { useContext, useEffect, useRef, useState } from "preact/hooks";

/** Gives a picture's address, cut to this many dots. Whoever shows a screen decides where it comes from. */
export type LoadPicture = (url: string, width: number, height: number) => Promise<string>;
export const PictureLoader = createContext<LoadPicture | null>(null);

/** Fetched once it is nearly in sight, then faded in. Until then, or without one, the place stays calm and empty. */
export function Picture({ of, width, height = width, class: name = "", alt = "", ready: before }: { of?: string; width: number; height?: number; class?: string; alt?: string; /** Runs once it is loaded and before it shows. */ ready?: (img: HTMLImageElement) => Promise<void> }) {
  const load = useContext(PictureLoader);
  const place = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  const [src, setSrc] = useState("");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const look = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setNear(true); look.disconnect(); } }, { rootMargin: "400px" });
    look.observe(place.current!);
    return () => look.disconnect();
  }, []);
  useEffect(() => {
    setSrc("");
    setReady(false);
    if (!near || !of || !load) return;
    let here = true;
    // Twice the size, so it stays sharp on a fine screen.
    load(of, width * 2, height * 2).then((s) => here && setSrc(s), () => { /* The page is complete without it. */ });
    return () => { here = false; };
  }, [near, of, load, width, height]);
  return <span ref={place} class={`picture ${name} ${ready ? "ready" : ""}`}>{src && <img src={src} alt={alt} onLoad={(e) => (before ? void before(e.currentTarget).finally(() => setReady(true)) : setReady(true))} onError={() => setSrc("")} />}</span>;
}
