import { calendar, clockOf, gifts, mailIn, notes, onBanner, pictureOf, versionIn, type Note } from "../hoyo-board";
import { agree, board, everywhere, giftsIn, idOf, joins, kindOf, linkIn, mentioned, momentsIn, nameOf, pieces, running, short, span, tablesOf, tidy, under, type Found, type Version } from "../notices";
import type { Ask, Source } from "../source";
import { slug } from "../words";

// What goes on in Genshin Impact: the game's own notice board says when and what for, its website's calendar and its own tables say how much.

const BOARD = "https://sg-hk4e-api.hoyoverse.com/common/hk4e_global/announcement/api/getAnnList", TEXTS = "https://sg-hk4e-api-static.hoyoverse.com/common/hk4e_global/announcement/api/getAnnContent";
const WHO = "?game=hk4e&game_biz=hk4e_global&bundle_id=hk4e_global&region=os_euro&lang=en&platform=pc&level=60&uid=100000000";
const FROM = board("Genshin Impact's notice board", `${BOARD}${WHO}`), G = "genshin" as const;

/** "“Clamor Within” Nicole (Pyro)" is Nicole. */
const who = (l: string) => l.replace(/^["“][^"”]+["”] /, "").replace(/ \([^)]*\)$/, "");

function banner(n: Note, v: Version): Found | undefined {
  const at = n.lines.findIndex((l) => /^(?:event wish duration)/i.test(l)), stop = n.lines.findIndex((l, i) => i > at && l.startsWith("●"));
  if (at < 0 || stop < 0) return undefined;
  const head = n.lines.slice(at + 1, stop), last = head.findLastIndex((l) => momentsIn(l).length), { named, ...when } = span([head.slice(0, last + 1).join(" ")], v);
  const names = head.slice(last + 1).map(who), rare = n.lines[stop]!, up = names.filter((x) => rare.includes(x)), name = nameOf(n.short.replace(/^Event Wish /, ""));
  return tidy({ id: idOf(name, { ...when, named }), name, kind: "banner" as const, ...when, up, also: names.filter((x) => !up.includes(x)), picture: n.picture, version: v.name, sure: "exact" as const });
}

export async function read(ask: Ask, now: number): Promise<Found[]> {
  const [all, cal, tables] = await Promise.all([notes(ask, FROM.url, TEXTS + WHO), calendar(ask, "genshin"), tablesOf(ask, G)]);
  const news = all.find((n) => /^version [\d.]+ .*update details/i.test(n.title));
  if (!news) throw new Error("The notice about the running version is missing.");
  // The notice hangs until the next update begins, by Beijing's clock.
  const v = versionIn(news, momentsIn(`${news.until} (UTC+8)`)[0]), clock = clockOf(cal), known = new Map((cal.events ?? []).map((e) => [slug(e.name), e]));
  const found: Found[] = [...mailIn(G, news, v)];
  for (const n of all) {
    if (n === news || !n.lines.length) continue;
    if (/^event wish/i.test(n.short)) { const b = banner(n, v); if (b) found.push(b); continue; }
    const p = pieces(n.lines, /^〓(.+?)〓(.*)$/), time = under(p, /duration|survey period|quest start time/), text = n.lines.join(" ");
    const survey = /survey/i.test(n.title);
    if (!time.length || (n.label === "Game" && !survey)) continue;
    const name = nameOf(survey ? n.title : /^"Genius Invokation TCG" (.+)$/.exec(n.title)?.[1] ?? n.short.replace(/ Is Now Open!$/i, "")), { named, ...when } = span(time, v), e = known.get(slug(name)), t = tables.get(slug(name));
    known.delete(slug(name));
    const kind = survey ? "web" : name === "Stygian Onslaught" ? "challenge" : /battle pass/i.test(text) && /gnostic/i.test(text) ? "pass" : /^wonderland treasures/i.test(name) ? "shop" : kindOf(name, text);
    const said = [...(p.get("") ?? []), ...under(p, /reward/), ...under(p, /details/)].filter((l) => /receive|obtain|reward|claim|×/i.test(l) && !/purchas|price|cost/i.test(l)).join(" ");
    found.push(tidy({
      id: idOf(name, { ...when, named }), name, kind, ...when, picture: n.picture, link: kind === "web" ? linkIn(n.html) : undefined, version: v.name, sure: "exact" as const,
      how: short(under(p, /details|description/).length ? under(p, /details|description/) : p.get("")!), needs: short(under(p, /eligibility|criteria/), 200),
      gives: kind === "pass" || kind === "shop" ? undefined : agree(giftsIn(G, said), joins(text), e && gifts(G, e), e?.rewards?.length ? t?.gives?.filter((g) => e.rewards!.some((r) => r.name === g.name)) : t?.gives, mentioned(G, said)),
      tasks: t?.parts?.length || t?.steps ? t.id : undefined,
    }));
  }
  // What only the calendar knows, as long as it knows when.
  for (const e of known.values()) {
    const from = clock(e.start_time), name = nameOf(e.name), t = tables.get(slug(name));
    if (from) found.push(tidy({ id: idOf(name, { from }), name, kind: "event" as const, from, until: clock(e.end_time), how: short([e.description?.replace(/\\n/g, " ") ?? ""]), picture: pictureOf(e), gives: agree(gifts(G, e), t?.gives), tasks: t?.parts?.length || t?.steps ? t.id : undefined, version: v.name, sure: "exact" as const }));
  }
  for (const c of cal.challenges ?? []) {
    const from = clock(c.start_time), name = c.type_name === "ActTypeTower" ? "Spiral Abyss" : c.name;
    if (from) found.push(tidy({ id: idOf(name, { from }), name, kind: "challenge" as const, from, until: clock(c.end_time), how: name === c.name ? undefined : c.name, gives: agree(gifts(G, c)), version: v.name, sure: "exact" as const }));
  }
  const banners = found.filter((f) => f.kind === "banner");
  for (const b of cal.banners ?? []) {
    const { up, also } = onBanner(b);
    if (up.length && b.start_time && !banners.some((f) => up.every((x) => f.up?.includes(x)))) found.push(tidy({ id: idOf(up.join(" "), { from: everywhere(b.start_time * 1000) }), name: up.join(", "), kind: "banner" as const, from: clock(b.start_time), until: clock(b.end_time), up, also, version: b.version, sure: "exact" as const }));
  }
  return found.filter(running(now));
}

const source: Source = {
  id: "events-genshin", game: G, from: FROM, everyHours: 3, rank: 20,
  read: async (ask, now) => ({ happenings: await read(ask, now) }),
};
export default source;
