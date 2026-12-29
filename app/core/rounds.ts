import { nextReset } from "./calc";
import type { ResetDef } from "./types";

// What was seen of each round of a daily, weekly or endgame task. A look can also find that it is still open,
// and a look shortly before the end that found it open means nobody did it.

const HOUR = 3_600_000;
/** Somebody may look after an account for months, and all of it should still be there at the end. */
const KEPT = 400 * 24 * HOUR;

export interface Round {
  /** The reset that closes it. */
  ends: number;
  /** When it was last looked at. */
  at: number;
  done: number;
  of: number;
  /** The connection that looked, or "me" for a tick by hand. */
  by: string;
}
export type Standing = "done" | "missed" | "open" | "unknown";

/** Writes a look down. Within one round it only ever goes up, unless the person takes a tick back. */
export function addLook(list: Round[] = [], r: Round): Round[] {
  const old = list.find((x) => x.ends === r.ends);
  // A tick by hand isn't taken back by a website that hasn't noticed yet.
  const next = old && r.by !== "me" && old.done >= r.done ? { ...old, at: Math.max(old.at, r.at), ...(old.by !== "me" && { by: r.by }) } : r;
  return [...list.filter((x) => x !== old && r.at - x.ends < KEPT), next].sort((a, b) => a.ends - b.ends);
}

/** How close to the end the last look has to be, to say that nobody did it. */
function close(reset: ResetDef, offset: number, ends: number) {
  const length = nextReset(reset, offset, ends) - ends;
  return Math.min(12 * HOUR, Math.max(2 * HOUR, length * 0.08));
}

/** What is known about the round that ends at `ends`. */
export function standing(reset: ResetDef, offset: number, list: Round[] | undefined, ends: number, now: number): Standing {
  const r = list?.find((x) => Math.abs(x.ends - ends) < HOUR);
  if (r && r.done >= r.of) return "done";
  if (now < ends) return "open";
  // A tick that is missing says nothing. Only a look does.
  return r && r.by !== "me" && ends - r.at <= close(reset, offset, ends) ? "missed" : "unknown";
}
