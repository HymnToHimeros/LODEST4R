import { FEATURES, type GamePack } from "./types";

type Bag = Record<string, unknown>;
const isBag = (v: unknown): v is Bag => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const sure = (v: unknown) => ["exact", "estimated", "rule of thumb"].includes(v as string);
const isId = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9][a-z0-9-]{0,40}$/.test(v);

const isSizes = (l: unknown) => Array.isArray(l) && l.length > 0 && l.every((s) => Array.isArray(s) && s.length === 2 && isNum(s[0]) && s[0] > 0 && s[0] <= 1 && isNum(s[1]) && s[1] > 0);
/** How a piece looks on the screen. Every extra stat needs its odds, or no piece could be compared with others. */
const isPanel = (p: unknown, stats: Bag) => isBag(p) && isNum(p.from) && p.from > 0 && p.from < 1 && (p.second === undefined || p.second === true) && (p.early === undefined || (isNum(p.early) && p.early >= 0 && p.early <= 1)) &&
  [p.mains, p.odds].every((l) => isBag(l) && Object.values(l).length > 0 && Object.values(l).every((n) => isNum(n) && n > 0)) && Object.keys(stats).every((s) => s in (p.odds as Bag)) && Object.keys(p.odds as Bag).every((s) => s in stats) &&
  isBag(p.places) && Object.values(p.places).length > 0 && Object.values(p.places).every(isText) && isSizes(p.sizes) && (p.sizesOf === undefined || (isBag(p.sizesOf) && Object.entries(p.sizesOf).every(([s, l]) => s in stats && isSizes(l))));

/**
 * Checks a game piece before it is slotted in. Returns plain-language problems,
 * so a broken piece is refused with a reason and nothing else is affected.
 */
export function checkPack(raw: unknown): { pack: GamePack } | { problems: string[] } {
  const bad: string[] = [];
  if (!isBag(raw)) return { problems: ["This file isn't a game piece."] };
  if (raw.schema !== 1) return { problems: ["This piece was made for a different version of LODEST4R."] };
  if (!isId(raw.id)) bad.push("The piece has no usable id.");
  if (!isText(raw.name)) bad.push("The piece has no name.");
  if (!isText(raw.badge) || raw.badge.length > 2) bad.push("The badge must be one or two letters.");
  if (raw.glow !== undefined && !(isText(raw.glow) && /^#[0-9a-f]{6}$/i.test(raw.glow))) bad.push("The glow must be a colour like #a4552f.");
  if (!isText(raw.version) || !/^\d+\.\d+\.\d+$/.test(raw.version)) bad.push("The version must look like 1.0.0.");
  if (!Array.isArray(raw.windowTitles) || !raw.windowTitles.every(isText)) bad.push("The window titles are missing.");

  const list = (key: string, what: string, ok: (x: Bag) => boolean): Bag[] => {
    const v = raw[key];
    if (!Array.isArray(v)) {
      bad.push(`The ${what} list is missing.`);
      return [];
    }
    const items = v.filter(isBag);
    if (items.length !== v.length || !items.every((x) => isId(x.id) && isText(x.name) && ok(x))) {
      bad.push(`Something in the ${what} list is incomplete.`);
    }
    if (new Set(items.map((x) => x.id)).size !== items.length) bad.push(`The ${what} list uses an id twice.`);
    return items;
  };

  const servers = list("servers", "server", (s) => isNum(s.utcOffset) && Math.abs(s.utcOffset) <= 14);
  if (servers.length === 0) bad.push("At least one server is needed.");
  const stamina = list("stamina", "stamina", (s) => isNum(s.cap) && s.cap > 0 && isNum(s.secondsPerPoint) && s.secondsPerPoint > 0 &&
    (s.spends === undefined || (Array.isArray(s.spends) && s.spends.every((n) => isNum(n) && n > 0))));
  if (stamina.some((s) => s.after !== undefined && (s.after === s.id || !stamina.some((x) => x.id === s.after && x.after === undefined)))) bad.push("A stamina waits for one that isn't there.");
  const resets = list("resets", "reset", (r) => {
    const hourOk = isNum(r.hour) && r.hour >= 0 && r.hour < 24;
    const dayOk = r.every === "day" || (r.every === "days" && isNum(r.days) && Number.isInteger(r.days) && r.days >= 1 && isText(r.from) && /^\d{4}-\d{2}-\d{2}$/.test(r.from) && !Number.isNaN(Date.parse(r.from))) || (r.every === "month" && isNum(r.day) && Number.isInteger(r.day) && r.day >= 1 && r.day <= 28) || (r.every === "week" && isNum(r.weekday) && r.weekday >= 0 && r.weekday <= 6);
    const opensOk = r.opens === undefined || (r.every === "days" && isNum(r.opens) && r.opens > 0 && r.opens < (r.days as number));
    return hourOk && dayOk && opensOk;
  });
  const checklist = list("checklist", "checklist", (c) =>
    (isNum(c.cooldownHours) ? c.cooldownHours > 0 && c.reset === undefined : resets.some((r) => r.id === c.reset)) &&
    (c.times === undefined || (isNum(c.times) && Number.isInteger(c.times) && c.times >= 1 && c.times <= 20)));
  const currencies = list("currencies", "currency", () => true);
  if (!Array.isArray(raw.pullWords) || raw.pullWords.length !== 2 || !raw.pullWords.every(isText)) bad.push("The words for a pull are missing.");
  const banners = list("banners", "banner", (b) =>
    Array.isArray(b.pays) && b.pays.length > 0 &&
    b.pays.every((p) => isBag(p) && currencies.some((c) => c.id === p.currency) && isNum(p.perPull) && p.perPull > 0) &&
    Array.isArray(b.counters) && b.counters.length > 0 &&
    b.counters.every((c) => isBag(c) && isId(c.id) && isText(c.name) && isNum(c.base) && c.base >= 0 && c.base <= 1 &&
      isNum(c.hard) && Number.isInteger(c.hard) && c.hard >= 1 && c.hard <= 1000 &&
      (c.softFrom === undefined || (isNum(c.softFrom) && isNum(c.softStep))) &&
      (c.softThen === undefined || (isNum(c.softFrom) && Array.isArray(c.softThen) && c.softThen.every((r, i, all) => isBag(r) && isNum(r.step) && isNum(r.from) && r.from > (i ? all[i - 1].from : c.softFrom)))) &&
      (c.featured === undefined || (isBag(c.featured) && isText(c.featured.name) && isNum(c.featured.share) && c.featured.share > 0 && c.featured.share <= 1 && [c.featured.standard, c.featured.either].every((l) => l === undefined || (Array.isArray(l) && l.every(isText))) &&
        (c.featured.within === undefined || (isNum(c.featured.within) && isBag(b.run))))) &&
      (c.ignores === undefined || (Array.isArray(c.ignores) && c.ignores.every(isText))) &&
      (c.rarity === undefined || isNum(c.rarity)) && (c.fresh === undefined || isBag(b.run)) &&
      sure(c.certainty)) &&
    (b.apart === undefined || b.apart === true) && (b.run === undefined || (isBag(b.run) && !(b.counters as Bag[]).some((c) => c.id === "run") && Array.isArray(b.run.marks) && b.run.marks.length > 0 &&
      b.run.marks.every((m) => isBag(m) && isId(m.id) && isText(m.name) && isText(m.note) && isNum(m.at) && m.at > 0 && (m.every === undefined || (isNum(m.every) && m.every > 0))))));
  list("connections", "connection", (c) =>
    ["low", "medium", "high"].includes(c.risk as string) &&
    ["uses", "sentTo", "couldGoWrong", "gives", "instead"].every((k) => isText(c[k])) &&
    (c.short === undefined || isText(c.short)) && (c.pages === undefined || (Array.isArray(c.pages) && c.pages.every(isText))));

  const col = raw.collection;
  if (col !== undefined && !(isBag(col) && ["one", "many", "rank", "gear", "gearRank", "pieces", "skills"].every((k) => isText(col[k])) && isNum(col.maxLevel) && isNum(col.maxRank) &&
    isBag(col.stats) && Object.values(col.stats).every((n) => isNum(n) && n > 0) && Array.isArray(col.firstStats) && col.firstStats.every((n) => isText(n) && n in (col.stats as Bag)) &&
    Array.isArray(col.openDays) && col.openDays.every((g) => Array.isArray(g) && g.every((n) => isNum(n) && n >= 0 && n <= 6)) &&
    (col.bag === undefined || isText(col.bag)) && [col.fixed, col.slots].every((l) => l === undefined || (Array.isArray(l) && l.length > 0 && l.every(isText))) &&
    (col.rolls === undefined || (isBag(col.rolls) && isNum(col.rolls.open) && col.rolls.open > 0 && isNum(col.rolls.more) && (col.rolls.again === undefined || typeof col.rolls.again === "boolean"))) &&
    (col.leads === undefined || (Array.isArray(col.leads) && col.leads.every((l) => isBag(l) && isText(l.has) && Array.isArray(l.wants) && l.wants.every((n) => isText(n) && n in (col.stats as Bag))))) &&
    (col.panel === undefined || isPanel(col.panel, col.stats as Bag)) &&
    (col.finds === undefined || (isBag(col.finds) && Object.values(col.finds).every((n) => isNum(n) && n >= 0))) &&
    (col.findsIn === undefined || (isBag(col.finds) && isBag(col.findsIn) && Object.values(col.findsIn).every((f) => isBag(f) && Object.values(f).every((n) => isNum(n) && n >= 0)))) &&
    (col.regions === undefined || (Array.isArray(col.regions) && col.regions.every((r) => isBag(r) && isText(r.name) && (r.alone === undefined || (Array.isArray(r.alone) && r.alone.every((p) => isBag(p) && isText(p.name) && (p.also === undefined || (Array.isArray(p.also) && p.also.every(isText))))))))) &&
    (col.maxSkill === undefined || (isNum(col.maxSkill) && col.maxSkill > 0)) &&
    (col.rarities === undefined || (isBag(col.rarities) && Object.values(col.rarities).every(isText))) &&
    (col.pieceLevels === undefined || (isBag(col.pieceLevels) && [col.pieceLevels.max, col.pieceLevels.step].every((n) => isNum(n) && n > 0))) &&
    isBag(col.tones) && Object.values(col.tones).every((t) => isText(t) && /^#[0-9a-f]{6}$/i.test(t)))) bad.push("The part about characters is incomplete.");

  if (raw.pullsTitle !== undefined && !isText(raw.pullsTitle)) bad.push("The name of the page with the banners is empty.");
  if (raw.notice !== undefined && !isText(raw.notice)) bad.push("The notice is empty.");
  const codes = raw.codes;
  if (codes !== undefined && !(isBag(codes) && isText(codes.how) && (codes.auto === undefined || (Array.isArray(raw.connections) && raw.connections.some((c) => isBag(c) && c.id === codes.auto))) && (codes.page === undefined || (isText(codes.page) && /^https:\/\//.test(codes.page))))) bad.push("The part about gift codes is incomplete.");
  // Each of these pages is drawn as it is, so a broken one would break the screen.
  const pages = raw.pages;
  const look = raw.lookup, talk = raw.dialogue;
  if (look !== undefined && !(isBag(look) && [look.videos, look.wiki].every((u) => isText(u) && /^https:\/\/[^{]+\{words\}/.test(u)))) bad.push("The part about looking things up is incomplete.");
  if (talk !== undefined && !(isBag(talk) && isBag(talk.part) && ["left", "top", "right", "bottom"].every((k) => { const n = (talk.part as Bag)[k]; return isNum(n) && n >= 0 && n <= 1; }) && (talk.part.left as number) < (talk.part.right as number) && (talk.part.top as number) < (talk.part.bottom as number) && (talk.inline === undefined || talk.inline === true))) bad.push("The part about where dialogue stands is incomplete.");
  const texts = (o: Bag, ...keys: string[]) => keys.every((k) => isText(o[k]));
  const allBags = (l: unknown, ok: (x: Bag) => boolean) => Array.isArray(l) && l.every((x) => isBag(x) && ok(x));
  const checks: Record<string, (p: Bag) => boolean> = {
    album: (p) => texts(p, "name", "one", "many") && Array.isArray(p.kinds) && p.kinds.length > 0 && p.kinds.every(isText) &&
      (p.luck === undefined || (isBag(p.luck) && texts(p.luck, "name", "note") && checklist.some((c) => c.id === (p.luck as Bag).item))),
    workshop: (p) => isText(p.name) && sure(p.stepsSure) && isBag(p.steps) && Object.values(p.steps).length > 0 && Object.values(p.steps).every((s) => Array.isArray(s) && s.length > 0 && s.every((n) => isNum(n) && n > 0)) &&
      (p.matches === undefined || (isBag(p.matches) && texts(p.matches, "name", "note", "sure"))),
    works: (p) => texts(p, "name", "sure") && (p.prints === undefined || (isBag(p.prints) && isText(p.prints.how) &&
      (p.prints.code === undefined || (isBag(p.prints.code) && isText(p.prints.code.starts) && (p.prints.code.others === undefined || allBags(p.prints.code.others, (o) => texts(o, "starts", "note"))))))),
    guide: (p) => isText(p.name) && Array.isArray(p.topics) && p.topics.length > 0 &&
      allBags(p.topics, (t) => isId(t.id) && isText(t.name) && (t.also === undefined || (Array.isArray(t.also) && t.also.every(isText))) && allBags(t.notes, (n) => texts(n, "title", "text", "from") && sure(n.sure))) &&
      allBags(p.links, (l) => texts(l, "name", "by", "note", "url") && /^https:\/\//.test(l.url as string)),
    records: (p) => isText(p.name) && allBags(p.groups, (g) => isId(g.id) && texts(g, "name", "note")),
    town: (p) => texts(p, "name", "unit", "note", "from") && sure(p.certainty) && isNum(p.perPoint) && stamina.some((s) => s.id === p.stamina) &&
      allBags(p.ways, (w) => texts(w, "name", "note") && isNum(w.cost) && w.cost > 0) && allBags(p.owned, (o) => isId(o.id) && texts(o, "name", "note") && isNum(o.perMinute)) &&
      isBag(p.standing) && isText(p.standing.name) && Array.isArray(p.standing.levels) && p.standing.levels[0] === 0 && p.standing.levels.every(isNum),
  };
  if (pages !== undefined && !(isBag(pages) && Object.entries(pages).every(([k, p]) => isBag(p) && checks[k]?.(p)))) bad.push("Something about the game's own pages is incomplete.");

  const t = raw.time;
  const minutes = (l: unknown, of: Bag[]) => isBag(l) && Object.entries(l).every(([k, n]) => isNum(n) && n >= 0 && of.some((x) => x.id === k));
  if (t !== undefined && !(isBag(t) && isNum(t.start) && t.start >= 0 && minutes(t.runs, stamina) && minutes(t.items, checklist) && (t.outside === undefined || (Array.isArray(t.outside) && t.outside.every((id) => checklist.some((c) => c.id === id)))))) bad.push("Something about how long things take is incomplete.");

  const inc = raw.income;
  if (inc !== undefined && !(Array.isArray(inc) && inc.every((i) => isBag(i) && isId(i.id) && isText(i.name) && isNum(i.perDay) && i.perDay > 0))) bad.push("Something in the income list is incomplete.");

  const rew = raw.rewards;
  if (rew !== undefined && !(Array.isArray(rew) && rew.every((r) => isBag(r) && isId(r.id) && isText(r.name) && sure(r.sure) && isBag(r.gives) && (r.paid === undefined || (isNum(r.paid) && r.paid > 0)) &&
    Object.entries(r.gives).every(([c, n]) => (raw.currencies as Bag[]).some((x) => x.id === c) && isNum(n) && n > 0) && (r.id === "events") === (Object.keys(r.gives).length === 0) &&
    (r.id === "events" || (r.reset === undefined ? checklist.some((c) => c.id === r.id && c.reset !== undefined) : (raw.resets as Bag[]).some((x) => x.id === r.reset))) &&
    (r.income === undefined || (Array.isArray(inc) && inc.some((i) => isBag(i) && i.id === r.income)))))) bad.push("Something in the list of rewards is incomplete.");

  const v = raw.versions;
  const isDay = (x: unknown) => isText(x) && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x));
  if (v !== undefined && !(isBag(v) && isNum(v.days) && v.days >= 1 && isNum(v.half) && v.half > 0 && isNum(v.stream) && v.stream > 0 && Array.isArray(v.list) && v.list.length > 0 &&
    v.list.every((x, i) => isBag(x) && isText(x.name) && (isDay(x.from) ? x.expected === undefined : i > 0 && x.from === undefined) && [x.half, x.expected, x.stream].every((day) => day === undefined || isDay(day))))) bad.push("The list of versions is incomplete.");

  const f = raw.features;
  if (!isBag(f) || !FEATURES.every((k) => ["supported", "manual", "absent"].includes(f[k] as string))) {
    bad.push("The piece doesn't say which features it supports.");
  } else {
    const content = { stamina, resets, checklist, pulls: banners };
    for (const k of FEATURES) {
      if (f[k] !== "absent" && content[k].length === 0) bad.push(`It claims to support ${k} but has none.`);
    }
  }
  return bad.length ? { problems: bad } : { pack: raw as unknown as GamePack };
}

export function isNewer(a: string, b: string): boolean {
  const x = a.split(".").map(Number);
  const y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return d > 0;
  }
  return false;
}
