import { gearBuffs, join, type Member } from "./team.ts";
import { play, type Blow, type Fight, type Reaction } from "./fight.ts";
import { read } from "./numbers.ts";
import type { Amount, Buff, StatId } from "./types.ts";

// Turns a played fight into damage, and hands out artifact rolls the way a careful player would.
// Same input, same answer. The formulas are the ones players worked out years ago.

/** A 5-star artifact at +20. */
const MAIN: Record<string, number> = { atk: 0.466, hp: 0.466, def: 0.583, em: 186.5, er: 0.518, cr: 0.311, cd: 0.622 };
/** One average roll. */
const ROLL: Record<string, number> = { atk: 0.0496, hp: 0.0496, def: 0.062, em: 19.82, er: 0.0551, cr: 0.0331, cd: 0.0662 };
const FLAT_ROLL = { hp: 253.94, atk: 16.54, def: 19.68 };
/** The usual yardstick of Genshin theorycrafters: 2 rolls in everything, 20 to spend, at most 10 in one stat. */
export const GIVEN = 2, SPEND = 20, MOST = 10;
/** Damage of a reaction at level 90 before mastery. */
const REACTION = 1446.8535;
const TIMES: Partial<Record<Reaction, number>> = { overload: 2.75, superconduct: 1.5, "electro-charged": 2, swirl: 0.6, bloom: 2, hyperbloom: 3, burgeon: 3, burning: 0.25 };
/** A level 100 enemy with 10% resistance to everything. */
const DEFENCE = 190 / 390, RESIST = 0.1;

export type Rolls = Partial<Record<StatId, number>>;
export interface Setup { sands: string; goblet: string; circlet: string; rolls: Rolls; er: number; needEr: number; /** 1 if the burst is ready every round. */ ready: number }

interface Sheet { hpBase: number; atkBase: number; defBase: number; hp: number; atk: number; def: number; hpFlat: number; atkFlat: number; defFlat: number; em: number; er: number; cr: number; cd: number; dmg: Record<string, number> }

function sheet(m: Member, s: Setup): Sheet {
  const x: Sheet = { hpBase: m.base.hp, atkBase: m.base.atk + m.arm.atk, defBase: m.base.def, hp: 0, atk: 0, def: 0, hpFlat: 4780 + GIVEN * FLAT_ROLL.hp, atkFlat: 311 + GIVEN * FLAT_ROLL.atk, defFlat: GIVEN * FLAT_ROLL.def, em: 0, er: 1, cr: 0.05, cd: 0.5, dmg: {} };
  const add = (stat: string, v: number, el = "all") => { if (stat === "dmg") x.dmg[el] = (x.dmg[el] ?? 0) + v; else (x as unknown as Record<string, number>)[stat]! += v; };
  for (const e of [m.base.extra, m.arm.extra]) add(e.stat, e.value, e.el);
  for (const piece of [s.sands, s.goblet, s.circlet]) if (MAIN[piece]) add(piece, MAIN[piece]!); else add("dmg", piece === "physical" ? 0.583 : 0.466, piece);
  for (const k of Object.keys(ROLL)) add(k, ROLL[k]! * (GIVEN + (s.rolls[k as StatId] ?? 0)));
  return x;
}

/** Stats as the character screen shows them, with bonuses that are always there. */
interface Shown { atk: number; baseAtk: number; hp: number; def: number; em: number; er: number }

export class Scorer {
  readonly fight: Fight;
  private readonly fromBurst = new Set<Buff>();
  readonly team: Member[];
  /** `need` false: energy is no concern, used when somebody is taken out to see what they bring. */
  constructor(team: Member[]) {
    this.team = join(team);
    this.fight = play(this.team);
    for (const m of this.team) for (const b of [...(m.kit.moves.burst?.buffs ?? []), ...gearBuffs(m).filter((g) => g.from === "burst")]) this.fromBurst.add(b);
  }

  private shown(sheets: Sheet[]): Shown[] {
    return sheets.map((s, i) => {
      const x = { hp: s.hp, atk: s.atk, def: s.def, em: s.em, er: s.er };
      for (const r of this.fight.buffs) {
        const b = r.buff;
        if (b.on || b.from || b.lasts !== undefined || b.type || b.el || !(b.stat in x) || b.amount.of) continue;
        if ((b.to === "self" && r.from === i) || b.to === "team") x[b.stat as keyof typeof x] += this.plain(b.amount, r.from);
      }
      return { baseAtk: s.atkBase, atk: s.atkBase * (1 + x.atk) + s.atkFlat, hp: s.hpBase * (1 + x.hp) + s.hpFlat, def: s.defBase * (1 + x.def) + s.defFlat, em: x.em, er: x.er };
    });
  }
  private plain(a: Amount, who: number) { const m = this.team[who]!; return read(a.is ?? 1, m.kit.id, m.level, m.gear) * (a.times ?? 1); }

  /** Damage per round of every blow, in the same order as `fight.blows`. */
  damage(setups: Setup[]): number[] {
    const sheets = this.team.map((m, i) => sheet(m, setups[i]!)), shown = this.shown(sheets), most = Math.max(...shown.map((s) => s.em));
    const value = this.fight.buffs.map((r) => {
      const a = r.buff.amount, s = shown[r.from]!;
      let v = this.plain(a, r.from);
      if (a.of === "teamEm") v *= most;
      else if (a.of && a.of !== "burstCost") v *= Math.max(0, s[a.of] - (a.over ?? 0));
      if (a.cap !== undefined) { const m = this.team[r.from]!; v = Math.min(v, read(a.cap, m.kit.id, m.level, m.gear)); }
      if (a.capBase) v = Math.min(v, a.capBase * s.baseAtk);
      return this.fromBurst.has(r.buff) ? v * setups[r.from]!.ready : v;
    });
    const costs = this.fight.blows.length ? this.team.map((m) => m.cost) : [];
    return this.fight.blows.map((b) => this.one(b, sheets[b.who]!, value, costs, setups[b.who]!.ready));
  }

  private one(b: Blow, s: Sheet, value: number[], costs: number[], ready: number): number {
    let hp = s.hp, atk = s.atk, def = s.def, hpF = s.hpFlat, atkF = s.atkFlat, defF = s.defFlat, em = s.em, cr = s.cr, cd = s.cd, shred = 0, flat = 0, react = 0, times = 1;
    let dmg = (s.dmg.all ?? 0) + (s.dmg[b.el] ?? 0);
    for (const n of b.buffs) {
      const r = this.fight.buffs[n]!, v = value[n]!;
      switch (r.buff.stat) {
        case "atk": atk += v; break; case "atkFlat": atkF += v; break;
        case "hp": hp += v; break; case "hpFlat": hpF += v; break;
        case "def": def += v; break; case "defFlat": defF += v; break;
        case "em": em += v; break; case "cr": cr += v; break; case "cd": cd += v; break;
        case "dmg": dmg += r.buff.amount.of === "burstCost" ? v * costs[b.who]! : v; break;
        case "shred": shred += v; break; case "add": flat += v; break; case "react": react += v; break; case "amp": times += v; break;
      }
    }
    const res = RESIST - shred, through = res < 0 ? 1 - res / 2 : res < 0.75 ? 1 - res : 1 / (1 + 4 * res);
    if (b.burst) return TIMES[b.burst.kind]! * REACTION * (1 + (16 * em) / (2000 + em) + react) * through * b.times;
    const stat = { atk: s.atkBase * (1 + atk) + atkF, hp: s.hpBase * (1 + hp) + hpF, def: s.defBase * (1 + def) + defF, em };
    const m = this.team[b.who]!, h = b.hit!;
    let base = flat;
    for (const p of h.mv!) base += read(p.is, m.kit.id, m.level, m.gear) * (p.times ?? 1) * (p.by ? read(p.by, m.kit.id, m.level, m.gear) : 1) * stat[p.of];
    if (h.perStack) base += read(h.perStack, m.kit.id, m.level) * this.stacks(b.who) * stat.atk;
    if (b.add) base += (b.add === "aggravate" ? 1.15 : 1.25) * REACTION * (1 + (5 * em) / (1200 + em) + react);
    const amp = b.amp ? b.amp.by * (1 + (2.78 * em) / (1400 + em) + react) : 1;
    return base * times * (1 + dmg) * (1 + Math.min(1, Math.max(0, cr)) * cd) * DEFENCE * through * amp * b.times * (h.type === "burst" ? ready : 1);
  }

  private kept = new Map<number, number>();
  /** The Raiden Shogun saves up stacks from everybody else's bursts, plus a little from energy. */
  private stacks(who: number) {
    let n = this.kept.get(who);
    if (n === undefined) {
      const m = this.team[who]!, each = read("combat3.4", m.kit.id, m.level);
      n = Math.min(60, this.team.reduce((a, x, i) => a + (i !== who && this.fight.order.some((o) => o.who === i && o.move === "burst") ? x.cost * each : 0), 0) + (2 * this.fight.seconds) / 4);
      this.kept.set(who, n);
    }
    return n;
  }

  total(setups: Setup[]) { return this.damage(setups).reduce((a, b) => a + b, 0); }

  /** Enough energy first, then whatever helps the team most, one roll at a time. */
  tune(): Setup[] {
    // A burst that only deals damage may not be worth the energy, so both ways are tried.
    const spare = this.team.findIndex((m) => m.build.field && m.kit.moves.burst && !m.kit.moves.burst.buffs && !m.kit.moves.burst.summons && !m.kit.moves.burst.energy);
    const a = this.hand(-1);
    if (spare < 0) return a;
    const b = this.hand(spare);
    return this.total(b) > this.total(a) ? b : a;
  }

  private hand(spare: number): Setup[] {
    const setups = this.team.map((m, i): Setup => {
      const e = this.fight.energy[i]!, uses = this.fight.order.some((o) => o.who === i && o.move === "burst") || m.kit.burstEvery;
      const cost = uses ? m.cost / (m.kit.burstEvery ?? 1) : 0;
      const needEr = Math.max(0, cost - e.flat) / Math.max(1, e.particles);
      let [sands, goblet, circlet] = m.build.main as string[] as [string, string, string];
      const has = (sandsIs: string) => sheet(m, { sands: sandsIs, goblet, circlet, rolls: {}, er: 0, needEr, ready: 1 }).er + gearBuffs(m).filter((b) => b.stat === "er" && !b.from && b.amount.is && typeof b.amount.is === "number").reduce((a, b) => a + (b.amount.is as number), 0);
      let short = i === spare ? 0 : Math.max(0, needEr - has(sands));
      if (short > MOST * ROLL.er! && sands !== "er") { sands = "er"; short = Math.max(0, needEr - has(sands)); }
      // With energy to spare, the timepiece can do something more useful.
      else if (i !== spare && sands === "er" && needEr <= has("er") - MAIN.er! && !["raidenshogun"].includes(m.kit.id)) sands = m.build.subs.find((x) => ["atk", "hp", "em"].includes(x)) ?? "atk";
      const rolls = Math.min(MOST, Math.ceil(short / ROLL.er! - 1e-6));
      const er = has(sands) + rolls * ROLL.er!;
      return { sands, goblet, circlet, rolls: { er: rolls }, er, needEr, ready: cost ? Math.min(1, (er * e.particles + e.flat) / cost) : 1 };
    });
    let now = this.total(setups);
    for (;;) {
      let best = 0, who = -1, stat: StatId | undefined;
      setups.forEach((s, i) => {
        if (Object.values(s.rolls).reduce((a, b) => a + b, 0) >= SPEND) return;
        for (const k of this.team[i]!.build.subs) {
          if ((s.rolls[k] ?? 0) >= MOST - 2 * [s.sands, s.goblet, s.circlet].filter((x) => x === k).length) continue;
          s.rolls[k] = (s.rolls[k] ?? 0) + 1;
          const gain = this.total(setups) - now;
          s.rolls[k]!--;
          if (gain > best) { best = gain; who = i; stat = k; }
        }
      });
      if (who < 0) break;
      // Two at a time is as good and twice as fast.
      const s = setups[who]!, room = Math.min(2, SPEND - Object.values(s.rolls).reduce((a, b) => a + b, 0), MOST - 2 * [s.sands, s.goblet, s.circlet].filter((x) => x === stat).length - (s.rolls[stat!] ?? 0));
      s.rolls[stat!] = (s.rolls[stat!] ?? 0) + room;
      now = this.total(setups);
    }
    return setups;
  }
}

export interface Result { dps: number; share: number[]; setups: Setup[]; fight: Fight; scorer: Scorer }

export function score(team: Member[]): Result {
  const scorer = new Scorer(team), setups = scorer.tune(), each = scorer.damage(setups);
  const share = team.map(() => 0);
  each.forEach((d, i) => { share[scorer.fight.blows[i]!.who]! += d; });
  const sum = share.reduce((a, b) => a + b, 0);
  return { dps: sum / scorer.fight.seconds, share: share.map((x) => x / sum), setups, fight: scorer.fight, scorer };
}

/** How much weaker the team gets when one member isn't there. */
export function without(team: Member[], out: number, setups: Setup[], dps: number): number {
  const rest = team.filter((_, i) => i !== out);
  if (!rest.some((m) => m.build.field)) return 1;
  const s = new Scorer(rest);
  return 1 - s.total(setups.filter((_, i) => i !== out)) / s.fight.seconds / dps;
}
