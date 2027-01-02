import { advise } from "../../logic/core/advise";
import type { Table } from "../../logic/core/own";
import { thanksOf, trustOf, type Says } from "../../logic/core/says";
import type { Data } from "../../logic/core/teams";
import { READS, sumOfFiles, type Pack } from "../../logic/games";
import made from "../../logic/made.json";
import { PAUSE, type Advisor, type Said } from "./advisor";

// The thinking itself, with every game's files. The worker runs it, and the preview page, which is a single file and can't have a worker.

interface Part { FILES: Record<string, string>; SAYS: Says; open(files: Record<string, unknown>): { data: Data; table: Table } }
interface Ready { data: Data; table: Table; says: Says; made: string }

const parts = import.meta.glob<Part>("../../logic/*/app.ts");
const files = {
  ...import.meta.glob<unknown>(["../../logic/*/*.json", "!../../logic/*/{finds,numbers}.json"], { import: "default" }),
  ...import.meta.glob<unknown>("../../logic/*/{kits,gear}.txt", { query: "?raw", import: "default" }),
};
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function partOf(game: string): Promise<Part> {
  const part = parts[`../../logic/${game}/app.ts`];
  if (!part) throw new Error("There is no team data for this game yet.");
  return part();
}
async function own(game: string): Promise<Ready> {
  const part = await partOf(game);
  const all = await Promise.all(Object.entries(part.FILES).map(async ([what, file]) => [what, await files[`../../logic/${game}/${file}`]!()] as const));
  return { ...part.open(Object.fromEntries(all)), says: part.SAYS, made: (made as Record<string, { made: string }>)[game]?.made ?? "" };
}
/** The server's file, if it came whole and this calculator can read it. */
async function other(game: string, text: string): Promise<Ready> {
  const pack = JSON.parse(text) as Pack, part = await partOf(game);
  if (pack.game !== game || !(pack.needs <= READS) || pack.sum !== sumOfFiles(pack.files) || Object.keys(part.FILES).some((k) => !(k in pack.files))) throw new Error("This file can't be used.");
  return { ...part.open(pack.files), says: part.SAYS, made: pack.made };
}

export function here(): Advisor {
  const ready = new Map<string, Promise<Ready>>(), newer = new Map<string, Promise<Ready>>();
  const built = (game: string) => { if (!ready.has(game)) ready.set(game, own(game)); return ready.get(game)!; };
  return {
    bring: (game, text) => void newer.set(game, other(game, text).catch(() => { newer.delete(game); return built(game); })),
    ask: ({ game, ask, quick }, hear) => {
      let off = false;
      const work = async (g: Ready) => {
        const fixed = { mode: g.says.mode, copies: g.says.copies, trust: trustOf(g.data, g.says), thanks: thanksOf(g.data, g.says), places: Object.keys(g.table.facts.places), made: g.made };
        let step = 0;
        for (const told of advise(g.data, g.table, ask)) {
          if (off) return;
          const said: Said = { ...fixed, told: quick ? { ...told, more: false } : told };
          hear(said);
          if (quick) return;
          // Whoever asks anew in between is heard, and then this one isn't needed any more.
          await wait(step++ ? 0 : PAUSE);
          if (off) return;
        }
      };
      void (async () => {
        try {
          const late = newer.get(game);
          // Newer data that turns out to be broken must not leave anybody without teams.
          if (late) try { await work(await late); return; } catch { newer.delete(game); }
          if (!off) await work(await built(game));
        } catch (e) { if (!off) hear(e instanceof Error ? e : new Error(String(e))); }
      })();
      return () => { off = true; };
    },
  };
}
