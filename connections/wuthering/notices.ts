import type { About } from "../../app/core/types";

// The board of notices the game itself shows. It answers without a login, and says when each notice ends.

export const BOARD_HOST = "aki-gm-resources-back.aki-game.net";
export const BOARD = `https://${BOARD_HOST}/gamenotice/G153/6eb2a235b30d05efd77bedb5cf60999e/notice.json`;
interface Notice { startTimeMs: number; endTimeMs: number; permanent?: number; tabTitle?: Record<string, string> }
export interface Board { game?: Notice[]; activity?: Notice[] }

/** Longer than this isn't an event that ends soon, it is a notice that stays. */
const LONGEST = 60 * 86_400_000;
export const readBoard = (b: Board, now: number): NonNullable<About["events"]> =>
  [...(b.game ?? []), ...(b.activity ?? [])].flatMap((n) => {
    const title = n.tabTitle?.en?.replace(/\s+/g, " ").trim() ?? "";
    if (!/\bevent\b/i.test(title) || /permanent/i.test(title) || n.permanent || n.startTimeMs > now || n.endTimeMs <= now || n.endTimeMs - n.startTimeMs > LONGEST) return [];
    return [{ name: title.match(/^\[([^\]]+)\]/)?.[1] ?? title.match(/"([^"]+)"/)?.[1] ?? title.replace(/ now live!?$/i, ""), ends: n.endTimeMs, done: false }];
  });
