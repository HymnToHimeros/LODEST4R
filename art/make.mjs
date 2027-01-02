// Draws the program's icon in every size Windows asks for, and the two pictures of the installer.
// Needs Playwright with a Chromium. Run it from anywhere: node art/make.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const at = (p) => new URL(p, import.meta.url);
const icons = "../app/shell/icons/";
const large = readFileSync(at("icon.svg"), "utf8"), small = readFileSync(at("icon-small.svg"), "utf8");
const font = readFileSync(at("../node_modules/@fontsource/marcellus/files/marcellus-latin-400-normal.woff2")).toString("base64");

const browser = await chromium.launch();
const page = await browser.newPage();
async function draw(html, width, height, transparent = true) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<style>@font-face{font-family:M;src:url(data:font/woff2;base64,${font})}*{margin:0}body{overflow:hidden}svg{display:block;width:100vw;height:100vh}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  return page.screenshot({ omitBackground: transparent });
}
/** The small sizes have fewer, bolder shapes, so they stay sharp in the taskbar. */
const icon = (size) => draw(size < 64 ? small : large, size, size);

for (const [name, size] of [["32x32.png", 32], ["128x128.png", 128], ["icon.png", 512]]) writeFileSync(at(icons + name), await icon(size));

/** An .ico file: a list of sizes, then the pictures one after another. */
const sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256], pictures = [];
for (const s of sizes) pictures.push(await icon(s));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let from = head.length;
sizes.forEach((s, i) => {
  const o = 6 + 16 * i;
  head.writeUInt8(s % 256, o); head.writeUInt8(s % 256, o + 1); head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6);
  head.writeUInt32LE(pictures[i].length, o + 8); head.writeUInt32LE(from, o + 12);
  from += pictures[i].length;
});
writeFileSync(at(icons + "icon.ico"), Buffer.concat([head, ...pictures]));

/** The installer only takes plain .bmp files: 24 bits a dot, rows from the bottom up. */
async function bmp(name, html, w, h) {
  const url = `data:image/png;base64,${(await draw(html, w, h, false)).toString("base64")}`;
  const dots = Buffer.from(await page.evaluate(async ({ url, w, h }) => {
    const img = new Image(); img.src = url; await img.decode();
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    return [...g.getImageData(0, 0, w, h).data];
  }, { url, w, h }));
  const row = Math.ceil((w * 3) / 4) * 4, out = Buffer.alloc(54 + row * h);
  out.write("BM"); out.writeUInt32LE(out.length, 2); out.writeUInt32LE(54, 10); out.writeUInt32LE(40, 14);
  out.writeInt32LE(w, 18); out.writeInt32LE(h, 22); out.writeUInt16LE(1, 26); out.writeUInt16LE(24, 28); out.writeUInt32LE(row * h, 34);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) out[54 + (h - 1 - y) * row + x * 3 + c] = dots[(y * w + x) * 4 + 2 - c];
  writeFileSync(at(`installer/${name}`), out);
}
const defs = large.match(/<defs>[\s\S]*?<\/defs>/)[0];
const star = "M0-100Q9-9 100 0 9 9 0 100-9 9-100 0-9-9 0-100Z";
await bmp("side.bmp", `<svg viewBox="0 0 164 314">${defs}
  <rect width="164" height="314" fill="url(#night)"/>
  <circle cx="-60" cy="330" r="190" fill="#6d3a50" fill-opacity=".4" stroke="#e6b7a3" stroke-width="1.6"/>
  <circle cx="-60" cy="330" r="206" fill="none" stroke="#e6b7a3" stroke-opacity=".3" stroke-width="1" stroke-dasharray="1 7"/>
  <path transform="translate(74.4 195.6) scale(.4)" d="${star}" fill="url(#gold)"/>
  <text x="82" y="58" text-anchor="middle" font-family="M" font-size="23" letter-spacing=".5" fill="#fbeee6">LODEST4R</text></svg>`, 164, 314);
await bmp("head.bmp", `<svg viewBox="0 0 150 57">${defs}
  <rect width="150" height="57" fill="url(#night)"/>
  <circle cx="-14" cy="92" r="72" fill="#6d3a50" fill-opacity=".4" stroke="#e6b7a3" stroke-width="1.4"/>
  <path transform="translate(26 32) scale(.18)" d="${star}" fill="url(#gold)"/>
  <text x="93" y="35" text-anchor="middle" font-family="M" font-size="17" letter-spacing=".4" fill="#fbeee6">LODEST4R</text></svg>`, 150, 57);
await browser.close();
