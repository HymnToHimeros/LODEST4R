import type { GamePack } from "./types";

const DAY = 86_400_000;

export interface Moment {
  /** Its name, or "" if nobody has announced one. */
  version: string;
  /** 0 for the version that runs now, 1 for the next one, and so on. */
  turn: number;
  what: "version" | "half" | "stream";
  at: number;
  /** Announced by the game itself. The rest follows from the usual rhythm. */
  known: boolean;
}

/** The days on which something new begins, soonest first. Versions go on in the usual rhythm after the last announced day. */
export function comingUp(v: NonNullable<GamePack["versions"]>, now: number, ahead = 2): Moment[] {
  const out: Moment[] = [];
  const day = (text: string) => Date.parse(`${text}T00:00:00Z`);
  let from = 0;
  for (let i = 0, more = 0; more <= ahead; i++) {
    const x = v.list[i];
    const known = x?.from !== undefined;
    const told = x?.from ?? x?.expected;
    from = told ? day(told) : from + v.days * DAY;
    // Names of versions nobody has announced yet aren't made up.
    const version = x?.name ?? "";
    if (from > now) more++;
    if (more > ahead) break;
    if (i > 0) out.push({ version, turn: more, what: "stream", at: x?.stream ? day(x.stream) : from - v.stream * DAY, known: x?.stream !== undefined });
    out.push({ version, turn: more, what: "version", at: from, known });
    // Where the version after it is known to begin sooner, the second half comes sooner too.
    const next = v.list[i + 1]?.from ?? v.list[i + 1]?.expected;
    const long = next ? Math.min(v.days, (day(next) - from) / DAY) : v.days;
    out.push({ version, turn: more, what: "half", at: x?.half ? day(x.half) : from + Math.round((v.half * long) / v.days) * DAY, known: x?.half !== undefined });
    if (i > 200) break;
  }
  return out.filter((m) => m.at > now).sort((a, b) => a.at - b.at);
}
