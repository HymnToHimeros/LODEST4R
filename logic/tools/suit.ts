// Finds out what suits a team: artifact sets, weapons and sands for everybody, how long the main fighter stays on the field,
// and whether bursts that weren't ready in time are caught up on. A change only stays if the whole team deals clearly more damage with it.
// What is tried comes from the playbook, plus the sets and weapons anybody can carry for the others.
import { LUNAR, LUNAR_SETS, SANDS, SHARED, stat, type Script, type Way } from "./build.ts";
import { fromSim, people, ways } from "./common.ts";
import { begin, insert, play, sim, worn, type Played, type Rolls } from "./play.ts";

/** Sets helpers wear for the team, and weapons that give everybody energy. */
const CARRY = ["noblesseoblige", "instructor", "tenacityofthemillelith"];
const FAVONIUS: Record<string, string> = { sword: "favoniussword", claymore: "favoniusgreatsword", polearm: "favoniuslance", bow: "favoniuswarbow", catalyst: "favoniuscodex" };
const TRIES = 14, CLEARLY = 1.015, FIGHT = 80;

/** A teammate whose burst wasn't ready in time uses it as soon as it is, and the main fighter goes on after that. */
export function late(text: string, lead: string): string {
  const [before, rest] = text.split("  let t0 = f();") as [string, string], at = rest.indexOf("  while f() < t0"), turn = /if \.(\w+)\.burst\.ready \{ \1 burst; \}/g;
  const who = [...new Set([...rest.slice(0, at).matchAll(turn)].map((m) => m[1]!))].filter((x) => x !== lead);
  if (!who.length) return text;
  const open = rest.slice(0, at).replace(turn, (all, x) => (who.includes(x) ? `if .${x}.burst.ready { ${x} burst; q${x} = 1; }` : all));
  const loop = rest.slice(at).replace(/(while f\(\) < t0 \+ \d+ \{)/, `$1 ${who.map((x) => `if q${x} == 0 && .${x}.burst.ready { ${x} burst; q${x} = 1; }`).join(" ")}`);
  return `${before.replace("for let i=0;", `${who.map((x) => `let q${x} = 0;`).join(" ")}\nfor let i=0;`)}  let t0 = f(); ${who.map((x) => `q${x} = 0;`).join(" ")}${open}${loop}`;
}

/** The main fighter stays this many times as long. Every fight still lasts about as long as the others. */
export function stay(text: string, times: number): string {
  let field = 0;
  const t = text.replace(/while f\(\) < t0 \+ (\d+)/, (_, n) => { field = Math.round(Number(n) * times); return `while f() < t0 + ${field}`; });
  return field ? t.replace(/(for let i=0; i<)\d+/, `$1${Math.max(3, Math.round((FIGHT * 60) / field))}`) : t;
}

/** A teammate comes back in the middle of the main fighter's time and uses their skill once more, when it is ready by then. Players do that for energy, or to put an element back on. */
export function again(text: string, who: string): string {
  const [before, rest] = text.split("  let t0 = f();") as [string, string], at = rest.indexOf("  while f() < t0"), field = Number(/while f\(\) < t0 \+ (\d+)/.exec(rest)?.[1] ?? 0);
  const use = new RegExp(`(?:^|[\\s{])(${who} (?:[a-z_]+(?:\\[[^\\]]*\\])?(?::\\d+)?, )*skill[^;}]*;)`, "m").exec(rest.slice(0, at))?.[1];
  if (!use || !field) return text;
  return `${before.replace("for let i=0;", `let a${who} = 0;\nfor let i=0;`)}  let t0 = f(); a${who} = 0;${rest.slice(0, at)}${rest.slice(at).replace(/(while f\(\) < t0 \+ \d+ \{)/, `$1 if a${who} == 0 && f() > t0 + ${Math.round(field / 2)} && .${who}.skill.ready { ${use} a${who} = 1; }`)}`;
}

interface Plan { times: number; late: boolean; again: string[]; set: Record<string, string>; arm: Record<string, [string, number]>; sands: Record<string, string> }

/** The script with a plan's changes written in. */
function dress(s: Script, plan: Plan, text: string): Script {
  const gear = structuredClone(s.gear), lead = plan.late && s.carry ? simOf(s, s.carry) : "";
  let t = plan.times === 1 ? text : stay(text, plan.times);
  if (plan.late) t = late(t, lead);
  for (const w of plan.again) t = again(t, w);
  for (const [w, set] of Object.entries(plan.set)) { t = t.replace(new RegExp(`(${w} add set=)"[^"]*"`), `$1"${set}"`); gear[fromSim.get(w)!]!.set = set; }
  for (const [w, [arm, refine]] of Object.entries(plan.arm)) { t = t.replace(new RegExp(`(${w} add weapon=)"[^"]*" refine=\\d`), `$1"${arm}" refine=${refine}`); gear[fromSim.get(w)!]!.weapon = arm; }
  for (const [w, sands] of Object.entries(plan.sands)) { t = t.replace(new RegExp(`((?:^|\\n)${w} add stats hp=4780 atk=311 )\\S+`), `$1${SANDS[sands]}`); const g = gear[fromSim.get(w)!]!; g.main = [sands, ...g.main.slice(1)]; }
  return { ...s, text: t, orders: [], gear };
}
/** A script in the gear a team ended up with when it was played out. Battle pass weapons and 5-star ones aren't refined. */
export function wear(s: Script, gear: Script["gear"], once: (weapon: string) => boolean): Script {
  let text = s.text;
  for (const w of Object.keys(worn(s.text))) {
    const g = gear[fromSim.get(w)!];
    if (g) text = text.replace(new RegExp(`(${w} add weapon=)"[^"]*" refine=\\d`), `$1"${g.weapon}" refine=${once(g.weapon) ? 1 : 5}`).replace(new RegExp(`(${w} add set=)"[^"]*"`), `$1"${g.set}"`)
      .replace(new RegExp(`((?:^|\\n)${w} add stats hp=4780 atk=311 )\\S+`), `$1${stat(g.main[0]!)}`);
  }
  return { ...s, text, orders: [], gear };
}
const simOf = (s: Script, id: string) => [...s.text.matchAll(/^(\w+) char /gm)].map((m) => m[1]!).find((w) => fromSim.get(w) === id) ?? "";

/** Plays a team out in the gear and at the pace that suit it best. */
export async function suited(gcsim: string, s: Script, start: Record<string, Rolls> = {}, slow = 80, steps = [4, 2]): Promise<Played> {
  const mains = worn(s.text), who = Object.keys(mains), team = who.map((w) => fromSim.get(w)!), dendro = team.some((id) => people.get(id)?.element === "dendro");
  let rolls: Record<string, Rolls> = Object.fromEntries(who.map((w) => [w, start[w] ?? begin(mains[w]!)])), plan: Plan = { times: 1, late: false, again: [], set: {}, arm: {}, sands: {} }, text = s.text, dps = 0;
  const go = async (p: Plan, r = rolls, t = text) => ((await sim(gcsim, insert(dress(s, p, t).text, r), TRIES).catch(() => undefined))?.dps.mean ?? 0) as number;
  // Who prepares first matters, for example who puts which element on the enemy. The usual order wins a tie.
  dps = await go(plan);
  if (s.orders.length < 7) for (const other of s.orders) { const d = await go(plan, rolls, other); if (d > dps * 1.03) { dps = d; text = other; } }
  const use = async (p: Partial<Plan>, r = rolls) => { const next = { ...plan, ...p }, d = await go(next, r); if (d <= dps * CLEARLY) return false; dps = d; plan = next; rolls = r; return true; };
  const pace = async () => { for (const times of [0.8, 1, 1.25]) for (const late of [false, true]) if (times !== plan.times || late !== plan.late) await use({ times, late }); };
  await pace();
  const was = JSON.stringify([plan.set, plan.arm, plan.sands]);
  for (const w of who) {
    const id = fromSim.get(w)!, main = s.carry === id, mine = ways.filter((x) => x.id === id), way: Way = mine.find((x) => !!x.field === main) ?? mine[0]!, wears = (x: string) => plan.set[x] ?? s.gear[fromSim.get(x)!]!.set;
    const sets = [...way.sets, ...way.also, ...(main ? [] : [...CARRY, ...(dendro ? ["deepwoodmemories"] : [])])];
    for (const set of new Set(sets)) if (set !== wears(w) && !(SHARED.has(set) && who.some((x) => x !== w && wears(x) === set)) && !(LUNAR_SETS.has(set) && !team.some((x) => LUNAR.has(x)))) await use({ set: { ...plan.set, [w]: set } });
    const energy = FAVONIUS[people.get(id)!.weapon!]!, arms: [string, number][] = [...way.arms, ...(main ? [] : [[energy, 5] as [string, number]])];
    for (const arm of arms) if (arm[0] !== (plan.arm[w]?.[0] ?? s.gear[id]!.weapon)) await use({ arm: { ...plan.arm, [w]: arm } });
    // Energy on the sands or a stat on them, with the rolls it frees or takes.
    const r = rolls[w]!, grow = way.main.includes("em") ? "em" : way.main.includes("hp") ? "hp" : way.main.includes("def") ? "def" : "atk";
    if (way.main[0] !== "er") {
      const to = grow === "em" ? "em" : (r.cd ?? 0) < 10 ? "cd" : "cr", n = Math.min(r.er ?? 0, 10 - (r[to] ?? 0));
      if (!(await use({ sands: { ...plan.sands, [w]: "er" } })) && n >= 2) await use({ sands: { ...plan.sands, [w]: "er" } }, { ...rolls, [w]: { ...r, er: r.er! - n, [to]: (r[to] ?? 0) + n } });
    } else await use({ sands: { ...plan.sands, [w]: grow } });
  }
  for (const w of who) if (fromSim.get(w) !== s.carry) await use({ again: [...plan.again, w] });
  if (JSON.stringify([plan.set, plan.arm, plan.sands]) !== was) await pace();
  return play(gcsim, dress(s, plan, text), 10, slow, false, rolls, steps);
}
