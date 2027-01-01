import { calm } from "../move";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { Icon } from "../Icons";
import { Vault } from "../Ground";
import { STAR, Star } from "../Orbit";
import { Glyph, Sure, useKept } from "../parts";
import { Picture } from "../Picture";
import { backdrop, constellations, place, type Hues, type Placed } from "./night";
import type { SkyPart, Whole } from "./types";

const n = (x: number) => x.toLocaleString("en-GB");
const SIZES: [string, string, number, number][] = [["PC", "2560 × 1440", 2560, 1440], ["Large PC", "3840 × 2160", 3840, 2160], ["Phone", "1290 × 2796", 1290, 2796]];

/** Where the stars of an empty sky wait, and which of them belong together. */
const WAITING: [number, number, number][] = [[52, 96, 7], [118, 60, 11], [196, 84, 8], [246, 148, 13], [204, 214, 8], [128, 196, 9], [300, 66, 6], [366, 112, 10], [342, 196, 7], [392, 262, 12], [300, 300, 8], [214, 322, 10], [132, 290, 6], [84, 356, 9]];
const LINES = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 1], [6, 7], [7, 8], [8, 9], [9, 10], [3, 6], [11, 10], [11, 12], [12, 13]];
/** Nothing shines yet: only the places of the stars, drawn as thinly as on a chart. */
const Unlit = () => (
  <svg class="unlit" viewBox="0 0 440 410" aria-hidden="true">
    {LINES.map(([a, b]) => <path key={`${a}${b}`} d={`M${WAITING[a!]![0]} ${WAITING[a!]![1]}L${WAITING[b!]![0]} ${WAITING[b!]![1]}`} />)}
    {WAITING.map(([x, y, r]) => <path key={`${x}${y}`} class="place" transform={`translate(${x} ${y}) scale(${r / 10})`} d={STAR} />)}
  </svg>
);

/** Every top prize ever pulled as a star, one constellation for each game. */
export function Sky({ parts: all, savePicture, wallpaper }: { parts: SkyPart[] } & Pick<Whole, "savePicture" | "wallpaper">) {
  const parts = all.filter((p) => p.stars.length);
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), hue = useRef<HTMLDivElement>(null);
  const [size, measure] = useState<[number, number]>([0, 0]);
  // The stars stay clear of the title and of what stands at the foot.
  const [free, clear] = useState<[number, number]>([0, 0]);
  const head = useRef<HTMLElement>(null), foot = useRef<HTMLElement>(null);
  const [names, name] = useKept("sky/names", false);
  const [only, pick] = useState(-1);
  const [over, point] = useState<Placed | null>(null);
  const [from, grow] = useState(0);
  const [saving, save] = useState(false);
  const [said, say] = useState("");
  const key = parts.map((p) => `${p.game.content.id} ${p.stars.length} ${p.dust}`).join();
  const stars = useMemo(() => (size[0] ? place(parts, size[0], size[1], ...free) : []), [key, size, free]);

  useEffect(() => {
    const look = new ResizeObserver(([e]) => {
      measure([Math.round(e!.contentRect.width), Math.round(e!.contentRect.height)]);
      if (head.current && foot.current) clear([Math.round(head.current.offsetTop + head.current.offsetHeight) + 24, foot.current.offsetHeight - 40]);
    });
    if (box.current) look.observe(box.current);
    return () => look.disconnect();
    // The first star makes this page out of an empty one.
  }, [parts.length > 0]);
  /** The colours each game brings, whichever look is chosen. */
  const colours = (): [Hues[], string] => {
    const read = (el: Element, v: string) => getComputedStyle(el).getPropertyValue(v).trim();
    const spots = [...hue.current!.children];
    return [spots.map((el, i) => ({ light: getComputedStyle(el).backgroundColor, metal: getComputedStyle(el).color, name: parts[i]!.game.content.name })), read(hue.current!, "--night") || "#1b1430"];
  };
  useEffect(() => {
    const el = canvas.current!, [w, h] = size;
    if (!w || !parts.length) return;
    const fine = Math.min(2, devicePixelRatio || 1);
    el.width = w * fine; el.height = h * fine;
    const c = el.getContext("2d")!, [hues, night] = colours();
    // What never moves is drawn once.
    const still = document.createElement("canvas"); still.width = el.width; still.height = el.height;
    const s = still.getContext("2d")!; s.scale(fine, fine); backdrop(s, w, h, parts, hues, night);
    const draw = (shown: number) => { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(still, 0, 0); c.scale(fine, fine); constellations(c, w, h, stars, hues, { shown, only, names, font: "'Ysabeau Office'" }); };
    if (calm() || from < 0) return draw(1);
    const begun = performance.now(), lasts = from ? 9000 : 2600;
    let frame = 0;
    const step = (t: number) => { const x = Math.min(1, (t - begun) / lasts); draw(x); if (x < 1) frame = requestAnimationFrame(step); else grow(-1); };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [key, stars, only, names, from]);

  /** The same sky again in another size, with nothing on it but the stars. */
  const paint = async (w: number, h: number) => {
    await document.fonts.load("20px 'Ysabeau Office'").catch(() => []);
    const paper = document.createElement("canvas"); paper.width = w; paper.height = h;
    const c = paper.getContext("2d")!, [hues, night] = colours();
    backdrop(c, w, h, parts, hues, night);
    constellations(c, w, h, place(parts, w, h), hues, { names, font: "'Ysabeau Office'" });
    return new Promise<Blob>((done, failed) => paper.toBlob((b) => (b ? done(b) : failed(new Error("The picture couldn't be made."))), "image/png"));
  };
  const keep = async (job: () => Promise<string>) => { say("Drawing it…"); try { say(await job()); } catch (e) { say((e as Error).message); } };

  const count = parts.reduce((a, p) => a + p.stars.length, 0), dust = parts.reduce((a, p) => a + p.dust, 0);
  const guess = parts.some((p) => p.guess);
  if (!parts.length) return (
    <div class="game-page dark-sky">
      <Vault />
      <Unlit />
      <section class="nothing"><Star /><h1>Your sky is still dark</h1><p>Every rare character and weapon you ever pulled becomes a star in it. Turn on a game's pull history under its Connections, or type a pull in on its pull page, and it lights up.</p></section>
    </div>
  );
  return (
    <div class="sky-page" ref={box} onPointerMove={(e) => {
      const r = box.current!.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const near = stars.map((s) => [Math.hypot(s.x - x, s.y - y), s] as const).sort((a, b) => a[0] - b[0])[0];
      point(near && near[0] < 24 ? near[1] : null);
    }} onPointerLeave={() => point(null)}>
      <canvas ref={canvas} role="img" aria-label={`A night sky with ${count} stars`} />
      <div class="sky-hues own" ref={hue} aria-hidden="true">{parts.map((p) => <i key={p.game.content.id} class={`skin-${p.game.skin.id}`} />)}</div>
      <header ref={head}>
        <h1>Your sky</h1>
        <p>{n(count)} {count === 1 ? "star" : "stars"}{dust > 0 && ` among ${n(dust)} grains of dust, one for every pull`}. <Sure>{guess ? "Partly from who you own" : "Exact"}</Sure></p>
      </header>
      {over && (
        <div class={`star-name skin-${parts[over.part]!.game.skin.id} ${over.x > size[0] - 280 ? "left" : ""}`} style={{ left: `${over.x}px`, top: `${over.y}px` }}>
          {over.face && <Picture key={over.face} of={over.face} width={56} class="round" />}
          <p><strong>{over.name}</strong><small>{over.pulls ? `${over.pulls} ${(over.pulls === 1 ? parts[over.part]!.one : parts[over.part]!.many).toLowerCase()}, ${new Date(over.at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}` : parts[over.part]!.guess ? "Yours" : "From free pulls"}{over.lost && ", not the featured one"}</small></p>
        </div>
      )}
      <footer ref={foot}>
        <div class="sky-games" role="group" aria-label="Let one game stand out">{parts.map((p, i) => <button key={p.game.content.id} type="button" aria-pressed={only === i} title={p.game.content.name} aria-label={p.game.content.name} onClick={() => pick(only === i ? -1 : i)}><Glyph game={p.game} of="game" size={44} /><small>{p.stars.length}</small></button>)}</div>
        <p class="sky-key"><Star /><span>the brighter, the fewer pulls it took</span><i /><span>a lost chance</span></p>
        <div class="buttons">
          <button type="button" class="quiet" aria-pressed={names} onClick={() => name(!names)}>{names ? "Hide names" : "Show names"}</button>
          <button type="button" class="quiet" onClick={() => grow(Date.now())}>Watch it grow</button>
          {(savePicture || wallpaper) && <button type="button" onClick={() => { say(""); save(!saving); }}><Icon of="picture" />Keep it</button>}
        </div>
        {saving && (
          <div class="sky-save">
            {wallpaper && <button type="button" onClick={() => void keep(async () => { const s = [Math.max(1920, Math.round(screen.width * devicePixelRatio)), Math.max(1080, Math.round(screen.height * devicePixelRatio))] as const; await wallpaper(await paint(...s)); return "It is on your desktop now."; })}>Make it my wallpaper</button>}
            {savePicture && SIZES.map(([what, text, w, h]) => <button key={what} type="button" class="quiet" onClick={() => void keep(async () => `Saved as ${await savePicture(await paint(w, h), `My sky, ${what}`)}`)}>{what}<small>{text}</small></button>)}
            {said && <p role="status">{said}</p>}
          </div>
        )}
      </footer>
    </div>
  );
}
