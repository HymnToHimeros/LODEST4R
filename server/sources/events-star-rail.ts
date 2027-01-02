import { calendar, clockOf, gifts, mailIn, notes, onBanner, pictureOf, versionIn } from "../hoyo-board";
import { agree, board, giftsIn, idOf, kindOf, linkIn, mentioned, momentsIn, nameOf, running, short, span, tablesOf, tidy, type Found } from "../notices";
import type { Ask, Source } from "../source";
import { slug } from "../words";

// What goes on in Honkai: Star Rail. Its notice after an update lists all events of the version, also those that come later. Its website's calendar and its own tables say how much they give.

const BOARD = "https://sg-hkrpg-api.hoyoverse.com/common/hkrpg_global/announcement/api/getAnnList", TEXTS = "https://sg-hkrpg-api-static.hoyoverse.com/common/hkrpg_global/announcement/api/getAnnContent";
const WHO = "?game=hkrpg&game_biz=hkrpg_global&bundle_id=hkrpg_global&region=prod_official_eur&lang=en&platform=pc&level=60&uid=100000000";
const FROM = board("Star Rail's notice board", `${BOARD}${WHO}`), G = "star-rail" as const;

/** The names of the modes in the calendar. */
const MODES: Record<string, string> = { ChallengeTypeBoss: "Apocalyptic Shadow", ChallengeTypeStory: "Pure Fiction", ChallengeTypeChasm: "Memory of Chaos", ChallengeTypePeak: "Anomaly Arbitration" };
/** "Ellen (Destruction: Ice)" is Ellen. */
const who = (l: string) => l.replace(/ \([^)]*\)$/, "");

/** The warps of a notice. Each begins with a sentence about it, and a small table follows: when, who, and who else. */
function warps(lines: string[], picture: string | undefined, v: Parameters<typeof span>[1]): Found[] {
  return lines.flatMap((l, i) => {
    const name = /^During the "(.+?)" (?:Character|Light Cone)/.exec(l)?.[1], at = lines.findIndex((x, n) => n > i && n < i + 8 && momentsIn(x).length);
    if (!name || at < 0) return [];
    const { named, ...when } = span([lines[at]!], v), names: string[] = [];
    for (let n = at + 1; n < lines.length && / \([^)]+\)$/.test(lines[n]!); n++) names.push(who(lines[n]!));
    // In the sentence the rare ones stand before the 4-stars.
    const rare = l.split(/4-star/)[0]!, up = names.filter((x) => rare.includes(x));
    return up.length ? [tidy({ id: idOf(name, { ...when, named }), name: name.replace(/^Brilliant Fixation: /, ""), kind: "banner" as const, ...when, up, also: names.filter((x) => !up.includes(x)), picture, version: v.name, sure: "exact" as const })] : [];
  });
}

export async function read(ask: Ask, now: number): Promise<Found[]> {
  const [all, cal, tables] = await Promise.all([notes(ask, FROM.url, TEXTS + WHO), calendar(ask, "starrail"), tablesOf(ask, G)]);
  const news = all.find((n) => /^version [\d.]+ .*update details/i.test(n.title));
  if (!news) throw new Error("The notice about the running version is missing.");
  const v = versionIn(news), clock = clockOf(cal), known = new Map((cal.events ?? []).map((e) => [slug(e.name), e]));
  const found: Found[] = [...mailIn(G, news, v)];

  // "6. New Events" up to "7. ...", with "■ Name" above each.
  const from = news.lines.findIndex((l) => /^\d+\. New Events/i.test(l)), to = news.lines.findIndex((l, i) => i > from && /^\d+\. \D/.test(l));
  const blocks: string[][] = [];
  for (const l of from < 0 ? [] : news.lines.slice(from + 1, to < 0 ? undefined : to)) /^■/.test(l) ? blocks.push([l]) : blocks.at(-1)?.push(l);
  for (const [head, ...lines] of blocks) {
    const field = (is: RegExp) => lines.filter((l) => is.test(l)).map((l) => l.replace(/^[^:]+: ?/, ""));
    const name = nameOf(head!.replace(/^■ ?/, "")), { named, ...when } = span(field(/^event period/i), v), text = lines.join(" ");
    // An event inside a story stands in the calendar under the story's name.
    const names = [name, ...[...text.matchAll(/"([^"]+?)[.,]?"/g)].map((m) => m[1]!)].map(slug), e = names.map((x) => known.get(x)).find(Boolean), t = names.map((x) => tables.get(x)).find(Boolean);
    if (e) known.delete(slug(e.name));
    const about = lines.filter((l) => !/^(?:event period|requirement)/i.test(l));
    const own = all.find((n) => n !== news && n.picture && (n.title + n.lines.slice(0, 40).join(" ")).includes(name)), picture = own?.picture, kind = kindOf(name, text);
    found.push(tidy({
      id: idOf(name, { ...when, named }), name, kind, ...when, how: short(about), needs: short(field(/^requirement/i), 200), picture: picture ?? pictureOf(e), link: kind === "web" && own ? linkIn(own.html) : undefined, version: v.name, sure: "exact" as const,
      gives: agree(giftsIn(G, about.join(" ")), e && gifts(G, e), t?.gives, mentioned(G, text)), tasks: t?.parts?.length || t?.steps ? t.id : undefined,
    }));
  }

  // The seasons of the modes that come back: a line with the mode and the season's name, and the two days below it.
  const season = new RegExp(`^(${Object.values(MODES).join("|")}): (.+)$`);
  news.lines.forEach((l, i) => {
    const [, mode, called] = season.exec(l) ?? [], when = mode && news.lines[i + 1] ? span([news.lines[i + 1]!], v) : undefined;
    if (mode && when?.from && when.until) found.push({ id: idOf(mode, when), name: mode, kind: "challenge", from: when.from, until: when.until, how: called!, sure: "exact" });
  });
  for (const c of cal.challenges ?? []) {
    const mode = MODES[c.type_name ?? ""], begins = clock(c.start_time);
    if (!mode || !begins) continue;
    const had = found.find((f) => f.id === idOf(mode, { from: begins })), gives = agree(gifts(G, c));
    if (had) had.gives = gives;
    else found.push(tidy({ id: idOf(mode, { from: begins }), name: mode, kind: "challenge" as const, from: begins, until: clock(c.end_time), how: c.name, gives, sure: "exact" as const }));
  }

  for (const n of all) {
    if (/event warp|warp details/i.test(n.title)) found.push(...warps(n.lines, n.picture, v));
    else if (/survey/i.test(n.title)) found.push(tidy({ id: "survey", name: "Player survey", kind: "web" as const, stays: true as const, how: "Answer a few questions about the game.", gives: giftsIn(G, n.title), picture: n.picture, sure: "exact" as const }));
    else if (/"nameless honor"/i.test(n.title)) {
      const at = n.lines.findIndex((l) => /^start date|^event period/i.test(l)), { named, ...when } = span(n.lines.slice(at + 1, at + 2), v), needs = n.lines.findIndex((l) => /^participation requirement/i.test(l));
      found.push(tidy({ id: idOf("Nameless Honor", { ...when, named }), name: "Nameless Honor", kind: "pass" as const, ...when, how: short(n.lines.slice(0, at), 280), needs: needs < 0 ? undefined : short([n.lines[needs + 1]!], 200), picture: n.picture, version: v.name, sure: "exact" as const }));
    }
  }
  const banners = found.filter((f) => f.kind === "banner");
  for (const b of cal.banners ?? []) {
    const { up, also } = onBanner(b), begins = clock(b.start_time), rest = up.filter((x) => !banners.some((f) => f.up?.includes(x)));
    if (rest.length && begins) found.push(tidy({ id: idOf(rest.join(" "), { from: begins }), name: rest.join(", "), kind: "banner" as const, from: begins, until: clock(b.end_time), up: rest, also, version: b.version, sure: "exact" as const }));
  }
  for (const e of known.values()) {
    const begins = clock(e.start_time), name = nameOf(e.name), t = tables.get(slug(name));
    if (begins) found.push(tidy({ id: idOf(name, { from: begins }), name, kind: "event" as const, from: begins, until: clock(e.end_time), how: short([e.description ?? ""]), picture: pictureOf(e), gives: agree(gifts(G, e), t?.gives), tasks: t?.parts?.length || t?.steps ? t.id : undefined, version: v.name, sure: "exact" as const }));
  }
  return found.filter(running(now));
}

const source: Source = {
  id: "events-star-rail", game: G, from: FROM, everyHours: 3, rank: 20,
  read: async (ask, now) => ({ happenings: await read(ask, now) }),
};
export default source;
