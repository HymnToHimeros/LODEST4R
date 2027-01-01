import type { Host } from "../core/host";
import { DOOR, SERVER } from "../core/live";
import { isClosed } from "../map/source";
import { phoneHost } from "../phone/host";
import type { Fetcher } from "../ui/fetcher";
import { get, loadState, pictures, put, saveState } from "./shelf";

// Lists and pictures, fetched by the phone itself. Nothing of the person's goes out with a question: no cookies, and not even which page is asking.

const SECOND = 1000, DAY = 86_400 * SECOND;
const PICTURE_DAYS = 180;

/** So many at once and no more, so that a page full of new pictures doesn't hold up the phone. */
function turns(most: number) {
  const line: (() => void)[] = [];
  let busy = 0;
  return async <T>(job: () => Promise<T>): Promise<T> => {
    if (busy >= most) await new Promise<void>((go) => line.push(go));
    else busy++;
    try { return await job(); } finally { const next = line.shift(); if (next) next(); else busy--; }
  };
}
const fetching = turns(4), cutting = turns(2);

async function ask(url: string, form = false): Promise<Response> {
  const u = new URL(url);
  if (u.protocol !== "https:") throw new Error("That address can't be used.");
  // A wiki lets another page read along only if the question says so.
  if (u.pathname.endsWith("/api.php")) u.searchParams.set("origin", "*");
  const r = await fetch(u, { method: form ? "POST" : "GET", credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(90 * SECOND) });
  if (!r.ok) throw new Error(`The website answered with error ${r.status}.`);
  return r;
}

/** Lets this phone in at the LODEST4R server, once somebody is signed in. */
export const pass: { get?: () => Promise<string> } = {};
/** The maps that only let their own website read them. The LODEST4R server passes these on, and nothing else (server/functions/maps). */
async function passedOn(url: string): Promise<Response> {
  if (!pass.get) throw new Error("This map needs your account.");
  const r = await fetch(`https://${SERVER}/functions/v1/maps`, { method: "POST", headers: { apikey: DOOR, authorization: `Bearer ${await pass.get()}`, "content-type": "application/json" }, body: JSON.stringify({ url }), credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(90 * SECOND) });
  if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "The website couldn't be reached.");
  return r;
}

/** Which part of a picture is shown, and how large. The same as on the PC (app/shell/src/picture.rs): it fills the whole size, and the head of an upright one stays. */
export function partOf(W: number, H: number, w: number, h: number) {
  if (h === 0) { const k = Math.min(1, w / Math.max(W, H)); return { x: 0, y: 0, width: W, height: H, w: Math.max(1, Math.round(W * k)), h: Math.max(1, Math.round(H * k)) }; }
  // A large upright one is closed in on head and shoulders.
  const close = w === h && W >= 300 && H > 1.3 * W, side = Math.floor((W * 4) / 5);
  const [x, y, pw, ph] = close ? [Math.floor(W / 10), Math.floor(H / 100), side, side] : [0, 0, W, H];
  const k = Math.max(w / pw, h / ph), width = Math.max(1, Math.min(pw, Math.round(w / k))), height = Math.max(1, Math.min(ph, Math.round(h / k)));
  return { x: x + Math.floor((pw - width) / 2), y: y + (H > W ? 0 : Math.floor((ph - height) / 2)), width, height, ...(k < 1 ? { w, h } : { w: width, h: height }) };
}
async function cut(whole: Blob, w: number, h: number): Promise<Blob> {
  const p = await createImageBitmap(whole), at = partOf(p.width, p.height, w, h);
  // One that fits is kept just as it came: nothing gets sharper or smaller by drawing it anew.
  if (h === 0 && at.w === p.width) { p.close(); return whole; }
  const paper = document.createElement("canvas");
  paper.width = at.w; paper.height = at.h;
  const pen = paper.getContext("2d")!;
  pen.imageSmoothingQuality = "high";
  pen.drawImage(p, at.x, at.y, at.width, at.height, 0, 0, at.w, at.h);
  p.close();
  const small = await new Promise<Blob | null>((done) => paper.toBlob(done, "image/webp", 0.9));
  // Some phones only give the memory back when they are told.
  paper.width = 0;
  return small ?? whole;
}

export const webFetcher: Fetcher = {
  async kept(name, url, days, form) {
    const key = `list/${name}`, had = await get<{ at: number; body: ArrayBuffer }>(key).catch(() => undefined);
    if (had && Date.now() - had.at < days * DAY) return had.body;
    try {
      const body = await (await (isClosed(url) ? passedOn(url) : ask(url, form))).arrayBuffer();
      // No room for it only means that it is fetched again next time.
      void put(key, { at: Date.now(), body }).catch(() => {});
      return body;
    } catch (e) {
      if (had) return had.body;
      throw e instanceof TypeError ? new Error("The website couldn't be reached. Are you online?") : e;
    }
  },
  async picture(url, w, h) {
    if (!url.startsWith("https://")) throw new Error("This picture is on your PC only.");
    const shelf = await pictures().catch(() => undefined), name = `./picture/${w}x${h}/${encodeURIComponent(url)}`, had = await shelf?.match(name);
    if (had && Date.now() - Number(had.headers.get("x-at")) < PICTURE_DAYS * DAY) return had.arrayBuffer();
    try {
      const whole = await fetching(async () => (await ask(url)).blob()), small = await cutting(() => cut(whole, w, h));
      void shelf?.put(name, new Response(small, { headers: { "content-type": small.type, "x-at": String(Date.now()) } })).catch(() => {});
      return small.arrayBuffer();
    } catch (e) {
      if (had) return had.arrayBuffer();
      // Some websites let every page show their pictures, but not look into them.
      if (e instanceof TypeError && navigator.onLine) return url;
      throw e;
    }
  },
  // A map has thousands of small squares. The browser itself keeps those it has seen.
  tile: (url) => url,
};

export const webHost: Host = {
  ...phoneHost,
  load: async () => ({ text: await loadState(), previous: null }),
  save: saveState,
  kept: async (name, url, days) => new TextDecoder().decode(await webFetcher.kept(name, url, days)),
  askOpen: async (hosts, { method, url, headers, body }) => {
    const u = new URL(url);
    if (u.protocol !== "https:" || !hosts.includes(u.hostname)) throw new Error("That address can't be used.");
    const r = await fetch(u, { method, headers, body, credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(40 * SECOND) });
    if (!r.ok) throw new Error(`It answered with error ${r.status}.`);
    return r.text();
  },
};
