const two = (n: number) => String(n).padStart(2, "0");
/** On this computer's calendar. */
export const monthOf = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}`; };
export const dayOf = (t: number) => `${monthOf(t)}-${two(new Date(t).getDate())}`;
