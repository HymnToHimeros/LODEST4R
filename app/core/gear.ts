import { pieceScore, statKey } from "./calc";
import type { AccountData, CollectionDef, Owned, Piece } from "./types";

// Judging gear pieces. All of it is a rule of thumb.

/** An average roll adds this much of the best one. The four sizes of a roll are equally likely in every game so far. */
const ROLL = 0.85;

/**
 * Which extra stats somebody probably wants, guessed from the main stats they wear.
 * Whoever wears HP pieces wants HP. Nobody's skills are read for this.
 */
export function wantsFrom(col: CollectionDef, pieces: Piece[] = []): string[] | null {
  const found = new Set<string>();
  for (const { main } of pieces) {
    const key = statKey(...main);
    // Pieces with a fixed main stat are the same for everyone and say nothing.
    if (!key.endsWith("%") && `${key}%` in col.stats) continue;
    const lead = col.leads?.find((l) => key.includes(l.has));
    for (const w of lead?.wants ?? (key in col.stats ? [key] : [])) found.add(w);
  }
  return found.size ? Object.keys(col.stats).filter((s) => found.has(s)) : null;
}

/** The stats that count for somebody: picked by the person, else guessed from what they wear, else the usual ones. */
export function wantsOf(col: CollectionDef, d: Pick<AccountData, "wants" | "about">, id: string): { stats: string[]; guessed: boolean } {
  if (d.wants[id]) return { stats: d.wants[id], guessed: false };
  const guess = id ? wantsFrom(col, d.about.owned?.find((o) => o.id === id)?.pieces) : null;
  return guess ? { stats: guess, guessed: true } : { stats: col.firstStats, guessed: false };
}

export interface Outlook { now: number; /** What it will probably reach. */ likely: number; /** What it reaches if every upgrade is a wanted one. */ most: number }

/** Where a piece stands and where it can still get to. Null if none of the wanted stats fit on it. */
export function outlook(p: Piece, wants: string[], col: CollectionDef): Outlook | null {
  const now = pieceScore(p, wants, col.stats, col.rolls);
  if (now === null) return null;
  const { max, step } = col.pieceLevels ?? { max: 20, step: 4 };
  const togo = Math.max(0, Math.ceil((max - p.level) / step));
  const { open: places, more, again } = col.rolls ?? { open: 4, more: 5, again: false };
  const open = Math.min(places, wants.filter((w) => again || w !== statKey(...p.main)).length);
  const good = p.subs.filter(([n, v]) => wants.includes(statKey(n, v))).length;
  const room = open + more;
  // While a piece has places left, the next upgrade adds a new stat, which is one of those not on the piece yet.
  const fresh = Math.min(togo, Math.max(0, places - p.subs.length));
  const pool = Object.keys(col.stats).length - (again ? 0 : 1) - p.subs.length;
  const added = Math.min(open - good, (fresh * Math.max(0, open - good)) / Math.max(1, pool));
  const likely = now + ((added + (more ? ((togo - fresh) * (good + added)) / places : 0)) * ROLL) / room;
  const most = now + (good || open ? togo : 0) / room;
  return { now, likely: Math.min(1, likely), most: Math.min(1, most) };
}

/** Pieces nobody wears that would probably beat the worn one in the same place, with the same set and main stat. */
export function betterOnes<P extends Piece & { who?: string }>(who: Owned, bag: P[], wants: string[], col: CollectionDef, by = 0.05): { worn: Piece; other: P; from: number; to: number }[] {
  return (who.pieces ?? []).flatMap((worn) => {
    const mine = outlook(worn, wants, col);
    if (!mine) return [];
    const best = bag.filter((p) => !p.who && p.slot === worn.slot && p.set === worn.set && p.rarity >= worn.rarity && statKey(p.main[0], p.main[1].endsWith("%") ? "%" : "") === statKey(worn.main[0], worn.main[1].endsWith("%") ? "%" : ""))
      .map((other) => ({ other, to: outlook(other, wants, col)?.likely ?? 0 })).sort((a, b) => b.to - a.to)[0];
    return best && best.to >= mine.likely + by ? [{ worn, other: best.other, from: mine.now, to: best.to }] : [];
  });
}
