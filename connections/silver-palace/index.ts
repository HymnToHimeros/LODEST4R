import { lab } from "./lab";
import type { Connection } from "../../app/core/connection";
import type { PullRecord } from "../../app/core/types";

// Reads the files of two free tools that save the Revelation history of Silver Palace: silver-palace-exporter and silverpalace-toolkit (both MIT).
// They write the same records in two different wrappings. LODEST4R never fetches the history itself.

const BANNERS: Record<string, string> = { "2001": "character", "3001": "motive", "1001": "standard", "1002": "standard-motive", "4001": "beginner" };
interface Row { date: string; item_name: string; level: number }
interface Pool { pool_id?: number | string; records?: Row[] }

/** Both wrappings, in their older and newer form. */
function pools(file: Pool & { game?: string; pools?: Pool[]; banners?: Record<string, Pool> }): [string, Row[]][] {
  if (!file || !/^silver[-_]palace$/.test(file.game ?? "")) throw new Error("This doesn't look like a file from silver-palace-exporter or silverpalace-toolkit.");
  const all = file.banners ? Object.entries(file.banners).map(([id, p]): [string, Row[]] => [id, p.records ?? []]) : (file.pools ?? [file]).map((p): [string, Row[]] => [String(p.pool_id), p.records ?? []]);
  return all.filter(([id]) => BANNERS[id]);
}

/** Their code for how rare something is: 0 ordinary, 1 and 2 purple, 3 and 4 gold. 2 and 4 are the featured ones. */
const rarity = (level: number) => (level >= 3 ? 5 : level >= 1 ? 4 : 3);

/** The history has no numbers, so a pull is known by its second and its place in it. Newest first goes in and comes out. */
export function readRows(rows: Row[], offset: number, limited: boolean): PullRecord[] {
  const seen = new Map<string, number>();
  return rows.toReversed().flatMap((r): PullRecord[] => {
    const at = Date.parse(`${r.date.replace(" ", "T")}Z`) - offset * 3_600_000;
    if (!Number.isFinite(at)) return [];
    const place = seen.get(r.date) ?? 0;
    seen.set(r.date, place + 1);
    return [[`${Math.floor(at / 1000)}${String(place).padStart(3, "0")}`, at, r.item_name, rarity(r.level), "", limited && r.level >= 3 ? (r.level === 4 ? "won" : "lost") : ""]];
  }).reverse();
}

const file: Connection = {
  id: "silver-palace-file",
  everyMinutes: 0,
  readFile(text, { pack, server }) {
    const offset = pack.servers.find((s) => s.id === server)?.utcOffset ?? 0;
    const found = pools(JSON.parse(text));
    if (!found.some(([, rows]) => rows.length)) throw new Error("There are no Revelations in this file.");
    return { pulls: Object.fromEntries(found.map(([id, rows]) => [BANNERS[id]!, readRows(rows, offset, id === "2001" || id === "3001")])) };
  },
};
export default [file, ...lab];
