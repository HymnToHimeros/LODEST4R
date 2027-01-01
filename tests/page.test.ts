import { describe, expect, it } from "vitest";
import { program } from "../logic/tools/page";
import { files as starRail } from "../logic/star-rail/data";
import { files as zenless } from "../logic/zenless/data";
import { files as waves } from "../logic/wuthering-waves/data";
import { files as endfield } from "../logic/endfield/data";
import { files as palace } from "../logic/silver-palace/data";

describe("the trial page", () => {
  const rooms = new Function(`${program()}\nreturn {starRail,zenless,waves,endfield,palace};`)() as Record<string, (e: unknown) => { known: { team: string[] }[]; rules: { play: (team: string[], lead?: string) => { dps: number; lead: string } } }>;
  it.each([["starRail", starRail], ["zenless", zenless], ["waves", waves], ["endfield", endfield], ["palace", palace]] as [string, () => unknown][])("%s: has everything it needs to play a team on the spot", (name, files) => {
    const d = rooms[name]!(files()), team = d.known[0]!.team, r = d.rules.play(team);
    expect(r.dps, team.join("+")).toBeGreaterThan(0); expect(team).toContain(r.lead);
  }, 30000);
});
