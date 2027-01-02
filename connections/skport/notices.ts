import type { Connection } from "../../app/core/connection";
import type { About, GamePack } from "../../app/core/types";

// The board of notices the game itself shows, from Gryphline's own server. It answers without a login.
// Its address was learned from akef (MIT, Copyright (c) 2026 Vaibhav Shresth) on 28 December 2026.

const HOST = "game-hub.gryphline.com";
const BOARD = `https://${HOST}/bulletin/v2/aggregate?lang=en-us&platform=Windows&channel=6&type=0&code=endfield_U35PW8&hideDetail=0&server=3`;
export interface Board { data?: { list?: { tab: string; title: string; data?: { html?: string } | null }[] } }

const DAY = String.raw`([A-Z][a-z]{2})[a-z]*\.? (\d{1,2}), (\d{4}) at (\d{2}):(\d{2})`;
const read = (m: RegExpMatchArray | null, offset: number) => (m ? Date.parse(`${m[1]} ${m[2]}, ${m[3]} ${m[4]}:${m[5]} UTC`) - offset * 3_600_000 : NaN);

/** When the version after the one running now begins. Known days are certain, expected ones and the hour are not. */
export function nextVersion(v: GamePack["versions"], now: number): number {
  const days = (v?.list ?? []).flatMap((x) => { const at = Date.parse(x.from ?? x.expected ?? ""); return at > now ? [at] : []; });
  return Math.min(...days);
}

export function readBoard(b: Board, versions: GamePack["versions"], offset: number, now: number): NonNullable<About["events"]> {
  const next = nextVersion(versions, now);
  return (b.data?.list ?? []).flatMap((n) => {
    const text = (n.data?.html ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
    // Only what follows the heading about its time, up to the next heading.
    const time = text.match(/Event Time(.*?)(?:▼|$)/)?.[1];
    if (n.tab !== "events" || !time) return [];
    const name = n.title.replace(/\\n|\s+/g, " ").trim();
    const starts = read(time.match(new RegExp(DAY)), offset);
    if (starts > now) return [];
    const ends = read(time.match(new RegExp(`[–-] ?${DAY}`)), offset);
    if (ends > now) return [{ name, ends, done: false }];
    return /before version update|during the .* version|throughout the .* version/i.test(time) && Number.isFinite(next) ? [{ name, ends: next, done: false, guess: true as const }] : [];
  });
}

export const calendar: Connection = {
  id: "endfield-calendar",
  open: [HOST],
  everyMinutes: 360,
  async run({ ask, pack, server }) {
    const board = JSON.parse(await ask({ method: "GET", url: BOARD, headers: {} })) as Board;
    if (!board.data?.list) throw new Error("The game's notice board can't be read right now.");
    return { about: { events: readBoard(board, pack.versions, pack.servers.find((s) => s.id === server)?.utcOffset ?? 0, Date.now()) } };
  },
};
