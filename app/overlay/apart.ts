import { useLayoutEffect, useRef } from "preact/hooks";

export interface Box { x: number; y: number; w: number; h: number }
const meet = (a: Box, b: Box, gap: number) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

/** Where each box goes so that none lies on another: the upper ones stay, a lower one takes the nearest free place beside them. */
export function apart(boxes: Box[], wide: number, tall: number, gap: number): Box[] {
  const placed: Box[] = [], out: Box[] = [...boxes];
  for (const [i, b] of [...boxes.entries()].sort(([, a], [, b]) => a.y - b.y || a.x - b.x)) {
    let to = b;
    if (placed.some((p) => meet(p, b, 0))) {
      const free = placed.flatMap((p) => [{ ...b, y: p.y + p.h + gap }, { ...b, y: p.y - b.h - gap }, { ...b, x: p.x + p.w + gap }, { ...b, x: p.x - b.w - gap }])
        .filter((c) => c.x >= 0 && c.y >= 0 && c.x + c.w <= wide && c.y + c.h <= tall && !placed.some((p) => meet(p, c, 0)));
      const far = (c: Box) => Math.hypot(c.x - b.x, c.y - b.y);
      to = free.sort((a, c) => far(a) - far(c))[0] ?? b;
    }
    placed.push(to);
    out[i] = to;
  }
  return out;
}

/** Keeps the cards in this element from lying on each other. Works it out only when a card changes its size or place, never while the game runs on. */
export function useApart(when: string) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const all = ref.current;
    if (!all) return;
    const cards = [...all.querySelectorAll<HTMLElement>(":scope > .card")];
    const settle = () => {
      if (cards.some((c) => c.dataset.held)) return;
      for (const c of cards) c.style.translate = "none";
      const o = all.getBoundingClientRect(), seen = cards.map((c) => c.getBoundingClientRect());
      const boxes = seen.map((r) => ({ x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }));
      apart(boxes, o.width, o.height, (10 * o.width) / all.offsetWidth).forEach((to, i) => {
        const b = boxes[i]!, own = seen[i]!.width / cards[i]!.offsetWidth;
        if (to !== b) cards[i]!.style.translate = `${(to.x - b.x) / own}px ${(to.y - b.y) / own}px`;
      });
    };
    settle();
    const sizes = new ResizeObserver(settle);
    for (const c of [all, ...cards]) sizes.observe(c);
    return () => sizes.disconnect();
  }, [when]);
  return ref;
}
