import { LinkOver, OtherAccount, type Connection, type Job } from "../../app/core/connection";
import type { GamePack, PullRecord } from "../../app/core/types";
import { site as genshin } from "./genshin";
import { trouble, type Answer, type Site } from "./site";
import { site as starRail } from "./star-rail";
import { site as zenless } from "./zenless";

// The pull history of the three HoYoverse games, by the link the game saves when the person opens the history in it.
// The addresses, numbers and answers follow Starward (MIT, Copyright (c) 2022 Scighost) and genshin.py (MIT, Copyright (c) 2021 sadru),
// where the link lies and what Zenless wants to be asked follow wishtory (https://github.com/pylxyr/wishtory, MIT). Read on 29 December 2026.
// It also takes files in the format trackers share, UIGF 4 (https://uigf.org), and its forerunners UIGF 2 and 3 and SRGF.

interface Row { id: string; uid?: string; time: string; name?: string; rank_type?: string; gacha_type?: string }
interface Page { list?: Row[] | null; region?: string }
interface Way {
  id: string;
  site: Site;
  /** Where the shell looks for the link. */
  trail: string;
  host: string;
  folder: string;
  /** HoYoverse's numbers for the banners in the game file. */
  banners: Record<string, string>;
  /** Kept in a list of its own. */
  collab?: string[];
  /** What the game is called in a shared file, and other numbers that belong to the same banner. */
  file: string;
  also?: Record<string, string>;
  /** What has to be added to the stars in the list to get those in the game file. */
  lift?: number;
  /** What a question about a banner has to say, where the number alone isn't enough. */
  asks?(type: string): Record<string, string>;
  /** Reruns, by the banner their pulls could be mistaken for. HoYoverse may not answer for them. */
  reruns?: Record<string, string>;
  /** The way through HoYoLAB there was before version 1.5.1. */
  before: { id: string; part?: string };
}

/** The links in a text, newest first, as what they carry behind the question mark. */
export const findKeys = (text: string, biz: string): URLSearchParams[] => {
  const all = [...text.matchAll(/https:\/\/[^\s"'<>]+/g)].flatMap(([link]) => {
    const q = new URLSearchParams(link.split("?")[1]?.split("#")[0] ?? "");
    return q.get("authkey") && q.get("game_biz") === biz ? [q] : [];
  });
  return [...new Map(all.map((q) => [q.get("authkey")!, q])).values()];
};

const dead = (a: Answer<unknown>) => a.retcode === -100 || a.retcode === -101 || /auth ?key|base64/i.test(a.message ?? "");
const TOO_FAST = -110;

function toRecord(r: Row, offset: number, lift: number): PullRecord {
  // Times are on the game server's own clock.
  return [r.id, Date.parse(`${r.time.replace(" ", "T")}Z`) - offset * 3_600_000, r.name!, Number(r.rank_type) + lift];
}

interface Shared { info?: { uid?: string | number; region_time_zone?: number }; list?: Row[] }
type Part = { uid?: string | number; timezone?: number; list?: Row[] };

/** A file another tracker wrote. */
function readShared(text: string, way: Way, { uid, pack, server }: Pick<Job, "uid" | "pack" | "server">) {
  let file: Shared & Record<string, unknown>;
  try { file = JSON.parse(text) as typeof file; } catch { throw new Error("That file can't be read."); }
  const parts: Part[] = Array.isArray(file[way.file]) ? (file[way.file] as Part[]) : Array.isArray(file.list) && file.info ? [{ uid: file.info.uid, timezone: file.info.region_time_zone, list: file.list }] : [];
  if (!parts.length) throw new Error(`There is no ${way.site.name} history in that file. LODEST4R takes files in the UIGF format, which many trackers can export.`);
  const part = uid ? parts.find((p) => String(p.uid) === uid) : parts.length === 1 ? parts[0] : undefined;
  if (!part) throw new Error(uid ? `That file is for the account with UID ${parts.map((p) => p.uid).join(", ")}, not for ${uid}. Nothing was changed.` : "That file holds several accounts. Type in your UID next to the game's name first.");
  const offset = part.timezone ?? pack.servers.find((s) => s.id === server)?.utcOffset ?? 0;
  const byType = new Map(Object.entries(way.banners).map(([banner, type]) => [type, banner]));
  const rows = (part.list ?? []).flatMap((r) => { const banner = byType.get(way.also?.[r.gacha_type ?? ""] ?? r.gacha_type ?? ""); return banner ? [{ banner, r }] : []; });
  if (!rows.length) throw new Error("There is nothing in that file for the banners LODEST4R knows.");
  if (rows.some(({ r }) => !r.name || !Number(r.rank_type) || !r.id || !Number.isFinite(Date.parse(`${r.time?.replace(" ", "T")}Z`)))) throw new Error("That file leaves out names or stars, so it can't be used. Export it with names in it. Nothing was changed.");
  const pulls: Record<string, PullRecord[]> = {};
  for (const { banner, r } of rows) (pulls[banner] ??= []).push(toRecord(r, offset, way.lift ?? 0));
  for (const list of Object.values(pulls)) list.sort((a, b) => b[0].length - a[0].length || (a[0] < b[0] ? 1 : -1));
  return { pulls, ...(part.uid && { who: { uid: String(part.uid) } }) };
}

const words = (pack: GamePack) => `${pack.pullWords[0]} history`;

export const historyBy = (way: Way): Connection => ({
  id: way.id,
  open: [way.host],
  everyMinutes: Infinity,
  trail: way.trail,
  replaces: { ...way.before, browser: "hoyolab" },
  paste: "Or paste the link, if you have it",
  async readFile(text, job) {
    const { pack, server, uid, ask, pause, newest, memo } = job;
    if (text.trimStart().startsWith("{")) return readShared(text, way, job);
    const keys = findKeys(text, way.site.biz);
    if (!keys.length) throw new Error(`There is no link to a ${pack.shortName ?? pack.name} ${words(pack)} in it.`);

    const page = async (q: URLSearchParams, banner: string, end: string): Promise<Answer<Page>> => {
      const type = way.banners[banner]!;
      const same = Object.fromEntries(["authkey", "game_biz", "region", "authkey_ver", "sign_type", "auth_appid"].flatMap((k) => (q.get(k) ? [[k, q.get(k)!]] : [])));
      const all = new URLSearchParams({ authkey_ver: "1", sign_type: "2", auth_appid: "webview_gacha", ...same, lang: "en", ...(way.asks?.(type) ?? { gacha_type: type }), size: "20", end_id: end });
      for (let turn = 1; ; turn++) {
        await pause(300 * turn * turn);
        const said = await ask({ method: "GET", url: `https://${way.host}/${way.folder}/api/${way.collab?.includes(banner) ? "getLdGachaLog" : "getGachaLog"}?${all}`, headers: {} });
        let answer: Answer<Page>;
        try { answer = JSON.parse(said) as Answer<Page>; } catch { throw new Error("HoYoverse's history sent something unreadable. It may be down for maintenance."); }
        if (answer.retcode === TOO_FAST && turn < 6) continue;
        if (answer.retcode !== 0 && !dead(answer) && way.reruns?.[banner]) return { retcode: 0 };
        if (answer.retcode !== 0 && !dead(answer)) throw trouble(answer.retcode, answer.message);
        return answer;
      }
    };

    // The game leaves older links lying around, so the first one that still works counts.
    let other = "";
    // What was found out about each is remembered while LODEST4R runs, so nobody is asked about a dead one again and again.
    const about = (q: URLSearchParams) => memo.get(`link ${q.get("authkey")}`), note = (q: URLSearchParams, what: string) => memo.set(`link ${q.get("authkey")}`, what);
    for (const key of keys.toSorted((a, b) => Number(about(b) === "good") - Number(about(a) === "good"))) {
      const known = about(key);
      if (known === "over") continue;
      if (known && known !== "good" && uid && known !== uid) { other = known; continue; }
      const pulls: Record<string, PullRecord[]> = {};
      let there: string | undefined, mine: string | undefined, over = false;
      for (const banner of Object.keys(way.banners)) {
        const known = newest(banner);
        const rows: Row[] = [];
        let end = "0";
        // 1,000 pages are 20,000 pulls. It only stops an endless loop.
        for (let n = 0; n < 1000; n++) {
          const answer = await page(key, banner, end);
          if (dead(answer)) { note(key, "over"); over = true; break; }
          const list = answer.data?.list ?? [];
          there ??= Object.keys(way.site.regions).find((id) => way.site.regions[id] === (answer.data?.region || key.get("region")));
          mine ??= list[0]?.uid;
          if (mine && uid && mine !== uid) { note(key, mine); other = mine; over = true; break; }
          const old = known === undefined ? -1 : list.findIndex((r) => r.id === known);
          rows.push(...(old < 0 ? list : list.slice(0, old)));
          if (list.length < 20 || old >= 0) break;
          end = list.at(-1)!.id;
        }
        if (over) break;
        const offset = pack.servers.find((s) => s.id === (there ?? server))?.utcOffset ?? 0;
        pulls[banner] = rows.map((r) => toRecord(r, offset, way.lift ?? 0));
      }
      if (over) continue;
      note(key, "good");
      // Told about the wrong banner, they would count there.
      for (const [rerun, first] of Object.entries(way.reruns ?? {})) if (pulls[rerun]?.some((r) => pulls[first]?.some((x) => x[0] === r[0]))) delete pulls[rerun];
      return { pulls, ...(mine && { who: { uid: mine } }), ...(there && there !== server && { server: there }) };
    }
    if (other) throw new OtherAccount(`The history that was opened last belongs to the account with UID ${other}, not to this one (${uid}). Nothing was changed. Open the history with this account, or change the UID next to the game's name.`, other);
    throw new LinkOver(`The link was found, but it has run out. It works for about a day. Open the ${words(pack)} in the game once more, and it is read by itself.`);
  },
});

export default [
  historyBy({
    id: "genshin-history", before: { id: "hoyolab-wishes", part: "hoyolab-account" }, site: genshin, trail: "genshin", host: "public-operation-hk4e-sg.hoyoverse.com", folder: "gacha_info", file: "hk4e",
    // 301 holds both character banners, though a pull on the second one says 400.
    banners: { character: "301", weapon: "302", chronicled: "500", standard: "200" }, also: { 400: "301" },
  }),
  historyBy({
    id: "star-rail-history", before: { id: "star-rail-warps", part: "hoyolab-account" }, site: starRail, trail: "star-rail", host: "public-operation-hkrpg-sg.hoyoverse.com", folder: "common/gacha_record", file: "hkrpg",
    banners: { character: "11", "light-cone": "12", stellar: "1", "fate-character": "21", "fate-light-cone": "22" }, collab: ["fate-character", "fate-light-cone"],
  }),
  historyBy({
    id: "zenless-history", before: { id: "zenless-searches" }, site: zenless, trail: "zenless", host: "public-operation-nap-sg.hoyoverse.com", folder: "common/gacha_record", file: "nap",
    // B, A and S are 2, 3 and 4 there, and 3, 4 and 5 here.
    banners: { exclusive: "2", "w-engine": "3", "exclusive-rescreening": "102", "w-engine-reverberation": "103", stable: "1", bangboo: "5" }, lift: 1,
    reruns: { "exclusive-rescreening": "exclusive", "w-engine-reverberation": "w-engine" },
    asks: (type): Record<string, string> => {
      const rerun: Record<string, string> = { 102: "2", 103: "3" };
      return rerun[type] ? { real_gacha_type: type, init_log_gacha_base_type: rerun[type]! } : { gacha_type: `${type}001`, real_gacha_type: type, init_log_gacha_type: `${type}001`, init_log_gacha_base_type: type };
    },
  }),
];
