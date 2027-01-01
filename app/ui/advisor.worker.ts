import type { Answer, Order } from "./advisor.beside";
import { here } from "./advisor.work";

// The worker's side: takes questions from the window and sends the answers back.

const advisor = here(), going = new Map<number, () => void>();
const say = (a: Answer) => postMessage(a);
addEventListener("message", ({ data: o }: MessageEvent<Order>) => {
  if (o.do === "bring") advisor.bring(o.game, o.text);
  else if (o.do === "stop") { going.get(o.id)?.(); going.delete(o.id); }
  else going.set(o.id, advisor.ask(o.q, (x) => { if (x instanceof Error) say({ id: o.id, error: x.message }); else say({ id: o.id, said: x }); if (x instanceof Error || !x.told.more) going.delete(o.id); }));
});
