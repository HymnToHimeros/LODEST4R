import { calendar, clockOf, gifts, mailIn, notes, onBanner, pictureOf, versionIn } from "../hoyo-board";
import { agree, board, gift, giftsIn, idOf, joins, kindOf, linkIn, mentioned, nameOf, pieces, running, short, span, tidy, under, type Found } from "../notices";
import type { Ask, Source } from "../source";
import { slug } from "../words";

// What goes on in Zenless Zone Zero. Its notice after an update lists all events of the version, and each gets a notice of its own once it begins.
// How much they give isn't in the game's tables: it stands in the notices' words, and for Polychromes in the calendar of its website. What else they give, without amounts, is in the fan wiki.

const BOARD = "https://sg-announcement-api.hoyoverse.com/common/nap_global/announcement/api/getAnnList", TEXTS = "https://sg-announcement-static.hoyoverse.com/common/nap_global/announcement/api/getAnnContent";
const WHO = "?game=nap&game_biz=nap_global&bundle_id=nap_global&region=prod_gf_eu&lang=en&platform=pc&level=60&uid=100000000";
const FROM = board("Zenless Zone Zero's notice board", `${BOARD}${WHO}`), G = "zenless" as const;
const WIKI = "https://zenless-zone-zero.fandom.com/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&redirects=1&titles=";

const HEADING = /^(event duration|requirements|event rewards|event details|gameplay details|permanent event details|availability|\[survey duration\]|\[survey completion reward\])$()/i;

/** Which things an event gives, by the wiki's page about it: {{Card List|Polychrome; Boopon; Denny}}. */
async function cards(ask: Ask, names: string[]): Promise<Map<string, string[]>> {
  try {
    const got = JSON.parse(await ask(WIKI + encodeURIComponent(names.map((n) => n.replace(/[[\]{}|#<>]/g, "")).join("|")))) as { query?: { pages?: { title: string; revisions?: { slots?: { main?: { content?: string } } }[] }[] } };
    return new Map((got.query?.pages ?? []).map((p) => {
      const list = /\{\{Card List\|([^}]+)\}\}/.exec(p.revisions?.[0]?.slots?.main?.content ?? "")?.[1] ?? "";
      return [slug(p.title), list.split(";").map((x) => x.trim().replace(/^Title\*/, "").split(/[*~|]/)[0]!.trim()).filter((x) => x && x !== "Title")];
    }));
  } catch { return new Map(); }
}

export async function read(ask: Ask, now: number): Promise<Found[]> {
  const [all, cal] = await Promise.all([notes(ask, FROM.url, TEXTS + WHO), calendar(ask, "zenless")]);
  const news = all.find((n) => /^version [\d.]+ .*update (?:announcement|details)/i.test(n.title));
  if (!news) throw new Error("The notice about the running version is missing.");
  const v = versionIn(news), clock = clockOf(cal), known = new Map((cal.events ?? []).map((e) => [slug(e.name), e]));
  const found: Found[] = [...mailIn(G, news, v)], events = new Map<string, Found>();

  // The list after the update: "7. New Events" and "8. New Gameplay", with "• Name" above each and "Event Duration: ..." below it.
  let part = "", block: string[] = [];
  const blocks: string[][] = [];
  for (const l of news.lines) {
    if (/^\d+\. [A-Z]/.test(l)) { part = l; block = []; } else if (/new events|new gameplay/i.test(part) && /^• [^.]{2,70}$/.test(l)) blocks.push((block = [l.slice(2)])); else block.push(l);
  }
  for (const [head, ...lines] of blocks) {
    const time = lines.filter((l) => /^event duration:/i.test(l)).map((l) => l.replace(/^[^:]+: ?/, "")), name = nameOf(head!), { named, ...when } = span(time, v), text = lines.join(" ");
    if (time.length) events.set(slug(name), tidy({ id: idOf(name, { ...when, named }), name, kind: kindOf(name, text), ...when, how: short(lines.filter((l) => !/^(?:event duration|requirements):/i.test(l))), needs: short(lines.filter((l) => /^requirements:/i.test(l)).map((l) => l.replace(/^[^:]+: ?/, "")), 200), gives: agree(giftsIn(G, text), joins(text), mentioned(G, text)), version: v.name, sure: "exact" as const }));
  }
  for (const n of all) {
    if (n === news || !n.lines.length) continue;
    if (/limited-time channels/i.test(n.title)) {
      // "“Final Act's Nocturne” Signal Search Details", a picture, perhaps a time of its own, and a sentence that names who is on it.
      const heads = n.lines.flatMap((l, i) => (/ Signal Search Details$/.test(l) ? [i] : [])), whole = n.lines.find((l) => /period is as follows/i.test(l));
      for (const [k, i] of heads.entries()) {
        const mine = n.lines.slice(i + 1, heads[k + 1] ?? i + 5), time = mine.find((l) => /^event duration/i.test(l)) ?? whole;
        const up = [...mine.filter((l) => /reception rate/i.test(l)).join(" ").matchAll(/S-Rank (?:Agent|W-Engine)s? (.+?) \(/g)].map((m) => m[1]!), name = nameOf(n.lines[i]!.replace(/ Signal Search Details$/, ""));
        if (!time || !up.length) continue;
        const { named, ...when } = span([time], v);
        found.push(tidy({ id: idOf(name, { ...when, named }), name, kind: "banner" as const, ...when, up, picture: n.picture, version: v.name, sure: "exact" as const }));
      }
      continue;
    }
    const p = pieces(n.lines, HEADING), survey = /survey/i.test(n.title), pass = /city fund/i.test(n.title), time = under(p, /duration/);
    if (!time.length || !/event details|survey|city fund/i.test(n.title)) continue;
    const name = survey ? "Player survey" : pass ? "New Eridu City Fund" : nameOf(n.title.replace(/ Event Details$/i, "")), { named, ...when } = span(time.slice(0, 1), v), text = n.lines.join(" "), details = [...under(p, /^event details|gameplay details/)], had = events.get(slug(name));
    const kind = survey ? "web" : pass ? "pass" : /purchasing Monochromes/i.test(text) ? "shop" : kindOf(name, text);
    events.set(slug(name), tidy({
      ...had, id: idOf(name, { ...when, named }), name, kind, ...when, how: survey ? "Answer a few questions about the game." : short(details.length ? details : p.get("")!) ?? had?.how, needs: short(under(p, /requirements/), 200) ?? had?.needs,
      gives: kind === "pass" || kind === "shop" ? undefined : agree(giftsIn(G, [...details, ...under(p, /completion reward/)].join(" ")), joins(details.join(" ")), had?.gives), picture: n.picture, link: kind === "web" ? linkIn(n.html) : undefined, version: v.name, sure: "exact" as const,
    }));
  }
  const wiki = await cards(ask, [...events.values()].filter((e) => e.kind === "event" || e.kind === "login").map((e) => e.name));
  for (const [key, e] of events) {
    const c = known.get(key), things = e.kind === "pass" || e.kind === "shop" ? [] : wiki.get(key) ?? [];
    known.delete(key);
    found.push(tidy({ ...e, gives: agree(e.gives, c && gifts(G, c), things.map((t) => gift(G, t, 0))), picture: e.picture ?? pictureOf(c) }));
  }
  for (const e of known.values()) {
    const from = clock(e.start_time), name = nameOf(e.name);
    if (from) found.push(tidy({ id: idOf(name, { from }), name, kind: "event" as const, from, until: clock(e.end_time), gives: agree(gifts(G, e)), picture: pictureOf(e), version: v.name, sure: "exact" as const }));
  }
  for (const c of cal.challenges ?? []) {
    const from = clock(c.start_time), until = clock(c.end_time);
    if (from && until) found.push({ id: idOf(c.name, { from }), name: c.name, kind: "challenge", from, until, sure: "exact" });
  }
  const banners = found.filter((f) => f.kind === "banner");
  for (const b of cal.banners ?? []) {
    const { up, also } = onBanner(b), from = clock(b.start_time);
    for (const f of banners) if (also.length && f.up?.some((x) => up.includes(x))) f.also = also;
    const rest = up.filter((x) => !banners.some((f) => f.up?.includes(x)));
    if (rest.length && from) found.push(tidy({ id: idOf(rest.join(" "), { from }), name: rest.join(", "), kind: "banner" as const, from, until: clock(b.end_time), up: rest, also, version: b.version, sure: "exact" as const }));
  }
  return found.filter(running(now));
}

const source: Source = {
  id: "events-zenless", game: G, from: FROM, everyHours: 3, rank: 20,
  read: async (ask, now) => ({ happenings: await read(ask, now) }),
};
export default source;
