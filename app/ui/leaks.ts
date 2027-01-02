import type { GameContent, LeakedVersion } from "../../design/screens/types";
import { daysUntil, duration } from "../core/calc";
import { isNewer } from "../core/pack";
import { said } from "../core/said";
import { visibleLeaks } from "../core/state";
import type { AppState, GamePack } from "../core/types";
import { comingUp } from "../core/versions";

// What is leaked about one game, put in order: the next version first, and within it who is new and what else is said.

const DAY = 86_400_000;
const OTHER = "";

/** A day as the page shows it: "27 January", and "in 26 days". */
export function dayOf(at: number, now: number) {
  const iso = new Date(at).toISOString().slice(0, 10), n = daysUntil(iso, now);
  return { iso, day: said(at, { day: "numeric", month: "long", timeZone: "UTC" }), left: n < 1 ? "today" : n === 1 ? "tomorrow" : `in ${n} days` };
}

/** The version that can be played now, by the calendar or by what the server has seen, whichever is newer. */
export function runningVersion(state: AppState, pack: GamePack, now: number): string {
  const told = state.live?.[pack.id]?.version?.[0]?.name ?? "";
  const planned = pack.versions?.list.filter((v) => v.from && Date.parse(`${v.from}T00:00:00Z`) <= now).at(-1)?.name ?? "";
  return isNewer(told, planned) ? told : planned;
}

export function leaksOf(state: AppState, pack: GamePack, now: number): Pick<GameContent, "leaks" | "leaksFrom"> {
  if (!state.settings.showLeaks) return { leaks: [] };
  const live = state.live?.[pack.id], running = runningVersion(state, pack, now);
  const all = visibleLeaks(state).filter((l) => l.packId === pack.id);
  const named = [...new Set([...(pack.versions?.list.map((v) => v.name) ?? []), ...all.map((l) => l.version).filter((v) => /^\d+\.\d+$/.test(v))])].sort((a, b) => (isNewer(a, b) ? 1 : -1));
  /** "after 7.3" becomes 7.4 as soon as anybody says that this is what comes next. */
  const versionOf = (v: string) => { const after = /^after (.+)$/.exec(v)?.[1]; return after ? named.find((n) => isNewer(n, after)) ?? v : v; };
  const moments = pack.versions ? comingUp(pack.versions, now, 3).filter((m) => m.what === "version") : [];
  const found = new Map<string, LeakedVersion>();
  for (const l of all) {
    const v = versionOf(l.version), next = v.startsWith("after ");
    // What has come out is no leak any more, however old the copy on this PC is.
    if (v !== OTHER && !next && running && !isNewer(v, running)) continue;
    const at = moments.find((m) => (next ? m.turn === 1 : m.version === v));
    const to = found.get(v) ?? { version: v === OTHER ? "No version named" : next ? "The next version" : `Version ${v}`, ...(at && { begins: { ...dayOf(at.at, now), sure: at.known ? "Announced" : "Rule of thumb" } }), people: [], items: [] };
    found.set(v, to);
    if (l.about) { to.people.push({ id: l.id, name: l.name, kind: l.kind, about: l.about, face: l.face, art: l.art }); continue; }
    const when = Date.parse(l.fetched), shown = l.pictures?.length ?? 0, count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
    to.items.push({
      id: l.id, name: l.name, kind: l.kind === "Leak" ? "Other" : l.kind, note: l.note, by: l.source, page: l.url,
      ...(when && { when: now - when < DAY ? `${duration(Math.max(0, now - when))} ago` : dayOf(when, now).day, ...(now - when < DAY && { fresh: true }) }),
      // Whoever wants no pictures from the web gets none from here either.
      ...(shown && state.settings.pictures && { pictures: l.pictures }),
      ...((l.videos || (l.total ?? shown) > shown) && { more: [(l.total ?? shown) > shown && count(l.total!, "picture"), l.videos && count(l.videos, "video")].filter(Boolean).join(" and ") }),
      ...(l.spoiler && { spoiler: true }), ...(l.plain && { plain: true }),
    });
  }
  const order = (v: string) => (v === OTHER ? 2 : v.startsWith("after ") ? 0 : 1);
  const leaks = [...found].sort(([a], [b]) => order(a) - order(b) || (isNewer(a, b) ? 1 : -1)).map(([, v]) => v);
  const from = live?.at ? `Read from the LODEST4R server ${now - live.at < 60_000 ? "just now" : `${duration(now - live.at)} ago`}. It gathers them from players who look into the test versions.` : "";
  return { leaks, leaksFrom: !state.settings.server ? `${from} The server is switched off in Settings, so nothing new comes in.`.trim() : from || "The LODEST4R server collects them, and it hasn't answered yet." };
}
