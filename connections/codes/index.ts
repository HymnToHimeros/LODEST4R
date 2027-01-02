import type { Connection, Job } from "../../app/core/connection";
import type { About } from "../../app/core/types";

// Gift codes. Open Gacha Codes (https://github.com/torikushiii/OpenGachaCodes) gathers those that still work for five of the games.
// Silver Palace isn't on it, so its codes come from Silver Palace Lab's open lists (MIT, https://silverpalacelab.com).
// The LODEST4R server asks both of them every six hours. Only when it is switched off or hasn't answered for a day does this PC ask them itself.

type Codes = NonNullable<About["codes"]>;

/** Rewards nobody has a name for yet come as long numbers. Those say nothing to a person. */
export const readCodes = (list: { code: string; rewards?: string[] }[]): Codes =>
  list.filter((c) => /^[\w-]{3,40}$/.test(c.code)).map((c) => {
    const named = (c.rewards ?? []).filter((r) => !r.startsWith("Unknown reward"));
    return { code: c.code, gives: named.map((r) => r.replace(/ x(\d+)$/, (_, n: string) => `, ${Number(n).toLocaleString("en-GB")}`)), ...(!named.length && { note: "Rewards not named yet" }) };
  });

export const readReported = (list: { code: string; status: string; rewards_en?: string }[]): Codes =>
  list.filter((c) => c.status !== "expired" && /^[\w-]{3,40}$/.test(c.code)).map((c) => ({
    code: c.code, gives: c.rewards_en ? [c.rewards_en.replace(/ ×(\d+)/g, ", $1")] : [], ...(c.status === "reported" && { note: "Reported by players, may be over" }),
  }));

const DAY = 86_400_000;
/** The server's list, as long as it is fresh. An empty one counts too: then there is no code right now. */
export const toldCodes = ({ live }: Pick<Job, "live">, now = Date.now()): Codes | undefined =>
  live?.codes && now - live.at < DAY ? live.codes.map(({ name, gives, note }) => ({ code: name, gives, ...(note && { note }) })) : undefined;

const from = (id: string, game: string): Connection => ({
  id,
  open: ["api.ennead.cc"],
  everyMinutes: 60,
  async run(job) {
    const told = toldCodes(job), { ask } = job;
    if (told) return { about: { codes: told } };
    const list = JSON.parse(await ask({ method: "GET", url: `https://api.ennead.cc/codes/${game}`, headers: {} })) as unknown;
    if (!Array.isArray(list)) throw new Error("The list of codes can't be read right now.");
    return { about: { codes: readCodes(list as Parameters<typeof readCodes>[0]) } };
  },
});

const silver: Connection = {
  id: "silver-palace-codes",
  open: ["raw.githubusercontent.com"],
  everyMinutes: 60,
  async run(job) {
    const told = toldCodes(job), { ask } = job;
    if (told) return { about: { codes: told } };
    const got = JSON.parse(await ask({ method: "GET", url: "https://raw.githubusercontent.com/ken-zy/silver-palace-launch-data/main/data/redeem-codes.json", headers: {} })) as { codes?: Parameters<typeof readReported>[0] };
    return { about: { codes: readReported(got.codes ?? []) } };
  },
};

export default [from("genshin-codes", "genshin"), from("star-rail-codes", "starrail"), from("zenless-codes", "zenless"), from("wuthering-codes", "wuwa"), from("endfield-codes", "endfield"), silver];
