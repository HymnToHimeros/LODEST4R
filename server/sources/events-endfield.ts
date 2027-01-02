import type { Gift } from "../../app/core/live";
import { agree, board, everywhere, giftsIn, idOf, joins, kindOf, linkIn, mentioned, momentsIn, nameOf, order, pictureIn, pieces, rows, running, short, span, tablesOf, tidy, under, type Found, type Version } from "../notices";
import type { Ask, Source } from "../source";
import { slug } from "../words";

// What goes on in Arknights: Endfield. Its notes after an update list everything the version brings, with most of the amounts. A notice of its own follows for each event when it begins.

const LIST = "https://game-hub.gryphline.com/bulletin/v2/aggregate?lang=en-us&platform=Windows&channel=6&type=0&code=endfield_U35PW8&hideDetail=0&server=3";
const FROM = board("Endfield's notice board", LIST), G = "endfield" as const;

interface Notice { tab: string; title: string; header?: string; startAt?: number; data?: { html?: string; url?: string; link?: string } | null }
const plain = (t: string) => t.replace(/\\n|\s+/g, " ").trim();

/** Some events begin and end at other times on each server. Who plays in Europe plays on the one for America and Europe. */
const mine = (lines: string[]) => { const at = lines.findIndex((l) => /^(?:· ?)?Americas \/ Europe Server:?/i.test(l)); return at < 0 ? lines : lines.slice(at); };

/** One numbered entry of the update notes: "3. [Name] Kind of Event", and below it "· Event Time: ...". */
interface Entry { name: string; kind: string; under: string; fields: Map<string, string[]> }
function entries(lines: string[]): Entry[] {
  const all: Entry[] = [];
  let parent = "", field: string[] | undefined;
  for (const l of lines) {
    const [, no, name, kind] = /^(\d+\. ?|○ ?|)\[([^\]]+)\] ?(.*)$/.exec(l) ?? [];
    // Without a number in front it is only an entry where the line says so, such as "[Name] limited-time challenge event will also be available".
    if (name && (no || /^limited-time/i.test(kind!))) {
      if (/^\d/.test(no!)) parent = name;
      all.push({ name, kind: kind!, under: parent === name ? "" : parent, fields: new Map() });
      field = undefined;
      continue;
    }
    const [, label, rest] = /^· ?([\w&' ]{3,40}): ?(.*)$/.exec(l) ?? [];
    if (label) { field = rest ? [rest] : []; all.at(-1)?.fields.set(label.toLowerCase(), field); } else if (!l.startsWith("※")) field?.push(l);
  }
  return all;
}
/** Of several times after each other the one that runs or comes next. */
function current(lines: string[], now: number): string[] {
  const times = lines.filter((l) => momentsIn(l).length === 2);
  return times.length > 1 ? [times.find((l) => order(momentsIn(l)[1]!) > now) ?? times.at(-1)!] : lines;
}
/** "Star of Tomorrow (Handcannon)" is Star of Tomorrow. */
const short_ = (g: Gift): Gift => ({ ...g, name: g.name.replace(/ \((?:sword|greatsword|polearm|handcannon|arts unit)\)$/i, "") });
const fieldOf = (e: Entry, is: RegExp) => [...e.fields].find(([k]) => is.test(k))?.[1] ?? [];

/** When the update was over, and when the next one begins: at the same hour of the day on which the page about the next version stops taking names. */
function versionOf(text: string[], all: Notice[]): Version {
  const time = text.slice(text.findIndex((l) => /update & maintenance time/i.test(l))).find((l) => /^Americas \/ Europe Server/i.test(l)) ?? "", [began, over] = momentsIn(time);
  if (!began || !over) throw new Error("The update notes don't say when the version began.");
  const guide = all.find((n) => /^new version guide/i.test(n.title) && (n.startAt ?? 0) * 1000 > order(over)), last = guide && momentsIn(rows(guide.data?.html ?? "").find((l) => /period/i.test(l) && momentsIn(l).length) ?? "").at(-1);
  if (!last) return { from: over };
  const day = 86_400_000, next = order(last) + (((order(began) - order(last)) % day) + day) % day;
  return { from: over, until: everywhere(next) };
}

export async function read(ask: Ask, now: number): Promise<Found[]> {
  const [answer, tables] = await Promise.all([ask(LIST), tablesOf(ask, G)]), all = ((JSON.parse(answer) as { data?: { list?: Notice[] } }).data?.list ?? []).map((n) => ({ ...n, title: plain(n.title), header: plain(n.header ?? "") }));
  const notes = all.find((n) => n.tab === "updates" && /update notes/i.test(n.title));
  if (!notes?.data?.html) throw new Error("The notes about the running version are missing.");
  const text = rows(notes.data.html), v = versionOf(text, all), part = (is: RegExp) => under(pieces(text, /^[■▼](?:\/\/)? ?(.+)$/), is);
  const found: Found[] = [];

  for (const l of part(/bug fix compensation details/)) {
    const [, what, gives] = /^· ?([\w& ]*Compensation): ?(.*\d)$/.exec(l) ?? [], name = `${notes.header}: ${what}`;
    if (what && v.from) found.push(tidy({ id: idOf(what, { from: v.from }), name, kind: "gift" as const, from: v.from, ...(v.until ? { until: v.until } : { ends: "this" }), how: "Waits in the game's mail.", gives: giftsIn(G, gives!), sure: "exact" as const }));
  }

  // Who can be pulled. The picture stands in the notice of the banner, below its name.
  for (const e of entries(part(/new headhunting/))) {
    const { named, ...when } = span(fieldOf(e, /^availability/), v), details = fieldOf(e, /details$/).join(" "), up = [...(details.split(/\. /)[0] ?? "").matchAll(/6★ (?:operator|weapon) \[(.+?)\]/g)].map((m) => m[1]!.replace(/ \([^)]*\)$/, ""));
    const own = all.find((n) => n !== notes && (n.header + n.title).includes(`[${e.name}]`))?.data?.html ?? "", at = own.search(new RegExp(`▼[^<]*\\[${e.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\]`));
    if (up.length) found.push(tidy({ id: idOf(e.name, { ...when, named }), name: e.name, kind: "banner" as const, ...when, up, how: when.until || when.ends ? undefined : short(fieldOf(e, /^availability/)), picture: pictureIn(own.slice(Math.max(0, at))), sure: "exact" as const }));
  }

  const by = new Map<string, Found>();
  for (const e of [...entries(part(/^new events/)), ...entries(part(/gameplay updates/))]) {
    const when = current(mine(fieldOf(e, /^(?:event time|season update|availability|update time)/)), now), { named, ...runs } = span(when, v), details = fieldOf(e, /^(?:event details|update notes)/), said = details.join(" ");
    if (!when.length) continue;
    const season = /season update/.test([...e.fields.keys()].join()), name = season ? e.under : e.name;
    by.set(slug(season ? `${name} ${e.name}` : name), tidy({
      id: idOf(season ? `${name} ${e.name}` : name, { ...runs, named }), name, kind: season ? "challenge" as const : kindOf(name, `${e.kind}. ${said}`), ...runs, ...(!runs.until && !runs.ends && { stays: true as const }),
      how: short(season ? [`${e.name}.`, ...details] : details), gives: agree(giftsIn(G, said, true), joins(said)), sure: "exact" as const,
    }));
  }

  // Each running event also has a notice of its own. It knows who can take part and has the picture, but seldom the amounts.
  for (const n of all) {
    const html = n.data?.html ?? "", lines = rows(html);
    if (n === notes || n.tab === "news" || !html || /calendar|headhunting|known issues|patch notes|bundles|policy|fair play/i.test(n.title)) continue;
    const p = pieces(lines, /^▼\/\/ ?(.+)$/), post = lines.find((l) => /distribution period:/i.test(l)), guide = /^new version guide/i.test(n.title);
    const when = current(mine(post ? [post] : guide ? lines.filter((l) => /period:/i.test(l)) : under(p, /^(?:event time|(?:season )?availability|time available)/)), now);
    if (guide && (n.startAt ?? 0) * 1000 < order(v.from!)) continue;
    const { named, ...runs } = span(when, v), told = [...under(p, /rewards/), ...under(p, /details/)].join(" "), all_ = lines.join(" ");
    const inside = /\[(.+?)\]/.exec(n.header)?.[1], pass = /^protocol pass/i.test(n.title), name = guide ? `New Version Guide: ${inside}` : pass && inside ? inside : nameOf(n.title.replace(/ now available$/i, ""));
    // The update notes sometimes call the same thing a little differently.
    const key = slug(name), names = [name, n.header.split(" - ")[0]!].map(slug), same = [...by.keys()].find((k) => names.includes(k)) ?? [...by.keys()].find((k) => k.length > 8 && names.some((x) => x.length > 8 && (k.startsWith(x) || x.startsWith(k)))), had = same ? by.get(same) : undefined;
    if (!had && !when.length) continue;
    const details = under(p, /^(?:event|gameplay|season update|protocol pass) details/), sort = pass ? "pass" as const : post ? "gift" as const : guide ? "web" as const : undefined;
    const fresh = tidy({
      ...had, id: had?.id ?? idOf(name, { ...runs, named }), name: had?.name ?? name, kind: sort ?? had?.kind ?? kindOf(name, `${n.header}. ${all_}`), ...(had?.from ? {} : runs), ...(!had && /is a permanent/i.test(all_) && { stays: true as const }),
      how: post ? "Waits in the game's mail." : had?.kind === "challenge" ? had.how : short(details.length ? details : guide ? under(p, /claiming instructions/) : p.get("")!) ?? had?.how,
      needs: short(under(p, /^(?:participation|reward requirements)/), 200), picture: pictureIn(html), link: linkIn(html),
      ...(!pass && { gives: agree(giftsIn(G, post || guide ? all_ : told, !post && !guide), joins(told), had?.gives, mentioned(G, all_)) }), sure: "exact" as const,
    });
    by.set(same ?? key, fresh);
  }

  // Small things on the web stand there only as a picture with an address.
  for (const n of all) if (n.tab === "news" && /oroberyl/i.test(n.title) && n.data?.url) {
    const name = nameOf(n.title.replace(/^\[Oroberyl Rewards?\] | now open$/gi, "")), from = n.startAt ? everywhere(n.startAt * 1000) : undefined, to = /redirectUrl=([^&]+)/.exec(n.data.link ?? "")?.[1], link = to ? decodeURIComponent(to) : undefined;
    found.push(tidy({ id: idOf(name, { from }), name, kind: "web" as const, from, how: /discord/i.test(n.data.link ?? "") ? "On the game's Discord." : "On SKPORT, the game's community.", gives: mentioned(G, `obtain ${n.title}`), picture: n.data.url, link: link?.startsWith("https://www.skport.com/") ? link : undefined, sure: "exact" as const }));
  }

  for (const f of by.values()) {
    f.gives = f.gives?.map(short_);
    const t = tables.get(slug(f.name)) ?? tables.get(`${slug(f.name)}-sign-in`);
    if (!t || f.kind === "pass" || f.kind === "challenge") continue;
    f.gives = agree(f.gives, t.gives);
    if (t.parts?.length || t.steps) f.tasks = t.id;
  }
  return [...found, ...by.values()].map(tidy).filter(running(now));
}

const source: Source = {
  id: "events-endfield", game: G, from: FROM, everyHours: 3, rank: 20,
  read: async (ask, now) => ({ happenings: await read(ask, now) }),
};
export default source;
