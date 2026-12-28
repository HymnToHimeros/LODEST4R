import type { GamePack } from "./types";

const DAY = 86_400_000;

export interface Moment {
  version: string;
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
  let before = "";
  for (let i = 0, more = 0; more <= ahead; i++) {
    const x = v.list[i];
    const known = x?.from !== undefined;
    from = known ? day(x.from!) : from + v.days * DAY;
    // Names of versions nobody has announced yet aren't made up.
    const version = x?.name ?? (before ? `after ${before}` : "");
    if (x) before = x.name;
    if (from > now) more++;
    if (more > ahead) break;
    if (i > 0) out.push({ version, what: "stream", at: from - v.stream * DAY, known: false });
    out.push({ version, what: "version", at: from, known });
    out.push({ version, what: "half", at: x?.half ? day(x.half) : from + v.half * DAY, known: x?.half !== undefined });
    if (i > 200) break;
  }
  return out.filter((m) => m.at > now).sort((a, b) => a.at - b.at);
}
