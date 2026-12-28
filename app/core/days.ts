const two = (n: number) => String(n).padStart(2, "0");
/** On this computer's calendar. */
export const monthOf = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}`; };
export const dayOf = (t: number) => `${monthOf(t)}-${two(new Date(t).getDate())}`;
/** A moment in a few words, such as "today at 21:04". */
export function when(t: number, now = Date.now()): string {
  const time = new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const day = dayOf(t) === dayOf(now) ? "today" : dayOf(t) === dayOf(now - 86_400_000) ? "yesterday" : new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return `${day} at ${time}`;
}
