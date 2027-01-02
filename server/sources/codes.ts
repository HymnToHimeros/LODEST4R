import { readCodes, readReported } from "../../connections/codes";
import type { GameId, Source } from "../source";

// Gift codes, from two lists that check by themselves which codes still work. One of them being down then costs nothing.
// Open Gacha Codes: https://github.com/torikushiii/OpenGachaCodes. Hoyo Codes: https://github.com/seriaati/hoyo-codes.
// Silver Palace is on neither, so its codes come from Silver Palace Lab's open lists (MIT, https://silverpalacelab.com).

const gacha = (game: GameId, name: string): Source => ({
  id: `open-gacha-codes-${game}`,
  game,
  from: { name: "Open Gacha Codes", url: `https://api.ennead.cc/codes/${name}` },
  everyHours: 1,
  mayBeEmpty: ["codes"],
  // It spells the codes the way the games do, and throws old ones out sooner.
  rank: 12,
  async read(ask) {
    const list = JSON.parse(await ask(this.from.url)) as unknown;
    if (!Array.isArray(list)) throw new Error("This isn't a list of codes.");
    // The note is always sent, so that it takes the place of the other list's.
    return { codes: readCodes(list as Parameters<typeof readCodes>[0]).map(({ code, gives, note = "" }) => ({ id: code.toUpperCase(), name: code, gives, note, sources: [this.from] })) };
  },
});

/** "Primogem*60;Mora*20,000", or just a sentence. */
export const readPairs = (text: string): string[] => {
  const parts = text.split(";").map((r) => r.trim()).filter(Boolean);
  return parts.map((r) => { const [, name, n] = /^"?(.+?)"?\*([\d,]+)$/.exec(r) ?? []; return name ? `${name}, ${Number(n!.replaceAll(",", "")).toLocaleString("en-GB")}` : r; });
};

const hoyo = (game: GameId, name: string): Source => ({
  id: `hoyo-codes-${game}`,
  game,
  from: { name: "Hoyo Codes", url: `https://hoyo-codes.seria.moe/codes?game=${name}` },
  everyHours: 1,
  async read(ask) {
    const got = JSON.parse(await ask(this.from.url)) as { codes?: { code: string; status: string; rewards?: string }[] };
    if (!Array.isArray(got.codes)) throw new Error("This isn't a list of codes.");
    return {
      codes: got.codes.filter((c) => c.status === "OK" && /^[\w-]{3,40}$/.test(c.code))
        .map((c) => ({ id: c.code.toUpperCase(), name: c.code, gives: readPairs(c.rewards ?? ""), note: "Only on one list, may be over", sources: [this.from] })),
    };
  },
});

const silver: Source = {
  id: "silver-palace-lab-codes",
  game: "silver-palace",
  from: { name: "Silver Palace Lab", url: "https://raw.githubusercontent.com/ken-zy/silver-palace-launch-data/main/data/redeem-codes.json", licence: "MIT" },
  everyHours: 6,
  async read(ask) {
    const got = JSON.parse(await ask(this.from.url)) as { codes?: Parameters<typeof readReported>[0] };
    if (!Array.isArray(got.codes)) throw new Error("This isn't a list of codes.");
    return { codes: readReported(got.codes).map(({ code, gives, note = "" }) => ({ id: code.toUpperCase(), name: code, gives, note, sources: [{ name: "Silver Palace Lab", url: "https://silverpalacelab.com" }] })) };
  },
};

export default [
  silver,
  gacha("genshin", "genshin"), gacha("star-rail", "starrail"), gacha("zenless", "zenless"), gacha("wuthering-waves", "wuwa"), gacha("endfield", "endfield"),
  hoyo("genshin", "genshin"), hoyo("star-rail", "hkrpg"), hoyo("zenless", "nap"),
];
