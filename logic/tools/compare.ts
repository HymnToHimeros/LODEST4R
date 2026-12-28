// Checks our numbers against gcsim, a free Genshin team simulator that theorycrafters use.
// It only starts gcsim and reads its answer. None of its code is in here.
// Usage: node logic/tools/compare.ts <path to gcsim> [team ...]   team = "raidenshogun+bennett+xiangling+xingqiu"
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { pick } from "../genshin/index.ts";
import { score, GIVEN, type Result } from "../genshin/score.ts";
import type { Member } from "../genshin/team.ts";

const run = promisify(execFile), bin = process.argv[2]!, dir = mkdtempSync(join(tmpdir(), "compare-"));
export const TEAMS = [
  "raidenshogun+bennett+xiangling+xingqiu", "raidenshogun+bennett+kujousara+kaedeharakazuha", "hutao+xingqiu+yelan+zhongli", "neuvillette+furina+kaedeharakazuha+zhongli",
  "nahida:driver+xingqiu+kukishinobu+yelan", "nahida+xingqiu+kukishinobu:hyperbloom-driver+yelan", "arlecchino+bennett+xingqiu+zhongli", "arlecchino+bennett+yelan+kaedeharakazuha",
  "sucrose:driver+fischl+xingqiu+bennett", "sucrose:driver+xiangling+xingqiu+bennett", "neuvillette+fischl+kukishinobu:healer+kaedeharakazuha", "raidenshogun+yelan+xingqiu+nahida", "hutao+xingqiu+zhongli+sucrose", "neuvillette+furina+nahida+zhongli",
];
const NAME: Record<string, string> = { raidenshogun: "raiden", kaedeharakazuha: "kazuha", kujousara: "sara", kukishinobu: "kuki", kamisatoayaka: "ayaka", kamisatoayato: "ayato", sangonomiyakokomi: "kokomi", aratakiitto: "itto", shikanoinheizou: "heizou", yumemizukimizuki: "mizuki" };
/** Our moves in gcsim's words. */
const DO: Record<string, string> = {
  "raidenshogun.sword": "attack:3, charge", "raidenshogun.spear": "attack:5", "kaedeharakazuha.skill": "skill, high_plunge", "sucrose.normals": "attack:4", "nahida.normals": "attack:4", "kukishinobu.normals": "attack:4",
  "ganyu.arrow": "aim[weakspot=1]", "kamisatoayaka.sprint": "dash", "kamisatoayaka.slash": "dash, attack:2, charge", "sangonomiyakokomi.normals": "attack:3", "yaemiko.totems": "skill:3", "tighnari.wreath": "aim[weakspot=1]", "tighnari.slow": "aim[hold=2, weakspot=1]", "alhaitham.slash": "attack:3, dash",
  "cyno.rite": "skill", "cyno.judged": "skill", "cyno.claws": "attack:5", "cyno.plain": "attack:4", "yoimiya.blazing": "attack:5", "yoimiya.plain": "attack:5", "xiao.plunge": "jump, high_plunge", "xiao.plain": "attack:5", "wanderer.air": "attack:2, charge", "wanderer.plain": "attack:3",
  "kamisatoayato.cuts": "attack:3", "kamisatoayato.plain": "attack:5", "lyney.prop": "aim[weakspot=1]", "wriothesley.fists": "attack:5, charge", "wriothesley.plain": "attack:5, charge", "eula.hold": "skill[hold=1]", "eula.swings": "attack:4", "tartaglia.blades": "attack:3, charge", "tartaglia.leave": "skill",
  "mavuika.spin": "charge", "mavuika.finish": "charge[final=1]", "mavuika.plain": "attack:4", "mualani.bite": "dash, dash, dash, attack", "mualani.normals": "attack:3", "kinich.cannon": "attack:2, skill", "kinich.boosted": "attack:2, skill", "kinich.plain": "attack:3", "xilonen.skill": "skill, attack:2",
  "iansan.skill": "skill, attack", "clorinde.dance": "attack:3, skill", "clorinde.plain": "attack:5", "navia.shot": "skill", "navia.swings": "attack:4", "navia.plain": "attack:4", "chiori.skill": "skill:2", "skirk.extinction": "burst", "skirk.flash": "attack:5", "skirk.plain": "attack:5",
  "neuvillette.judgment": "charge", "hutao.spear": "attack, charge, jump", "hutao.plain": "attack:4", "arlecchino.absorb": "charge", "arlecchino.spear": "attack:6", "zhongli.skill": "skill[hold=1]", "kujousara.arrow": "aim[weakspot=0]",
};
const STAT: Record<string, string> = { atk: "atk%", hp: "hp%", def: "def%", em: "em", er: "er", cr: "cr", cd: "cd" };
const MAIN: Record<string, number> = { atk: 0.466, hp: 0.466, def: 0.583, em: 186.5, er: 0.518, cr: 0.311, cd: 0.622 };
const ROLL: Record<string, number> = { atk: 0.0496, hp: 0.0496, def: 0.062, em: 19.82, er: 0.0551, cr: 0.0331, cd: 0.0662 };

export function config(team: Member[], r: Result): string {
  const out: string[] = [], n = (m: Member) => NAME[m.kit.id] ?? m.kit.id;
  team.forEach((m, i) => {
    const s = r.setups[i]!, t = [m.level("combat1"), m.level("combat2"), m.level("combat3")].map((x) => Math.min(x, 9));
    out.push(`${n(m)} char lvl=90/90 cons=${m.con} talent=${t.join()};`, `${n(m)} add weapon="${m.gear.weapon}" refine=${m.gear.rank} lvl=90/90;`, `${n(m)} add set="${m.build.sets}" count=4;`);
    const main = [s.sands, s.goblet, s.circlet].map((x) => (MAIN[x] ? `${STAT[x]}=${MAIN[x]}` : x === "physical" ? "phys%=0.583" : `${x}%=0.466`)).join(" ");
    out.push(`${n(m)} add stats hp=4780 atk=311 ${main};`);
    out.push(`${n(m)} add stats hp=${GIVEN * 253.94} atk=${GIVEN * 16.54} def=${GIVEN * 19.68} ${Object.keys(ROLL).map((k) => `${STAT[k]}=${ROLL[k]! * (GIVEN + ((s.rolls as Record<string, number>)[k] ?? 0))}`).join(" ")};`);
  });
  out.push(`options swap_delay=12 iteration=60 workers=1;`, `target lvl=100 resist=0.1 radius=2 pos=0,2.4 hp=999999999;`, `energy every interval=60,90 amount=${process.env.REAL_ENERGY ? 0 : 6};`);
  out.push(`active ${n(team[r.fight.order[0]!.who]!)};`, `let start = 0;`, `for let i = 0; i < 5; i = i + 1 {`, `start = f();`);
  for (const o of r.fight.order) {
    const m = team[o.who]!, who = n(m), what = DO[`${m.kit.id}.${o.move}`] ?? o.move;
    // Energy is handed out freely unless REAL_ENERGY is set, so that this compares damage and not luck with particles.
    // Fischl calls Oz with whichever is ready, the way people play her.
    out.push(o.move === "wait" ? `delay(${Math.round(m.kit.moves.wait!.time * 60)});` : who === "fischl" ? `if .fischl.skill.ready { fischl skill; } else if .fischl.burst.ready { fischl burst; }` : o.move === "burst" ? `if .${who}.burst.ready { ${who} burst; }` : `${who} ${what};`);
  }
  out.push(`let left = ${Math.round(r.fight.seconds * 60)} - (f() - start);`, `if left > 0 { delay(left); }`, `}`);
  return out.join("\n");
}

export async function gcsim(team: Member[], r: Result, name: string) {
  const file = join(dir, `${name}.txt`), out = join(dir, `${name}.json`);
  writeFileSync(file, config(team, r));
  await run(bin, ["-c", file, "-out", out], { maxBuffer: 1e8, cwd: dir });
  const s = JSON.parse(readFileSync(out, "utf8")).statistics;
  return { dps: s.dps.mean as number, seconds: s.duration.mean as number, each: s.character_dps.map((c: { mean: number }) => c.mean) as number[], raw: s, file };
}

if (process.argv[1]?.endsWith("compare.ts")) {
  const list = process.argv.slice(3).length ? process.argv.slice(3) : TEAMS;
  const rows = await Promise.all(list.map(async (t, i) => {
    const team = t.split("+").map((x) => pick(x)), r = score(team);
    try { return { t, r, team, g: await gcsim(team, r, `t${i}`) }; } catch (e) { return { t, r, team, bad: String((e as { stderr?: string }).stderr || e).split("\n")[0]!.slice(0, 200) }; }
  }));
  for (const { t, r, g, bad, team } of rows) {
    if (!g) { console.log(`${t}\n   gcsim failed: ${bad}`); continue; }
    console.log(`${t}\n   ours ${Math.round(r.dps)}  gcsim ${Math.round(g.dps)}  difference ${((r.dps / g.dps - 1) * 100).toFixed(0)}%   round ${r.fight.seconds.toFixed(1)} vs ${(g.seconds / 5).toFixed(1)}`);
    console.log("   " + team.map((m, i) => `${m.kit.name} ${Math.round(r.dps * r.share[i]!)}/${Math.round(g.each[i]!)}`).join("  "));
  }
  console.log(dir);
}
