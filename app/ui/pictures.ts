import { invoke } from "@tauri-apps/api/core";
import { useCallback, useEffect, useReducer } from "preact/hooks";
import type { Pictures, PictureSource } from "../core/pictures";
import { fetcher } from "./fetcher";
import { PHOTO } from "./photos";

// Finds and fetches the pictures a game's names belong to. The program itself carries none.

const sources = Object.values(import.meta.glob<PictureSource>("../../connections/*/pictures.ts", { eager: true, import: "default" }));
const inside = () => "__TAURI_INTERNALS__" in globalThis || Boolean(fetcher.by);

const text = async (name: string, url: string, days: number) => (inside() ? new TextDecoder().decode(await (fetcher.by ? fetcher.by.kept(name, url, days) : invoke<ArrayBuffer>("kept", { name, url, days }))) : (await fetch(url)).text());

const found = new Map<string, Pictures>();
/** When to ask again, and how long the wait after that one is. */
const again = new Map<string, { at: number; wait: number }>();
const waiting = new Set<() => void>();
// A website that didn't answer is asked again after a few seconds, then less and less often.
const FIRST = 8_000, LONGEST = 5 * 60_000;

const nothing = () => undefined;
/** Just the small icons, for a view that shows no pictures of things. Nothing has to be looked up for them. */
const plain = new Map(sources.map((s): [string, Pictures] => [s.packId, { person: nothing, gear: nothing, piece: nothing, thing: nothing, signs: s.signs, early: true }]));

/** The lists for these games, as soon as they are here. Screens work without them. `small` asks only for the icons. */
export function usePictures(packIds: string[], on: boolean, small = false) {
  const [news, redraw] = useReducer((n: number) => n + 1, 0);
  const ids = packIds.join();
  useEffect(() => {
    const tell = () => redraw(undefined as never);
    waiting.add(tell);
    return () => void waiting.delete(tell);
  }, []);
  useEffect(() => {
    if (!on || small) return;
    const look = () => {
      for (const s of sources.filter((x) => ids.split(",").includes(x.packId) && !found.has(x.packId))) {
        const { at, wait } = again.get(s.packId) ?? { at: 0, wait: FIRST };
        if (Date.now() < at) continue;
        again.set(s.packId, { at: Date.now() + wait, wait: Math.min(LONGEST, wait * 2) });
        void s.load(text).then((p) => { found.set(s.packId, { ...p, signs: { ...s.signs, ...p.signs } }); waiting.forEach((f) => f()); }, () => { /* Offline, most likely. It is tried again. */ });
      }
    };
    look();
    const t = setInterval(look, FIRST);
    return () => clearInterval(t);
  }, [ids, on, small]);
  // The same answer giver until there is something new, so nobody has to work everything out again for nothing.
  return useCallback((packId: string) => (on ? found.get(packId) ?? plain.get(packId) : undefined), [on, news]);
}

/** What the address of the person's own pictures begins with. */
export const OWN = "own:";
/** Only the person's own pictures, for when none may be fetched from the web. */
export const loadOwn = (url: string, width: number, height: number) => (url.startsWith(OWN) || url.startsWith(PHOTO) || url.startsWith("data:") ? loadPicture(url, width, height) : Promise.reject(new Error("Pictures are off.")));

const MOST = 400;
const kept = new Map<string, Promise<string>>();

/** A picture's address inside this window, cut to size, or whole with a height of 0. The oldest are let go once there are many. */
export function loadPicture(url: string, width: number, height: number): Promise<string> {
  if (!inside()) return Promise.resolve(url);
  const key = `${url} ${width} ${height}`;
  const have = kept.get(key);
  if (have) {
    kept.delete(key);
    kept.set(key, have);
    return have;
  }
  const ask = () => (fetcher.by ? fetcher.by.picture(url, width, height) : invoke<ArrayBuffer>("picture", { url, width, height }));
  const job = ask().catch(() => new Promise((go) => setTimeout(go, 4000)).then(ask)).then((b) => (typeof b === "string" ? b : URL.createObjectURL(new Blob([b], { type: "image/png" }))));
  kept.set(key, job);
  job.catch(() => kept.delete(key));
  if (kept.size > MOST) {
    const [oldest, was] = kept.entries().next().value!;
    kept.delete(oldest);
    void was.then(URL.revokeObjectURL, () => {});
  }
  return job;
}
