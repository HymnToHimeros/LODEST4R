import { describe, expect, it } from "vitest";
import { FLAGS, type Kit } from "../logic/core/notation";
import { load as endfield } from "../logic/endfield/data";
import { load as silver } from "../logic/silver-palace/data";
import { load as rail } from "../logic/star-rail/data";
import { load as waves } from "../logic/wuthering-waves/data";
import { GAME } from "../logic/wuthering-waves/rules";
import { load as zenless } from "../logic/zenless/data";

/** What the fight itself knows in each game: states of the enemy, and kinds of damage that aren't an attack from a list. */
const MORE = {
  "Star Rail": [rail, "break super joy"],
  Zenless: [zenless, "ano dis frost vortex flash ano-electric ano-physical ano-ether new-physical dis-ether dis-physical"],
  "Wuthering Waves": [waves, `answer ${Object.keys(GAME.marks!).join(" ")}`],
  Endfield: [endfield, "arts burst cryo shock electric rot vuln heat freeze nature torn burn"],
  "Silver Palace": [silver, "ring-glacies"],
} as const;
const RECEIVERS = new Set("self partner all allies front next foes foe other who one memo".split(" "));

/** A name that nothing carries would count as 0, and a boost for somebody who doesn't exist would reach nobody, without a word. */
describe("every name in a kit or a piece of gear means something", () => {
  for (const [game, [load, extra]] of Object.entries(MORE)) it(game, () => {
    const b = load().book as unknown as { kits: Map<string, Kit>; gear: Map<string, Kit>; base: Record<string, Record<string, unknown>>; moves?: Record<string, Record<string, { kind: string }>> }, all = [...b.kits.values(), ...b.gear.values()], ids = new Set(b.kits.keys());
    const who = new Set<unknown>([...FLAGS, "sustain", ...all.flatMap((k) => [...k.flags]), ...Object.values(b.base).flatMap((x) => [x.element, x.role, x.camp, x.weapon, x.path, x.group])]);
    const kinds = new Set<string>([...extra.split(" "), ...all.flatMap((k) => [...k.moves.keys()]), ...Object.values(b.moves ?? {}).flatMap((m) => Object.entries(m).flatMap(([n, a]) => [n, a.kind]))]), marks = new Set(extra.split(" ")), odd = new Set<string>();
    const walk = (o: unknown, see: (x: Record<string, unknown>) => void, seen = new Set<unknown>()): void => {
      if (!o || (typeof o !== "object" && typeof o !== "function") || o instanceof Set || seen.has(o)) return; seen.add(o); see(o as Record<string, unknown>);
      for (const v of o instanceof Map ? o.values() : Object.values(o)) walk(v, see, seen);
    };
    const elements = new Set<string>([...Object.values(b.base).map((x) => String(x.element)), "physical", "arts"]), abilities = new Set<string>(all.flatMap((k) => [...k.moves.keys()]));
    /** What may stand behind a dot. Whatever isn't in here is a counter of somebody else's, or has any name. */
    const after: Record<string, { has(x: string): boolean }> = { team: who as Set<string>, spends: who as Set<string>, has: ids, foe: marks, soft: elements, frail: elements, by: abilities, cool: abilities };
    for (const k of all) for (const el of Object.keys(k.makes ?? {})) if (!elements.has(el)) odd.add(`${k.id} makes ${el}`);
    for (const k of all) walk(k, (x) => { for (const t of [x.as, x.of ? x.tags : []]) if (Array.isArray(t)) for (const y of t) kinds.add(y as string); });
    const reaches = (to: string) => { const r = /^(each|allies)\.(.+)$/.exec(to); return r ? who.has(r[2]) : RECEIVERS.has(to) || ids.has(to); };
    for (const k of all) walk(k, (x) => {
      if (typeof x === "function") for (const n of ((x as { names?: Iterable<string> }).names ?? [])) {
        const i = n.indexOf("."); if (i < 0) continue; const a = n.slice(0, i), z = n.slice(i + 1);
        if (after[a] ? !after[a]!.has(z) : !["is", "el", "tag", "got", "p", "self", "who"].includes(a) && !ids.has(a)) odd.add(`${k.id} reads ${n}`);
      }
      if ((x.do === "boost" || x.do === "count") && x.to && !reaches(x.to as string)) odd.add(`${k.id} gives to ${x.to as string}`);
      if (x.do === "boost") for (const o of (x.on as string[] | undefined) ?? []) if (!kinds.has(o) && !who.has(o)) odd.add(`${k.id} boosts ${o}`);
    });
    expect([...odd]).toEqual([]);
  });
});
