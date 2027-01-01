import { describe, expect, it } from "vitest";
import { ALIVE, fits, ideas, teamsFor, usual, type Data } from "../logic/core/teams";
import { load as genshin } from "../logic/genshin/data";
import { load as starRail } from "../logic/star-rail/data";
import { load as zenless } from "../logic/zenless/data";
import { load as waves } from "../logic/wuthering-waves/data";
import { load as endfield } from "../logic/endfield/data";
import { load as palace } from "../logic/silver-palace/data";

const games: [string, () => Data][] = [["Genshin", genshin], ["Star Rail", starRail], ["Zenless", zenless], ["Wuthering Waves", waves], ["Endfield", endfield], ["Silver Palace", palace]];
const key = (t: string[]) => [...t].sort().join("+");
const everyone = (d: Data) => Object.fromEntries(d.people.filter((p) => !p.unreleased).map((p) => [p.id, usual(p)]));

describe("teams make sense to a player", () => {
  it.each(games)("%s: its own teams belong to their main fighter", (_, load) => {
    const d = load(), listed = new Set(d.known.map((k) => key(k.team)));
    const own = d.strengths.filter((s) => !listed.has(key(s.team)));
    expect(own.length).toBeGreaterThan(5);
    expect(own.filter((s) => !fits(d, s)).map((s) => s.team.join("+"))).toEqual([]);
    for (const x of ideas(d, everyone(d))) expect(fits(d, x.detail.strength, everyone(d)), x.members.join("+")).toBe(true);
  }, 60000);
  it.each(games)("%s: none of its own teams is worse than the guides' best for that fighter", (_, load) => {
    const d = load(), stays = new Map(d.people.map((p) => [p.id, p.stays ?? 0])), listed = new Set(d.known.map((k) => key(k.team)));
    const value = (s: { team: string[]; dps: number }) => s.dps * (d.rules.alive ?? ALIVE)[Math.min(2, s.team.reduce((a, x) => a + stays.get(x)!, 0))]!, best = new Map<string, number>();
    for (const s of d.strengths) if (listed.has(key(s.team))) best.set(s.lead, Math.max(best.get(s.lead) ?? 0, value(s)));
    const shown = [...d.strengths, ...ideas(d, everyone(d)).map((x) => x.detail.strength)].filter((s) => !listed.has(key(s.team)));
    expect(shown.filter((s) => value(s) < (best.get(s.lead) ?? 0)).map((s) => s.team.join("+"))).toEqual([]);
  }, 60000);
  it("never sells Phainon as Aventurine Waveflair's passenger", () => {
    const d = starRail(), his = teamsFor(d, everyone(d)).filter((t) => t.members.includes("phainon"));
    expect(his[0]!.detail.strength.lead).toBe("phainon"); expect(his[0]!.detail.strength.share[his[0]!.detail.strength.team.indexOf("phainon")]).toBeGreaterThan(0.5);
    for (const t of his) expect(t.members, t.members.join("+")).not.toContain("aventurine-waveflair");
  }, 60000);
  it("still finds something for an account where nobody fits together", () => {
    const d = starRail();
    for (const l of [["phainon", "aventurine-waveflair", "archer", "acheron"], ["seele", "blade", "clara", "gepard", "bailu"]]) expect(teamsFor(d, Object.fromEntries(l.map((x) => [x, 0]))).length, l.join()).toBeGreaterThan(0);
  }, 60000);
});
