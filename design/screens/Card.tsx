import { useContext, useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "./Icons";
import { WHOLE } from "./parts";
import { PictureLoader, type LoadPicture } from "./Picture";
import { ToolsHere } from "./Prints";
import type { Game, Person } from "./types";

// One picture of a character and what they wear, to keep or to show around. It is drawn here and sent nowhere.

const W = 1800, H = 1000;
type Pens = { ink: string; soft: string; hair: string; metal: string; metalA: string; bg: string; raise: string; light: string; display: string; text: string };

const image = (src: string) => new Promise<HTMLImageElement>((done, failed) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => done(i); i.onerror = () => failed(new Error("A picture is missing.")); i.src = src; });
const STAR = "M0-17Q1.2-1.2 17 0 1.2 1.2 0 17-1.2 1.2-17 0-1.2-1.2 0-17Z";

async function draw(paper: HTMLCanvasElement, game: Game, p: Person, who: string, k: Pens, load: LoadPicture | null) {
  const c = paper.getContext("2d")!;
  const get = (url: string | undefined, w: number, h = w) => (url && load ? load(url, w, h).then(image).catch(() => undefined) : Promise.resolve(undefined));
  const r = game.content.roster!;
  const kit = p.kit?.slots.filter((s) => s.have).slice(0, 6);
  const pieces = p.pieces.slice(0, 6);
  const [art, sign, gear, ...pics] = await Promise.all([get(p.art ?? p.card, WHOLE, 0), get(p.group && game.content.signs?.[p.group], 120), get(p.gear?.pic, 220), ...(kit ?? pieces).map((x) => get(x.pic, 160))]);
  await Promise.all([document.fonts.load(`60px ${k.display}`), document.fonts.load(`600 30px ${k.text}`), document.fonts.load(`450 30px ${k.text}`)]).catch(() => []);

  const text = (t: string, x: number, y: number, size: number, { font = k.text, color = k.ink, weight = 500, align = "left" as CanvasTextAlign, most = 0 } = {}) => {
    c.textAlign = align; c.fillStyle = color;
    let s = size;
    do { c.font = `${font === k.display ? 400 : weight} ${s}px ${font}`; s -= 1; } while (most && c.measureText(t).width > most && s > size * 0.6);
    if (most && c.measureText(t).width > most) { while (t.length > 3 && c.measureText(`${t}…`).width > most) t = t.slice(0, -1); t = `${t.trimEnd()}…`; }
    c.fillText(t, x, y);
    return c.measureText(t).width;
  };
  const box = (x: number, y: number, w: number, h: number, fill: string | CanvasGradient, round = 16) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, round); c.fill(); };
  const star = (x: number, y: number, size: number, color: string) => { c.save(); c.translate(x, y); c.scale(size / 17, size / 17); c.fillStyle = color; c.fill(new Path2D(STAR)); c.restore(); };
  const inside = (i: HTMLImageElement, x: number, y: number, s: number) => { const m = Math.min(s / i.width, s / i.height); c.drawImage(i, x + (s - i.width * m) / 2, y + (s - i.height * m) / 2, i.width * m, i.height * m); };

  c.clearRect(0, 0, W, H);
  c.fillStyle = k.bg; c.fillRect(0, 0, W, H);
  const glow = c.createRadialGradient(430, 480, 0, 430, 480, 1000);
  glow.addColorStop(0, `color-mix(in oklab, ${p.tone ?? k.light} 62%, ${k.bg})`); glow.addColorStop(1, k.bg);
  c.fillStyle = glow; c.fillRect(0, 0, W, H);
  // A large orbit behind whoever it is.
  c.strokeStyle = k.metal; c.globalAlpha = 0.5; c.lineWidth = 2; c.beginPath(); c.arc(440, 500, 410, 0, 7); c.stroke();
  c.globalAlpha = 0.2; c.beginPath(); c.arc(440, 500, 436, 0, 7); c.stroke(); c.globalAlpha = 1;
  star(440 + 410 * Math.cos(-2.2), 500 + 410 * Math.sin(-2.2), 26, k.metalA);
  if (art) {
    const layer = document.createElement("canvas"); layer.width = 960; layer.height = H;
    const l = layer.getContext("2d")!;
    const at = p.artAt;
    if (at) {
      // The same cut the person chose for the page.
      const m = Math.min(960 / art.width, H / art.height) * Math.max(1, at.zoom), w = art.width * m, h = art.height * m;
      l.drawImage(art, (960 - w) / 2, h > H ? (at.y / 100) * (H - h) : (H - h) / 2, w, h);
    } else {
      const tall = art.height >= art.width, m = tall ? Math.max(880 / art.width, 1000 / art.height) * (game.skin.standing ? 1.55 : 1) : (H * 1.04) / art.height, w = art.width * m, h = art.height * m;
      l.drawImage(art, 440 - w * (tall ? 0.5 : 0.5), game.skin.standing && tall ? -20 : (H - h) / 2, w, h);
    }
    l.globalCompositeOperation = "destination-in";
    const fade = l.createLinearGradient(0, 0, 960, 0); fade.addColorStop(0, "#000"); fade.addColorStop(0.72, "#000"); fade.addColorStop(1, "#0000");
    l.fillStyle = fade; l.fillRect(0, 0, 960, H);
    c.drawImage(layer, 0, 0);
  }
  const under = c.createLinearGradient(0, 640, 0, H); under.addColorStop(0, `color-mix(in srgb, ${k.bg} 0%, transparent)`); under.addColorStop(1, k.bg);
  c.fillStyle = under; c.fillRect(0, 640, W, 360);
  const side = c.createLinearGradient(700, 0, 1000, 0); side.addColorStop(0, `color-mix(in srgb, ${k.bg} 0%, transparent)`); side.addColorStop(1, `color-mix(in srgb, ${k.bg} 82%, transparent)`);
  c.fillStyle = side; c.fillRect(700, 0, W - 700, H);

  // Who it is
  for (let i = 0; i < Math.min(6, p.rarity); i++) star(84 + i * 32, 784, 14, k.metalA);
  text(p.name, 66, 880, 82, { font: k.display, most: 760 });
  let x = 66;
  if (sign) { inside(sign, x, 904, 40); x += 54; }
  text([p.group, p.type].filter(Boolean).join(", ") || p.kind, x, 934, 28, { color: k.soft, most: 560 });

  // The numbers that say it all
  const R = 940, wide = W - R - 66;
  let nx = R;
  for (const [n, what] of [[String(p.level), "Level"], [p.rank, r.rankName ?? "Copies"], ...(p.score ? [[p.score, r.pieces]] : [])] as [string, string][]) {
    const w = text(n, nx, 128, 74, { font: k.display });
    text(what, nx, 164, 24, { color: k.soft });
    nx += Math.max(w, 110) + 56;
  }
  if (p.skills.length) {
    let sx = W - 66;
    for (const s of p.skills.slice(0, 5).reverse()) { const w = text(String(s.level), sx, 116, 44, { font: k.display, align: "right" }); sx -= w + 34; }
    text(r.skills, W - 66, 164, 24, { color: k.soft, align: "right" });
  }
  c.fillStyle = k.hair; c.fillRect(R, 200, wide, 1.5);
  let y = 232;
  if (p.gear) {
    box(R, y, 108, 108, `color-mix(in oklab, ${k.raise}, ${k.light} 45%)`);
    if (gear) inside(gear, R + 4, y + 4, 100);
    text(p.gear.name, R + 132, y + 50, 34, { font: k.display, most: wide - 140 });
    text(p.gear.note, R + 132, y + 86, 24, { color: k.soft, most: wide - 140 });
    y += 140;
  }
  if (p.sets.length) { text(p.sets.join("   "), R, y + 16, 26, { color: k.metalA, weight: 600, most: wide }); y += 46; }
  const list = kit ?? pieces, cols = 2, gap = 18, rows = Math.ceil(list.length / cols) || 1;
  const cw = (wide - gap) / cols, ch = Math.min(206, (H - 84 - y - gap * (rows - 1)) / rows);
  list.forEach((_, i) => {
    const bx = R + (i % cols) * (cw + gap), by = y + Math.floor(i / cols) * (ch + gap);
    box(bx, by, cw, ch, `color-mix(in srgb, ${k.raise} 78%, transparent)`);
    const pic = pics[i], size = kit ? 84 : 64; if (pic) inside(pic, bx + 14, by + 10, size);
    if (kit) {
      const s = kit[i]!;
      text(s.name, bx + 110, by + 48, 26, { font: k.display, most: cw - 124 });
      text(s.note, bx + 110, by + 80, 20, { color: k.soft, most: cw - 124 });
      return;
    }
    const s = pieces[i]!;
    const cut = s.main.lastIndexOf(" ");
    text(cut < 0 ? s.main : s.main.slice(cut + 1), bx + 92, by + 42, 32, { font: k.display });
    text(`${cut < 0 ? s.slot : s.main.slice(0, cut)}, +${s.level}`, bx + 92, by + 70, 20, { color: k.soft, most: cw - 180 });
    if (s.score) text(s.score, bx + cw - 18, by + 42, 28, { font: k.display, color: k.metalA, align: "right" });
    s.subs.slice(0, 4).forEach((sub, n) => {
      const sx = bx + 18 + (n % 2) * (cw / 2 + 4), sy = by + 107 + Math.floor(n / 2) * 30, at = sub.lastIndexOf(" ");
      const on = s.counts?.[n], half = cw / 2 - 40;
      const taken = text(sub.slice(at + 1), sx + half, sy, 20, { weight: 700, color: on ? k.metalA : k.ink, align: "right" });
      text(sub.slice(0, at), sx, sy, 20, { color: on ? k.ink : k.soft, most: half - taken - 10 });
    });
  });

  star(82, H - 34, 11, k.metal);
  text(["LODEST4R", who, "Unofficial"].filter(Boolean).join("  ·  "), 104, H - 27, 20, { color: k.soft });
  if (game.content.notice) text(game.content.notice, W - 66, H - 27, 18, { color: k.soft, align: "right", most: 1000 });
}

export function MakeCard({ game, person }: { game: Game; person: Person }) {
  const { saveImage, copyImage } = useContext(ToolsHere);
  const [open, set] = useState(false);
  if (!saveImage) return null;
  return <><button type="button" class="change-art" onClick={() => set(true)}><Icon of="card" />Make a card</button>{open && <Maker game={game} p={person} save={saveImage} copy={copyImage} close={() => set(false)} />}</>;
}

function Maker({ game, p, save, copy, close }: { game: Game; p: Person; save: (b: Blob, name: string) => Promise<string>; copy?: (b: Blob) => Promise<void>; close: () => void }) {
  const load = useContext(PictureLoader);
  const dialog = useRef<HTMLDialogElement>(null), paper = useRef<HTMLCanvasElement>(null);
  const [named, name] = useState(false);
  const [said, say] = useState("Drawing it…");
  const [ready, done] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    const css = getComputedStyle(dialog.current!);
    const v = (n: string) => css.getPropertyValue(n).trim();
    // Half worked-out colours are turned into plain ones first, so the canvas can take them.
    const probe = document.createElement("i"); dialog.current!.append(probe);
    const colour = (n: string) => { probe.style.color = `var(${n})`; return getComputedStyle(probe).color; };
    const pens: Pens = { ink: colour("--ink"), soft: colour("--soft"), hair: colour("--hair-2"), metal: colour("--metal"), metalA: colour("--metal"), bg: colour("--bg"), raise: colour("--raise"), light: colour("--light"), display: v("--display") || "serif", text: v("--text") || "sans-serif" };
    probe.remove();
    draw(paper.current!, game, p, named ? game.content.account : "", pens, load).then(() => { done(true); say(""); }, (e: Error) => say(e.message));
  }, [named]);
  const blob = () => new Promise<Blob>((ok, no) => { try { paper.current!.toBlob((b) => (b ? ok(b) : no(new Error("The card couldn't be finished."))), "image/png"); } catch { no(new Error("This page can't save pictures that come from elsewhere. The Windows app can.")); } });
  const act = (job: () => Promise<string>) => { say("One moment…"); job().then(say, (e: Error) => say(e.message)); };
  return (
    <dialog class="card-maker" ref={dialog} aria-label={`Card of ${p.name}`} onClose={close}>
      <canvas ref={paper} width={W} height={H} role="img" aria-label={`${p.name}, level ${p.level}, ${p.rank}`} />
      <footer>
        <div class="toggle"><label for="card-name">Put my account's name on it</label><button id="card-name" type="button" role="switch" aria-checked={named} aria-label="Put my account's name on it" class="switch" onClick={() => name(!named)}><i /></button></div>
        <p role="status">{said || "It uses the artwork and icon you chose. Your UID is never on it."}</p>
        <div class="buttons">
          <button type="button" disabled={!ready} onClick={() => act(async () => `Saved as ${await save(await blob(), `${p.name} card`)}`)}>Save</button>
          {copy && <button type="button" class="quiet" disabled={!ready} onClick={() => act(async () => { await copy(await blob()); return "Copied. Paste it anywhere."; })}>Copy</button>}
          <button type="button" class="quiet" onClick={() => dialog.current?.close()}>Close</button>
        </div>
      </footer>
    </dialog>
  );
}
