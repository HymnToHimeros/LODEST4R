import { CHECK_IN } from "../../connections/hoyolab/site";
import { addUp, gift } from "../notices";
import type { GameId, Source } from "../source";

// What HoYoLAB's daily check-in gives in the month that runs. Its calendar can be read without a login.

interface Calendar { retcode: number; data?: { month: number; awards?: { name: string; cnt: number }[] } }
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** Zenless writes "23,000 Dennies" where the game itself calls the thing "Denny". */
const one = (name: string) => name.replace(/ies$/, "y").replace(/(?<!s)s$/, "");

const calendar = (game: GameId & keyof typeof CHECK_IN): Source => {
  const [base, event, sign] = CHECK_IN[game];
  return {
    id: `check-in-gifts-${game}`, game, everyHours: 24,
    from: { name: "HoYoLAB's own calendar", url: "https://www.hoyolab.com" },
    async read(ask, now) {
      const got = JSON.parse(await ask(`${base}/home?${event}`, { headers: { "x-rpc-signgame": sign } })) as Calendar, { month, awards } = got.data ?? {};
      if (got.retcode || !month || !awards?.length) throw new Error("HoYoLAB's calendar of gifts is empty.");
      const parts = awards.map((a, i) => ({ name: `Day ${i + 1}`, gives: [gift(game, game === "zenless" ? one(a.name) : a.name, Number(a.cnt))] }));
      return { gives: [{
        id: "check-in", group: "version", name: "HoYoLAB check-in", how: `Press the button there every day. These are the gifts of ${MONTHS[month - 1]}.`, every: "month",
        parts, gives: addUp(parts.flatMap((p) => p.gives)), sure: "exact", sources: [this.from], seen: new Date(now).toISOString().slice(0, 10),
      }] };
    },
  };
};

export default [calendar("genshin"), calendar("star-rail"), calendar("zenless")];
