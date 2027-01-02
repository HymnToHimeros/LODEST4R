// Finds the face in a character's artwork, so every picture can be framed by it. The games' artworks differ widely:
// some show a small figure in a storm of effects, some only the head and shoulders. Nothing here knows a game or a name.
// The small portrait of the same character, where there is one, says which colours to look for.

import { faceIn } from "./faces";

/** Where the face is, as shares of the picture: its middle and its width. `cut` says which edges run into something drawn. */
export interface Framing { x: number; y: number; size: number; tall: number; /** How many dots high the picture is. */ dots: number; cut: { top: boolean; bottom: boolean; left: boolean; right: boolean } }
export interface Dots { width: number; height: number; data: Uint8ClampedArray | Uint8Array }

const Q = 6;
const shade = (d: Dots["data"], i: number) => ((d[i]! * Q) >> 8) * Q * Q + ((d[i + 1]! * Q) >> 8) * Q + ((d[i + 2]! * Q) >> 8);
const SIZES = [0.6, 0.75, 0.9, 1.1, 1.35, 1.65, 2];

/** How often each colour stands in a portrait, its corners left out. */
function coloursOf({ width: w, height: h, data }: Dots): Float32Array {
  const out = new Float32Array(Q ** 3);
  let n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (data[i + 3]! < 141 || Math.hypot(x / w - 0.5, y / h - 0.54) > 0.44) continue;
    out[shade(data, i)]!++;
    n++;
  }
  return n ? out.map((v) => v / n) : out;
}

/** How wide the small copy should be that the search works on. */
export const lookWidth = (width: number, height: number) => (width >= height * 0.95 ? 256 : 128);

/** `width` is how wide the picture really is: a sharp upright one shows somebody from head to foot, a small one only a bust. */
export function findFace(art: Dots, portrait?: Dots, width = art.width, only?: "edges"): Framing {
  const { width: W, height: H, data } = art;
  const solid = new Uint8Array(W * H), skin = new Int32Array((W + 1) * (H + 1));
  const rows = new Int32Array(H), cols = new Int32Array(W);
  let all = 0;
  for (let y = 0; y < H; y++) for (let x = 0, line = 0; x < W; x++) {
    const i = (y * W + x) * 4, r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
    if (data[i + 3]! > 140) {
      solid[y * W + x] = 1; rows[y]!++; cols[x]!++; all++;
      if (r > 180 && r >= g && g >= b - 6 && r - b > 8 && r - b < 100 && r - g > 3 && r - g < 66) line++;
    }
    skin[(y + 1) * (W + 1) + x + 1] = skin[y * (W + 1) + x + 1]! + line;
  }
  const upTo = (list: Int32Array, share: number) => { let n = 0; for (let i = 0; i < list.length; i++) { n += list[i]!; if (n >= all * share) return i; } return list.length - 1; };
  const top = upTo(rows, 0.01), bottom = Math.max(top + 1, upTo(rows, 0.99)), wide = (upTo(cols, 0.97) - upTo(cols, 0.03)) / (bottom - top);
  const edge = (n: number, at: (i: number) => number) => { let hit = 0; for (let i = 0; i < n; i++) hit += solid[at(i)]!; return hit > n * 0.05; };
  const cut = { top: edge(W, (i) => W + i), bottom: edge(W, (i) => (H - 2) * W + i), left: edge(H, (i) => i * W + 1), right: edge(H, (i) => i * W + W - 2) };
  const flat = W >= H * 0.95;
  // How wide a face usually is in a picture of this shape.
  const usual = W > 1.6 * H ? 0.031 : wide > 0.62 && flat ? 0.046 : flat ? 0.06 : H > 1.45 * W || width > 800 ? 0.105 : 0.16;
  const guess: Framing = { x: 0.5, y: (top + 0.15 * (bottom - top)) / H, size: usual, tall: H / W, dots: Math.round((H / W) * width), cut };
  if (!all || only) return guess;

  const found: { score: number; x: number; y: number; k: number }[] = [];
  for (const m of SIZES) {
    const k = Math.max(4, Math.round(usual * W * m)), over = Math.floor((k * 2) / 3), near = Math.exp(-((Math.log(m) / 0.6) ** 2));
    const across = Array.from({ length: Math.max(0, W - k) }, (_, x) => Math.exp(-((Math.abs(x + k / 2 - W / 2) / W / 0.24) ** 2)));
    const some: typeof found = [];
    for (let y = 0; y < H - k; y++) {
      const high = near * Math.exp(-((((y + k / 2 - top) / (bottom - top) - 0.25) / 0.28) ** 2)), a = y * (W + 1), b = (y + k) * (W + 1);
      if (high < 0.02) continue;
      for (let x = 0; x < W - k; x++) {
        const full = (skin[b + x + k]! - skin[a + x + k]! - skin[b + x]! + skin[a + x]!) / (k * k);
        if (full < 0.3) continue;
        // Eyes and hair take up part of a face, and there is hair above it. Bare arms and legs have neither.
        const c = Math.max(0, y - over) * (W + 1), above = Math.min(1, (skin[a + x + k]! - skin[c + x + k]! - skin[a + x]! + skin[c + x]!) / (over * k));
        some.push({ score: Math.exp(-(((full - 0.62) / 0.28) ** 2)) * (1 - 0.75 * above) * high * across[x]!, x, y, k });
      }
    }
    found.push(...some.sort((p, q) => q.score - p.score).slice(0, 160));
  }
  const wanted = portrait && coloursOf(portrait);
  const seen = new Float32Array(Q ** 3);
  const tried: typeof found = [];
  for (const { score, x, y, k } of found.sort((p, q) => q.score - p.score).slice(0, 500)) {
    let alike = 1;
    if (wanted) {
      // The face with the hair around it, compared with the portrait.
      seen.fill(0);
      let n = 0;
      for (let v = Math.max(0, y - Math.floor((k * 2) / 3)); v < Math.min(H, y + Math.floor((k * 4) / 3)); v++) for (let u = Math.max(0, x - (k >> 1)); u < Math.min(W, x + Math.floor(k * 1.5)); u++) if (solid[v * W + u]) { seen[shade(data, (v * W + u) * 4)]!++; n++; }
      alike = 0;
      for (let i = 0; i < seen.length; i++) alike += Math.min(wanted[i]!, seen[i]! / (n || 1));
    }
    tried.push({ score: score * (0.12 + alike) ** 1.5, x: x + k / 2, y: y + k / 2, k });
  }
  const best = (list: typeof found) => list.reduce<(typeof found)[0] | undefined>((a, b) => (a && a.score >= b.score ? a : b), undefined);
  let face = best(tried);
  // A bare middle or neckline can look more like a face than the face. Where something nearly as good is right above it, that is the face.
  for (let i = 0; face && i < 2; i++) {
    const f = face, over = best(tried.filter((t) => t.score >= f.score / 2 && f.y - t.y > 1.1 * f.k && f.y - t.y < 5.5 * f.k && Math.abs(t.x - f.x) < 2.6 * f.k && t.k > 0.6 * f.k));
    if (!over) break;
    face = over;
  }
  if (face) Object.assign(guess, { x: face.x / W, y: face.y / H, size: face.k / W });
  // A size far from the usual one is more often a mistake than a large face.
  return { ...guess, size: Math.min(usual * 1.5, Math.max(usual * 0.8, guess.size)) };
}

const known = new Map<string, Framing>();
/** A picture as dots, `width` wide. */
async function dotsOf(img: HTMLImageElement, width: number): Promise<Dots> {
  const height = Math.max(8, Math.round((img.naturalHeight / img.naturalWidth) * width));
  const paper = document.createElement("canvas");
  paper.width = width; paper.height = height;
  const pen = paper.getContext("2d", { willReadFrequently: true })!;
  // Made small beside the page and not on it, because these pictures are large and a movement may be going on.
  const small = await createImageBitmap(img, { resizeWidth: width, resizeHeight: height, resizeQuality: "high" });
  pen.drawImage(small, 0, 0);
  small.close();
  return pen.getImageData(0, 0, width, height);
}
export const loaded = (src: string) => new Promise<HTMLImageElement>((done, failed) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => failed(new Error("no picture")); i.src = src; });

/** What was found before, without waiting. */
export const framed = (url: string) => known.get(url);

/** A moment in which nothing moves, or a little later if there is none. */
const quiet = () => new Promise<void>((go) => requestIdleCallback(() => go(), { timeout: 400 }));

/** Looked for once for each artwork, then remembered while the window is open. */
export async function framingOf(url: string, img: HTMLImageElement, portrait?: () => Promise<string>): Promise<Framing> {
  const have = known.get(url);
  if (have) return have;
  const seen = faceIn(url);
  const face = !seen && portrait && await portrait().then(loaded).then((i) => dotsOf(i, 48)).catch(() => undefined);
  let is: Framing;
  try {
    const dots = await dotsOf(img, lookWidth(img.naturalWidth, img.naturalHeight));
    // Where the face is known, only the edges have to be looked at, and that takes no time.
    if (!seen) await quiet();
    is = findFace(dots, face || undefined, img.naturalWidth, seen && "edges");
  } catch {
    // A page in an ordinary browser may not look into pictures from elsewhere.
    is = { x: 0.5, y: 0.28, size: img.naturalWidth > img.naturalHeight * 1.6 ? 0.035 : 0.08, tall: img.naturalHeight / img.naturalWidth, dots: img.naturalHeight, cut: { top: false, bottom: true, left: false, right: false } };
  }
  if (seen) is = { ...is, ...seen };
  known.set(url, is);
  return is;
}
