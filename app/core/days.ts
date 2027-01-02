import { said } from "./said";

const two = (n: number) => String(n).padStart(2, "0");
/** On this computer's calendar. */
export const monthOf = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}`; };
export const dayOf = (t: number) => `${monthOf(t)}-${two(new Date(t).getDate())}`;
/** A moment in a few words, such as "today at 21:04". */
export function when(t: number, now = Date.now()): string {
  const time = said(t, { hour: "2-digit", minute: "2-digit" });
  const day = dayOf(t) === dayOf(now) ? "today" : dayOf(t) === dayOf(now - 86_400_000) ? "yesterday" : said(t, { day: "numeric", month: "short" });
  return `${day} at ${time}`;
}
