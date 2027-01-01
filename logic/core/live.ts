// Plays out a fight in real time: one member is in front, the others help from behind and swap in for a moment. Everything that belongs to one game comes in through Live.
// Like fight.ts it never rolls dice: the same team always gives the same number.
import { foe, type Forced, type Marks } from "./foe.ts";
import { FLAGS, type Do, type Env, type Expr, type Hit, type Kit, type Move } from "./notation.ts";

/** One attack of the game's own list. Each hit: damage %, daze %, energy, ultimate charge, anomaly build-up, energy used. */
export interface Attack { name: string; kind: string; /** Seconds until the next attack of its string can come, where that is measured, and until something else can follow, if that is sooner. */ sec?: number; cut?: number; /** What it grows with, if that isn't the fighter's usual. */ of?: "hp" | "def"; hits: [dmg: number, daze: number, energy: number, charge: number, build: number, uses: number][] }
export interface Fighter { id: string; kit: Kit; element: string; role: string; camp: string; moves: Record<string, Attack>; /** What they bring into the fight, gear included. */ stats: Record<string, number>; /** How much harder each kind of ability hits and fills gauges with extra skill levels. */ lifts?: Record<string, number>; /** Boosts and rules that come with the gear. */ extra?: Kit["always"] }
export interface Blow { kind: "hit" | "anomaly" | "disorder"; of: number; dmg: number; crit: number; res: number; pen: number; def: number; vuln: number; stun: number; bonus: number; final: number; ap: number; amp: number; ignores: boolean }
export interface Live {
  damage(b: Blow): number;
  /** Stagger the enemy takes before it is open, how long it stays open and how much more it takes then. */
  /** The gauge, how many seconds it opens the enemy and how many more each chain attack adds, and what the damage counts then in %. */
  daze: { full: number; open: number; each?: number; more: number };
  anomaly: {
    /** What fills a gauge the first time, how much longer it gets each time (nine times at most), and how long most anomalies last. */
    full: number; grows: number; lasts: number;
    /** Seconds until the same anomaly, or the next reaction, can happen again. Until then a full gauge waits. */
    rests?: number;
    /** Some gauges are longer than the others, and the first ones shorter: by how often it was full before. */
    longer?(el: string, before: number): number;
    /** What each is worth as % of attack: when it sets in, and per second while it lasts. Some last longer than usual. `cd` and `daze` are what the enemy suffers meanwhile. */
    kinds: Record<string, { hit: number; second: number; lasts?: number; cd?: number; daze?: number }>;
    mixed(was: string, left: number, wind: boolean): number;
    /** % of Impact that a Disorder staggers. */
    jolts?: number;
    /** % more that direct hits of wind, and of the element that coloured it, do while the enemy is windswept. */
    stirs?: number;
  };
  charge: { full: number; others: number; /** What isn't in an attack's own numbers: setting an anomaly or a reaction off, a parry, a dodge, a chain attack. */ sets?: number; mixes?: number; parry?: number; dodge?: number; chain?: number };
  /** Seconds between two attacks of the enemy that can be answered. */
  strikes: number;
  /** Nobody knows how long a fight takes, and an Ultimate just before the end or just after it changes a lot. So damage per second is the average over fights that end at these moments. */
  ends?: number[];
  seconds(a: Attack, energy: number, charge: number): number;
  /** What part of a helper's attack keeps the main fighter away: they swap back while it finishes. */
  behind?: number;
  /** Games where the team takes turns in a fixed order. Whoever's charge is full leaves with "outro", and the next one comes in with "intro". Nobody stays longer than `stay` seconds. `shared` is the part of the energy that those behind get. */
  relay?: { stay: number; shared: number; /** How many seconds somebody waits for something with a long cooldown before they hand over. */ waits: number };
  /** Lasting marks on the enemy that count up: how many fit, seconds between two hits, and what one hit does, in plain damage before bonuses. */
  marks?: Record<string, { max: number; every: number; hit(stacks: number): number; el: string; /** "tick" hits again and again, "full" bursts when no more fit, "each" hits with every new one. */ how: "tick" | "full" | "each"; /** How many are left after a hit. */ keeps?(n: number): number; /** They are gone as soon as no more fit. */ ends?: boolean; /** With somebody of this flag in the team every new one hits as if no more fit, and they stay until they are used up. */ bite?: string; /** Seconds without a new one until they are gone. */ lasts?: number; /** % of DEF the enemy loses for each. */ shred?: number }>;
  /** What the hits of marks are counted in, before bonuses (`flick`). */
  status?: number;
  /** Games where hits push the enemy off balance: how much it takes, how many seconds people need for the blow (`waits`), how long the pause after it lasts, how long the state holds, what 100% of such an attack is worth, how large the blow of whoever is in front is, in %, and which mark it `leaves` when somebody in the team counts something of that name. */
  tune?: { full: number; waits: number; pause: number; holds: number; worth: number; blow?: number; leaves?: string };
  /** Games where the whole team is on the field: one is controlled, the others attack a little by themselves, and battle skills are paid from Skill Points everybody shares. */
  squad?: { foe: Marks; /** Skill Points: at most, at the start, per second, and for a last blow of a string or a finisher. */ sp: { most: number; first: number; second: number; final: number; finish: number }; /** Ultimate energy for everybody per Skill Point spent. */ energy: number; /** How long somebody else's battle skill or combo skill stops the controlled one. */ moment: { skill: number; combo: number }; /** How much longer strings of attacks take in a real fight, with moving and dodging. */ slow: number; /** How much of their basic attacks the others get done. */ alone: number; /** % of attack of the blow on a staggered enemy. */ finisher: number; /** % more for the next battle skill and ultimate, by how many Links are waiting. */ link: { skill: number[]; ult: number[] }; /** Seconds a combo skill stays offered. */ offer: number };
  /** Games where people keep swapping: whoever leaves finishes their attack, and leaving with a full `energy` lets the next one come in with "ta". Hits of one element fill its gauge until it goes off (`rings`, % of attack). A stunned enemy can be executed once ("exec"), which hurts more the more it was worn down before. */
  swaps?: { energy: number; swap: number; /** How much longer attacks take while the enemy isn't stunned, with moving and dodging. */ slow: number; /** Seconds until the next ultimate. */ rest: number; /** Seconds the pause can be made longer, and how much stagger one of them takes. */ longer: number; per: number; /** What wearing down gives per point of stagger at 100, and how much there can be. */ worn: number; most: number; rings: Record<string, number>; /** How much faster a gauge fills with so many % of efficiency. */ fills?(bu: number): number; /** What a parry does: stagger, energy, charge. */ parry: [number, number, number] };
}
/** How a team is played: how much of the time somebody else is in front, who that is, and whether big attacks wait for the opening. */
export interface Way { second: number; share: number; wait: boolean; /** Where people keep swapping: with how many seconds left a helper renews what an ability of theirs gives the team. Left out, they do it whenever they can. */ thrift?: number; /** What the main fighter has ready without energy goes before what the helpers can do. */ first?: boolean; /** In a relay: who comes after whom, by place in the team. Somebody can be in there more than once. Where people keep swapping: whose abilities go first. */ order?: number[]; /** In a squad: who spends Skill Points, by place in the team, and who holds back their combo skill so that somebody else gets to use what is on the enemy. */ spend?: number[]; quiet?: number; /** In a squad: how much has to be on the enemy before somebody uses it up (`need` in a kit). */ need?: number; /** In a squad: Skill Points (1), and Ultimates too (2), are kept for when the enemy is staggered. */ save?: 1 | 2; /** How much slower than they could be they do everything. Small delays move what meets what, so the best ways are played with several. */ lag?: number; /** For checks: is told about every hit, and when an ability begins (tagged "begins"), with everything that is counted then. */ watch?: (id: string, name: string, tags: string[], dealt: number, at: number, state?: Record<string, number>) => void; /** For checks: every boost that counts for a hit, what it adds and whose it is. */ look?: (id: string, tags: string[], boosts: [stat: string, adds: number, from: string, key: string][]) => void; /** Where people keep swapping: who else keeps hitting when nothing special is ready, and whether the main fighter gets every "ta". */ gives?: boolean }
export interface Report { total: number; by: number[]; parts: Record<string, [times: number, dealt: number]>[]; front: number[]; opens: number; anomalies: number; mixes: number; ults: number[]; /** Stagger everybody caused, while the enemy was open as well. */ pushed: number[]; /** Damage per second, as the average over the lengths of fight in `ends`. */ steady: number }

interface Boost { stat: string; value: Expr; from: Unit; to: string; on?: string[]; if?: Expr; key: string; stacks: number; max: number; until: number; amount?: number; now?: boolean; /** Ends as soon as this one leaves the front. */ leaves?: number }
interface Unit { i: number; f: Fighter; kit: Kit; id: string; c: Record<string, number>; en: number; dec: number; env: Env; dealt: number; parts: Record<string, [number, number]>; tags: Set<string>; front: number; ults: number; rules: [event: string, wait: number, does: Do[], ready: number][]; memo: Map<string, number>; chained: boolean; cool: Record<string, number>; cued: number; spent: number; /** Finishing an attack until then. */ busy: number; pushed: number; /** Anomalies kept to be set off again. */ kept: Mass[] }
/** What an anomaly keeps of those who filled its gauge: attack × DMG × Anomaly Proficiency while they did, the same without attack, how far it pierces, and whose part is how large. */
interface Mass { el: string; of: number; rest: number; pen: number; by: number[] }
interface Ctx { u: Unit; move: string; tags: string[]; scale: number; energy: number; charge: number; sure: boolean; time: number; link?: number; /** The ability it belongs to, for its parts as well. */ by?: string; /** The attacks that really happened, for how long it took. */ took?: Attack[]; /** What can be cut off at the end of the last one. */ spare?: number }
type Args = Record<string, number | Unit | string | string[] | undefined>;

/** What can be asked about somebody besides the flags of their kit (then it is 1 or 0), and what is always a number. */
const ROLES = new Set(["attack", "stun", "anomaly", "support", "defense", "rupture", "armorer", "lead"]), NUMBERS = new Set(["atk", "hp", "def", "er", "cr", "cd", "am", "ap", "imp", "pen", "en", "dec"]);
const EPS = 1e-6, ELEMENTS = ["physical", "fire", "ice", "electric", "ether", "wind", "lumiflux", "frost", "glacio", "fusion", "electro", "aero", "spectro", "havoc", "heat", "cryo", "nature"], KEEP = new Set(["atk", "hp", "def", "imp", "am"]);

export function live(game: Live, team: Fighter[], leadAt: number, until: number, way: Way): Report {
  const plainly = !game.relay && !game.squad && !game.swaps;
  let now = 0, version = 0, depth = 0, acts = 0, args: Args = {}, ctx: Ctx | undefined, front = leadAt, dazed = 0, openUntil = -1, opens = 0, anomalies = 0, mixes = 0, stretched = 0, nextTick = 1, nextStrike = 4, parrier = 0, chains = 0, coming = -1, since = 0, inFront = 0, inSecond = 0, off = 0, tuned = -1, breaks = Infinity, breaker: Unit | undefined, sp = game.squad?.sp.first ?? 0, links = 0, finish = false, half = false, alone = false, left = 0, rest = 0, worn = 0, over = 0, place = 0, passed = false;
  /** Marks on the enemy: how many, when they hit next, and who put the last one there. */
  const marks: Record<string, { n: number; next: number; from: Unit; ends: number }> = {};
  const boosts: Boost[] = [], gauges = new Map<string, { u: Unit; n: number; s: Record<string, number> }[]>();
  /** The anomaly on the enemy, and the wind, which stays beside it. `hue` is the element that coloured the wind. */
  let on: Mass & { ends: number; from: Unit } | undefined, wind: Mass & { ends: number; from: Unit; hue?: string } | undefined, latest: Mass | undefined, nextMix = 0;
  /** Gauges that aren't full yet: what everybody put in, and how strong they were each time. */
  const filling = new Map<string, { by: number[]; of: number[]; rest: number; pen: number; /** What fills it without counting for the strength. */ pale: number; before: number; ready: number }>();
  const units: Unit[] = team.map((f, i) => {
    const u: Unit = { i, f, kit: f.kit, id: f.id, c: {}, en: game.squad || game.swaps ? 0 : game.relay ? f.kit.energy.max ?? 0 : 60, dec: game.swaps ? f.kit.energy.max : game.relay ? 0 : 1000, env: { get: (n) => read(u, n) }, dealt: 0, parts: {}, tags: new Set([f.id, f.element, f.role, ...f.kit.flags]), front: 0, ults: 0, rules: [], memo: new Map(), chained: true, cool: {}, cued: -1, spent: -1, busy: 0, pushed: 0, kept: [] };
    for (const c of f.kit.counters) if (c !== "dec" && c !== "en" && !(game.squad && c === "sp")) u.c[c] = 0;
    for (const [ev, does] of f.kit.on) { const [name, wait] = ev.split("/") as [string, string?]; u.rules.push([name, Number(wait ?? 0), does, -1]); }
    return u;
  });
  const lead = units[leadAt]!, named = (id: string) => units.find((u) => u.id === id), partnerOf = (u: Unit) => (coming >= 0 && coming !== u.i ? units[coming]! : u !== lead ? lead : units.find((x) => x !== u && x.kit.flags.has("lead")) ?? units.find((x) => x !== u) ?? u), open = () => now < openUntil - EPS;
  /** Extra abilities ask for somebody of the same element, group or role. */
  const extra = units.map((u) => { const want = (/add=(\S+)/.exec(u.kit.text)?.[1] ?? "").split(","); return want[0] === "always" || units.some((v) => v !== u && want.some((w) => (w === "same" ? v.f.element === u.f.element || v.f.camp === u.f.camp : w === "camp" ? v.f.camp === u.f.camp : v.tags.has(w)))); });

  const spends = (flag: string) => units.filter((v) => v.kit.flags.has(flag) && (way.spend ?? []).includes(v.i)).length;
  function read(u: Unit, n: string): number {
    const a = args[n]; if (typeof a === "number") return a;
    if (n in u.c) return u.c[n]!;
    const dot = n.indexOf(".");
    if (dot > 0) {
      const k = n.slice(0, dot), x = n.slice(dot + 1);
      if (k === "team") return units.filter((v) => v.tags.has(x)).length;
      if (k === "has") return named(x) ? 1 : 0;
      if (k === "is") return +(on?.el === x || (x === "wind" && !!wind) || (x === "any" && !!(on ?? wind)));
      // What an event is about: an element or a state. A weakness can be for several elements at once.
      if (k === "el") { const l = args.els as string[] | undefined; return +(args.el === x || !!l?.some((y) => y === x || x === "arts" && y !== "physical")); }
      // The ability an event came from: "by.combo".
      if (k === "by") return +(args.by === x);
      if (k === "foe") return on4 ? on4.read(x) : marks[x]?.n ?? 0;
      // Seconds until one of their own abilities can be used again: "cool.combo".
      if (k === "cool") return Math.max(0, (u.cool[x] ?? 0) - now);
      // How many of those who spend Skill Points can do something: "spends.crushes".
      if (k === "spends") return spends(x);
      // How much more the enemy takes of one element altogether, in percent.
      if (k === "frail") return boosts.reduce((v, b) => v + (b.stat === "vuln" && (!b.on || b.on.includes(x) || x !== "physical" && b.on.includes("arts")) ? (b.amount ?? 0) * b.stacks : 0), 0);
      // Whether anything makes the enemy take more of this element.
      if (k === "soft") return +boosts.some((b) => b.stat === "vuln" && (!b.on || b.on.includes(x) || x !== "physical" && b.on.includes("arts")));
      if (k === "tag") return +!!ctx?.tags.includes(x);
      if (k === "got") return sum(u, x);
      const v = k === "p" ? partnerOf(u) : k === "self" ? u : k === "who" ? args.who as Unit | undefined : named(k); if (!v) return 0;
      return ELEMENTS.includes(x) || (!NUMBERS.has(x) && (v.tags.has(x) || FLAGS.has(x) || ROLES.has(x))) ? +v.tags.has(x) : read(v, x);
    }
    switch (n) {
      case "open": return +open(); case "front": return +(units[front] === u); case "kept": return u.kept.length; case "passed": return +passed; case "stayed": return units[front] === u ? now - since : 0; case "en": return u.en; case "dec": return u.dec; case "sp": return sp; case "need": return way.need ?? 2; case "strike": return +(!open() && nextStrike - now <= 1.5); case "ripe": { const d = on4?.left("torn") ?? 0; return +(!spends("breaks") || d >= 12 || d > 0 && open()); } case "links": return links; case "worn": return worn; case "linked": return ctx?.link ?? 0; case "extra": return +extra[u.i]!; case "time": return now; case "dazed": return dazed / game.daze.full * 100;
      case "tuned": return +(now < tuned); case "tbb": case "bu": return stat(u, n); case "copies": return u.f.stats.copies ?? 0;
      case "mine": return +(args.who === u); case "real": return 0; case "lead": return +(u === lead); case "foes": return 1; case "scale": return ctx?.scale ?? 1; case "mixes": return mixes; case "anomalies": return anomalies; case "left": return open() ? openUntil - now : 0; case "opened": return game.daze.more - 100 + stat(u, "stun");
      case "atk": case "hp": case "def": case "imp": case "am": case "ap": case "cr": case "cd": case "er": case "sf": case "pen": case "rcr": case "rcd": case "expl": case "be": return stat(u, n);
    }
    if (/^[a-z]+0$/.test(n)) return u.f.stats[n.slice(0, -1)] ?? 0;
    throw new Error(`${u.id}: nothing is called ${n}`);
  }

  function reaches(b: Boost, u: Unit, tags?: string[]): boolean {
    if (b.on && !(tags && b.on.some((t) => tags.includes(t)))) return false;
    switch (b.to) { case "all": case "foes": return true; case "self": return b.from === u; case "partner": return partnerOf(b.from) === u; case "allies": return b.from !== u; case "front": return units[front] === u; }
    return b.to === u.id || b.to === `#${u.i}` || (b.to.startsWith("each.") && u.tags.has(b.to.slice(5))) || (b.to.startsWith("allies.") && b.from !== u && u.tags.has(b.to.slice(7)));
  }
  const how = (said: string[]): Forced => { const by = (re: RegExp) => Number(said.find((x) => re.test(x))?.replace("x", "") ?? 0); return { ...(by(/^\d/) ? { seconds: by(/^\d/) } : {}), ...(by(/^x/) ? { most: by(/^x/) } : {}), ...(said.includes("wide") ? { wide: true } : {}) }; };
  const on4 = game.squad && foe<Unit>(game.squad.foe, {
    now: () => now, strength: (u) => stat(u, "ap"), changed: () => { version++; }, makes: (u, el) => how(u.kit.makes?.[el] ?? []), stagger: (u, z) => stagger(u, z, ["status"]),
    fire: (ev, u, a) => { const keep = args; fire(ev, { ...a, who: u, by: ctx?.by ?? "" }); args = keep; },
    deal: (u, pct, el, tag) => { const keep = ctx; ctx = undefined; deal(u, blow(u, "anomaly", stat(u, "atk") * pct / 100, el, [tag]), tag); ctx = keep; },
  });
  let nested = 0;
  function sum(u: Unit, k: string, tags?: string[]): number {
    let v = 0;
    for (const b of boosts) if (b.stat === k && reaches(b, u, tags)) {
      if (b.amount !== undefined) { v += b.amount * b.stacks; continue; }
      if (nested > 1) continue;
      const keep = args; nested++; args = { ...keep, who: u };
      if (!b.if || b.if(b.from.env)) v += b.value(b.from.env) * b.stacks;
      nested--; args = keep;
    }
    return v;
  }
  function stat(u: Unit, k: string, tags?: string[]): number {
    const key = nested ? "" : `${k}|${tags ?? ""}`; if (key) { if (u.memo.get("v") !== version) { u.memo.clear(); u.memo.set("v", version); } const m = u.memo.get(key); if (m !== undefined) return m; }
    const s = u.f.stats[k] ?? 0; let v: number;
    if (k === "sf") v = 0.3 * stat(u, "atk", tags) + 0.1 * stat(u, "hp", tags) + sum(u, "sf", tags);
    // Percentages count from what is on the page, or only from the part that is given for it ("atkb"), where a game adds them all up first.
    else if (KEEP.has(k)) v = s + (u.f.stats[`${k}b`] ?? s) * sum(u, k, tags) / 100 + sum(u, k === "def" ? "deff" : `${k}f`, tags);
    else v = s + sum(u, k, tags);
    if (key) u.memo.set(key, v);
    return v;
  }
  let sure: [cr: number, cd: number] | undefined;
  const crit = (u: Unit, t: string[]) => {
    const cr = sure ? sure[0] : stat(u, "cr", t), cd = stat(u, "cd", t) + (sure?.[1] ?? 0) + (on ? game.anomaly.kinds[on.el]?.cd ?? 0 : 0);
    if (!u.kit.flags.has("sharp")) return 1 + Math.min(1, Math.max(0, cr / 100)) * cd / 100;
    // Sharp attacks may crit twice, and turn CRIT DMG from outside the fight into CRIT Rate.
    const r = Math.min(2, (cr + 0.35 * (u.f.stats.cd ?? 0)) / 100), l = (150 + stat(u, "lac", t)) / 100; return (1 + Math.min(1, r) * l) * (1 + Math.max(0, r - 1) * l);
  };
  /** For checks: tells which boosts count for a hit. */
  const look = (u: Unit, t: string[]) => { if (way.look) way.look(u.id, t, boosts.filter((b) => reaches(b, u, t)).map((b) => { const keep = args; args = { ...keep, who: u }; const v = b.amount ?? (!b.if || b.if(b.from.env) ? b.value(b.from.env) : 0); args = keep; return [b.stat, v * b.stacks, b.from.id, b.key]; })); };
  function blow(u: Unit, kind: Blow["kind"], of: number, el: string, tags: string[], plain = false): number {
    if (on4) {
      const t = [...tags, el, ...(el === "physical" ? [] : ["arts"])], s = (k: string) => stat(u, k, t); look(u, t);
      return game.damage({ kind, of: of * (1 + s("mult") / 100), dmg: s("dmg"), crit: tags.includes("burn") ? 1 : crit(u, t), res: s("res") + (el === "physical" ? 0 : on4.lost()), pen: 0, def: 0, vuln: s("vuln"), amp: s("amp"), stun: open() ? game.daze.more + s("stun") : 100, bonus: kind === "hit" ? ctx?.link ?? 0 : 0, final: s("final") + on4.taken(el), ap: stat(u, "ap", t), ignores: false });
    }
    if (game.swaps) {
      const t = [...tags, el], s = (k: string) => stat(u, k, t), ring = kind === "anomaly"; look(u, t);
      return game.damage({ kind, of, dmg: s("dmg") + (el === u.f.element ? u.f.stats.own ?? 0 : 0) + s("vuln"), crit: ring ? 1 + Math.min(1, Math.max(0, s("rcr") / 100)) * s("rcd") / 100 : crit(u, t) + (open() ? 0 : s("be") / 100 * (u.f.stats.coef ?? 1)), res: s("res"), pen: s("rpen"), def: s("shred"), vuln: 0, amp: s("amp"), stun: 100, bonus: 0, final: s("final"), ap: 100, ignores: ring });
    }
    const t = [...tags, el, ...(el === "frost" ? ["ice"] : [])], s = (k: string) => stat(u, k, t), direct = !game.relay || kind === "hit", sheer = kind === "hit" && u.kit.flags.has("sheer");
    look(u, t);
    const over = (sheer ? 1 + s("sheer") / 100 : 1) * (kind === "hit" ? 1 + stirred(el) / 100 : 1);
    return game.damage({ kind, of, dmg: s("dmg") + own(u, el), crit: kind === "hit" ? crit(u, t) : kind === "anomaly" ? 1 + Math.min(1, s("anocr") / 100) * s("anocd") / 100 : 1, res: s("res"), pen: direct ? s("pen") : sum(u, "pen", tags) - sum(u, "pen"), def: s("shred") + eased(), vuln: direct ? s("vuln") + s("amp") : sum(u, "amp", tags) - sum(u, "amp"), stun: (open() ? game.daze.more + s("stun") : 100) + s("weak"), bonus: kind === "anomaly" ? s("ano") : kind === "disorder" ? s("dis") : 0, final: !direct ? 0 : over === 1 ? s("final") : (1 + s("final") / 100) * over * 100 - 100, ap: plain ? 100 : stat(u, "ap", t), amp: 0, ignores: sheer });
  }
  const own = (u: Unit, el: string) => (u.f.stats.own && (el === u.f.element || el === "frost") ? u.f.stats.own : 0);
  /** Direct hits of wind, and of the element that coloured it, count more while the enemy is windswept. */
  const stirred = (el: string) => (wind && now <= wind.ends + EPS && (el === "wind" || el === wind.hue || (el === "frost" && wind.hue === "ice")) ? (game.anomaly.stirs ?? 0) + stat(wind.from, "stirs") : 0);
  /** The first hit of another element by a character of that element colours the wind. */
  const tint = (u: Unit, el: string) => { if (wind && !wind.hue && el !== "wind" && (el === u.f.element || el === "frost")) { wind.hue = el; version++; } };
  const eased = () => { let n = 0; for (const k in marks) n += marks[k]!.n * (game.marks![k]!.shred ?? 0); return n; };
  function deal(u: Unit, d: number, name = ctx ? (ctx.u === u ? ctx.move : `${ctx.u.id}'s ${ctx.move}`) : "over time", tags: string[] = []) { if (!(d > 0)) return; u.dealt += d; (u.parts[name] ??= [0, 0])[1] += d; way.watch?.(u.id, name, tags, d, now); }

  function stagger(u: Unit, z: number, tags: string[]) {
    if (game.swaps && z > 0) {
      const q = game.swaps; worn = Math.min(q.most, worn + z * q.worn * stat(u, "expl") / 100); version++;
      if (open()) { const by = Math.min(z / q.per, q.longer - stretched); if (by > 0) { openUntil += by; stretched += by; } return; }
    }
    if (z <= 0 || alone) return;
    const push = z / 100 * stat(u, "imp", tags) * (1 + stat(u, "daze", tags) / 100) * (1 + (on ? game.anomaly.kinds[on.el]?.daze ?? 0 : 0) / 100); u.pushed += push; if (open()) return;
    dazed += push;
    if (game.squad && !half && dazed >= game.daze.full / 2) { half = true; fire("node", { who: u }); }
    if (dazed >= game.daze.full && !(openUntil > now)) { dazed = 0; half = false; finish = true; opens++; stretched = 0; openUntil = now + game.daze.open; chains = units.length; for (const v of units) v.chained = false; version++; fire("open", { who: u }); }
  }
  function build(u: Unit, b: number, el: string, tags: string[], pale = false) {
    if (b <= 0 || el === "lumiflux" && !game.anomaly.kinds.lumiflux) return;
    if (game.swaps) {
      let g = gauges.get(el); if (!g) gauges.set(el, g = []);
      // Every hit leaves behind what its owner is worth at that moment.
      const t = ["ring", el], now1 = (k: string) => stat(u, k, t), bu = stat(u, "bu", [...tags, el]), full = game.anomaly.full; look(u, t);
      g.push({ u, n: b * (game.swaps.fills?.(bu) ?? 1 + bu / 100), s: { atk: now1("atk"), dmg: now1("dmg") + (el === u.f.element ? u.f.stats.own ?? 0 : 0), amp: now1("amp"), final: now1("final"), pen: now1("rpen"), cr: now1("rcr"), cd: now1("rcd"), mult: stat(u, "mult", ["ring", `ring-${el}`]) } });
      const keep = ctx; ctx = undefined;
      while (g.reduce((a, x) => a + x.n, 0) >= full - EPS) {
        // A full gauge takes what came first, and the rest waits for the next one. Everybody who filled it counts by their part, each value for itself, and then it strikes once. What the enemy suffers counts as it is when it strikes.
        const by = units.map(() => 0), mix: Record<string, number> = {}; let open = full;
        while (open > EPS) { const x = g[0]!, n = Math.min(open, x.n); x.n -= n; open -= n; by[x.u.i]! += n / full; for (const k in x.s) mix[k] = (mix[k] ?? 0) + x.s[k]! * n / full; if (x.n <= EPS) g.shift(); }
        const all = game.damage({ kind: "anomaly", of: mix.atk! * game.swaps.rings[el]! / 100 * (1 + mix.mult! / 100), dmg: mix.dmg! + now1("vuln"), crit: 1 + Math.min(1, Math.max(0, mix.cr! / 100)) * mix.cd! / 100, res: now1("res"), pen: mix.pen!, def: 0, vuln: 0, amp: mix.amp!, stun: 100, bonus: 0, final: mix.final!, ap: 100, ignores: true });
        anomalies++; units.forEach((v, i) => deal(v, all * by[i]!, "ring")); fire("ring", { who: u, el });
      }
      ctx = keep; return;
    }
    fill(u, b * Math.floor(stat(u, "am", tags)) / 100 * (1 + stat(u, "bu", [...tags, el]) / 100), el, tags, pale);
  }
  /** What one unit of build-up is worth when somebody makes it now. */
  function mass(u: Unit, el: string, tags: string[]): Mass {
    const t = [...tags, el, ...(el === "frost" ? ["ice"] : [])], rest = (1 + (stat(u, "dmg", t) + own(u, el)) / 100) * stat(u, "ap", t) / 100;
    return { el, of: stat(u, "atk", t) * rest, rest, pen: stat(u, "pen", t), by: units.map((v) => +(v === u)) };
  }
  /** Anomaly build-up. The gauge remembers how strong everybody was who filled it, and sets the anomaly off when it is full. */
  function fill(u: Unit, n: number, el: string, tags: string[], pale = false) {
    let g = filling.get(el); if (!g) filling.set(el, g = { by: units.map(() => 0), of: units.map(() => 0), rest: 0, pen: 0, pale: 0, before: 0, ready: 0 });
    const full = game.anomaly.full * (game.anomaly.longer?.(el, g.before) ?? 1) * (1 + game.anomaly.grows) ** Math.min(9, g.before), had = g.by.reduce((a, x) => a + x, g.pale), more = Math.min(n, full - had), x = mass(u, el, tags);
    if (more > 0) { if (pale) g.pale += more; else { g.by[u.i]! += more; g.of[u.i]! += more * x.of; g.rest += more * x.rest; g.pen += more * x.pen; } }
    if (had + n < full || now < g.ready || (on && on.el !== el || wind && el !== "wind") && now < nextMix) return;
    const all = Math.min(full, had + n) - g.pale, of = g.of.reduce((a, y) => a + y, 0) || 1, done: Mass = all > EPS ? { el, of: of / all, rest: g.rest / all, pen: g.pen / all, by: g.of.map((y) => y / of) } : x;
    filling.set(el, { by: units.map(() => 0), of: units.map(() => 0), rest: 0, pen: 0, pale: 0, before: g.before + 1, ready: now + (game.anomaly.rests ?? 0) }); burst(done, u);
  }
  /** What a part of an anomaly does when it goes off. Its strength is the makers'. What helps anomalies, and what the enemy suffers, counts for whoever sets it off, at that moment. */
  function release(x: Mass, part: number, kind: "anomaly" | "disorder", tags: string[], by: Unit): number {
    const t = [...tags, x.el, ...(x.el === "frost" ? ["ice"] : [])], s = (k: string) => stat(by, k, t);
    return game.damage({ kind, of: x.of * part / 100, dmg: 0, crit: kind === "anomaly" ? 1 + Math.min(1, s("anocr") / 100) * s("anocd") / 100 : 1, res: s("res"), pen: x.pen, def: s("shred") + eased(), vuln: s("vuln") + s("amp"), stun: (open() ? game.daze.more + s("stun") : 100) + s("weak"), bonus: s(kind === "anomaly" ? "ano" : "dis"), final: s("final"), ap: 100, amp: 0, ignores: false });
  }
  /** Everybody who filled the gauge gets their part of what it does. */
  function shareOut(x: Mass, d: number, name: string) { const keep = ctx; ctx = undefined; units.forEach((v, i) => { if (x.by[i]! > 0) deal(v, d * x.by[i]!, name); }); ctx = keep; }
  /** An anomaly sets in. If another one is there, both react. */
  function burst(x: Mass, u: Unit) {
    const { el } = x, kind = game.anomaly.kinds[el]; anomalies++; charge(u, game.charge.sets ?? 0); if (!kind) { fire("anomaly", { who: u, el }); return; }
    // While the enemy is windswept, every other anomaly goes off at once and is used up. The wind stays, and whoever made it sets that blow off.
    const isWind = el === "wind", was = on, left = was ? Math.max(0, was.ends - now) : 0; if (was && !isWind && !wind && was.el !== el) mix(was, left, u, false);
    const long = (kind.lasts ?? game.anomaly.lasts) + sum(u, "early", [el]), it = { ...x, ends: now + long, from: u };
    if (isWind) { wind = was ? { ...it, hue: was.el } : it; on = undefined; } else on = it;
    version++; latest = x; if (kind.hit) shareOut(x, release(x, kind.hit, "anomaly", ["ano", `ano-${el}`, `new-${el}`], u), el);
    if (isWind && was) mix(was, left, u, true);
    fire("anomaly", { who: u, el });
    if (wind && !isWind && on === it) { wind.hue = el; mix(it, long, wind.from, true); if (on === it) on = undefined; version++; }
  }
  /** Two anomalies react: what is left of the one goes off at once. */
  function mix(x: Mass, left: number, by: Unit, isWind: boolean) {
    const tags = isWind ? ["ano", `ano-${x.el}`, "vortex"] : ["dis", `dis-${x.el}`], keep = ctx; ctx = undefined; mixes++; nextMix = now + (game.anomaly.rests ?? 0);
    deal(by, release(x, game.anomaly.mixed(x.el, left, isWind) + stat(by, "mult", isWind ? ["vortex"] : tags), isWind ? "anomaly" : "disorder", tags, by), isWind ? "vortex" : "disorder"); ctx = keep;
    if (!isWind) stagger(units[x.by.indexOf(Math.max(...x.by))]!, game.anomaly.jolts ?? 0, ["dis"]); charge(by, game.charge.mixes ?? 0); fire(isWind ? "vortex" : "disorder", { who: by, el: x.el });
  }

  const kindOf = (u: Unit) => (u.kit.flags.has("frost") ? "frost" : u.f.element);
  function hit(u: Unit, h: Hit, c: Ctx) {
    const k = h.main(u.env) * c.scale; if (k <= 0 && !h.daze && !h.build) return;
    if (h.of === "move") {
      const a = u.f.moves[h.move!]; if (!a) throw new Error(`${u.id} has no attack ${h.move}`);
      const rows = h.from ? a.hits.slice(h.from - 1, h.to) : a.hits, own = [...new Set([h.move!, a.kind])], tags = h.as ? [...c.tags.filter((t) => t !== "basic"), h.move!, ...h.as] : [...c.tags.filter((t) => t !== "basic" || a.kind === t), ...own.filter((t) => !c.tags.includes(t))], up = u.f.lifts?.[a.kind] ?? 1, more = (1 + stat(u, "mult", tags) / 100) * up;
      if (!rows.length) throw new Error(`${u.id}: ${h.move} has no hit ${h.from}`);
      { const same = (c.took ??= []).find((x) => x.name === a.name); if (same) same.hits = [...same.hits, ...rows]; else c.took.push({ ...a, hits: rows }); }
      for (const [d, z, e, f, b] of rows) {
        // Without build-up on an element's own fighter, a hit is a plain physical one.
        const el = h.el === "partner" ? kindOf(partnerOf(u)) : h.el ?? (game.relay || game.swaps || b > 0 || u.f.element === "lumiflux" ? (u.kit.flags.has("frost") ? "frost" : u.f.element) : "physical");
        if (game.relay) press(u, b * k * (1 + stat(u, "wear", tags) / 100) * (1 + stat(u, "bu", tags) / 100), c);
        if (wind) tint(u, el);
        if (a.kind === "other" && game.tune) { deal(u, blow(u, "disorder", game.tune.worth * d / 100 * k * (1 + stat(u, "tbb") / 100), el, ["tune", "answer"])); continue; }
        if (d > 0) deal(u, blow(u, "hit", d / 100 * k * more * (a.of ? stat(u, a.of, tags) : basis(u, tags)), el, tags), undefined, tags); if (!game.relay) { stagger(u, z * k, tags); build(u, b * k * up, el, tags, h.pale); } c.energy += e * k; c.charge += f * k;
      }
      if (game.relay || game.swaps) { c.time += game.seconds({ ...a, hits: rows }, 0, 0) * h.main(u.env); c.spare = a.cut === undefined ? 0 : a.sec! - a.cut; }
      c.sure = true; return;
    }
    // Where everybody is on the field, damage counts as one kind only: what "as" says, or else the ability it belongs to.
    const el = h.el ?? (u.kit.flags.has("frost") ? "frost" : u.f.element), tags = h.as ? (game.squad ? h.as : [...c.tags, ...h.as]) : c.tags;
    // Setting an anomaly off once more: the one that is on the enemy, and always the wind while it blows.
    if (h.of === "ano") { const x = wind ?? on; if (x) { deal(u, release(x, k, "anomaly", [...tags, "ano", `ano-${x.el}`, "bloom"], u)); fire("bloom", { who: u }); } return; }
    if (h.of === "lend") { const v = (h.who === "partner" ? partnerOf(u) : h.who === "who" ? args.who as Unit | undefined : named(h.who!)); if (v) { sure = h.fixed; deal(v, blow(v, "hit", k / 100 * basis(v, tags), v.f.element, h.as ?? []), `${u.id}'s ${h.as?.[0] ?? "gift"}`); sure = undefined; } return; }
    const up = Math.max(...tags.map((t) => u.f.lifts?.[t] ?? 1), 1), s = up * (h.of === "atk" ? stat(u, "atk", tags) : h.of === "hp" ? stat(u, "hp", tags) : h.of === "def" ? stat(u, "def", tags) : h.of === "imp" ? stat(u, "imp", tags) : h.of === "ap" ? stat(u, "ap", tags) : h.of === "flat" ? 100 : basis(u, tags));
    if (k > 0) deal(u, blow(u, on4 && tags.includes("crush") ? "anomaly" : "hit", k / 100 * s, el, tags), undefined, tags); if (h.daze) game.relay ? press(u, h.daze(u.env) * c.scale * (1 + stat(u, "bu", tags) / 100), c) : stagger(u, h.daze(u.env) * c.scale, tags); if (h.build) build(u, h.build(u.env) * c.scale, el, tags);
  }
  /** Wears down the enemy's guard. When it is full, whoever filled it breaks it a moment later; for a while after a break nothing counts. */
  function press(u: Unit, by: number, c?: Ctx) {
    const t = game.tune, at = now + Math.min(c?.time ?? 0, u.kit.moves.get(c?.move ?? "")?.time ?? c?.time ?? 0); if (!t || breaker || at < tuned - t.holds + t.pause) return;
    off += by; if (off >= t.full) { breaker = u; breaks = at + t.waits; }
  }
  function tune(u: Unit) { const t = game.tune!; off = 0; breaker = undefined; breaks = Infinity; tuned = now + t.holds; opens++; version++; const keep = ctx, v = units[front]!; ctx = undefined; if (t.blow) deal(v, blow(v, "disorder", t.worth * t.blow / 100 * (1 + stat(v, "tbb") / 100), "", ["tune"]), "tune break", ["tune"]); if (t.leaves && units.some((x) => x.c[t.leaves!]! > 0)) put(u, t.leaves, 1); fire("tune", { who: u }); ctx = keep; }
  /** Puts a mark on the enemy, or with a negative number takes some away. */
  function put(u: Unit, k: string, n: number) {
    const m = game.marks![k]!, was = marks[k], most = m.max + sum(u, "early", [k]), bite = !!m.bite && units.some((v) => v.kit.flags.has(m.bite!));
    if (n < 0) { if (was) { was.n = Math.max(0, was.n + n); if (!was.n) delete marks[k]; version++; fire("used", { who: u, el: k }); } return; }
    if (n === 0) return;
    const x = marks[k] = { n: Math.min(most, (was?.n ?? 0) + n), next: was?.next ?? now + m.every, from: u, ends: now + (m.lasts ?? Infinity) }; version++;
    if (m.how === "each") mark(k, bite ? most : x.n, n); if (m.how === "full" && x.n >= most) { mark(k, x.n); delete marks[k]; } if (m.ends && x.n >= most && !bite) delete marks[k];
    fire("mark", { who: u, el: k, n }); fire(k, { who: u, n });
  }
  /** What marks do when they go off. */
  function mark(k: string, n: number, times = 1) { const x = marks[k]!, m = game.marks![k]!, keep = ctx; ctx = undefined; deal(x.from, blow(x.from, "disorder", m.hit(n) * times * (1 + stat(x.from, "mult", [k]) / 100), m.el, [k]), k); ctx = keep; }
  const basis = (u: Unit, tags: string[]) => (u.kit.flags.has("sheer") ? stat(u, "sf", tags) : u.kit.flags.has("sharp") ? stat(u, "def", tags) : stat(u, "atk", tags));

  function charge(u: Unit, f: number) {
    // Silver Palace: only whoever attacks counts their charge efficiency; the others get their part as it is.
    if (game.swaps) { for (const v of units) v.dec = Math.min(v.kit.energy.max, v.dec + f * (v === u ? stat(v, "er") / 100 : game.charge.others)); return; }
    for (const v of units) { const n = v.dec + f * (v === u ? 1 : game.charge.others) * (1 + stat(v, "dec") / 100); if (v === u) over += Math.max(0, n - game.charge.full); v.dec = Math.min(game.charge.full, n); } }
  function gain(u: Unit, e: number) { if (game.squad && u.c.state! > 0) return; if (game.swaps) { u.en = Math.min(game.swaps.energy, u.en + e); return; } if (u.kit.energy.max && !u.kit.energy.counter) u.en = Math.min(u.kit.energy.max, Math.max(0, u.en + e)); }
  function count(u: Unit, d: Extract<Do, { do: "count" }>) {
    if (d.if && !d.if(u.env)) return;
    if (game.squad && d.name === "sp") { if (d.op !== "+") throw new Error(`${u.id}: Skill Points can only be given`); const n = d.by(u.env); if (n > 0) { sp = Math.min(game.squad.sp.most, sp + n); version++; const keep = args; fire("sp", { who: u, n }); args = keep; } return; }
    const n = d.by(u.env), t = d.to ? (d.to === "partner" ? partnerOf(u) : named(d.to)) : u; version++; if (!t || d.to && !(d.name in t.c)) return;
    t.c[d.name] = d.op === "=" ? n : (t.c[d.name] ?? 0) + (d.op === "+" ? n : -n);
    const e = t.kit.energy; if (e.counter === d.name) t.c[d.name] = Math.min(e.cap, t.c[d.name]!);
  }
  function run(u: Unit, does: Do[], c: Ctx) {
    for (const d of does) {
      if (d.do === "count") { count(u, d); continue; }
      if (d.if && !d.if(u.env)) continue;
      if (d.do === "hit") hit(u, d.hit, c); else if (d.do === "boost") boost(u, d, c); else word(u, d, c);
    }
  }
  const keyOf = (u: Unit, move: string, d: { key: string }, to: string) => `${d.key.startsWith("==") ? "" : u.i}:${d.key[0] === "=" ? "" : move}:${d.key}:${to}`;
  function boost(u: Unit, d: Extract<Do, { do: "boost" }>, c: Ctx) {
    let to = d.to; if (to === "who") { const w = args.who as Unit | undefined; if (!w) return; to = `#${w.i}`; } else if (to === "next" || to === "partner" && game.relay) to = `#${partnerOf(u).i}`;
    const keep = args; args = { ...args, who: to[0] === "#" ? units[Number(to.slice(1))] : to === "self" ? u : lead }; const amount = d.by(u.env); args = keep;
    const key = keyOf(u, c.move, d, to), was = boosts.find((b) => b.key === key), [n, unit] = d.lasts ?? [], end = unit === "s" ? now + n! : unit ? now : Infinity;
    // Where every stack has its own time, a new one only takes the place of the oldest.
    if (d.each && was) { const all = boosts.filter((b) => b.key === key); if (all.length >= d.stacks) boosts.splice(boosts.indexOf(all.reduce((x, y) => (y.until < x.until ? y : x))), 1); }
    if (was && !d.each) { was.stacks = Math.min(was.max, was.stacks + 1); was.amount = was.stacks > 1 ? Math.max(amount, was.amount ?? 0) : amount; was.until = Math.max(was.until, end); }
    else boosts.push({ stat: d.stat, value: d.by, from: u, to, ...(d.on ? { on: d.on } : {}), key, stacks: 1, max: d.each ? 1 : d.stacks, until: end, amount, ...(d.to === "next" && game.relay ? { leaves: Number(to.slice(1)) } : {}), ...(unit === "now" ? { now: true } : {}) });
    version++;
    // Where everybody is on the field, gear answers when somebody makes the enemy take more or amplifies damage.
    if (game.squad && (d.stat === "vuln" || d.stat === "amp")) { const keep = args; fire(d.stat === "vuln" ? "soften" : "amped", { who: u, els: d.on ?? ["arts"], by: ctx?.by ?? "" }); args = keep; }
  }
  const who = (u: Unit, s?: string): Unit[] => (s === undefined || s === "self" ? [u] : s === "partner" ? [partnerOf(u)] : s === "allies" ? units.filter((x) => x !== u) : s === "all" ? units : s === "who" ? (args.who ? [args.who as Unit] : []) : units.filter((x) => x.tags.has(s)));
  function word(u: Unit, d: Extract<Do, { do: "other" }>, c: Ctx) {
    const n = d.by ? d.by(u.env) : 0, a = d.args;
    switch (d.what) {
      case "heal": fire("healed", { who: u }); return; case "shield": fire("shielded", { who: u }); return;
      case "do": c.time += play(u, a[0]!, d.by ? n * c.scale : c.scale); return;
      case "ask": for (const v of who(u, a[0])) if (v.kit.moves.has(a[1]!)) play(v, a[1]!, 1); return;
      case "quick": quick(a[0] ? who(u, a[0])[0]! : partnerOf(u)); return;
      case "inflict": for (let i = Number(a[1] ?? 1); i--; ) on4!.inflict(u, a[0]!); return;
      // By force: "react electric 2 wide", "react nature 1 25 x1.1" (25 seconds, up to 1.1 times the loss).
      case "react": on4!.react(u, a[0]!, n || 1, how(a.slice(2))); return;
      case "take": on4!.take(u, a[0]!); return; case "again": on4!.again(u); return; case "burstof": on4!.burst(u, a[0]!, d.by ? n : 1); return;
      case "vulnerable": for (let i = n || 1; i--; ) on4!.status(u, "vulnerable", false); return;
      case "lift": case "knock": on4!.status(u, d.what, n > 0); return; case "crush": case "breach": on4!.status(u, d.what, false, n || 1); return;
      case "link": links = Math.min(4, links + 1); version++; return;
      case "back": sp = Math.min(game.squad!.sp.most, sp + n); for (const v of units) if (!v.kit.flags.has("selfish")) v.en = Math.max(0, v.en - n * game.squad!.energy * stat(v, "er") / 100); version++; return;
      // While it is still cooling down nothing makes a combo skill ready.
      case "cue": if (!(u.cool.combo! > now + EPS)) u.cued = now + game.squad!.offer; return;
      case "sooner": if (u.cool[a[0]!]! > now) u.cool[a[0]!]! -= n; return;
      case "hasten": for (const v of who(u, a[1])) if (v.cool.combo! > now) v.cool.combo = now + (v.cool.combo! - now) * (1 - n / 100); return;
      // Sharpness isn't energy: only what names Armorers fills it.
      case "energy": if (a[1] === "hit" && ctx) { ctx.energy += n; return; } for (const v of who(u, a[1])) if (v === u || !v.kit.flags.has("sharp") || a[1] === "each.armorer") gain(v, game.squad ? n * stat(v, "er") / 100 : n); version++; return;
      case "dec": for (const v of who(u, a[1])) v.dec = Math.min(game.swaps ? v.kit.energy.max : game.charge.full, v.dec + n); version++; return;
      // What an attack costs is taken from what the same attack brings in.
      case "con": if (n < 0 && ctx && game.relay) { ctx.charge += n; return; } { const x = u.dec + n * (1 + (n > 0 ? stat(u, "dec") : 0) / 100); over += Math.max(0, x - game.charge.full); u.dec = Math.max(0, Math.min(game.charge.full, x)); version++; return; }
      case "extend": if (open()) { const by = Math.min(n, 5 - stretched); if (by > 0) { openUntil += by; stretched += by; } } return;
      case "fill": fill(u, game.anomaly.full * n / 100, a[1] ?? u.f.element, []); return;
      // A part of the Disorder that would happen now, while the anomaly stays, and something from their own Anomaly Proficiency on top.
      case "polar": { const x = wind ?? on; if (!x) return; const tags = ["dis", `dis-${x.el}`]; deal(u, release({ ...x, of: x.of * (game.anomaly.mixed(x.el, Math.max(0, x.ends - now), false) + stat(u, "mult", tags)) / 100 * n / 100 + stat(u, "ap") * Number(a[1] ?? 0) * x.rest }, 100, "disorder", tags, u), "polar"); if (a[2] !== "light") { stagger(u, game.anomaly.jolts ?? 0, ["dis"]); charge(u, game.charge.mixes ?? 0); } return; }
      case "proc": { const el = a[0]!; if (on && !wind && el === on.el && a[1] === "same") { const was = on; mix(was, Math.max(0, was.ends - now), u, false); on = undefined; } burst(mass(u, el, []), u); return; }
      case "shut": if (open()) { openUntil = now; dazed = game.daze.full * n / 100; expire(); } return;
      case "capture": if (latest) { u.kept.push(latest); if (u.kept.length > n) u.kept.shift(); version++; } return;
      case "flash": for (const x of u.kept) deal(u, release(x, n * (1 + stat(u, "mult", ["flash"]) / 100), "anomaly", ["ano", `ano-${x.el}`, "flash"], u), "flash"); return;
      case "drop": u.kept = []; version++; return;
      case "veil": fire("veil", { who: u }); return; case "tell": if (a[0]!.startsWith("cast-")) { tell(u, a[0]!, { who: u }); if (a[0] === "cast-echo") fire("any-echo", { who: u }); } else fire(a[0]!, { who: u }); return;
      case "mark": put(u, a[0]!, n); return;
      case "press": press(u, (game.tune?.full ?? 0) * n / 100, ctx); return;
      case "flick": { const k = a[0]!, keep = ctx; ctx = undefined; deal(u, blow(u, "disorder", game.status! * n, game.marks![k]!.el, [k]), `${k} besides`, [k]); ctx = keep; return; }
      case "pop": { const k = a[0]!, m = game.marks![k]!, had = marks[k]; if (!had && m.how !== "full") return; marks[k] = { ...(had ?? { n: 0, next: 0, ends: 0 }), from: u }; mark(k, m.how === "full" ? m.max + sum(u, "early", [k]) : had!.n, n); if (!had) delete marks[k]; return; }
      case "lose": fire("loss", { who: u, pct: n }); return;
    }
    throw new Error(`${u.id}: can't do ${d.what}`);
  }
  function quick(u: Unit) { const m = u.kit.moves.has("quick") ? "quick" : u.f.moves.quick ? "" : undefined; tell(u, "quick", { who: u }); fire("any-quick", { who: u }); if (m === "quick") play(u, "quick", 1); else if (m === "") { const c = context(u, "quick", 1); const keep = ctx; ctx = c; hit(u, { of: "move", move: "quick", main: () => 1, spread: "one", tags: [] } as unknown as Hit, c); ctx = keep; done(u, c); } }
  const context = (u: Unit, move: string, scale: number): Ctx => ({ u, move, tags: [move, move.replace(/\d+$/, "")].filter((x, i, l) => l.indexOf(x) === i), scale, energy: 0, charge: 0, sure: false, time: 0 });

  function tell(u: Unit, ev: string, a: Args) {
    if (depth > 10) return;
    for (const r of u.rules) {
      if (r[0] !== ev || r[3] > now + EPS) continue;
      const keep = args, before = ctx; args = { ...keep, ...a }; depth++;
      // A rule with a pause only starts it when one of its parts really happens.
      if (r[1]) { if (!r[2].some((d) => !d.if || d.if(u.env))) { args = keep; depth--; continue; } r[3] = (ev === "tick" && r[3] > now - 1 + EPS ? r[3] : now) + r[1]; }
      const c = context(u, `on ${ev}`, 1); c.tags = before && ev !== "tick" ? before.tags.filter((t) => ELEMENTS.includes(t)) : []; ctx = c; run(u, r[2], c); if (c.sure) charge(u, c.charge); ctx = before; args = keep; depth--;
    }
  }
  function fire(ev: string, a: Args, not?: Unit) { for (const u of units) if (u !== not) tell(u, ev, a); }
  function done(u: Unit, c: Ctx) {
    if (game.squad) { for (let i = boosts.length; i--; ) if (boosts[i]!.now && boosts[i]!.from === u) boosts.splice(i, 1); version++; return; }
    if (game.swaps) { gain(u, c.energy); charge(u, c.charge); for (let i = boosts.length; i--; ) if (boosts[i]!.now && boosts[i]!.from === u) boosts.splice(i, 1); version++; return; }
    const er = (v: Unit) => (game.relay ? stat(v, "er") / 100 : 1 + (v.f.stats.erp ?? 0) / 100); gain(u, c.energy * er(u)); if (game.relay) for (const v of units) if (v !== u) gain(v, c.energy * game.relay.shared * er(v)); charge(u, c.charge);
    for (let i = boosts.length; i--; ) if (boosts[i]!.now && boosts[i]!.from === u) boosts.splice(i, 1); version++;
  }
  /** What an ability counts as when it begins: "cast-skill" is calling a skill, whatever its damage counts as, and "deals-basic" is doing that kind of damage. */
  function starts(u: Unit, name: string, m: Move): Set<string> {
    const out = new Set<string>(), as = name === "ult" ? "lib" : name === "intro" || name === "echo" ? name : ""; if (as) out.add(`cast-${as}`); if (name === "echo") out.add("deals-echo");
    for (const d of m.does) if (d.do === "hit" && d.hit.move && (!d.if || d.if(u.env))) {
      const { kind } = u.f.moves[d.hit.move]!; out.add(`deals-${d.hit.as?.[0] ?? kind}`);
      if (d.hit.move.startsWith("s")) out.add("cast-skill"); if (!as && !/^[io]\d/.test(d.hit.move)) out.add(`cast-${kind}`);
    }
    return out;
  }
  /** One attack, from start to what others do because of it. Gives back the seconds it takes in front. */
  function play(u: Unit, name: string, scale = 1): number {
    const m = u.kit.moves.get(name); if (!m) throw new Error(`${u.id} has no ${name}`);
    if (depth > 10 || ++acts > 4000 || scale <= 0) return 0; depth++; (u.parts[name] ??= [0, 0])[0]++; if (way.watch && depth === 1) way.watch(u.id, name, ["begins"], 0, now, { ...u.c, con: u.dec, en: u.en, ...Object.fromEntries(units.filter((v) => v !== u).map((v) => [`en.${v.id}`, v.en])) });
    const c = context(u, name, scale), keep = args, before = ctx; ctx = c; args = { ...keep, who: u };
    // A part of an ability still belongs to it, and the Link bonus covers it too.
    c.by = before?.u === u && before.by ? before.by : c.tags.at(-1)!; if (before?.u === u && before.link) c.link = before.link;
    if (game.relay) for (const k of starts(u, name, m)) tell(u, k, { who: u, real: +(name === "echo") });
    if (links && game.squad && /^(skill|ult)/.test(name)) { c.link = game.squad.link[name === "ult" ? "ult" : "skill"][links - 1]!; links = 0; version++; }
    run(u, m.does, c); const kind = c.tags.at(-1)!, a: Args = { who: u, cost: m.cost, real: +(name === "echo") };
    done(u, c); tell(u, name, a); if (kind !== name) tell(u, kind, a); if (plainly) for (const k of m.kinds ?? []) tell(u, k, a); tell(u, "act", a);
    if (u !== lead) fire("helper-act", a, u); else fire("partner-act", a, u); fire(`ally-${kind}`, a, u); fire(`any-${kind}`, a); fire("ally-act", a, u);
    args = keep; ctx = before; depth--;
    if (m.time !== undefined) return (m.time * Math.min(1, scale) + (game.relay || game.swaps ? 0 : c.time)) * (game.swaps ? 1 : way.lag ?? 1);
    if (game.relay || game.swaps) return Math.max(0, c.time - (c.spare ?? 0)) || (c.time ? 0.05 : 0.5);
    // Extra hits that say neither energy nor charge come along by themselves.
    const all = c.took ?? [], list = all.filter((x) => game.squad || !["basic", "special", "dash"].includes(x.kind) || x.hits.some((h) => h[2] || h[3]));
    return list.length ? list.reduce((s, x) => s + game.seconds(x, c.energy / scale / list.length, c.charge / scale / list.length), 0) + c.time : all.length ? 0.6 + c.time : c.time || 0.5;
  }
  function pass(sec: number) {
    const end = now + sec; if (game.squad) sp = Math.min(game.squad.sp.most, sp + sec * game.squad.sp.second); units[front]!.front += sec;
    const due = (by: number) => { if (breaker && breaks <= by) { now = Math.max(now, breaks); expire(); tune(breaker); } };
    while (nextTick <= end + EPS) {
      due(nextTick); now = nextTick; nextTick += 1; expire(); if (on && now > on.ends + EPS) { on = undefined; version++; } if (wind && now > wind.ends + EPS) { wind = undefined; version++; }
      if (on) { const s = game.anomaly.kinds[on.el]!.second; if (s) shareOut(on, release(on, s, "anomaly", ["ano", `ano-${on.el}`], on.from), on.el); }
for (const [k, x] of Object.entries(marks)) { const m = game.marks![k]!; if (now >= x.ends) { delete marks[k]; continue; } if (m.how !== "tick" || now < x.next - EPS) continue; x.next = now + m.every; mark(k, x.n); if (m.keeps) { x.n = m.keeps(x.n); if (x.n <= 0) delete marks[k]; } fire(`${k}-hit`, { who: x.from }); }
      on4?.tick(); if (!game.relay && !game.squad && !game.swaps) for (const u of units) gain(u, stat(u, "er")); fire("tick", {}); version++;
    }
    due(end); now = Math.max(now, end); expire();
  }
  /** Nothing runs out and no Skill Points come back while an Ultimate takes the picture or a combo skill slows everything down. Only cooldowns go on. */
  function still(sec: number) {
    for (const b of boosts) if (b.until < Infinity) b.until += sec;
    on4?.wait(sec); if (openUntil > 0) openUntil += sec; for (const u of units) if (u.cued >= now - EPS) u.cued += sec;
    now += sec; nextTick += sec; nextStrike += sec; units[front]!.front += sec;
  }
  function expire() { for (let i = boosts.length; i--; ) if (boosts[i]!.until <= now + EPS && !boosts[i]!.now) { boosts.splice(i, 1); version++; } if (openUntil > 0 && now >= openUntil - EPS) { openUntil = -1; chains = 0; worn = 0; version++; fire("close", {}); } }
  function step(u: Unit, name: string, swap: boolean) {
    if (front !== u.i) { const was = units[front]!; front = u.i; version++; tell(was, "leave", { who: was }); tell(u, "enter", { who: u }); fire("swap", { who: u }); }
    const t = play(u, name); pass(Math.max(0.2, swap ? t * (game.behind ?? 0.6) : t));
  }
  const can = (u: Unit, name: string) => { const m = u.kit.moves.get(name)!; return u.en >= m.cost - EPS && !(u.cool[name]! > now + EPS); };
  const pay = (u: Unit, name: string) => { const c = u.kit.moves.get(name)!.cost; if (c) { u.en -= c; version++; fire("spent", { who: u, n: c }); } };
  const takes = (u: Unit) => u.kit.ult ?? game.charge.full;
  const ready = (u: Unit) => u.kit.moves.has("ult") && u.dec >= takes(u) - EPS && !(u.kit.lock && u.kit.lock(u.env));
  const waits = (u: Unit) => way.wait && !open() && (u === lead);
  function ult(u: Unit) { u.dec = Math.max(0, u.dec - takes(u)); u.ults++; version++; step(u, "ult", u !== lead); }
  /** What somebody does while they are in front. */
  function choose(u: Unit): string {
    for (const x of u.kit.use) { if (x.if && !x.if(u.env)) continue; if (!can(u, x.move)) continue; if (waits(u) && u.kit.moves.get(x.move)!.cost && u.en < u.kit.energy.max * 0.9) continue; return x.move; }
    return "basic";
  }

  /** In how many seconds something with a long cooldown is back, if that is soon and nothing else stands in its way. */
  const soon = (u: Unit, within: number) => Math.min(...u.kit.use.map((y) => { const m = u.kit.moves.get(y.move)!, rest = (u.cool[y.move] ?? 0) - now; return (m.wait ?? 0) >= 15 && rest > EPS && rest <= within && u.en >= m.cost - EPS && (!y.if || y.if(u.env)) ? rest : Infinity; }));
  /** One step of a relay: whoever is in front acts, or hands over when they are done. */
  function relay() {
    const u = units[front]!, free = !!u.kit.passes && u.kit.passes(u.env) > 0, full = free || u.dec >= game.charge.full - EPS, x = u.kit.use.find((y) => can(u, y.move) && (!y.if || y.if(u.env)));
    // Nobody leaves a moment before something with a long cooldown is back: they wait for it.
    const wait = full && !free && (!x || x.move === "basic") ? soon(u, game.relay!.waits) : Infinity;
    if (wait < Infinity) { pass(wait); return; }
    if (full && (free || !x || x.move === "basic") && !(u.kit.hold && u.kit.hold(u.env)) || now - since >= game.relay!.stay) {
      const order = way.order ?? units.map((_, i) => i); place = (place + 1) % order.length; const v = units[order[place]!]!; coming = v.i; passed = free;
      // What lasts "until they are switched out" is gone before the parting blow lands.
      for (let i = boosts.length; i--; ) if (boosts[i]!.leaves === u.i) boosts.splice(i, 1);
      if (full) { if (!free) u.dec = 0; if (u.kit.moves.has("outro")) play(u, "outro"); }
      tell(u, "leave", { who: u }); front = v.i; since = now; version++; coming = -1; tell(v, "enter", { who: v }); fire("swap", { who: v });
      pass(full && v.kit.moves.has("intro") ? play(v, "intro") : 0.3); return;
    }
    const name = x?.move ?? "basic", m = u.kit.moves.get(name)!, had = game.charge.full - u.dec; if (m.cost) pay(u, name); if (m.wait) u.cool[name] = now + m.wait; if (name === "ult") u.ults++;
    // A string that only fills the last of the Concerto Energy is broken off as soon as it is full.
    // So is one in the middle of which something with a long cooldown comes back.
    const loose = name === "basic" && !(u.kit.hold && u.kit.hold(u.env)), back = name === "basic" && m.time ? soon(u, m.time) : Infinity;
    over = 0; const t = play(u, name, back < Infinity ? back / m.time! : 1); pass(Math.max(0.1, loose && over > 0 && had > 0 ? t * had / (had + over) : t));
  }

  /** One step of a squad: combo skills and ultimates as soon as they are there, then a battle skill, or else the controlled one keeps hitting. */
  function squad() {
    // Somebody else's battle skill or combo skill stops the controlled one only for a moment. An ultimate takes the picture from everybody.
    // What the controlled one does themselves cuts the recovery after the last blow of a string short.
    const q = game.squad!, u = lead, cut = (v: Unit) => { if (v === u && left <= rest + EPS) left = 0; }, own = (v: Unit, t: number, moment?: number) => pass(v === u ? t : Math.min(t, moment ?? t)), sees = (v: Unit, y: { move: string; if?: Expr }) => v.kit.moves.get(y.move)!.cost > 0 && sp >= v.kit.moves.get(y.move)!.cost - EPS && !(way.save && !open() && sp < q.sp.most - 30) && (!y.if || y.if(v.env)) && !(v.cool[y.move]! > now + EPS);
    if (open()) nextStrike = Math.max(nextStrike, openUntil + 2);
    if (now >= nextStrike) { nextStrike = now + game.strikes; fire("struck", { who: u }); }
    for (const v of units) if (v.cued >= now && way.quiet !== v.i && !(v.kit.lock && v.kit.lock(v.env)) && !(v.cool.combo! > now + EPS)) { v.cued = -1; cut(v); v.cool.combo = now + v.kit.moves.get("combo")!.wait! * (1 - stat(v, "adv") / 100); const t = play(v, "combo"), h = v.kit.moves.get("combo")!.still ?? q.moment.combo; still(h); if (v === u && t > h) pass(t - h); return; }
    if (finish && open() && !(u.kit.changed && u.kit.changed(u.env))) { finish = false; cut(u); const c = context(u, "finisher", 1); c.tags = ["finisher"]; ctx = c; deal(u, blow(u, "hit", stat(u, "atk") * q.finisher / 100, u.kit.flags.has("blade") ? "physical" : u.f.element, c.tags)); ctx = undefined; sp = Math.min(q.sp.most, sp + q.sp.finish); fire("finish", { who: u }); openUntil += u.kit.fin || 2.1; pass(u.kit.fin || 2.1); return; }
    /** Somebody whose battle skill is much stronger right now goes first. */
    const eager = (v: Unit) => v.kit.flags.has("first") && !!v.kit.use[0]!.if && v.kit.use[0]!.if(v.env) > 0;
    const full = (v: Unit) => v.en >= v.kit.energy.max - EPS;
    for (const v of [...units.filter((x) => x !== lead), lead]) if (full(v) && !(way.save === 2 && !open()) && !(v.cool.ult! > now + EPS) && !(v.kit.hold && v.kit.hold(v.env)) && !(way.wait && v !== u && !full(u) && u.en > u.kit.energy.max * 0.5)) { v.en = 0; cut(v); v.ults++; v.cool.ult = now + (v.kit.moves.get("ult")!.wait ?? 10); version++; const t = play(v, "ult"), h = Math.min(t, v.kit.moves.get("ult")!.still ?? t); still(h); if (t > h) pass(t - h); return; }
    const turn = units.filter((v) => (way.spend ?? []).includes(v.i) && v.kit.use.some((y) => sees(v, y))).sort((x, y) => +eager(y) - +eager(x) || (way.first ? +(y === lead) - +(x === lead) : 0) || x.spent - y.spent)[0];
    if (turn) {
      const x = turn.kit.use.find((y) => sees(turn, y))!.move, m = turn.kit.moves.get(x)!; turn.spent = now; cut(turn); sp -= m.cost; if (m.wait) turn.cool[x] = now + m.wait;
      for (const v of units) if (!v.kit.flags.has("selfish")) gain(v, m.cost * q.energy * stat(v, "er") / 100); version++; own(turn, play(turn, x), q.moment.skill); return;
    }
    // A string goes on while the others do what they can do. Its last blow comes at the end, pushes the enemy and gives Skill Points back.
    if (left > EPS) {
      const before = left - rest, t = Math.min(before > EPS ? before : left, 0.5); left -= t; pass(t); if (left <= EPS) left = 0;
      if (before > EPS && left - rest <= EPS) { sp = Math.min(q.sp.most, sp + (u.kit.gives || q.sp.final)); version++; fire("final", { who: u }); } return;
    }
    // Everybody hits. The last blows of those who attack by themselves do nothing but damage.
    const x = u.kit.use.find((y) => !u.kit.moves.get(y.move)!.cost && (!y.if || y.if(u.env)))?.move ?? "basic", m = u.kit.moves.get(x)!; left = play(u, x) * q.slow; rest = m.lands && m.time ? left * (1 - m.lands / m.time) : 0;
    // The others take turns: only one of them attacks at a time, so fewer who can attack means more turns for each.
    const free = units.filter((v) => v !== u && !(v.kit.idle && v.kit.idle(v.env)));
    for (const v of free) { alone = true; play(v, "basic", q.alone * left / q.slow / free.length / (v.kit.moves.get("basic")!.time ?? 3)); alone = false; }
  }

  /** One step where people keep swapping: executions first, then whatever special somebody has ready, and in between ordinary attacks. */
  function swaps() {
    const q = game.swaps!, f = units[front]!, free = (v: Unit) => v.busy <= now + EPS;
    const enter = (v: Unit) => {
      if (v === f) return false; const full = f.en >= q.energy - EPS && v.kit.moves.has("ta");
      front = v.i; version++; tell(f, "leave", { who: f }); tell(v, "enter", { who: v }); fire("swap", { who: v }); pass(q.swap); if (full) { f.en = 0; act(v, "ta"); } return full;
    };
    const act = (v: Unit, name: string, part = 1) => { const m = v.kit.moves.get(name)!, slow = (open() ? 1 : q.slow) * (way.lag ?? 1), t = play(v, name, part) * (part < 1 && m.time === undefined ? part : 1) * slow, at = now; if (m.wait) v.cool[name] = now + m.wait; pass(Math.max(0.05, Math.min(t, (m.leaves ?? t) * slow))); v.busy = at + t; };
    // A stunned enemy doesn't strike, and needs a moment when it is over.
    if (open()) nextStrike = Math.max(nextStrike, openUntil + 2);
    if (now >= nextStrike) {
      nextStrike = now + game.strikes; parrier++; fire("struck", { who: f });
      if (parrier % 2) { stagger(f, q.parry[0], ["parry"]); gain(f, q.parry[1]); charge(f, q.parry[2]); tell(f, "parry", { who: f }); return; }
      tell(f, "dodge", { who: f }); if (free(f) && f.kit.moves.has("counter")) { act(f, "counter"); return; }
    }
    if (open() && finish && free(lead)) { if (!enter(lead)) { finish = false; act(lead, "exec", 1 + worn / 100); } return; }
    // What a helper gives the team lasts long. Doing it again much earlier only costs time in front.
    const lasting = (v: Unit, name: string) => { if (way.thrift === undefined || v === lead || name === "ult" || name === "ta") return false; const g = v.kit.moves.get(name)!.does.filter((d) => d.do === "boost" && !!d.lasts && (d.to === "all" || d.to === "partner")) as Extract<Do, { do: "boost" }>[]; return g.length > 0 && g.every((d) => (boosts.find((b) => b.key === keyOf(v, name, d, d.to))?.until ?? 0) > now + way.thrift!); };
    const fits = (v: Unit, y: { move: string; if?: Expr }) => (y.move === "ta" ? v !== f && f.en >= q.energy - EPS : y.move !== "ult" || v.dec >= v.kit.energy.max - EPS && !(way.wait && v === lead && !open())) && !(v.cool[y.move]! > now + EPS) && (!y.if || y.if(v.env) > 0) && !lasting(v, y.move);
    // Who goes first when several have something ready. A plan that doesn't name the main fighter puts them last.
    const turns = (way.order ?? units.map((_, i) => i)).map((i) => units[i]!), others = turns.filter((v) => v !== lead), inOrder = way.order?.includes(lead.i) ? turns : [...others, lead];
    if (way.gives && f !== lead && f.en >= q.energy - EPS && free(lead)) { enter(lead); return; }
    const mine = !!lead.kit.hold && lead.kit.hold(lead.env) > 0 && free(lead);
    for (const v of open() || mine ? [lead, ...others] : inOrder) if (free(v)) {
      const y = v.kit.use.find((x) => x.move !== "basic" && fits(v, x)); if (!y) { if (mine && v === lead) break; continue; }
      if (enter(v) || y.move === "ta") return; if (y.move === "ult") { v.dec = 0; v.ults++; v.cool.ult = now + q.rest; } act(v, y.move); return;
    }
    const span = inFront + inSecond, next = !mine && second && inSecond <= span * way.share ? second : lead, u = free(next) ? next : [f, lead, second].find((v) => v && free(v)) ?? others.find(free); if (!u) { pass(0.2); return; }
    if (enter(u)) return; const at = now; act(u, "basic", 0.5); if (u === second) inSecond += now - at; else inFront += now - at;
  }

  for (const u of units) for (const b of [...u.kit.always, ...(u.f.extra ?? [])]) boosts.push({ stat: b.stat, value: b.by, from: u, to: b.to === "next" ? "partner" : b.to, ...(b.on ? { on: b.on } : {}), ...(b.if ? { if: b.if } : {}), key: b.key, stacks: 1, max: 1, until: Infinity });
  // The same gear on two people helps the team once.
  for (let i = boosts.length; i--; ) if (boosts[i]!.key.startsWith("==") && boosts.findIndex((b) => b.key === boosts[i]!.key) < i) boosts.splice(i, 1);
  for (const u of units) { if (!u.kit.energy.max) u.en = 0; tell(u, "start", { who: u }); }
  if (game.relay && way.order) front = way.order[0]!;
  const second = way.share > 0 ? units[way.second] : undefined;
  const ends = game.ends ?? [], paces: number[] = [], pace = () => units.reduce((x, u) => x + u.dealt, 0) / Math.max(now, 1);
  while (now < until - EPS && acts < 4000) {
    args = {}; ctx = undefined; depth = 0; const before = now; while (paces.length < ends.length && now >= ends[paces.length]!) paces.push(pace());
    if (game.relay) { relay(); continue; } if (game.squad) { squad(); continue; } if (game.swaps) { swaps(); continue; }
    if (chains > 0 && open()) { const u = [...units.filter((x) => x !== lead), lead].find((x) => !x.chained && x.kit.moves.has("chain")); if (u) { u.chained = true; chains--; openUntil += game.daze.each ?? 0; charge(u, game.charge.chain ?? 0); step(u, "chain", u !== lead); continue; } chains = 0; }
    // A stunned enemy doesn't strike, and needs a moment when it is over.
    if (open()) nextStrike = Math.max(nextStrike, openUntil + 2);
    if (now >= nextStrike) {
      // The enemy strikes: somebody from behind parries and hits back, or whoever is in front dodges and answers.
      nextStrike = now + game.strikes; parrier++;
      const f = units[front]!, p = f.kit.flags.has("parries") ? [f] : units.filter((x) => x.i !== front && x.kit.moves.has("assist") && !x.kit.flags.has("noparry")), u = p.length ? (p.find((x) => x.f.role === "stun") ?? p[(parrier >> 1) % p.length]!) : undefined; fire("struck", { who: f });
      if (u && parrier % 2) { if (!u.kit.flags.has("evades")) stagger(u, 400, ["parry"]); charge(u, game.charge.parry ?? 0); tell(u, "parry", { who: u }); fire("any-parry", { who: u }); step(u, "assist", u !== lead); continue; }
      charge(f, game.charge.dodge ?? 0); tell(f, "dodge", { who: f }); if (f.kit.moves.has("counter")) { step(f, "counter", false); continue; }
    }
    const h = units.find((u) => u !== lead && ready(u) && !(u.kit.hold && u.kit.hold(u.env))); if (h) { ult(h); continue; }
    if (ready(lead) && !waits(lead) && !(lead.kit.hold && lead.kit.hold(lead.env))) { ult(lead); continue; }
    // Helpers swap in for what they can do right away, after the main fighter's big attack if that is the plan.
    const big = way.first ? lead.kit.use.find((y) => y.move !== "basic" && !lead.kit.moves.get(y.move)!.cost && y.if && can(lead, y.move) && y.if(lead.env)) : undefined;
    let went = false;
    if (!big) for (const u of units) if (u !== lead) { const x = u.kit.use.find((y) => u.kit.moves.get(y.move)!.name !== "basic" && (u.kit.moves.get(y.move)!.cost > 0 || y.if) && can(u, y.move) && (!y.if || y.if(u.env))); if (x) { pay(u, x.move); step(u, x.move, true); went = true; break; } }
    if (went) continue;
    const span = open() ? 0 : inFront + inSecond, u = second && !big && !open() && inSecond <= span * way.share ? second : lead, name = choose(u);
    if (u.kit.moves.get(name)!.cost) pay(u, name); step(u, name, false); if (!open()) { if (u === second) inSecond += now - before; else inFront += now - before; }
  }
  while (paces.length < Math.max(1, ends.length)) paces.push(pace());
  return { steady: paces.reduce((x, y) => x + y, 0) / paces.length, total: units.reduce((s, u) => s + u.dealt, 0), by: units.map((u) => u.dealt), parts: units.map((u) => u.parts), front: units.map((u) => Math.round(u.front)), opens, anomalies, mixes, ults: units.map((u) => u.ults), pushed: units.map((u) => u.pushed) };
}
