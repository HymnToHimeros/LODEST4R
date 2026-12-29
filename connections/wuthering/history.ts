import type { Connection } from "../../app/core/connection";
import type { PullRecord } from "../../app/core/types";
import { everFeatured, featuredOn, HOST, SCHEDULE, type Schedule } from "./schedule";

// The Convene history of Wuthering Waves. The game writes the link to it into its own log file when the person opens the history.
// LODEST4R looks for that file when the person presses the button, or takes it or the link from their hand.

const SERVER = "gmserver-api.aki-game2.net";
const LINK = /https:\/\/aki-gm-resources-oversea\.aki-game\.net\/aki\/gacha\/index\.html#\/record\?[\w%&=.~+-]+/g;
/** The numbers of the banners. Beginner banners and the free choices are left out, because each of them can only be used up once. */
const BANNERS: Record<string, number> = { character: 1, weapon: 2, standard: 3, "standard-weapon": 4, "collab-character": 10, "collab-weapon": 11, "reverb-character": 12, "reverb-weapon": 13 };
const REGIONS: Record<string, string> = {
  "591d6af3a3090d8ea00d8f86cf6d7501": "america", "6eb2a235b30d05efd77bedb5cf60999e": "europe", "86d52186155b148b5c138ceb41be9650": "asia",
  "919752ae5ea09c1ced910dd668a63ffb": "hmt", "10cd7254d57e58ae560b15d51e34b4c8": "sea",
};

/** Newer versions of the game write the log so that it can't be read as it is. Whether a byte is odd says how it was changed. */
export const readable = (log: string) => {
  const out: string[] = [];
  const part = new Uint8Array(32_768);
  for (let i = 0; i < log.length; i += part.length) {
    const n = Math.min(part.length, log.length - i);
    for (let k = 0; k < n; k++) {
      const b = log.charCodeAt(i + k) & 0xff;
      part[k] = b ^ (b % 2 ? 0xa5 : 0xef);
    }
    out.push(String.fromCharCode(...part.subarray(0, n)));
  }
  return out.join("");
};

/** The newest link in a log, or in what was pasted. */
export function findLink(text: string): URLSearchParams | null {
  const link = text.match(LINK)?.at(-1) ?? readable(text).match(LINK)?.at(-1);
  return link ? new URLSearchParams(link.split("?")[1]) : null;
}

export interface Row { time: string; name: string; qualityLevel: number }
/** The list has no numbers, so a pull is known by its second and its place in it. Newest first goes in and comes out. */
export function readRows(rows: Row[], offset: number, sign: (name: string, at: number) => "won" | "lost" | "" = () => ""): PullRecord[] {
  const seen = new Map<string, number>();
  return rows.toReversed().flatMap((r): PullRecord[] => {
    const at = Date.parse(`${r.time.replace(" ", "T")}Z`) - offset * 3_600_000;
    if (!Number.isFinite(at)) return [];
    const place = seen.get(r.time) ?? 0;
    seen.set(r.time, place + 1);
    return [[`${Math.floor(at / 1000)}${String(place).padStart(3, "0")}`, at, r.name, r.qualityLevel, "", r.qualityLevel >= 5 ? sign(r.name, at) : ""]];
  }).reverse();
}

const TOO_OLD = "This link has run out. Open the Convene history in the game once more, then press the button again.";

export const history: Connection = {
  id: "wuthering-history",
  open: [SERVER, HOST],
  everyMinutes: 0,
  bytes: true,
  trail: "wuthering-waves",
  files: ".log",
  paste: "Or paste the link to your Convene history",
  async readFile(text, { pack, server, ask, list, pause }) {
    const link = findLink(text);
    if (!link) throw new Error("There is no link to your Convene history in it. Open the history in the game first, then pick the file again.");
    const part = (name: string) => link.get(name) ?? "";
    const there = REGIONS[part("svr_id")] ?? server;
    const offset = pack.servers.find((s) => s.id === there)?.utcOffset ?? 0;
    // Without the list of past banners, the names of the standard Resonators decide.
    const past = await list("tide-tracker-schedule.json", SCHEDULE, 1).then((t) => JSON.parse(t) as Schedule).catch((): Schedule => ({}));
    // The list may miss a rerun, so only a name it never had as a featured one counts as lost.
    const sign = (name: string, at: number) => (everFeatured(past, name) ? "won" : featuredOn(past, "CHARACTER", at).length ? "lost" : "");
    const pulls: Record<string, PullRecord[]> = {};
    for (const [banner, type] of Object.entries(BANNERS)) {
      await pause(400);
      const answer = JSON.parse(await ask({
        method: "POST", url: `https://${SERVER}/gacha/record/query`, headers: { "content-type": "application/json" },
        body: JSON.stringify({ playerId: part("player_id"), cardPoolId: part("resources_id"), cardPoolType: type, serverId: part("svr_id"), languageCode: "en", recordId: part("record_id") }),
      })) as { code?: number; message?: string; data?: Row[] | null };
      if (answer.code === -1) throw new Error(TOO_OLD);
      if (answer.code !== 0) throw new Error(`The Convene history answered with a problem (${answer.code}${answer.message ? `, ${answer.message}` : ""}).`);
      pulls[banner] = readRows(answer.data ?? [], offset, banner === "character" ? sign : undefined);
    }
    // A link that was cut short gets an answer too, only with nothing in it.
    if (!Object.values(pulls).some((rows) => rows.length)) throw new Error(`There is nothing in this history. ${TOO_OLD}`);
    return { pulls, ...(there !== server && { server: there }) };
  },
};
