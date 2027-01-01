import type { GuideNow, GuideWindow, Speaker, StoryDay, StoryLine } from "../core/host";
import type { Word } from "../core/panel";

/** Stands in for a talk in the game, so that reading it can be tried without one. */
export const Talk = () => (
  <section class="talk" data-talk aria-label="A made-up talk">
    <h3>Lamplighter Odile</h3>
    <p>So you came after all. The lanterns went out one by one last night, and nobody wants to say why.</p>
    <b>Follow the Quiet Lantern</b>
  </section>
);

/** The words of the page with their places, the way the Windows side reads the screen. */
function words(of: string) {
  const stage = document.querySelector(".monitor"), out: Word[] = [];
  if (!stage) return { words: out, all: true, width: 1, height: 1 };
  const o = stage.getBoundingClientRect();
  let n = 0;
  for (const el of stage.querySelectorAll(of)) {
    let line = -1;
    n++;
    for (const node of el.childNodes) for (const m of (node.textContent ?? "").matchAll(/\S+/g)) {
      const r = document.createRange();
      r.setStart(node, m.index); r.setEnd(node, m.index + m[0].length);
      const b = r.getBoundingClientRect();
      if (Math.abs(b.y - line) > 4) { line = b.y; n++; }
      out.push({ t: m[0], x: b.x - o.x, y: b.y - o.y + b.height * 0.1, w: b.width, h: b.height * 0.75, n });
    }
  }
  return { words: out, all: true, width: o.width, height: o.height };
}

let told: ((n: GuideNow | null) => void) | undefined;
const frame = () => document.querySelector<HTMLElement>(".stand-in-guide");
const put = (at: { x: number; y: number; width: number; height: number }) => { const f = frame(); if (f) Object.assign(f.style, { display: "grid", left: `${at.x * 100}%`, top: `${at.y * 100}%`, width: `${at.width * 100}%`, height: `${at.height * 100}%` }); };
export const pageGuide: GuideWindow = {
  words: async () => words("[data-talk] *, [data-piece] *"),
  open: async (url, from, at) => { put(at); const f = frame(); if (f) f.textContent = decodeURIComponent(url); told?.({ title: "A made-up page", url: "https://example.com/watch?v=1", at: from ?? 0, long: 600, plays: true }); },
  place: (at) => put(at),
  tell: () => {},
  close: () => { const f = frame(); if (f) f.style.display = "none"; told?.(null); },
  type: () => {},
  watch: (cb) => { told = cb; return () => { told = undefined; }; },
};

const KEY = "lodest4r-story";
const all = (): Record<string, StoryDay[]> => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; } };
export const pageSpeaker: Speaker = {
  voices: async () => [{ id: "a", name: "Zira", language: "en-US", kind: "woman" }, { id: "b", name: "David", language: "en-US", kind: "man" }, { id: "c", name: "Mark", language: "en-US", kind: "man" }],
  say: async (text, how) => { console.log("says", how.voice, how.pitch, text); return text.length; },
  hush: () => {},
  watch: (_, cb) => { const t = setInterval(() => cb(words("[data-talk] h3, [data-talk] p")), 400); return () => clearInterval(t); },
  keep: async (game, day, line: StoryLine) => { const s = all(), days = (s[game] ??= []), d = days.find((x) => x.day === day); if (d) d.lines.push(line); else days.unshift({ day, lines: [line] }); localStorage.setItem(KEY, JSON.stringify(s)); },
  story: async (game) => all()[game] ?? [],
  drop: async (game, day) => { const s = all(); s[game] = (s[game] ?? []).filter((d) => d.day !== day); localStorage.setItem(KEY, JSON.stringify(s)); },
};
