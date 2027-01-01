// Plays teams out with gcsim and hands out artifact rolls the same way for everybody.
// gcsim runs as a separate program. Nothing of it is in this repository; only the resulting numbers are kept.
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cpus, tmpdir } from "node:os";
import { join } from "node:path";
import type { Script } from "./build.ts";

export interface Played { dps: number; seconds: number; per: number[]; waits: number[]; hps: number; rolls: Record<string, Rolls>; script: string; carry: string; gear: Script["gear"]; error?: string }
export type Rolls = Record<string, number>;

const ROLL: Record<string, number> = { "atk%": 0.0496, "hp%": 0.0496, "def%": 0.062, em: 19.82, er: 0.0551, cr: 0.0331, cd: 0.0662 };
const dir = mkdtempSync(join(tmpdir(), "teams-"));
process.on("exit", () => rmSync(dir, { recursive: true, force: true }));
let count = 0;

export function sim(gcsim: string, text: string, iterations: number): Promise<any> {
  const f = join(dir, `${process.pid}-${count++}`);
  writeFileSync(`${f}.txt`, text.replace(/iteration=\d+/, `iteration=${iterations}`));
  return new Promise((done, fail) => execFile(gcsim, ["-c", `${f}.txt`, "-out", `${f}.json`, "-nb"], { env: { ...process.env, GOMAXPROCS: "1" }, timeout: 60000 }, (e, out, err) => {
    if (e) { rmSync(`${f}.txt`, { force: true }); return fail(new Error(String(err || out || e).trim().split("\n").slice(0, 2).join(" ").slice(0, 300))); }
    const s = JSON.parse(readFileSync(`${f}.json`, "utf8")).statistics;
    rmSync(`${f}.txt`, { force: true }); rmSync(`${f}.json`, { force: true });
    done(s);
  }));
}

/** Every stat gets 2 rolls, and 20 more go where they help, at most 10 on one stat. */
const line = (who: string, r: Rolls) => `${who} add stats def=39.36 hp=507.88 atk=33.08 ${Object.entries(ROLL).map(([k, v]) => `${k}=${(v * (2 + (r[k] ?? 0))).toFixed(4)}`).join(" ")};`;
export const insert = (text: string, rolls: Record<string, Rolls>) => Object.entries(rolls).reduce((t, [who, r]) => t.replace(new RegExp(`(\\n|^)(${who} add stats [^\\n]*)`), (_, a, b) => `${a}${b}\n${line(who, r)}`), text);

/** The rolls somebody starts with, from their main stats. */
export const begin = (mains: string): Rolls => (/cr=/.test(mains) ? { cr: 4, cd: 10, er: 6 } : /em=.*em=/.test(mains) ? { em: 10, er: 10 } : { cr: 10, cd: 6, er: 4 });
/** Everybody's main stats as the script has them. */
export const worn = (text: string): Record<string, string> => Object.fromEntries([...text.matchAll(/^(\w+) add stats hp=4780 atk=311 (.*);/gm)].map((m) => [m[1]!, m[2]!]));

/** `start` are the rolls to begin with. When they come from the same team, moving them two at a time is enough (`steps`). */
export async function play(gcsim: string, s: Script, fast = 25, slow = 150, quick = false, start: Record<string, Rolls> = {}, steps = [4, 2]): Promise<Played> {
  const who = [...s.text.matchAll(/^(\w+) char /gm)].map((m) => m[1]!);
  const mains = worn(s.text);
  const scale = (x: string) => (/def%/.test(mains[x]!) ? "def%" : /hp%/.test(mains[x]!) ? "hp%" : "atk%");
  const rolls: Record<string, Rolls> = Object.fromEntries(who.map((x) => [x, start[x] ? { ...start[x] } : begin(mains[x]!)]));
  let text = s.text;
  const base = { rolls, carry: s.carry, gear: s.gear };
  try {
    const run = async (n = fast) => sim(gcsim, insert(text, rolls), n);
    let at = await run(), dps = at.dps.mean as number;
    // Who prepares first matters, for example who puts which element on the enemy. The usual order wins a tie.
    if (s.orders.length < 7) for (const other of s.orders) {
      const kept = text; text = other;
      const r = await run().catch(() => undefined);
      if (r && r.dps.mean > dps * 1.03) { at = r; dps = r.dps.mean; } else text = kept;
    }
    // Moves a few rolls from one stat to another and keeps what makes the whole team stronger.
    for (const step of quick ? [] : steps) {
      const share = who.map((x, i) => [x, at.character_dps[i].mean / dps] as const).sort((a, b) => b[1] - a[1]);
      for (const [x, part] of share) {
        // Someone who barely deals damage only needs enough energy.
        const moves: [string, string][] = part > 0.12
          ? ["er", "cr", "cd", scale(x), "em"].flatMap((to) => ["er", "cd", "cr", scale(x), "em"].filter((from) => from !== to).map((from) => [from, to] as [string, string]))
          : [["cr", "er"], ["cd", "er"], ["er", "cr"], ["er", "em"]];
        for (const [from, to] of moves) {
          for (let turn = 0; turn < 2; turn++) {
            const old = rolls[x]!;
            if ((old[from] ?? 0) < step || (old[to] ?? 0) + step > 10) break;
            rolls[x] = { ...old, [from]: old[from]! - step, [to]: (old[to] ?? 0) + step };
            const r = await run();
            if (r.dps.mean > dps * 1.008) { dps = r.dps.mean; at = r; } else { rolls[x] = old; break; }
          }
        }
      }
    }
    const end = quick ? at : await run(slow);
    return { ...base, script: text, dps: end.dps.mean, seconds: end.duration.mean, per: end.character_dps.map((c: any) => c.mean), hps: end.hps?.mean ?? 0,
      waits: end.failed_actions.map((f: any) => Object.values(f).reduce((a: number, b: any) => a + b.mean, 0)) };
  } catch (e) { return { ...base, script: text, dps: 0, seconds: 0, per: [], waits: [], hps: 0, error: (e as Error).message }; }
}

/** Runs many at once, as many as the computer has cores. */
export async function many<T, R>(list: T[], work: (t: T, i: number) => Promise<R>, wide = cpus().length): Promise<R[]> {
  const out: R[] = []; let next = 0;
  await Promise.all(Array.from({ length: wide }, async () => { while (next < list.length) { const i = next++; out[i] = await work(list[i]!, i); } }));
  return out;
}
