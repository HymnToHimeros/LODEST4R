import { PAUSE, type Advisor, type Question, type Said } from "./advisor";

// The advisor in a worker, a second program beside the window. It is only there while there is something to work out.

export type Order = { do: "bring"; game: string; text: string } | { do: "ask"; id: number; q: Question } | { do: "stop"; id: number };
export type Answer = { id: number; said?: Said; error?: string };

/** So long after the last answer the worker goes, and its memory with it. */
const IDLE = 90_000;

export function beside(): Advisor {
  let worker: Worker | undefined, last = 0, rest: ReturnType<typeof setTimeout> | undefined;
  const waiting = new Map<number, { hear: (said: Said | Error) => void; /** When its first answer came. */ since?: number }>(), newer = new Map<string, string>();
  const send = (o: Order) => worker?.postMessage(o);
  const quit = () => { clearTimeout(rest); worker?.terminate(); worker = undefined; };
  const open = () => {
    clearTimeout(rest);
    if (worker) return;
    worker = new Worker(new URL("./advisor.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      const w = waiting.get(data.id);
      if (data.said?.told.more) { if (w) w.since ??= Date.now(); } else waiting.delete(data.id);
      if (!waiting.size) { clearTimeout(rest); rest = setTimeout(quit, IDLE); }
      w?.hear(data.said ?? new Error(data.error));
    };
    worker.onerror = (e) => { const all = [...waiting.values()]; waiting.clear(); quit(); for (const w of all) w.hear(new Error(e.message || "It stopped by itself.")); };
    for (const [game, text] of newer) send({ do: "bring", game, text });
  };
  return {
    bring: (game, text) => { newer.set(game, text); send({ do: "bring", game, text }); },
    ask: (q, hear) => {
      open();
      const id = ++last;
      waiting.set(id, { hear });
      send({ do: "ask", id, q });
      return () => {
        const w = waiting.get(id);
        if (!waiting.delete(id)) return;
        // While it thinks hard it hears nothing. Starting anew is quicker than waiting for the end of something nobody wants any more.
        if (!waiting.size && w?.since && Date.now() - w.since > PAUSE - 200) quit(); else send({ do: "stop", id });
      };
    },
  };
}
