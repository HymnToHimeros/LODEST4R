import type { Gift } from "../../app/core/live";
import { agree, board, everywhere, giftsIn, idOf, inParts, kindOf, linkIn, mentioned, momentsIn, nameOf, order, pieces, rows, running, short, span, tablesOf, tidy, under, type Found, type Version } from "../notices";
import type { Ask, Source } from "../source";
import { FRESH, slug } from "../words";

// What goes on in Wuthering Waves. Its board hangs up one notice for each event that runs, and its patch notes list every event of the version, also those that come later.
// Who can be pulled stands only in the news of the official website.

const LIST = "https://aki-gm-resources-back.aki-game.net/gamenotice/G153/6eb2a235b30d05efd77bedb5cf60999e/notice.json";
const NEWS = "https://hw-media-cdn-mingchao.kurogame.com/akiwebsite/website2.0/json/G152/en";
const FROM = board("Wuthering Waves' notice board", LIST), G = "wuthering-waves" as const;

interface Sheet { id: string; tabTitle: { en?: string }; contentPrefix: string[]; startTimeMs: number; endTimeMs: number }
interface Text { textContent?: string; banner?: string }

/** Notices that aren't about anything to do. */
const SKIP = /patch notes|known issue|policy|community information|bundle|limited-time offer|outfit|top-?up|system version|fix schedule|pioneer experience|download|maintenance/i;
const HEADING = /^✦([^✦:]+)✦(.*)$/;

/** "[Name] Kind of Event", "The "Name" web event is live now!" */
function called(title: string): { name: string; kind: string } {
  const t = title.replace(/\s+/g, " ").trim(), [, name, kind] = /^\[(.+?)\] ?(.*)$/.exec(t) ?? /^(?:The )?["“](.+?)["”] (.+)$/.exec(t) ?? [];
  return name ? { name, kind: kind! } : { name: nameOf(t.replace(/^Wuthering Waves /, "").replace(/ (?:is )?(?:now )?live(?: now)?!?$/i, "")), kind: "" };
}
const sortOf = (name: string, kind: string, text: string): Found["kind"] => (/endstate matrix|challenge cycle/i.test(`${name} ${kind}`) ? "challenge" : /login event/i.test(kind) ? "login" : /content submission/i.test(name) ? "web" : kindOf(name, `${kind}. ${text}`));

/** The events as the patch notes list them: "[Name] Kind", a few words, and when. */
function announced(lines: string[], v: Version): Found[] {
  const found: Found[] = [];
  let at: { name: string; kind: string; lines: string[] } | undefined;
  const done = () => {
    if (!at) return;
    const when = at.lines.filter((l) => /^✦Duration/i.test(l)).map((l) => l.replace(/^✦[^:]+: ?/, "")), { named, ...runs } = span(when, v), about = at.lines.filter((l) => !/^✦/.test(l));
    if (when.length) found.push(tidy({ id: idOf(at.name, { ...runs, named }), name: at.name, kind: sortOf(at.name, at.kind, about.join(" ")), ...runs, how: short(about), version: v.name, sure: "exact" as const }));
  };
  for (const l of lines) {
    const [, name, kind] = /^\[(.+?)\] (.*event.*)$/i.exec(l) ?? [];
    if (name) { done(); at = { name, kind: kind!, lines: [] }; } else at?.lines.push(l);
  }
  done();
  return found;
}

/** What waits in the mail after the update. */
const mail = (lines: string[], v: Version): Found[] => lines.slice(0, 12).flatMap((l) => {
  const [, what, gives] = /^✦([\w ]*Compensation):? (.*[×x]\d.*)$/.exec(l) ?? [], name = `Version ${v.name}: ${what}`;
  return what ? [{ id: idOf(name, {}), name, kind: "gift" as const, from: v.from!, until: v.until!, how: "Waits in the game's mail.", gives: giftsIn(G, gives!), version: v.name!, sure: "exact" as const }] : [];
});

const people = (list: string) => list.split(/,? and |, /).map((x) => x.trim()).filter(Boolean);
/** The banners of a phase as the website tells them, each with the picture below it. */
function convenes(html: string, v: Version): Found[] {
  const lines = rows(html.replace(/<img[^>]+src="(https:[^"]+)"[^>]*>/g, "<br>§$1<br>")), heads = lines.flatMap((l, i) => (/^\[.+\] Featured \w+ Convene$/.test(l) ? [i] : []));
  return heads.flatMap((i, k) => {
    const mine = lines.slice(i + 1, heads[k + 1]), name = nameOf(lines[i]!.replace(/ Featured \w+ Convene$/, "")), when = span(under(pieces(mine, HEADING), /duration/), v);
    const [, up, also] = /5-Star \w+: (.+?), 4-Star \w+: (.+?) receive/.exec(mine.join(" ")) ?? [], { named, ...runs } = when;
    return up ? [tidy({ id: idOf(name, when), name, kind: "banner" as const, ...runs, up: people(up), also: people(also!), picture: mine.find((l) => l.startsWith("§"))?.slice(1), version: v.name, sure: "exact" as const })] : [];
  });
}
/** Without the website only the banners are missing. */
async function banners(ask: Ask, news: string[], v: Version): Promise<Found[]> {
  const found: Found[] = [];
  try {
    const all = JSON.parse(await ask(`${NEWS}/ArticleMenu.json`)) as { articleId: number; articleTitle: string }[];
    const phases = all.filter((a) => a.articleTitle.startsWith(`[Version ${v.name} Featured`));
    for (const t of await Promise.all(phases.map((a) => ask(`${NEWS}/article/${a.articleId}.json`)))) found.push(...convenes((JSON.parse(t) as { articleContent: string }).articleContent, v));
  } catch { return found; }
  // Whoever is new in this version and not in the phases told so far comes when the last of them ends.
  const ends = found.map((f) => f.until).filter((x) => x !== undefined).sort((a, b) => order(a) - order(b)).at(-1);
  news.forEach((l, i) => {
    const who = /^5-Star (?:Resonator|Weapon): (.+?) \(/.exec(l)?.[1], name = /^※Obtainable through the \[(.+?)\]/.exec(news.slice(i + 1, i + 6).find((x) => /^※Obtainable/.test(x)) ?? "")?.[1];
    if (!who || !name || !ends || found.some((f) => f.up?.includes(who))) return;
    const from = new Date(order(ends) + 60_000).toISOString().slice(0, 16) + (ends.endsWith("Z") ? ":00Z" : "");
    found.push(tidy({ id: idOf(name, { from }), name, kind: "banner" as const, from, ends: v.name, up: [who], version: v.name, sure: "estimated" as const }));
  });
  return found;
}

export async function read(ask: Ask, now: number): Promise<Found[]> {
  const all = JSON.parse(await ask(LIST)) as { game?: Sheet[]; activity?: Sheet[] }, sheets = [...(all.game ?? []), ...(all.activity ?? [])].filter((s) => s.startTimeMs <= now);
  const textOf = async (s: Sheet) => JSON.parse(await ask(`${s.contentPrefix[0]}en.json`)) as Text;
  const notes = sheets.find((s) => /^patch notes for version/i.test(s.tabTitle.en ?? ""));
  if (!notes) throw new Error("The patch notes of the running version are missing.");
  const news = rows((await textOf(notes)).textContent ?? ""), began = momentsIn(news.find((l) => /^✦Maintenance Time/i.test(l)) ?? "").at(-1);
  const v: Version = tidy({ name: /version ([\d.]+\d)/i.exec(notes.tabTitle.en!)?.[1], from: began, until: everywhere(Math.ceil(notes.endTimeMs / 60_000) * 60_000) });

  const [tables, who, ...texts] = await Promise.all([tablesOf(ask, G), banners(ask, news, v), ...sheets.filter((s) => s !== notes && !SKIP.test(s.tabTitle.en ?? "")).map(async (s) => ({ s, t: await textOf(s) }))]);
  const by = new Map<string, Found>();
  for (const f of announced(under(pieces(news, HEADING), /new events/), v)) by.set(slug(f.name), f);
  for (const { s, t } of texts) {
    const { name, kind } = called(s.tabTitle.en!), lines = rows(t.textContent ?? ""), p = pieces(lines, HEADING), text = lines.join(" "), post = /in-game mail/i.test(p.get("")!.join(" "));
    const duration = under(p, /duration/), { named, ...when }: ReturnType<typeof span> = duration.length ? span(duration, v) : post ? { from: v.from, until: v.until, named: v.name } : tidy({ from: undefined, until: momentsIn(lines.find((l) => /deadline/i.test(l)) ?? "")[0], named: v.name });
    if (!when.from && !when.until && !("stays" in when)) continue;
    const sort = post ? "gift" : sortOf(name, kind, text), rules = [...under(p, /rules|details|instructions|permanent event/)], had = by.get(slug(name));
    // Rewards of a whole cycle come once in several versions, so they don't belong to this season.
    const told = under(p, /rewards/), once = told.findIndex((l) => /^●.*cycle rewards/i.test(l)), { gives, parts } = inParts(G, once < 0 ? told : told.slice(0, once));
    by.set(slug(name), tidy({
      ...had, id: had?.id ?? idOf(name, { ...when, named }), name, kind: sort, ...when, how: post ? "Waits in the game's mail." : short(rules.length ? rules : p.get("")!) ?? had?.how, needs: short(under(p, /eligibility/), 200), picture: t.banner,
      ...(sort !== "pass" && { gives: gives ?? agree(giftsIn(G, text) as Gift[], mentioned(G, text)), parts }), link: linkIn(t.textContent ?? ""), version: v.name, sure: "exact" as const,
    }));
  }
  for (const f of by.values()) {
    const t = tables.get(slug(f.name));
    if (!t || f.kind === "pass") continue;
    // In its first version an event pays more than later, once it stays for good.
    f.gives = agree(f.gives, (f.stays && !f.id.endsWith(slug(v.name!)) ? undefined : t.parts?.find((p) => p.name === FRESH)?.gives) ?? t.gives);
    if (t.parts?.length || t.steps) f.tasks = t.id;
  }
  return [...mail(news, v), ...who, ...by.values()].map(tidy).filter(running(now));
}

const source: Source = {
  id: "events-wuthering-waves", game: G, from: FROM, everyHours: 3, rank: 20,
  read: async (ask, now) => ({ happenings: await read(ask, now) }),
};
export default source;
